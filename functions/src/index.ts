import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions/v2';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

initializeApp();
const db = getFirestore();

/** Valores fijos acordados: 15 min antes de cada clase y 24 h antes de cada entrega. */
const TIME_ZONE = 'America/Mexico_City';
const CLASS_LEAD_MINUTES = 15;
const TASK_LEAD_HOURS = 24;

type ReminderData = { title: string, body: string, url: string, tag: string };

/**
 * Cada 5 minutos revisa clases próximas y entregas cercanas y envía recordatorios.
 * Requiere los índices de firestore.indexes.json (consultas collectionGroup).
 */
export const sendReminders = onSchedule(
    { schedule: 'every 5 minutes', timeZone: TIME_ZONE, retryCount: 0, timeoutSeconds: 120 },
    async () => {
        const now = new Date();
        const ctx = new RunContext();
        const [classes, tasks] = await Promise.all([classReminders(now, ctx), taskReminders(now, ctx)]);
        logger.info('Recordatorios procesados', { classes, tasks, sent: ctx.sent, removedTokens: ctx.removedTokens });
    }
);

// ---------------------------------------------------------------------------
// Clases: las que empiezan dentro de los próximos CLASS_LEAD_MINUTES minutos.
// `lastNotifiedDate` evita repetir el aviso aunque el scheduler se retrase o adelante.
// ---------------------------------------------------------------------------
async function classReminders(now: Date, ctx: RunContext): Promise<number> {
    const local = localParts(now);
    const windowEnd = Math.min(local.minutes + CLASS_LEAD_MINUTES, 23 * 60 + 59);

    const snapshot = await db.collectionGroup('classes')
        .where('dayOfWeek', '==', local.dayOfWeek)
        .where('start', '>=', hhmm(local.minutes))
        .where('start', '<=', hhmm(windowEnd))
        .get();

    const due = snapshot.docs.filter(doc => {
        const c = doc.data();
        return c.lastNotifiedDate !== local.isoDate
            && (!c.termStart || c.termStart <= local.isoDate)
            && (!c.termEnd || c.termEnd >= local.isoDate);
    });

    await settle(due.map(async doc => {
        const c = doc.data();
        const uid = ownerOf(doc);
        const subject = await ctx.subject(uid, c.subjectId);
        const minutesLeft = toMinutes(c.start) - local.minutes;
        const name = subject ? subject.name : 'Tu clase';

        await doc.ref.update({ lastNotifiedDate: local.isoDate });
        await ctx.send(uid, {
            title: minutesLeft <= 0 ? `${name} empieza ahora` : `${name} empieza en ${minutesLeft} min`,
            body: [`${c.start}–${c.end}`, subject && subject.room ? `Salón ${subject.room}` : ''].filter(Boolean).join(' · '),
            url: '/',
            tag: `class-${doc.id}-${local.isoDate}`
        }, CLASS_LEAD_MINUTES * 60);
    }));
    return due.length;
}

// ---------------------------------------------------------------------------
// Tareas: pendientes que vencen dentro de TASK_LEAD_HOURS horas, una sola vez.
// El cliente reinicia `reminderSent` cuando cambia la fecha de entrega.
// ---------------------------------------------------------------------------
async function taskReminders(now: Date, ctx: RunContext): Promise<number> {
    const limit = new Date(now.getTime() + TASK_LEAD_HOURS * 3600 * 1000);

    const snapshot = await db.collectionGroup('tasks')
        .where('done', '==', false)
        .where('reminderSent', '==', false)
        .where('dueDate', '>', Timestamp.fromDate(now))
        .where('dueDate', '<=', Timestamp.fromDate(limit))
        .get();

    await settle(snapshot.docs.map(async doc => {
        const t = doc.data();
        const uid = ownerOf(doc);
        const dueDate: Date = t.dueDate.toDate();
        const subject = t.subjectId ? await ctx.subject(uid, t.subjectId) : null;
        const items: { done: boolean }[] = t.items || [];
        const progress = items.length ? `${items.filter(i => i.done).length}/${items.length} pendientes` : '';

        await doc.ref.update({ reminderSent: true });
        await ctx.send(uid, {
            title: `Entrega ${timeLeft(dueDate, now)}: ${t.title}`,
            body: [subject ? subject.name : '', formatLocal(dueDate), progress].filter(Boolean).join(' · '),
            url: `/tareas/${doc.id}`,
            tag: `task-${doc.id}`
        }, Math.max(60, Math.floor((dueDate.getTime() - now.getTime()) / 1000)));
    }));
    return snapshot.size;
}

// ---------------------------------------------------------------------------
// Envío y cachés por ejecución
// ---------------------------------------------------------------------------
class RunContext {
    sent = 0;
    removedTokens = 0;
    private tokens = new Map<string, Promise<string[]>>();
    private subjects = new Map<string, Promise<FirebaseFirestore.DocumentData | undefined>>();

    subject(uid: string, subjectId: string) {
        const key = `${uid}/${subjectId}`;
        if (!this.subjects.has(key)) {
            this.subjects.set(key, db.doc(`users/${uid}/subjects/${subjectId}`).get().then(s => s.data()));
        }
        return this.subjects.get(key)!;
    }

    async send(uid: string, data: ReminderData, ttlSeconds: number): Promise<void> {
        if (!this.tokens.has(uid)) {
            this.tokens.set(uid, db.doc(`users/${uid}`).get().then(s => (s.get('fcmTokens') as string[]) || []));
        }
        const tokens = await this.tokens.get(uid)!;
        if (!tokens.length) { return; }

        // Solo `data`: el service worker de la app construye la notificación (evita duplicados).
        const response = await getMessaging().sendEachForMulticast({
            tokens,
            data,
            webpush: { headers: { Urgency: 'high', TTL: String(ttlSeconds) } }
        });
        this.sent += response.successCount;

        const invalid = response.responses
            .map((r, i) => ({ r, token: tokens[i] }))
            .filter(({ r }) => !r.success && r.error && [
                'messaging/registration-token-not-registered',
                'messaging/invalid-registration-token'
            ].includes(r.error.code))
            .map(({ token }) => token);
        if (invalid.length) {
            await db.doc(`users/${uid}`).update({ fcmTokens: FieldValue.arrayRemove(...invalid) });
            this.tokens.set(uid, Promise.resolve(tokens.filter(t => !invalid.includes(t))));
            this.removedTokens += invalid.length;
        }
    }
}

/** Ejecuta todo aunque alguno falle, registrando los errores. */
async function settle(work: Promise<unknown>[]): Promise<void> {
    const results = await Promise.allSettled(work);
    results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .forEach(r => logger.error('Fallo al enviar un recordatorio', r.reason));
}

/** users/{uid}/{colección}/{doc} -> uid */
function ownerOf(doc: QueryDocumentSnapshot): string {
    return doc.ref.parent.parent!.id;
}

// ---------------------------------------------------------------------------
// Fechas en la zona horaria de la app
// ---------------------------------------------------------------------------
const WEEKDAYS: { [day: string]: number } = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function localParts(date: Date) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'
    }).formatToParts(date);
    const get = (type: string) => parts.find(p => p.type === type)!.value;
    return {
        isoDate: `${get('year')}-${get('month')}-${get('day')}`,
        dayOfWeek: WEEKDAYS[get('weekday')],
        minutes: Number(get('hour')) * 60 + Number(get('minute'))
    };
}

function hhmm(minutes: number): string {
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function toMinutes(time: string): number {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

function timeLeft(due: Date, now: Date): string {
    const minutes = Math.round((due.getTime() - now.getTime()) / 60000);
    if (minutes < 60) { return `en ${minutes} min`; }
    return `en ${Math.round(minutes / 60)} h`;
}

function formatLocal(date: Date): string {
    return new Intl.DateTimeFormat('es-MX', {
        timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    }).format(date);
}
