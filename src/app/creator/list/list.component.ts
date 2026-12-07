import { Component, OnInit } from "@angular/core";
import { ActivatedRoute } from "@angular/router";
import { Observable } from "rxjs";
import { ITodo } from "../../structures/todos";
import { TodoService } from "../../services/todos.service";
import { transition, trigger, query, style, stagger, animate } from "@angular/animations";
@Component({
    selector: 'list',
    templateUrl: 'list.component.html',
    animations: [
        trigger('enterState', [
            transition('* => *', [
                query('todo-card',[
                    style({opacity: 0, transform: 'translateX(-100)'}),
                    stagger(50, [
                        animate('200ms ease', style({opacity: 1, transform: 'translateX(0)'}) )
                    ])
                ], {optional: true})
            ])
        ])
    ]
})
export class ListComponent implements OnInit{
    public listId! : string;
    public todos!: Observable<ITodo[]>;

    trackTodoObjects=(index: number, obj:ITodo):
    string => obj.id!;

    constructor(private route:ActivatedRoute, private todoS: TodoService){ }
    ngOnInit(): void {
        this.listId=this.route.snapshot.params.id;
        this.todos = this.todoS.getFromList(this.listId)
    }
}