import { Component, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeError } from '../../servicios/api';
import { Sesion } from '../../servicios/sesion';

@Component({
  selector: 'app-acceso',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './acceso.html',
  styleUrl: './acceso.css',
})
export class Acceso {
  private readonly sesion = inject(Sesion);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  readonly registro = this.ruta.snapshot.data['registro'] === true;
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly aviso = this.leerAviso();
  nombre = '';
  email = '';
  clave = '';
  confirmacion = '';

  private leerAviso(): string {
    switch (this.ruta.snapshot.queryParamMap.get('aviso')) {
      case 'registro':
        return 'Tu cuenta fue creada. Ya podés iniciar sesión.';
      case 'salida':
        return 'Cerraste sesión correctamente.';
      case 'seguridad':
        return 'Tu contraseña cambió. Volvé a iniciar sesión.';
      case 'sesion':
        return 'Iniciá sesión para ver tus recetas.';
      case 'conexion':
        return 'No pudimos comprobar tu sesión. Intentá ingresar nuevamente.';
      default:
        return '';
    }
  }

  async enviar(formulario: NgForm): Promise<void> {
    if (this.ocupado()) return;
    this.error.set('');
    formulario.control.markAllAsTouched();
    if (formulario.invalid || (this.registro && !this.nombre.trim())) {
      this.error.set('Revisá los campos y completá los datos indicados.');
      return;
    }
    if (this.registro && this.clave !== this.confirmacion) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.ocupado.set(true);
    try {
      if (this.registro) {
        await this.sesion.registrar(this.nombre, this.email, this.clave);
        this.clave = '';
        this.confirmacion = '';
        await this.router.navigate(['/ingresar'], {
          queryParams: { aviso: 'registro' },
        });
      } else {
        await this.sesion.ingresar(this.email, this.clave);
        this.clave = '';
        await this.router.navigate(['/recetas']);
      }
    } catch (error) {
      this.error.set(mensajeError(error));
    } finally {
      this.ocupado.set(false);
    }
  }
}
