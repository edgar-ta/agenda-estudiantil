import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { combineLatest, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { SubjectsService } from '../services/subjects.service';
import { ClassesService } from '../services/classes.service';
import { ISubject } from '../structures/subject';
import { IClassBlock } from '../structures/class-block';
import { DAYS } from '../shared/dates';

interface SubjectItem {
    subject: ISubject;
    blocks: IClassBlock[];
}

@Component({
    selector: 'app-subjects',
    templateUrl: 'subjects.component.html'
})
export class SubjectsComponent {

    creating = false;
    vm$: Observable<SubjectItem[]>;

    constructor(private subjects: SubjectsService, classes: ClassesService, private router: Router) {
        this.vm$ = combineLatest(subjects.items$, classes.items$).pipe(
            map(([list, blocks]) => {
                const sorted = ClassesService.sort(blocks);
                return list.map(subject => ({ subject, blocks: sorted.filter(b => b.subjectId === subject.id) }));
            })
        );
    }

    create(subject: ISubject): void {
        const id = this.subjects.add(subject);
        this.creating = false;
        this.router.navigate(['/materias', id]);
    }

    dayShort(day: number): string {
        return DAYS[day - 1].short;
    }
}
