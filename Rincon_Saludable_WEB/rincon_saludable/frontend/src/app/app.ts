import { Component, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { mensajeError } from './servicios/api';
import { Sesion } from './servicios/sesion';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  readonly saliendo = signal(false);
  readonly error = signal('');
  readonly avatarFallido = signal<string | null>(null);

  constructor() {
    inject(Title).setTitle('Rincón Saludable · Recetas para compartir');
  }

  irAlContenido(evento: Event): void {
    evento.preventDefault();
    document.getElementById('contenido')?.focus();
  }

  async cerrarSesion(): Promise<void> {
    if (this.saliendo()) return;
    this.saliendo.set(true);
    this.error.set('');
    try {
      await this.sesion.salir();
      await this.router.navigate(['/ingresar'], {
        queryParams: { aviso: 'salida' },
      });
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.saliendo.set(false);
    }
  }
}
