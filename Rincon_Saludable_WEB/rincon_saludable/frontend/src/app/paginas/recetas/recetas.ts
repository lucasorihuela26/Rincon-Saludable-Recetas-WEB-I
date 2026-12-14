import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Receta, RespuestaRecetas } from '../../modelos';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';
import { Recetario } from '../../servicios/recetario';

@Component({
  selector: 'app-mis-recetas',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './recetas.html',
  styleUrl: './recetas.css',
})
export class MisRecetas implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  readonly recetario = inject(Recetario);
  readonly recetas = signal<Receta[]>([]);
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly errorAccion = signal('');
  readonly eliminando = signal<number | null>(null);
  readonly busqueda = signal('');
  readonly fotosFallidas = signal<Set<number>>(new Set());
  readonly visibles = computed(() => {
    const texto = this.busqueda().trim().toLocaleLowerCase('es');
    return this.recetas().filter((receta) =>
      `${receta.titulo} ${receta.categoria ?? ''} ${receta.ingredientes}`
        .toLocaleLowerCase('es')
        .includes(texto),
    );
  });

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.cargando() || this.eliminando() !== null) return;
    this.cargando.set(true);
    this.error.set('');
    try {
      if (!(await this.sesion.actualizar())) {
        this.recetas.set([]);
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
        return;
      }
      const resultado = await this.api.solicitar<RespuestaRecetas>('recetas');
      this.recetas.set(resultado.recetas);
      this.fotosFallidas.set(new Set());
    } catch (error) {
      // Una sesión vencida nunca deja las recetas anteriores en pantalla.
      this.recetas.set([]);
      if (error instanceof ErrorApi && error.estado === 401) {
        this.sesion.limpiar();
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
      } else {
        this.error.set(mensajeError(error));
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async eliminar(receta: Receta): Promise<void> {
    if (this.eliminando() !== null || this.cargando()) return;
    if (
      !window.confirm(
        `¿Eliminar «${receta.titulo}»? También se quitará para quienes la recibieron. Esta acción no se puede deshacer.`,
      )
    )
      return;
    this.eliminando.set(receta.id);
    this.errorAccion.set('');
    this.recetario.limpiarAviso();
    try {
      await this.recetario.eliminar(receta.id, receta.id_usuario);
      if (this.destruccion.destroyed) return;
      // Actualizar la lista con el resultado confirmado, sin otra lectura que pueda fallar.
      this.recetas.update((recetas) => recetas.filter((actual) => actual.id !== receta.id));
      this.recetario.mostrarAviso('Receta eliminada correctamente.', receta.id_usuario);
    } catch (error) {
      if (this.destruccion.destroyed) return;
      if (error instanceof ErrorApi && error.estado === 401) {
        this.sesion.limpiar();
        this.recetas.set([]);
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
      } else {
        this.errorAccion.set(mensajeError(error));
        if (this.sesion.usuario()?.id !== receta.id_usuario) this.recetas.set([]);
      }
    } finally {
      this.eliminando.set(null);
    }
  }

  imagen(receta: Receta): string {
    return this.api.url(`recetas/${receta.id}/imagen`, { v: receta.imagen ?? '' });
  }

  ocultarFoto(id: number): void {
    this.fotosFallidas.update((ids) => new Set([...ids, id]));
  }
}
