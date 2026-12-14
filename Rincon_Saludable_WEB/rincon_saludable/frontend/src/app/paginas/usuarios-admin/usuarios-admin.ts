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
import { RespuestaApi, Usuario } from '../../modelos';
import { Api, ErrorApi, mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';

interface UsuarioAdmin extends Usuario {
  activo: 0 | 1;
  creado_en: string;
  recetas: number;
}
interface RespuestaUsuarios extends RespuestaApi {
  usuarios: UsuarioAdmin[];
}
interface RespuestaUsuario extends RespuestaApi {
  // PHP no incluye el contador de recetas en la respuesta de una actualización.
  usuario: Omit<UsuarioAdmin, 'recetas'>;
}
interface DatosUsuario {
  nombre: string;
  email: string;
  rol: Usuario['rol'];
  activo: 0 | 1;
  clave: string;
}

@Component({
  selector: 'app-usuarios-admin',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './usuarios-admin.html',
  styleUrl: './usuarios-admin.css',
})
export class UsuariosAdmin implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  private readonly injector = inject(Injector);
  @ViewChild('nombreInput') nombreInput?: ElementRef<HTMLInputElement>;
  readonly administradorId = signal(0);
  readonly usuarios = signal<UsuarioAdmin[]>([]);
  readonly cargando = signal(false);
  readonly lista = signal(false);
  readonly permitido = signal(false);
  readonly procesando = signal<number | null>(null);
  readonly guardando = signal(false);
  readonly editorAbierto = signal(false);
  readonly idEdicion = signal<number | null>(null);
  readonly cuentaPropia = computed(
    () => this.idEdicion() !== null && this.idEdicion() === this.administradorId(),
  );
  readonly ocupado = computed(
    () => this.cargando() || this.procesando() !== null || this.guardando(),
  );
  readonly error = signal('');
  readonly aviso = signal('');
  datos: DatosUsuario = this.vacios();

  constructor() {
    this.destruccion.onDestroy(() => {
      this.datos.clave = '';
    });
  }

  ngOnInit(): void {
    void this.cargar();
  }

  async cargar(): Promise<void> {
    if (this.ocupado() || this.editorAbierto()) return;
    this.cargando.set(true);
    this.lista.set(false);
    this.permitido.set(false);
    this.usuarios.set([]);
    this.error.set('');
    this.aviso.set('');
    try {
      const usuario = await this.sesion.actualizar();
      if (this.destruccion.destroyed) return;
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      if (usuario.rol !== 'administrador')
        throw new ErrorApi(403, 'Acceso exclusivo para administradores.');
      this.administradorId.set(usuario.id);
      this.permitido.set(true);
      const respuesta = await this.api.solicitar<RespuestaUsuarios>('admin/usuarios');
      if (this.destruccion.destroyed) return;
      this.usuarios.set(respuesta.usuarios);
      this.lista.set(true);
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.cargando.set(false);
    }
  }

  nuevo(): void {
    if (!this.puedeAbrirEditor()) return;
    this.datos = this.vacios();
    this.idEdicion.set(null);
    this.abrirEditor();
  }

  editar(usuario: UsuarioAdmin): void {
    if (!this.puedeAbrirEditor()) return;
    this.datos = {
      nombre: usuario.nombre,
      email: usuario.email,
      rol: usuario.rol,
      activo: usuario.activo,
      clave: '',
    };
    this.idEdicion.set(usuario.id);
    this.abrirEditor();
  }

  cancelar(): void {
    if (this.ocupado()) return;
    this.limpiarEditor();
    this.error.set('');
    this.aviso.set('');
  }

  async guardar(formulario: NgForm): Promise<void> {
    if (!this.editorAbierto() || !this.lista() || !this.permitido() || this.ocupado()) return;
    formulario.control.markAllAsTouched();
    this.error.set('');
    this.aviso.set('');
    const id = this.idEdicion();
    const nombre = this.datos.nombre.trim();
    const email = this.datos.email.trim().toLowerCase();
    if (
      formulario.invalid ||
      !nombre ||
      Array.from(nombre).length > 100 ||
      email.length > 190 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      this.error.set('Completá el nombre, un correo válido y los datos del formulario.');
      return;
    }
    const clave = this.datos.clave;
    if (
      (id === null || clave !== '') &&
      (Array.from(clave).length < 8 || new Blob([clave]).size > 72 || clave.includes('\0'))
    ) {
      this.error.set(
        'Usá una contraseña de al menos 8 caracteres. Si es muy larga, acortala e intentá nuevamente.',
      );
      return;
    }
    if (
      !['usuario', 'administrador'].includes(this.datos.rol) ||
      ![0, 1].includes(this.datos.activo)
    ) {
      this.error.set('Seleccioná un rol y un estado válidos.');
      return;
    }
    if (this.cuentaPropia() && (this.datos.rol !== 'administrador' || this.datos.activo !== 1)) {
      this.error.set(
        'Tu propia cuenta debe permanecer activa y conservar el rol de administrador.',
      );
      return;
    }
    const datos: Omit<DatosUsuario, 'clave'> & { clave?: string } = {
      nombre,
      email,
      rol: this.datos.rol,
      activo: this.datos.activo,
    };
    // Una contraseña vacía al editar conserva la contraseña actual.
    if (id === null || clave !== '') datos.clave = clave;
    this.guardando.set(true);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.administradorId());
      if (this.destruccion.destroyed) return;
      const respuesta = await this.api.solicitar<RespuestaUsuario>(
        id === null ? 'admin/usuarios' : `admin/usuarios/${id}`,
        id === null ? 'POST' : 'PATCH',
        datos,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.usuarios.update((usuarios) => {
        const anterior = usuarios.find((usuario) => usuario.id === respuesta.usuario.id);
        return [
          ...usuarios.filter((usuario) => usuario.id !== respuesta.usuario.id),
          { ...respuesta.usuario, recetas: anterior?.recetas ?? 0 },
        ].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      });
      this.limpiarEditor();
      this.aviso.set(
        id === null ? 'Usuario creado correctamente.' : 'Usuario actualizado correctamente.',
      );
      if (id === this.administradorId() && clave !== '') {
        this.sesion.limpiar();
        await this.router.navigate(['/ingresar'], { queryParams: { aviso: 'seguridad' } });
      } else if (id === this.administradorId()) {
        // Actualizar el nombre del encabezado sin hacer depender el guardado de otro GET.
        void this.sesion.actualizar().catch(() => undefined);
      }
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.guardando.set(false);
    }
  }

  private puedeAbrirEditor(): boolean {
    return this.lista() && this.permitido() && !this.ocupado() && !this.editorAbierto();
  }

  private abrirEditor(): void {
    this.error.set('');
    this.aviso.set('');
    this.editorAbierto.set(true);
    afterNextRender(() => this.nombreInput?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  private vacios(): DatosUsuario {
    return { nombre: '', email: '', rol: 'usuario', activo: 1, clave: '' };
  }

  private limpiarEditor(): void {
    this.datos.clave = '';
    this.datos = this.vacios();
    this.editorAbierto.set(false);
    this.idEdicion.set(null);
  }

  async cambiarEstado(usuario: UsuarioAdmin): Promise<void> {
    if (!this.puedeModificar(usuario)) return;
    const activar = usuario.activo === 0;
    if (
      !window.confirm(
        activar
          ? `¿Activar la cuenta de «${usuario.nombre}»? Podrá iniciar sesión nuevamente.`
          : `¿Desactivar la cuenta de «${usuario.nombre}»? No podrá iniciar sesión mientras esté desactivada. Sus recetas se conservan.`,
      )
    )
      return;
    this.iniciarCambio(usuario.id);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.administradorId());
      if (this.destruccion.destroyed) return;
      const respuesta = await this.api.solicitar<RespuestaUsuario>(
        `admin/usuarios/${usuario.id}`,
        'PATCH',
        { activo: activar ? 1 : 0 },
        token,
      );
      if (this.destruccion.destroyed) return;
      this.usuarios.update((usuarios) =>
        usuarios.map((actual) =>
          actual.id === respuesta.usuario.id ? { ...actual, ...respuesta.usuario } : actual,
        ),
      );
      this.aviso.set(
        activar ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.',
      );
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.procesando.set(null);
    }
  }

  async eliminar(usuario: UsuarioAdmin): Promise<void> {
    if (!this.puedeModificar(usuario)) return;
    if (
      !window.confirm(
        `¿Eliminar definitivamente a «${usuario.nombre}» (${usuario.email})? También se eliminarán sus ${usuario.recetas} recetas, sus fotos y los permisos de recetas compartidas asociados a esta cuenta. Esta acción no se puede deshacer.`,
      )
    )
      return;
    this.iniciarCambio(usuario.id);
    try {
      const token = await this.sesion.tokenParaAdministracion(this.administradorId());
      if (this.destruccion.destroyed) return;
      await this.api.solicitar<RespuestaApi>(
        `admin/usuarios/${usuario.id}`,
        'DELETE',
        undefined,
        token,
      );
      if (this.destruccion.destroyed) return;
      this.usuarios.update((usuarios) => usuarios.filter((actual) => actual.id !== usuario.id));
      this.aviso.set('Usuario eliminado correctamente.');
    } catch (error) {
      if (!this.destruccion.destroyed) await this.mostrarError(error);
    } finally {
      this.procesando.set(null);
    }
  }

  private puedeModificar(usuario: UsuarioAdmin): boolean {
    return (
      this.lista() &&
      this.permitido() &&
      !this.ocupado() &&
      !this.editorAbierto() &&
      usuario.id !== this.administradorId()
    );
  }

  private iniciarCambio(id: number): void {
    this.procesando.set(id);
    this.error.set('');
    this.aviso.set('');
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (error instanceof ErrorApi && (error.estado === 401 || error.estado === 403)) {
      this.permitido.set(false);
      this.lista.set(false);
      this.usuarios.set([]);
      this.limpiarEditor();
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
