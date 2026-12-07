import {Component, OnInit} from '@angular/core';
import { ListService } from '../services/lists.service';
import { trigger, state, style, transition, animate, query, stagger } from '@angular/animations';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { IList } from '../structures/lista';
import { TodoCounts, TodoService } from '../services/todos.service';

type IListWithCounts = IList & { counts: Observable<TodoCounts> };

@Component({
  selector: 'app-home',
  templateUrl: 'home.component.html',
  animations: [
          trigger('enterState', [
            transition("* => *", [
             query('article', [
                style({ transform:'translateX(-100%)', opacity: 0}),
                  stagger(50, [
                    animate(200, style({transform: 'translateX(0)',
                      opacity: 1}))
                  ])
                ],{ optional: true})
             ])
      ])
]
})
export class HomeComponent implements OnInit{
  public message!: string;
  public lists!: Observable<IListWithCounts[]>;
  
  constructor(private listS : ListService, private todoS: TodoService) {}
  ngOnInit(): void {
    this.lists = this.listS.lists.pipe(
      map(lists => lists.map(list => {
        if (!list.id) {
          throw new Error('No se puede cargar el contador de una lista sin identificador.');
        }
        return {
          ...list,
          counts: this.todoS.getCounts(list.id)
        };
      }))
    );
  }
}
