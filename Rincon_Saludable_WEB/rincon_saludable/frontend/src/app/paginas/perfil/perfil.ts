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
import { PerfilUsuario, RespuestaPerfil } from '../../modelos';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';

@Component({
  selector: 'app-mi-perfil',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class MiPerfil implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  private idUsuario = 0;
  @ViewChild('selectorFoto') selectorFoto?: ElementRef<HTMLInputElement>;
  readonly perfil = signal<PerfilUsuario | null>(null);
  readonly cargando = signal(false);
  readonly accion = signal<'datos' | 'subir' | 'quitar' | null>(null);
  readonly ocupado = computed(() => this.cargando() || this.accion() !== null);
  readonly archivo = signal<File | null>(null);
  readonly fotoFallida = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  datos = { nombre: '', email: '', descripcion: '' };

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.ocupado()) return;
    this.cargando.set(true);
    this.error.set('');
    this.aviso.set('');
    try {
      const usuario = await this.sesion.actualizar();
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      if (this.destruccion.destroyed) return;
      this.idUsuario = usuario.id;
      const respuesta = await this.api.solicitar<RespuestaPerfil>('perfil');
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.perfil);
      this.datos = this.datosDelPerfil(respuesta.perfil);
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.cargando.set(false);
    }
  }

  async guardar(formulario: NgForm): Promise<void> {
    if (!this.perfil() || this.ocupado()) return;
    formulario.control.markAllAsTouched();
    this.error.set('');
    this.aviso.set('');
    const datos = {
      nombre: this.datos.nombre.trim(),
      email: this.datos.email.trim().toLowerCase(),
      descripcion: this.datos.descripcion.trim(),
    };
    if (
      formulario.invalid ||
      !datos.nombre ||
      Array.from(datos.nombre).length > 100 ||
      datos.email.length > 190 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email) ||
      Array.from(datos.descripcion).length > 500
    ) {
      this.error.set(
        'Completá un nombre, un correo válido y una descripción de hasta 500 caracteres.',
      );
      return;
    }
    this.accion.set('datos');
    try {
      const token = await this.sesion.tokenParaCambios(this.idUsuario);
      if (this.destruccion.destroyed) return;
      const respuesta = await this.api.solicitar<RespuestaPerfil>('perfil', 'PATCH', datos, token);
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.perfil);
      this.datos = this.datosDelPerfil(respuesta.perfil);
      this.aviso.set('Tu perfil se guardó correctamente.');
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.accion.set(null);
    }
  }

  restablecer(formulario: NgForm): void {
    const perfil = this.perfil();
    if (!perfil || this.ocupado()) return;
    this.datos = this.datosDelPerfil(perfil);
    formulario.resetForm(this.datos);
    this.error.set('');
    this.aviso.set('');
  }

  elegirFoto(evento: Event): void {
    if (this.ocupado()) return;
    const selector = evento.target as HTMLInputElement;
    const archivo = selector.files?.[0] ?? null;
    this.archivo.set(null);
    this.error.set('');
    this.aviso.set('');
    if (!archivo) return;
    const formatos = ['image/jpeg', 'image/png', 'image/webp'];
    if (
      !formatos.includes(archivo.type) &&
      !(archivo.type === '' && /\.(jpe?g|png|webp)$/i.test(archivo.name))
    ) {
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

  async subirFoto(): Promise<void> {
    const archivo = this.archivo();
    if (!archivo || !this.perfil() || this.ocupado()) return;
    this.accion.set('subir');
    this.error.set('');
    this.aviso.set('');
    try {
      const token = await this.sesion.tokenParaCambios(this.idUsuario);
      if (this.destruccion.destroyed) return;
      const datos = new FormData();
      datos.set('imagen', archivo);
      const respuesta = await this.api.solicitar<RespuestaPerfil>(
        'perfil/foto',
        'POST',
        datos,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.perfil);
      this.limpiarArchivo();
      this.aviso.set('Tu foto de perfil se guardó correctamente.');
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.accion.set(null);
    }
  }

  async quitarFoto(): Promise<void> {
    if (!this.perfil()?.foto || this.ocupado()) return;
    if (!window.confirm('¿Quitar tu foto de perfil? Tus datos personales se conservan.')) return;
    this.accion.set('quitar');
    this.error.set('');
    this.aviso.set('');
    try {
      const token = await this.sesion.tokenParaCambios(this.idUsuario);
      if (this.destruccion.destroyed) return;
      const respuesta = await this.api.solicitar<RespuestaPerfil>(
        'perfil/foto',
        'DELETE',
        undefined,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.aplicar(respuesta.perfil);
      this.limpiarArchivo();
      this.aviso.set('Tu foto de perfil se quitó correctamente.');
    } catch (error) {
      await this.mostrarError(error);
    } finally {
      this.accion.set(null);
    }
  }

  urlFoto(): string {
    return this.api.url('perfil/foto', { v: this.perfil()?.foto ?? '' });
  }

  private aplicar(perfil: PerfilUsuario): void {
    this.perfil.set(perfil);
    this.fotoFallida.set(false);
    this.sesion.aplicarPerfil(perfil);
  }

  private datosDelPerfil(perfil: PerfilUsuario) {
    return {
      nombre: perfil.nombre,
      email: perfil.email,
      descripcion: perfil.descripcion,
    };
  }

  private limpiarArchivo(): void {
    this.archivo.set(null);
    if (this.selectorFoto) this.selectorFoto.nativeElement.value = '';
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (this.destruccion.destroyed) return;
    if (error instanceof ErrorApi && error.estado === 401) {
      this.perfil.set(null);
      this.limpiarArchivo();
      this.sesion.limpiar();
      await this.router.navigate(['/ingresar'], {
        queryParams: { aviso: 'sesion' },
      });
      return;
    }
    this.error.set(mensajeError(error));
  }
}
