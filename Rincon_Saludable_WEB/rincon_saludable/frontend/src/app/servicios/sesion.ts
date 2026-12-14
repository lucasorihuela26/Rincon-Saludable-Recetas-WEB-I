import { Injectable, inject, signal } from '@angular/core';
import { PerfilUsuario, RespuestaApi, RespuestaSesion, Usuario } from '../modelos';
import { Api, ErrorApi } from './api';

@Injectable({ providedIn: 'root' })
export class Sesion {
  private readonly api = inject(Api);
  private readonly usuarioActual = signal<Usuario | null>(null);
  readonly usuario = this.usuarioActual.asReadonly();
  private token = '';
  private consulta: Promise<Usuario | null> | null = null;

  // La cookie la administra PHP. No guardamos contraseñas ni sesiones en localStorage.
  actualizar(): Promise<Usuario | null> {
    if (this.consulta) return this.consulta;
    this.consulta = this.consultar().finally(() => {
      this.consulta = null;
    });
    return this.consulta;
  }

  private async consultar(): Promise<Usuario | null> {
    try {
      const respuesta = await this.api.solicitar<RespuestaSesion>('sesion');
      this.usuarioActual.set(respuesta.usuario);
      this.token = respuesta.csrf_token;
      return respuesta.usuario;
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 401) {
        this.limpiar();
        return null;
      }
      throw error;
    }
  }

  async ingresar(email: string, clave: string): Promise<void> {
    const respuesta = await this.api.solicitar<RespuestaSesion>('login', 'POST', {
      email: email.trim(),
      clave,
    });
    this.usuarioActual.set(respuesta.usuario);
    this.token = respuesta.csrf_token;
  }

  async registrar(nombre: string, email: string, clave: string): Promise<void> {
    await this.api.solicitar<RespuestaApi>('usuarios', 'POST', {
      nombre: nombre.trim(),
      email: email.trim(),
      clave,
    });
  }

  async tokenParaCambios(idEsperado: number): Promise<string> {
    const usuario = await this.actualizar();
    if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
    if (usuario.id !== idEsperado) {
      throw new ErrorApi(
        409,
        'La cuenta cambió en otra pestaña. Volvé a Mis recetas antes de guardar cambios.',
      );
    }
    return this.token;
  }

  async salir(): Promise<void> {
    // Renovar el token también contempla cambios de sesión desde otra pestaña.
    if (await this.actualizar()) {
      try {
        await this.api.solicitar<RespuestaApi>('logout', 'POST', undefined, this.token);
      } catch (error) {
        if (!(error instanceof ErrorApi && error.estado === 401)) throw error;
      }
    }
    this.limpiar();
  }

  async tokenParaAdministracion(idEsperado: number): Promise<string> {
    const token = await this.tokenParaCambios(idEsperado);
    if (this.usuario()?.rol !== 'administrador') {
      throw new ErrorApi(403, 'Acceso exclusivo para administradores.');
    }
    return token;
  }

  limpiar(): void {
    this.token = '';
    this.usuarioActual.set(null);
  }

  aplicarPerfil(perfil: PerfilUsuario): void {
    if (this.usuarioActual()?.id !== perfil.id) return;
    this.usuarioActual.set({
      id: perfil.id,
      nombre: perfil.nombre,
      email: perfil.email,
      rol: perfil.rol,
      foto: perfil.foto,
    });
  }

  urlFotoPerfil(): string {
    return this.api.url('perfil/foto', { v: this.usuario()?.foto ?? '' });
  }
}
