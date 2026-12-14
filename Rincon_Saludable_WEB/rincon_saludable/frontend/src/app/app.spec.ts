import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app';
import { Usuario } from './modelos';
import { Sesion } from './servicios/sesion';

describe('Navegación de Rincón Saludable', () => {
  const usuario = signal<Usuario | null>(null);
  const salir = vi.fn<() => Promise<void>>();

  beforeEach(() => {
    usuario.set(null);
    salir.mockReset();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), { provide: Sesion, useValue: { usuario, salir } }],
    });
  });

  it('ofrece ingresar y crear cuenta a quienes no iniciaron sesión', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const enlaces = [...fixture.nativeElement.querySelectorAll('nav a')] as HTMLAnchorElement[];
    expect(enlaces.map((enlace) => enlace.textContent?.trim())).toEqual([
      'Ingresar',
      'Crear cuenta',
    ]);
    expect(fixture.nativeElement.querySelector('nav button')).toBeNull();
  });

  it('conserva la cuenta visible y muestra el error si falla el cierre de sesión', async () => {
    usuario.set({
      id: 1,
      nombre: 'Cuenta de prueba',
      email: 'prueba@example.test',
      rol: 'usuario',
    });
    salir.mockRejectedValue(new Error('No pudimos conectar.'));
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    await fixture.componentInstance.cerrarSesion();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'No pudimos conectar.',
    );
    expect(fixture.nativeElement.querySelector('.cuenta').textContent).toContain(
      'Cuenta de prueba',
    );
    expect(fixture.nativeElement.querySelector('nav button').disabled).toBe(false);
  });

  it('vuelve al formulario después de cerrar la sesión correctamente', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    salir.mockResolvedValue(undefined);
    const fixture = TestBed.createComponent(App);
    await fixture.componentInstance.cerrarSesion();
    expect(salir).toHaveBeenCalledOnce();
    expect(navegar).toHaveBeenCalledWith(['/ingresar'], {
      queryParams: { aviso: 'salida' },
    });
    expect(fixture.componentInstance.error()).toBe('');
  });
});
