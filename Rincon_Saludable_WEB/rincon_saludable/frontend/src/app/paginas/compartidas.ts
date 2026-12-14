import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Receta, RespuestaApi, RespuestaDetalleReceta } from '../modelos';
import { Api, ErrorApi, mensajeError } from '../servicios/api';
import { Sesion } from '../servicios/sesion';

interface Destinatario {
  id: number;
  nombre: string;
  email: string;
  activo?: number;
}
interface RespuestaUsuarios extends RespuestaApi {
  usuarios: Destinatario[];
}
interface Recibida extends Receta {
  autor: string;
}
interface RespuestaRecibidas extends RespuestaApi {
  recetas: Recibida[];
}

@Component({
  selector: 'app-compartidas',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="contenedor pantalla" aria-labelledby="titulo-compartidas">
      <a class="volver" routerLink="/recetas">← Volver a mis recetas</a>
      <p class="etiqueta">EL GUSTO DE COMPARTIR</p>
      <h1 id="titulo-compartidas">
        {{ recibidas ? 'Compartidas conmigo' : 'Compartir receta' }}
      </h1>
      @if (error()) {
        <p class="mensaje error" role="alert">{{ error() }}</p>
      }
      @if (aviso()) {
        <p class="mensaje informacion" role="status">{{ aviso() }}</p>
      }
      @if (cargando()) {
        <p role="status">Cargando…</p>
      } @else if (!lista()) {
        <button class="boton secundario" type="button" (click)="cargar()">Reintentar</button>
      } @else if (recibidas) {
        <p class="descripcion">Las recetas que otras personas eligieron compartir con vos.</p>
        <button class="boton secundario" type="button" (click)="cargar()">Actualizar</button>
        <div class="grilla">
          @for (receta of recetas(); track receta.id) {
            <article class="tarjeta receta">
              @if (receta.imagen && !fotosFallidas().includes(receta.id)) {
                <img
                  [src]="foto(receta)"
                  [alt]="receta.titulo"
                  loading="lazy"
                  (error)="ocultarFoto(receta.id)"
                />
              }
              <h2>{{ receta.titulo }}</h2>
              <p>Compartida por {{ receta.autor }}</p>
              <p>{{ receta.categoria || 'Sin categoría' }} · {{ receta.minutos }} min</p>
              <details>
                <summary>Ver receta</summary>
                <h3>Ingredientes</h3>
                <p class="texto">{{ receta.ingredientes }}</p>
                <h3>Preparación</h3>
                <p class="texto">{{ receta.preparacion }}</p>
              </details>
            </article>
          } @empty {
            <p>Todavía no te compartieron recetas.</p>
          }
        </div>
      } @else {
        <div class="tarjeta panel">
          <h2>{{ titulo() }}</h2>
          <p>Elegí quiénes pueden consultar esta receta y su foto.</p>
          <form (ngSubmit)="buscar()" novalidate>
            <fieldset [disabled]="buscando() || guardando()">
              <label for="buscar-personas">Buscar por nombre o correo</label>
              <input
                id="buscar-personas"
                name="busqueda"
                [(ngModel)]="busqueda"
                maxlength="100"
                placeholder="Por ejemplo: Ana"
              />
              <button class="boton secundario buscar" type="submit">
                {{ buscando() ? 'Buscando…' : 'Buscar usuarios' }}
              </button>
            </fieldset>
          </form>
          @if (busquedaHecha()) {
            <ul>
              @for (persona of resultados(); track persona.id) {
                <li>
                  <span
                    >{{ persona.nombre }}<small>{{ persona.email }}</small></span
                  >
                  <button
                    type="button"
                    class="boton secundario compacto"
                    (click)="agregar(persona)"
                    [disabled]="guardando() || elegida(persona.id)"
                  >
                    {{ elegida(persona.id) ? 'Agregado' : 'Agregar' }}
                  </button>
                </li>
              } @empty {
                <li>No encontramos usuarios con esa búsqueda.</li>
              }
            </ul>
          }
          <h3>Destinatarios seleccionados ({{ seleccion().length }})</h3>
          <ul>
            @for (persona of seleccion(); track persona.id) {
              <li>
                <span
                  >{{ persona.nombre }}<small>{{ persona.email }}</small>
                  @if (persona.activo === 0) {
                    <small>Cuenta inactiva: quitá este destinatario antes de guardar.</small>
                  }
                </span>
                <button
                  type="button"
                  class="boton peligro compacto"
                  (click)="quitar(persona.id)"
                  [disabled]="guardando()"
                >
                  Quitar
                </button>
              </li>
            } @empty {
              <li>No hay destinatarios seleccionados.</li>
            }
          </ul>
          <p>Para dejar de compartir, quitá todos los destinatarios y guardá.</p>
          <button
            class="boton"
            type="button"
            (click)="guardar()"
            [disabled]="guardando() || buscando()"
          >
            {{ guardando() ? 'Guardando…' : 'Guardar destinatarios' }}
          </button>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .pantalla {
        padding-block: 35px 60px;
      }
      .volver {
        display: inline-block;
        margin-bottom: 26px;
        font-size: 13px;
        text-decoration: none;
      }
      h1 {
        font:
          500 40px Georgia,
          serif;
        color: var(--verde);
        margin: 12px 0 26px;
      }
      h2 {
        color: var(--verde);
        overflow-wrap: anywhere;
      }
      .panel {
        padding: 28px;
        max-width: 780px;
      }
      .buscar {
        margin-top: 14px;
      }
      ul {
        list-style: none;
        padding: 0;
      }
      li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 14px 0;
        border-bottom: 1px solid var(--borde);
      }
      li span {
        min-width: 0;
        overflow-wrap: anywhere;
      }
      small {
        display: block;
        color: var(--suave);
        margin-top: 5px;
      }
      .grilla {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 24px;
        margin-top: 26px;
      }
      .receta {
        padding: 22px;
        overflow-wrap: anywhere;
      }
      .receta img {
        width: 100%;
        height: 190px;
        object-fit: cover;
        border-radius: 10px;
      }
      .receta p,
      .panel p,
      .descripcion {
        font-size: 14px;
        line-height: 1.6;
        color: var(--suave);
      }
      .texto {
        white-space: pre-wrap;
      }
      summary {
        cursor: pointer;
        color: var(--verde);
        font-weight: 700;
      }
      @media (max-width: 900px) {
        .grilla {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }
      @media (max-width: 600px) {
        .grilla {
          grid-template-columns: 1fr;
        }
        .panel {
          padding: 20px;
        }
        h1 {
          font-size: 33px;
        }
        li {
          align-items: flex-start;
        }
      }
    `,
  ],
})
export class Compartidas implements OnInit {
  private readonly api = inject(Api);
  private readonly sesion = inject(Sesion);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destruccion = inject(DestroyRef);
  readonly recibidas = this.ruta.snapshot.data['recibidas'] === true;
  readonly cargando = signal(false);
  readonly lista = signal(false);
  readonly buscando = signal(false);
  readonly guardando = signal(false);
  readonly busquedaHecha = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly titulo = signal('');
  readonly resultados = signal<Destinatario[]>([]);
  readonly seleccion = signal<Destinatario[]>([]);
  readonly recetas = signal<Recibida[]>([]);
  readonly fotosFallidas = signal<number[]>([]);
  busqueda = '';
  private id = 0;
  private propietario = 0;
  private version = 0;

  ngOnInit(): void {
    this.ruta.paramMap.pipe(takeUntilDestroyed(this.destruccion)).subscribe(() => {
      void this.cargar();
    });
  }

  async cargar(): Promise<void> {
    const version = ++this.version;
    const parametro = this.ruta.snapshot.paramMap.get('id') ?? '';
    this.cargando.set(true);
    this.lista.set(false);
    this.error.set('');
    this.aviso.set('');
    this.resultados.set([]);
    this.seleccion.set([]);
    this.recetas.set([]);
    this.busquedaHecha.set(false);
    try {
      const usuario = await this.sesion.actualizar();
      if (!usuario) throw new ErrorApi(401, 'Debes iniciar sesion.');
      if (this.recibidas) {
        const respuesta = await this.api.solicitar<RespuestaRecibidas>('recetas/compartidas');
        if (!this.vigente(version)) return;
        this.recetas.set(respuesta.recetas);
        this.fotosFallidas.set([]);
      } else {
        const id = Number(parametro);
        if (!/^[1-9]\d*$/.test(parametro) || !Number.isSafeInteger(id) || id > 4294967295) {
          throw new Error('La receta indicada no es válida.');
        }
        const [detalle, destinatarios] = await Promise.all([
          this.api.solicitar<RespuestaDetalleReceta>(`recetas/${id}`, 'GET', undefined, undefined),
          this.api.solicitar<RespuestaUsuarios>(
            `recetas/${id}/destinatarios`,
            'GET',
            undefined,
            undefined,
          ),
        ]);
        if (!this.vigente(version)) return;
        this.id = id;
        this.propietario = usuario.id;
        this.titulo.set(detalle.receta.titulo);
        this.seleccion.set(destinatarios.usuarios);
      }
      this.lista.set(true);
    } catch (error) {
      if (this.vigente(version)) await this.mostrarError(error);
    } finally {
      if (this.vigente(version)) this.cargando.set(false);
    }
  }

  async buscar(): Promise<void> {
    if (this.buscando() || this.guardando() || !this.lista()) return;
    const texto = this.busqueda.trim();
    this.error.set('');
    if (texto.length < 2 || texto.length > 100) {
      this.error.set('Escribí entre 2 y 100 caracteres para buscar.');
      return;
    }
    const version = this.version;
    this.buscando.set(true);
    this.busquedaHecha.set(false);
    try {
      const respuesta = await this.api.solicitar<RespuestaUsuarios>(
        'usuarios',
        'GET',
        undefined,
        undefined,
        { buscar: texto },
      );
      if (!this.vigente(version)) return;
      this.resultados.set(respuesta.usuarios);
      this.busquedaHecha.set(true);
    } catch (error) {
      if (this.vigente(version)) await this.mostrarError(error);
    } finally {
      this.buscando.set(false);
    }
  }

  elegida(id: number): boolean {
    return this.seleccion().some((persona) => persona.id === id);
  }

  agregar(persona: Destinatario): void {
    if (this.guardando() || this.elegida(persona.id)) return;
    if (this.seleccion().length >= 100) {
      this.error.set('Podés seleccionar hasta 100 destinatarios.');
      return;
    }
    this.seleccion.update((personas) => [...personas, persona]);
    this.aviso.set('');
  }

  quitar(id: number): void {
    if (this.guardando()) return;
    this.seleccion.update((personas) => personas.filter((persona) => persona.id !== id));
    this.aviso.set('');
  }

  async guardar(): Promise<void> {
    if (!this.lista() || this.guardando() || this.buscando()) return;
    this.error.set('');
    this.aviso.set('');
    if (this.seleccion().some((persona) => persona.activo === 0)) {
      this.error.set('Quitá los destinatarios inactivos antes de guardar.');
      return;
    }
    const version = this.version;
    const id = this.id;
    const usuarios = this.seleccion().map((persona) => persona.id);
    this.guardando.set(true);
    try {
      const token = await this.sesion.tokenParaCambios(this.propietario);
      await this.api.solicitar<RespuestaApi>(
        `recetas/${id}/destinatarios`,
        'PUT',
        { usuarios },
        token,
      );
      // El guardado ya quedó confirmado: no depende de una lectura posterior.
      if (this.vigente(version)) {
        this.aviso.set(
          usuarios.length
            ? 'Destinatarios guardados correctamente.'
            : 'La receta dejó de compartirse.',
        );
      }
    } catch (error) {
      if (this.vigente(version)) await this.mostrarError(error);
    } finally {
      this.guardando.set(false);
    }
  }

  foto(receta: Recibida): string {
    return this.api.url(`recetas/${receta.id}/imagen`, { v: receta.imagen ?? '' });
  }

  ocultarFoto(id: number): void {
    this.fotosFallidas.update((ids) => [...ids, id]);
  }

  private vigente(version: number): boolean {
    return !this.destruccion.destroyed && version === this.version;
  }

  private async mostrarError(error: unknown): Promise<void> {
    if (error instanceof ErrorApi && error.estado === 401) {
      this.sesion.limpiar();
      await this.router.navigate(['/ingresar'], {
        queryParams: { aviso: 'sesion' },
      });
    } else {
      this.error.set(mensajeError(error));
    }
  }
}
