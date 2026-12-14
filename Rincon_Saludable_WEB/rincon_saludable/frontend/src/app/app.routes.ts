import { Routes } from '@angular/router';
import { requiereSesion, soloVisitantes, requiereAdministrador } from './guardias';
import { Acceso } from './paginas/acceso/acceso';
import { MisRecetas } from './paginas/recetas/recetas';
import { FormularioReceta } from './paginas/formulario-receta/formulario-receta';
import { Compartidas } from './paginas/compartidas';
import { CategoriasAdmin } from './paginas/categorias-admin/categorias-admin';
import { UsuariosAdmin } from './paginas/usuarios-admin/usuarios-admin';
import { RecetasAdmin } from './paginas/recetas-admin/recetas-admin';
import { MiPerfil } from './paginas/perfil/perfil';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'recetas' },
  { path: 'ingresar', component: Acceso, canActivate: [soloVisitantes] },
  {
    path: 'registro',
    component: Acceso,
    canActivate: [soloVisitantes],
    data: { registro: true },
  },
  {
    path: 'recetas/nueva',
    component: FormularioReceta,
    canActivate: [requiereSesion],
  },
  {
    path: 'recetas/:id/editar',
    component: FormularioReceta,
    canActivate: [requiereSesion],
  },
  {
    path: 'recetas/:id/compartir',
    component: Compartidas,
    canActivate: [requiereSesion],
  },
  {
    path: 'recibidas',
    component: Compartidas,
    canActivate: [requiereSesion],
    data: { recibidas: true },
  },
  { path: 'admin', pathMatch: 'full', redirectTo: 'admin/categorias' },
  { path: 'perfil', component: MiPerfil, canActivate: [requiereSesion] },
  {
    path: 'admin/categorias',
    component: CategoriasAdmin,
    canActivate: [requiereAdministrador],
  },
  {
    path: 'admin/usuarios',
    component: UsuariosAdmin,
    canActivate: [requiereAdministrador],
  },
  {
    path: 'admin/recetas',
    component: RecetasAdmin,
    canActivate: [requiereAdministrador],
  },
  { path: 'recetas', component: MisRecetas, canActivate: [requiereSesion] },
  { path: '**', redirectTo: 'recetas' },
];
