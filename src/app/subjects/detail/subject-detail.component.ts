import { Component, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { combineLatest, Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { SubjectsService } from '../../services/subjects.service';
import { ClassesService } from '../../services/classes.service';
import { ISubject } from '../../structures/subject';
import { IClassBlock } from '../../structures/class-block';
import { DAYS, minutesOf } from '../../shared/dates';
import { SettingsService } from '../../services/settings.service';
import { CLASS_LEAD_OPTIONS, describeClassLead } from '../../structures/settings';

interface DetailVm {
    subject?: ISubject;
    blocks: IClassBlock[];
    allBlocks: IClassBlock[];
    subjects: ISubject[];
    globalClassLabel: string;
}

@Component({
    selector: 'app-subject-detail',
    templateUrl: 'subject-detail.component.html'
})
export class SubjectDetailComponent implements OnDestroy {

    days = DAYS;
    classOptions = CLASS_LEAD_OPTIONS;
    vm$: Observable<DetailVm>;
    newBlock = SubjectDetailComponent.emptyBlock();
    termStart = '';
    termEnd = '';
    blockError = '';
    saved = false;

    private subjectId = '';
    private subjectNames: { [id: string]: string } = {};
    private savedTimer: any;

    constructor(route: ActivatedRoute,
                private router: Router,
                private subjects: SubjectsService,
                private classes: ClassesService,
                settings: SettingsService) {
        this.vm$ = route.paramMap.pipe(
            map(params => this.subjectId = params.get('id') || ''),
            switchMap(id => combineLatest(subjects.items$, classes.items$, settings.settings$).pipe(
                map(([subjectList, blocks, reminderSettings]) => {
                    this.subjectNames = {};
                    subjectList.forEach(s => this.subjectNames[s.id!] = s.name);
                    const allBlocks = ClassesService.sort(blocks);
                    return {
                        subject: subjectList.find(s => s.id === id),
                        blocks: allBlocks.filter(b => b.subjectId === id),
                        allBlocks,
                        subjects: subjectList,
                        globalClassLabel: describeClassLead(reminderSettings.classLead)
                    };
                })
            ))
        );
    }

    ngOnDestroy(): void {
        clearTimeout(this.savedTimer);
    }

    dayLong(day: number): string {
        return DAYS[day - 1].long;
    }

    saveSubject(changes: ISubject): void {
        this.subjects.update(this.subjectId, changes);
        this.saved = true;
        clearTimeout(this.savedTimer);
        this.savedTimer = setTimeout(() => this.saved = false, 2500);
    }

    addBlock(): void {
        const { dayOfWeek, start, end } = this.newBlock;
        if (minutesOf(end) <= minutesOf(start)) {
            this.blockError = 'La hora de fin debe ser posterior a la de inicio.';
            return;
        }
        if (this.termStart && this.termEnd && this.termEnd < this.termStart) {
            this.blockError = 'El fin del periodo debe ser posterior a su inicio.';
            return;
        }
        this.blockError = '';
        this.classes.add({
            subjectId: this.subjectId,
            dayOfWeek, start, end,
            termStart: this.termStart || null,
            termEnd: this.termEnd || null
        });
        this.resetBlockForm();
    }

    private resetBlockForm(): void {
        this.newBlock = SubjectDetailComponent.emptyBlock();
        this.termStart = '';
        this.termEnd = '';
    }

    private static emptyBlock() {
        return { dayOfWeek: 1, start: '07:00', end: '09:00' };
    }

    /** Aviso (no bloqueante) si el nuevo bloque se encima con otra clase. */
    overlapWarning(allBlocks: IClassBlock[]): string {
        const { dayOfWeek, start, end } = this.newBlock;
        const clash = ClassesService.findOverlap(allBlocks, dayOfWeek, start, end);
        if (!clash) { return ''; }
        const name = this.subjectNames[clash.subjectId] || 'otra materia';
        return `Se empalma con ${name} (${clash.start}–${clash.end}).`;
    }

    setReminders(changes: Partial<ISubject>): void {
        this.subjects.update(this.subjectId, changes);
    }

    removeBlock(block: IClassBlock): void {
        this.classes.remove(block.id!);
    }

    removeSubject(subject: ISubject): void {
        if (!confirm(`¿Eliminar "${subject.name}" y todas sus clases?`)) { return; }
        this.classes.removeBySubject(this.subjectId);
        this.subjects.remove(this.subjectId);
        this.router.navigate(['/materias']);
    }
}
