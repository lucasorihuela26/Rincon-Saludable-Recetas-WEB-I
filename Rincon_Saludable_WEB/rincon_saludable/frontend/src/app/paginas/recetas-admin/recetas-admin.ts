import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  ViewChild,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  Categoria,
  DatosReceta,
  Receta,
  RespuestaApi,
  RespuestaCategorias,
  RespuestaCambioReceta,
} from '../../modelos';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';

interface RecetaAdmin extends Receta {
  autor: string;
  autor_email: string;
  autor_activo: 0 | 1;
}
interface RespuestaRecetasAdmin extends RespuestaApi {
  recetas: RecetaAdmin[];
}

@Component({
  selector: 'app-recetas-admin',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './recetas-admin.html',
  styleUrl: './recetas-admin.css',
})
export class RecetasAdmin implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private idAdministrador = 0;
  @ViewChild('tituloInput') tituloInput?: ElementRef<HTMLInputElement>;
  readonly recetas = signal<RecetaAdmin[]>([]);
  readonly categorias = signal<Categoria[]>([]);
  readonly cargando = signal(false);
  readonly lista = signal(false);
  readonly permitido = signal(false);
  readonly guardando = signal(false);
  readonly eliminando = signal<number | null>(null);
  readonly ocupado = computed(
    () => this.cargando() || this.guardando() || this.eliminando() !== null,
  );
  readonly edicion = signal<RecetaAdmin | null>(null);
  readonly error = signal('');
  readonly aviso = signal('');
  datos: Omit<DatosReceta, 'minutos'> & { minutos: number | null } = this.vacios();

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.ocupado() || this.edicion()) return;
    this.cargando.set(true);
    this.lista.set(false);
    this.permitido.set(false);
    this.recetas.set([]);
    this.categorias.set([]);
    this.error.set('');
    this.aviso.set('');
    try {
      const usuario = await this.sesion.actualizar();
      if (this.destruccion.destroyed) return;
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      if (usuario.rol !== 'administrador')
        throw new ErrorApi(403, 'Acceso exclusivo para administradores.');
      this.idAdministrador = usuario.id;
      this.permitido.set(true);
      const [recetas, categorias] = await Promise.all([
        this.api.solicitar<RespuestaRecetasAdmin>('admin/recetas'),
        this.api.solicitar<RespuestaCategorias>('categorias'),
      ]);
      if (this.destruccion.destroyed) return;
      this.recetas.set(recetas.recetas);
      this.categorias.set(categorias.categorias);
      this.lista.set(true);
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.cargando.set(false);
    }
  }

  editar(receta: RecetaAdmin): void {
    if (!this.lista() || !this.permitido() || this.ocupado() || this.edicion()) return;
    this.datos = {
      titulo: receta.titulo,
      ingredientes: receta.ingredientes,
      preparacion: receta.preparacion,
      minutos: receta.minutos,
      id_categoria: receta.id_categoria,
    };
    this.edicion.set(receta);
    this.error.set('');
    this.aviso.set('');
    afterNextRender(() => this.tituloInput?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  cancelar(): void {
    if (this.ocupado()) return;
    this.limpiarEdicion();
    this.error.set('');
    this.aviso.set('');
  }

  async guardar(formulario: NgForm): Promise<void> {
    const receta = this.edicion();
    if (!receta || !this.lista() || !this.permitido() || this.ocupado()) return;
    formulario.control.markAllAsTouched();
    this.error.set('');
    this.aviso.set('');
    const titulo = this.datos.titulo.trim();
    const ingredientes = this.datos.ingredientes.trim();
    const preparacion = this.datos.preparacion.trim();
    const minutos = this.datos.minutos;
    if (
      formulario.invalid ||
      !titulo ||
      Array.from(titulo).length > 150 ||
      !ingredientes ||
      !preparacion
    ) {
      this.error.set('Completá el título, los ingredientes, la preparación y un tiempo válido.');
      return;
    }
    if (minutos === null || !Number.isInteger(minutos) || minutos < 1 || minutos > 4294967295) {
      this.error.set('El tiempo debe ser un número entero de minutos mayor que cero.');
      return;
    }
    const idCategoria = this.datos.id_categoria;
    if (
      idCategoria !== null &&
      !this.categorias().some((categoria) => categoria.id === idCategoria)
    ) {
      this.error.set('Seleccioná una categoría disponible o Sin categoría.');
      return;
    }
    const datos: DatosReceta = {
      titulo,
      ingredientes,
      preparacion,
      minutos,
      id_categoria: idCategoria,
    };
    this.guardando.set(true);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.idAdministrador);
      if (this.destruccion.destroyed) return;
      await this.api.solicitar<RespuestaCambioReceta>(
        `admin/recetas/${receta.id}`,
        'PATCH',
        datos,
        token,
      );
      if (this.destruccion.destroyed) return;
      // La escritura confirmada no depende de otra lectura. Conservar autor y foto.
      this.recetas.update((recetas) =>
        recetas.map((actual) =>
          actual.id === receta.id
            ? {
                ...actual,
                ...datos,
                categoria:
                  this.categorias().find((categoria) => categoria.id === idCategoria)?.nombre ??
                  null,
              }
            : actual,
        ),
      );
      this.limpiarEdicion();
      this.aviso.set('Receta actualizada correctamente.');
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.guardando.set(false);
    }
  }

  async eliminar(receta: RecetaAdmin): Promise<void> {
    if (!this.lista() || !this.permitido() || this.ocupado() || this.edicion()) return;
    if (
      !window.confirm(
        `¿Eliminar definitivamente «${receta.titulo}», de ${receta.autor} (${receta.autor_email})? También se eliminarán su foto y los permisos para compartirla. Esta acción no se puede deshacer.`,
      )
    )
      return;
    this.eliminando.set(receta.id);
    this.error.set('');
    this.aviso.set('');
    try {
      const token = await this.sesion.tokenParaAdministracion(this.idAdministrador);
      if (this.destruccion.destroyed) return;
      await this.api.solicitar<RespuestaCambioReceta>(
        `admin/recetas/${receta.id}`,
        'DELETE',
        undefined,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.recetas.update((recetas) => recetas.filter((actual) => actual.id !== receta.id));
      this.aviso.set('Receta eliminada correctamente.');
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.eliminando.set(null);
    }
  }

  private vacios() {
    return {
      titulo: '',
      ingredientes: '',
      preparacion: '',
      minutos: 15,
      id_categoria: null as number | null,
    };
  }

  private limpiarEdicion(): void {
    this.edicion.set(null);
    this.datos = this.vacios();
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (error instanceof ErrorApi && (error.estado === 401 || error.estado === 403)) {
      this.permitido.set(false);
      this.lista.set(false);
      this.recetas.set([]);
      this.categorias.set([]);
      this.limpiarEdicion();
      if (error.estado === 401) {
        this.sesion.limpiar();
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
        return;
      }
      try {
        await this.sesion.actualizar();
      } catch {
        /* Conservar el error original. */
      }
    }
    this.error.set(mensajeError(error));
  }
}
