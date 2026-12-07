import { Component } from "@angular/core";
import { Router } from "@angular/router";
import { IList} from "../structures/lista";
import { ListService } from "../services/lists.service";
@Component({
    selector: 'creator',
    templateUrl: 'list.creator.component.html'
})
export class ListCreatorComponent {
    public list : IList ={title: ''}
    public errorMessage: string = '';
    public saving: boolean = false;

    constructor(private listS : ListService, private router: Router){}

    save(){
      const title = this.list.title.trim();
      if (!title) {
        this.errorMessage = 'Escribe un nombre para la lista.';
        return;
      }

      this.errorMessage = '';
      this.saving = true;
      this.listS.add({ title }).then(() => {
        this.router.navigate(['/']).then(navigated => {
          if (!navigated) {
            this.saving = false;
            this.errorMessage = 'La lista se creó, pero no se pudo volver a Mis listas.';
          }
        }).catch(error => {
          console.error('No se pudo volver a Mis listas.', error);
          this.saving = false;
          this.errorMessage = 'La lista se creó, pero no se pudo volver a Mis listas.';
        });
      }).catch(error => {
        console.error('No se pudo crear la lista.', error);
        this.saving = false;
        this.errorMessage = 'No se pudo crear la lista. Inténtalo de nuevo.';
      });
    }
}