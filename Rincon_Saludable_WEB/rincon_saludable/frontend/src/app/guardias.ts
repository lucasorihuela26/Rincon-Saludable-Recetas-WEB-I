import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sesion } from './servicios/sesion';

// Las guardias ordenan la navegación. Los permisos reales se comprueban en PHP.
export const requiereSesion: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  try {
    return (await sesion.actualizar())
      ? true
      : router.createUrlTree(['/ingresar'], {
          queryParams: { aviso: 'sesion' },
        });
  } catch {
    return router.createUrlTree(['/ingresar'], {
      queryParams: { aviso: 'conexion' },
    });
  }
};

export const soloVisitantes: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  try {
    return (await sesion.actualizar()) ? router.createUrlTree(['/recetas']) : true;
  } catch {
    // Si no hay conexión, el formulario permite reintentar y muestra el error.
    return true;
  }
};

export const requiereAdministrador: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  try {
    const usuario = await sesion.actualizar();
    if (!usuario)
      return router.createUrlTree(['/ingresar'], {
        queryParams: { aviso: 'sesion' },
      });
    return usuario.rol === 'administrador' ? true : router.createUrlTree(['/recetas']);
  } catch {
    return router.createUrlTree(['/ingresar'], {
      queryParams: { aviso: 'conexion' },
    });
  }
};
