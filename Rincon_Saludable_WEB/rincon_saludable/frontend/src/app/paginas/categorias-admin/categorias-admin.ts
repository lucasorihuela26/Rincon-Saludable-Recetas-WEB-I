import {
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Categoria, RespuestaApi } from '../../modelos';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';

interface CategoriaAdmin extends Categoria {
  recetas: number;
}
interface RespuestaLista extends RespuestaApi {
  categorias: CategoriaAdmin[];
}
interface RespuestaCategoria extends RespuestaApi {
  categoria: Categoria;
}

@Component({
  selector: 'app-categorias-admin',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './categorias-admin.html',
  styleUrl: './categorias-admin.css',
})
export class CategoriasAdmin implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  private idAdministrador = 0;
  @ViewChild('formulario') formulario?: NgForm;
  @ViewChild('nombreInput') nombreInput?: ElementRef<HTMLInputElement>;
  readonly categorias = signal<CategoriaAdmin[]>([]);
  readonly cargando = signal(false);
  readonly lista = signal(false);
  readonly permitido = signal(false);
  readonly guardando = signal(false);
  readonly eliminando = signal<number | null>(null);
  readonly ocupado = computed(() => this.guardando() || this.eliminando() !== null);
  readonly idEdicion = signal<number | null>(null);
  readonly error = signal('');
  readonly aviso = signal('');
  nombre = '';

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.cargando() || this.ocupado()) return;
    this.cargando.set(true);
    this.lista.set(false);
    this.categorias.set([]);
    this.error.set('');
    try {
      const usuario = await this.sesion.actualizar();
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      if (usuario.rol !== 'administrador')
        throw new ErrorApi(403, 'Acceso exclusivo para administradores.');
      this.idAdministrador = usuario.id;
      this.permitido.set(true);
      const respuesta = await this.api.solicitar<RespuestaLista>('admin/categorias');
      if (this.destruccion.destroyed) return;
      this.categorias.set(this.ordenar(respuesta.categorias));
      this.lista.set(true);
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.cargando.set(false);
    }
  }

  editar(categoria: CategoriaAdmin): void {
    if (this.ocupado() || this.cargando()) return;
    this.idEdicion.set(categoria.id);
    this.nombre = categoria.nombre;
    this.formulario?.resetForm({ nombre: categoria.nombre });
    this.error.set('');
    this.aviso.set('');
    this.nombreInput?.nativeElement.focus();
  }

  cancelar(): void {
    if (this.ocupado()) return;
    this.limpiar();
    this.error.set('');
    this.aviso.set('');
  }

  async guardar(formulario: NgForm): Promise<void> {
    if (!this.lista() || !this.permitido() || this.ocupado() || this.cargando()) return;
    formulario.control.markAllAsTouched();
    this.error.set('');
    this.aviso.set('');
    const nombre = this.nombre.trim();
    if (formulario.invalid || nombre === '' || Array.from(nombre).length > 100) {
      this.error.set('Escribí un nombre de entre 1 y 100 caracteres.');
      return;
    }
    const id = this.idEdicion();
    this.guardando.set(true);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.idAdministrador);
      if (this.destruccion.destroyed) return;
      const respuesta = await this.api.solicitar<RespuestaCategoria>(
        id === null ? 'admin/categorias' : `admin/categorias/${id}`,
        id === null ? 'POST' : 'PATCH',
        { nombre },
        token,
      );
      if (this.destruccion.destroyed) return;
      // Mantener el contador existente. La escritura confirmada no depende de otro GET.
      this.categorias.update((actuales) => {
        const anterior = actuales.find((categoria) => categoria.id === respuesta.categoria.id);
        const categoria = {
          ...respuesta.categoria,
          recetas: anterior?.recetas ?? 0,
        };
        return this.ordenar([
          ...actuales.filter((actual) => actual.id !== categoria.id),
          categoria,
        ]);
      });
      this.limpiar();
      this.aviso.set(
        id === null ? 'Categoría creada correctamente.' : 'Categoría actualizada correctamente.',
      );
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.guardando.set(false);
    }
  }

  async eliminar(categoria: CategoriaAdmin): Promise<void> {
    if (!this.lista() || !this.permitido() || this.ocupado() || this.cargando()) return;
    if (
      !window.confirm(
        `¿Eliminar la categoría «${categoria.nombre}»? Sus recetas se conservan y quedan sin categoría.`,
      )
    )
      return;
    this.error.set('');
    this.aviso.set('');
    this.eliminando.set(categoria.id);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.idAdministrador);
      if (this.destruccion.destroyed) return;
      await this.api.solicitar<RespuestaApi>(
        `admin/categorias/${categoria.id}`,
        'DELETE',
        undefined,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.categorias.update((categorias) =>
        categorias.filter((actual) => actual.id !== categoria.id),
      );
      if (this.idEdicion() === categoria.id) this.limpiar();
      this.aviso.set('Categoría eliminada. Sus recetas se conservan sin categoría.');
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.eliminando.set(null);
    }
  }

  private limpiar(): void {
    this.idEdicion.set(null);
    this.nombre = '';
    this.formulario?.resetForm({ nombre: '' });
  }

  private ordenar(categorias: CategoriaAdmin[]): CategoriaAdmin[] {
    return [...categorias].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (error instanceof ErrorApi && (error.estado === 401 || error.estado === 403)) {
      this.permitido.set(false);
      this.lista.set(false);
      this.categorias.set([]);
      this.limpiar();
      if (error.estado === 401) {
        this.sesion.limpiar();
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
        return;
      }
      // Actualizar también el menú si el rol cambió mientras la pantalla estaba abierta.
      try {
        await this.sesion.actualizar();
      } catch {
        /* Mantener el error original. */
      }
    }
    this.error.set(mensajeError(error));
  }
}
