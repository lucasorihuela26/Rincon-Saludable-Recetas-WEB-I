import {
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Recetario } from '../../servicios/recetario';
import { Sesion } from '../../servicios/sesion';

@Component({
  selector: 'app-foto-receta',
  standalone: true,
  templateUrl: './foto-receta.html',
  styleUrl: './foto-receta.css',
})
export class FotoReceta implements OnChanges, OnDestroy {
  @Input({ required: true }) idReceta!: number;
  @Input({ required: true }) idUsuario!: number;
  @Input() imagenInicial: string | null = null;
  @Input() bloqueado = false;
  @Output() ocupacion = new EventEmitter<boolean>();
  @Output() cambio = new EventEmitter<string | null>();
  @ViewChild('selectorArchivo') selectorArchivo?: ElementRef<HTMLInputElement>;
  private readonly recetario = inject(Recetario);
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  readonly imagen = signal<string | null>(null);
  readonly archivo = signal<File | null>(null);
  readonly ocupado = signal(false);
  readonly fotoFallida = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');

  ngOnChanges(cambios: SimpleChanges): void {
    if (cambios['imagenInicial']) {
      this.imagen.set(this.imagenInicial);
      this.fotoFallida.set(false);
    }
  }

  ngOnDestroy(): void {
    this.ocupacion.emit(false);
  }

  urlImagen(): string {
    return this.api.url(`recetas/${this.idReceta}/imagen`, { v: this.imagen() ?? '' });
  }

  elegir(evento: Event): void {
    if (this.ocupado() || this.bloqueado) return;
    const selector = evento.target as HTMLInputElement;
    const archivo = selector.files?.[0] ?? null;
    this.archivo.set(null);
    this.error.set('');
    this.aviso.set('');
    if (!archivo) return;
    const formatos = ['image/jpeg', 'image/png', 'image/webp'];
    const formatoValido =
      formatos.includes(archivo.type) ||
      (archivo.type === '' && /\.(jpe?g|png|webp)$/i.test(archivo.name));
    if (!formatoValido) {
      this.error.set('Elegí una foto JPG, PNG o WEBP.');
      selector.value = '';
      return;
    }
    if (archivo.size < 1 || archivo.size > 5 * 1024 * 1024) {
      this.error.set('La foto debe tener contenido y pesar como máximo 5 MB.');
      selector.value = '';
      return;
    }
    this.archivo.set(archivo);
  }

  async guardar(): Promise<void> {
    const archivo = this.archivo();
    if (!archivo || this.ocupado() || this.bloqueado) return;
    this.empezar();
    try {
      const respuesta = await this.recetario.subirFoto(this.idReceta, archivo, this.idUsuario);
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.receta.imagen);
      this.aviso.set('Foto guardada correctamente.');
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.terminar();
    }
  }

  async quitar(): Promise<void> {
    if (!this.imagen() || this.ocupado() || this.bloqueado) return;
    if (
      !window.confirm(
        '¿Quitar la foto de esta receta? Los ingredientes y la preparación se conservan.',
      )
    )
      return;
    this.empezar();
    try {
      const respuesta = await this.recetario.quitarFoto(this.idReceta, this.idUsuario);
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.receta.imagen);
      this.aviso.set('Foto quitada correctamente.');
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.terminar();
    }
  }

  private empezar(): void {
    this.ocupado.set(true);
    this.ocupacion.emit(true);
    this.error.set('');
    this.aviso.set('');
  }

  private terminar(): void {
    this.ocupado.set(false);
    if (!this.destruccion.destroyed) this.ocupacion.emit(false);
  }

  private aplicar(imagen: string | null): void {
    this.imagen.set(imagen);
    this.fotoFallida.set(false);
    this.archivo.set(null);
    if (this.selectorArchivo) this.selectorArchivo.nativeElement.value = '';
    this.cambio.emit(imagen);
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (this.destruccion.destroyed) return;
    if (error instanceof ErrorApi && error.estado === 401) {
      this.sesion.limpiar();
      await this.router.navigate(['/ingresar'], {
        queryParams: { aviso: 'sesion' },
      });
    } else {
      // Mantener la foto actual y el archivo elegido para permitir reintentar.
      this.error.set(mensajeError(error));
    }
  }
}
