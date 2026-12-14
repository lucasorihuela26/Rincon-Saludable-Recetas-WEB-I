import { Injectable, computed, inject, signal } from '@angular/core';
import {
  DatosReceta,
  RespuestaCambioReceta,
  RespuestaCategorias,
  RespuestaDetalleReceta,
  RespuestaImagenReceta,
} from '../modelos';
import { Api } from './api';
import { Sesion } from './sesion';

@Injectable({ providedIn: 'root' })
export class Recetario {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly avisoActual = signal<{
    texto: string;
    idUsuario: number;
  } | null>(null);
  readonly aviso = computed(() => {
    const aviso = this.avisoActual();
    return aviso?.idUsuario === this.sesion.usuario()?.id ? (aviso?.texto ?? '') : '';
  });

  mostrarAviso(texto: string, idUsuario: number): void {
    this.avisoActual.set({ texto, idUsuario });
  }

  limpiarAviso(): void {
    this.avisoActual.set(null);
  }

  categorias(): Promise<RespuestaCategorias> {
    return this.api.solicitar<RespuestaCategorias>('categorias');
  }

  detalle(id: number): Promise<RespuestaDetalleReceta> {
    return this.api.solicitar<RespuestaDetalleReceta>(`recetas/${id}`, 'GET', undefined, undefined);
  }

  async guardar(
    datos: DatosReceta,
    id: number | null,
    idUsuario: number,
  ): Promise<RespuestaCambioReceta> {
    const token = await this.sesion.tokenParaCambios(idUsuario);
    // El autor y la foto no se envían: PHP mantiene la propiedad y la imagen actual.
    return this.api.solicitar<RespuestaCambioReceta>(
      id === null ? 'recetas' : `recetas/${id}`,
      id === null ? 'POST' : 'PATCH',
      datos,
      token,
    );
  }

  async eliminar(id: number, idUsuario: number): Promise<RespuestaCambioReceta> {
    const token = await this.sesion.tokenParaCambios(idUsuario);
    return this.api.solicitar<RespuestaCambioReceta>(`recetas/${id}`, 'DELETE', undefined, token);
  }

  async subirFoto(id: number, archivo: File, idUsuario: number): Promise<RespuestaImagenReceta> {
    const token = await this.sesion.tokenParaCambios(idUsuario);
    const datos = new FormData();
    datos.append('imagen', archivo, archivo.name);
    return this.api.solicitar<RespuestaImagenReceta>(`recetas/${id}/imagen`, 'POST', datos, token);
  }

  async quitarFoto(id: number, idUsuario: number): Promise<RespuestaImagenReceta> {
    const token = await this.sesion.tokenParaCambios(idUsuario);
    return this.api.solicitar<RespuestaImagenReceta>(
      `recetas/${id}/imagen`,
      'DELETE',
      undefined,
      token,
    );
  }
}
