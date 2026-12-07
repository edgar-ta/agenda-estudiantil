import { Component, Input } from "@angular/core";
import { ITodo, TStatus } from "../../structures/todos";
import { TodoService } from "../../services/todos.service";
@Component({
    selector: 'todo-creator',
    templateUrl: 'todos.creator.component.html'
})
export class TodoCreatorComponent {
    @Input() id!: string;
    public formOpen: boolean = false;
    public errorMessage: string = '';
    public todo: ITodo = { content: '', status: TStatus.Created }
    constructor(private todoS: TodoService) { }
    save() {
        this.todo.content = this.todo.content.trim();
        if (!this.todo.content) {
            this.errorMessage = 'Escribe una tarea antes de guardarla.';
            return;
        }

        this.errorMessage = '';
        this.todoS.add(this.id, this.todo).then(() => {
            this.todo = { content: '', description: '', status: TStatus.Created };
            this.formOpen = false;
        }).catch(error => {
            console.error('No se pudo guardar la tarea.', error);
            this.errorMessage = 'No se pudo guardar la tarea. Inténtalo de nuevo.';
        });
    }
    toggleForm() {
        this.formOpen = !this.formOpen;
        this.errorMessage = '';
    }
}