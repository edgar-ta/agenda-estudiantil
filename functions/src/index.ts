import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions/v2';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, QueryDocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';

initializeApp();
const db = getFirestore();

const TIME_ZONE = 'America/Mexico_City';

/**
 * Anticipaciones en minutos. Valores por defecto = src/app/structures/settings.ts.
 * Cada usuario las cambia en users/{uid}.settings; cada materia o tarea puede sobrescribirlas.
 */
const DEFAULT_CLASS_LEAD = 10;
const DEFAULT_TASK_LEADS = [1440];
const MAX_CLASS_LEAD = 10;      // opciones: 10 o 5 min
const MAX_TASK_LEAD = 2 * 1440; // opción más lejana: 2 días

type ReminderData = { title: string, body: string, url: string, tag: string };

/**
 * Cada 2 minutos revisa clases próximas y entregas cercanas y envía recordatorios.
 * Requiere los índices de firestore.indexes.json (consultas collectionGroup).
 */
export const sendReminders = onSchedule(
    { schedule: 'every 2 minutes', timeZone: TIME_ZONE, retryCount: 0, timeoutSeconds: 120 },
    async () => {
        const now = new Date();
        const ctx = new RunContext();
        const [classes, tasks] = await Promise.all([classReminders(now, ctx), taskReminders(now, ctx)]);
        // `classes`/`tasks` = avisos generados; `stats` explica por qué no se generaron otros.
        logger.info('Recordatorios procesados', {
            classes, tasks, sent: ctx.sent, removedTokens: ctx.removedTokens, ...ctx.stats
        });
    }
);

// ---------------------------------------------------------------------------
// Clases: se avisa cuando faltan <= N minutos (N de la materia o de los ajustes).
// `lastNotifiedDate` evita repetir el aviso aunque el scheduler se retrase o adelante.
// ---------------------------------------------------------------------------
async function classReminders(now: Date, ctx: RunContext): Promise<number> {
    const local = localParts(now);
    const windowEnd = Math.min(local.minutes + MAX_CLASS_LEAD, 23 * 60 + 59);

    const snapshot = await db.collectionGroup('classes')
        .where('dayOfWeek', '==', local.dayOfWeek)
        .where('start', '>=', hhmm(local.minutes))
        .where('start', '<=', hhmm(windowEnd))
        .get();

    const candidates = snapshot.docs.filter(doc => {
        const c = doc.data();
        return c.lastNotifiedDate !== local.isoDate
            && (!c.termStart || c.termStart <= local.isoDate)
            && (!c.termEnd || c.termEnd >= local.isoDate);
    });

    ctx.stats.classesFound = snapshot.size;
    ctx.stats.classesAlreadyNotified = snapshot.size - candidates.length;

    let notified = 0;
    await settle(candidates.map(async doc => {
        const c = doc.data();
        const uid = ownerOf(doc);
        const subject = await ctx.subject(uid, c.subjectId);
        if (subject && subject.remindersEnabled === false) { ctx.stats.classesDisabled++; return; }

        const lead: number = (subject && subject.classReminder) || (await ctx.settings(uid)).classLead;
        const minutesLeft = toMinutes(c.start) - local.minutes;
        if (minutesLeft > lead) { ctx.stats.classesNotYet++; return; } // se revisará en la siguiente ejecución
        const name = subject ? subject.name : 'Tu clase';

        notified++;
        await doc.ref.update({ lastNotifiedDate: local.isoDate });
        await ctx.send(uid, {
            title: minutesLeft <= 0 ? `${name} empieza ahora` : `${name} empieza en ${minutesLeft} min`,
            body: [`${c.start}–${c.end}`, subject && subject.room ? `Salón ${subject.room}` : ''].filter(Boolean).join(' · '),
            url: '/',
            tag: `class-${doc.id}-${local.isoDate}`
        }, MAX_CLASS_LEAD * 60);
    }));
    return notified;
}

// ---------------------------------------------------------------------------
// Tareas: una o varias anticipaciones (de la tarea o de los ajustes). Cada anticipación
// se avisa una sola vez (`sentReminders`); si en una ejecución se alcanzan varias, se envía
// un único aviso. El cliente reinicia `sentReminders` cuando cambia la fecha de entrega.
// ---------------------------------------------------------------------------
async function taskReminders(now: Date, ctx: RunContext): Promise<number> {
    const limit = new Date(now.getTime() + MAX_TASK_LEAD * 60 * 1000);

    const snapshot = await db.collectionGroup('tasks')
        .where('done', '==', false)
        .where('dueDate', '>', Timestamp.fromDate(now))
        .where('dueDate', '<=', Timestamp.fromDate(limit))
        .get();

    ctx.stats.tasksFound = snapshot.size;

    let notified = 0;
    await settle(snapshot.docs.map(async doc => {
        const t = doc.data();
        if (t.remindersEnabled === false) { ctx.stats.tasksDisabled++; return; }
        const uid = ownerOf(doc);
        const dueDate: Date = t.dueDate.toDate();

        const leads: number[] = Array.isArray(t.reminders) ? t.reminders : (await ctx.settings(uid)).taskLeads;
        // Compatibilidad con tareas anteriores (reminderSent = aviso de 1 día ya enviado).
        const sent: number[] = t.sentReminders || (t.reminderSent ? [1440] : []);
        const minutesLeft = (dueDate.getTime() - now.getTime()) / 60000;
        const reached = leads.filter(lead => minutesLeft <= lead && !sent.includes(lead));
        if (!reached.length) { ctx.stats.tasksNotYet++; return; } // ninguna anticipación nueva alcanzada

        const subject = t.subjectId ? await ctx.subject(uid, t.subjectId) : null;
        const items: { done: boolean }[] = t.items || [];
        const progress = items.length ? `${items.filter(i => i.done).length}/${items.length} pendientes` : '';

        notified++;
        await doc.ref.update({ sentReminders: FieldValue.arrayUnion(...reached) });
        await ctx.send(uid, {
            title: `Entrega ${timeLeft(dueDate, now)}: ${t.title}`,
            body: [subject ? subject.name : '', formatLocal(dueDate), progress].filter(Boolean).join(' · '),
            url: `/tareas/${doc.id}`,
            tag: `task-${doc.id}`
        }, Math.max(60, Math.floor((dueDate.getTime() - now.getTime()) / 1000)));
    }));
    return notified;
}

// ---------------------------------------------------------------------------
// Envío y cachés por ejecución
// ---------------------------------------------------------------------------
class RunContext {
    sent = 0;
    removedTokens = 0;
    /** Diagnóstico para los logs. */
    stats = {
        classesFound: 0, classesAlreadyNotified: 0, classesDisabled: 0, classesNotYet: 0,
        tasksFound: 0, tasksDisabled: 0, tasksNotYet: 0,
        /** Avisos que tocaban pero el usuario no tiene ningún dispositivo con la campana activada. */
        skippedNoTokens: 0
    };
    private users = new Map<string, Promise<FirebaseFirestore.DocumentData>>();
    private tokens = new Map<string, Promise<string[]>>();
    private subjects = new Map<string, Promise<FirebaseFirestore.DocumentData | undefined>>();

    subject(uid: string, subjectId: string) {
        const key = `${uid}/${subjectId}`;
        if (!this.subjects.has(key)) {
            this.subjects.set(key, db.doc(`users/${uid}/subjects/${subjectId}`).get().then(s => s.data()));
        }
        return this.subjects.get(key)!;
    }

    /** users/{uid}, leído una vez por ejecución. */
    private user(uid: string) {
        if (!this.users.has(uid)) {
            this.users.set(uid, db.doc(`users/${uid}`).get().then(s => s.data() || {}));
        }
        return this.users.get(uid)!;
    }

    async settings(uid: string): Promise<{ classLead: number, taskLeads: number[] }> {
        const s = (await this.user(uid)).settings || {};
        return {
            classLead: typeof s.classLead === 'number' ? s.classLead : DEFAULT_CLASS_LEAD,
            taskLeads: Array.isArray(s.taskLeads) ? s.taskLeads : DEFAULT_TASK_LEADS
        };
    }

    async send(uid: string, data: ReminderData, ttlSeconds: number): Promise<void> {
        if (!this.tokens.has(uid)) {
            this.tokens.set(uid, this.user(uid).then(u => (u.fcmTokens as string[]) || []));
        }
        const tokens = await this.tokens.get(uid)!;
        if (!tokens.length) {
            this.stats.skippedNoTokens++;
            logger.warn('Usuario sin tokens de FCM: se omite el aviso', { uid, title: data.title });
            return;
        }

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
    if (minutes < 36 * 60) { return `en ${Math.round(minutes / 60)} h`; }
    return `en ${Math.round(minutes / 1440)} días`;
}

function formatLocal(date: Date): string {
    return new Intl.DateTimeFormat('es-MX', {
        timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    }).format(date);
}
