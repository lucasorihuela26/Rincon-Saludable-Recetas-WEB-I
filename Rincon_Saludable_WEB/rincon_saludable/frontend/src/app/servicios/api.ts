import { Injectable } from '@angular/core';
import { RespuestaApi } from '../modelos';
import { environment } from '../../environments/environment';

export class ErrorApi extends Error {
  constructor(
    public readonly estado: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'ErrorApi';
  }
}

@Injectable({ providedIn: 'root' })
export class Api {
  // Cada compilacion toma su URL exclusivamente del environment correspondiente.
  private readonly base = environment.apiurl.replace(/\/?$/, '/');

  url(ruta: string, parametros: Record<string, string> = {}): string {
    const query = new URLSearchParams(parametros).toString();
    return this.base + ruta.replace(/^\/+/, '') + (query ? '?' + query : '');
  }

  async solicitar<T extends RespuestaApi>(
    ruta: string,
    metodo = 'GET',
    datos?: object,
    token?: string,
    parametros: Record<string, string> = {},
  ): Promise<T> {
    const headers = new Headers({ Accept: 'application/json' });
    // Para archivos, el navegador agrega el Content-Type y el límite multipart.
    if (datos !== undefined && !(datos instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) headers.set('X-CSRF-Token', token);

    let respuesta: Response;
    try {
      respuesta = await fetch(this.url(ruta, parametros), {
        method: metodo,
        headers,
        credentials: 'include',
        cache: 'no-store',
        body:
          datos instanceof FormData
            ? datos
            : datos === undefined
              ? undefined
              : JSON.stringify(datos),
      });
    } catch {
      throw new ErrorApi(0, 'No pudimos conectar. Intentá nuevamente en unos segundos.');
    }

    let contenido: unknown;
    try {
      contenido = await respuesta.json();
    } catch {
      throw new ErrorApi(respuesta.status, 'No pudimos leer la respuesta. Intentá nuevamente.');
    }
    if (!contenido || typeof contenido !== 'object' || !('ok' in contenido)) {
      throw new ErrorApi(respuesta.status, 'Recibimos una respuesta inesperada.');
    }
    const resultado = contenido as T;
    if (!respuesta.ok || resultado.ok !== true) {
      throw new ErrorApi(
        respuesta.status,
        resultado.mensaje || 'No se pudo completar la operación.',
      );
    }
    return resultado;
  }
}

export function mensajeError(error: unknown): string {
  return error instanceof Error ? error.message : 'No se pudo completar la operación.';
}
