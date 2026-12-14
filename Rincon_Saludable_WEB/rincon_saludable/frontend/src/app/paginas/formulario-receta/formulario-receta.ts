import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Categoria, DatosReceta } from '../../modelos';
import { ErrorApi, mensajeError } from '../../servicios/api';
import { Recetario } from '../../servicios/recetario';
import { Sesion } from '../../servicios/sesion';
import { FotoReceta } from '../../componentes/foto-receta/foto-receta';

@Component({
  selector: 'app-formulario-receta',
  standalone: true,
  imports: [FormsModule, RouterLink, FotoReceta],
  templateUrl: './formulario-receta.html',
  styleUrl: './formulario-receta.css',
})
export class FormularioReceta implements OnInit {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sesion = inject(Sesion);
  private readonly recetario = inject(Recetario);
  private readonly destruccion = inject(DestroyRef);
  private numeroCarga = 0;
  idUsuario = 0;
  readonly id = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly listo = signal(false);
  readonly guardando = signal(false);
  readonly guardada = signal(false);
  readonly fotoOcupada = signal(false);
  readonly imagenActual = signal<string | null>(null);
  readonly categorias = signal<Categoria[]>([]);
  readonly error = signal('');
  readonly errorCarga = signal('');
  datos: {
    titulo: string;
    ingredientes: string;
    preparacion: string;
    minutos: number | null;
    id_categoria: number | null;
  } = this.vacios();

  ngOnInit(): void {
    this.ruta.paramMap.pipe(takeUntilDestroyed(this.destruccion)).subscribe((parametros) => {
      void this.cargar(parametros.get('id'));
    });
  }

  private vacios() {
    return {
      titulo: '',
      ingredientes: '',
      preparacion: '',
      minutos: 15,
      id_categoria: null,
    };
  }

  async reintentar(): Promise<void> {
    await this.cargar(this.ruta.snapshot.paramMap.get('id'));
  }

  private async cargar(parametro: string | null): Promise<void> {
    const carga = ++this.numeroCarga;
    this.cargando.set(true);
    this.listo.set(false);
    this.error.set('');
    this.errorCarga.set('');
    this.guardada.set(false);
    this.fotoOcupada.set(false);
    this.recetario.limpiarAviso();
    const id = parametro === null ? null : Number(parametro);
    this.id.set(id);
    try {
      if (
        parametro !== null &&
        (!/^[1-9]\d*$/.test(parametro) ||
          !Number.isSafeInteger(id) ||
          id === null ||
          id > 4294967295)
      ) {
        throw new ErrorApi(404, 'La receta indicada no es válida.');
      }
      const usuario = await this.sesion.actualizar();
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      const [categorias, detalle] = await Promise.all([
        this.recetario.categorias(),
        id === null ? Promise.resolve(null) : this.recetario.detalle(id),
      ]);
      if (this.destruccion.destroyed || carga !== this.numeroCarga) return;
      this.idUsuario = usuario.id;
      this.categorias.set(categorias.categorias);
      this.imagenActual.set(detalle?.receta.imagen ?? null);
      this.datos = detalle
        ? {
            titulo: detalle.receta.titulo,
            ingredientes: detalle.receta.ingredientes,
            preparacion: detalle.receta.preparacion,
            minutos: detalle.receta.minutos,
            id_categoria: detalle.receta.id_categoria,
          }
        : this.vacios();
      this.listo.set(true);
    } catch (error) {
      if (this.destruccion.destroyed || carga !== this.numeroCarga) return;
      if (error instanceof ErrorApi && error.estado === 401) {
        await this.sesionVencida();
      } else {
        this.errorCarga.set(mensajeError(error));
      }
    } finally {
      if (!this.destruccion.destroyed && carga === this.numeroCarga) this.cargando.set(false);
    }
  }

  async guardar(formulario: NgForm): Promise<void> {
    if (!this.listo() || this.guardando() || this.guardada() || this.fotoOcupada()) return;
    this.error.set('');
    formulario.control.markAllAsTouched();
    const minutos = this.datos.minutos;
    if (
      formulario.invalid ||
      !this.datos.titulo.trim() ||
      !this.datos.ingredientes.trim() ||
      !this.datos.preparacion.trim()
    ) {
      this.error.set('Completá el título, los ingredientes, la preparación y el tiempo.');
      return;
    }
    if (minutos === null || !Number.isInteger(minutos) || minutos < 1 || minutos > 4294967295) {
      this.error.set('El tiempo debe ser un número entero de minutos mayor que cero.');
      return;
    }
    const datos: DatosReceta = { ...this.datos, minutos };
    this.guardando.set(true);
    try {
      await this.recetario.guardar(datos, this.id(), this.idUsuario);
    } catch (error) {
      if (!this.destruccion.destroyed) {
        if (error instanceof ErrorApi && error.estado === 401) await this.sesionVencida();
        else this.error.set(mensajeError(error));
      }
      this.guardando.set(false);
      return;
    }
    // Desde aquí la escritura ya está confirmada. No repetir un POST por un fallo de navegación.
    this.guardada.set(true);
    this.guardando.set(false);
    if (this.destruccion.destroyed) return;
    this.recetario.mostrarAviso(
      this.id() === null ? 'Receta creada correctamente.' : 'Cambios guardados correctamente.',
      this.idUsuario,
    );
    try {
      await this.router.navigate(['/recetas']);
    } catch {
      // La pantalla conserva el aviso de guardado y el enlace para volver al listado.
    }
  }

  private async sesionVencida(): Promise<void> {
    this.sesion.limpiar();
    await this.router.navigate(['/ingresar'], {
      queryParams: { aviso: 'sesion' },
    });
  }
}
