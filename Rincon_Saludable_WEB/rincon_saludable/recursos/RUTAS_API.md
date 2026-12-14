# Tabla de rutas REST

Base: la URL de `public/api/`. Los ids pertenecen a la ruta.

| Método | Ruta | Función de backend |
| --- | --- | --- |
| GET | `/` | `estadoHttp` |
| GET | `/estado` | `estadoHttp` |
| POST | `/login` | `loginHttp` |
| POST | `/logout` | `logoutHttp` |
| GET | `/sesion` | `sesionHttp` |
| POST | `/usuarios` | `registrarHttp` |
| GET | `/usuarios` | `usuariosHttp` |
| GET | `/categorias` | `categoriasHttp` |
| GET | `/recetas` | `recetasHttp` |
| POST | `/recetas` | `crearRecetaHttp` |
| GET | `/recetas/compartidas` | `recibidasHttp` |
| GET | `/recetas/{id}` | `recetaHttp` |
| PATCH | `/recetas/{id}` | `editarRecetaHttp` |
| DELETE | `/recetas/{id}` | `borrarRecetaHttp` |
| GET | `/recetas/{id}/destinatarios` | `destinatariosHttp` |
| PUT | `/recetas/{id}/destinatarios` | `guardarDestinatariosHttp` |
| GET | `/recetas/{id}/imagen` | `imagenHttp` |
| POST | `/recetas/{id}/imagen` | `subirImagenHttp` |
| DELETE | `/recetas/{id}/imagen` | `quitarImagenHttp` |
| GET | `/perfil` | `perfilHttp` |
| PATCH | `/perfil` | `editarPerfilHttp` |
| GET | `/perfil/foto` | `fotoPerfilHttp` |
| POST | `/perfil/foto` | `subirFotoPerfilHttp` |
| DELETE | `/perfil/foto` | `quitarFotoPerfilHttp` |
| GET | `/admin/categorias` | `categoriasAdminHttp` |
| POST | `/admin/categorias` | `crearCategoriaAdminHttp` |
| GET | `/admin/categorias/{id}` | `categoriaAdminHttp` |
| PATCH | `/admin/categorias/{id}` | `editarCategoriaAdminHttp` |
| DELETE | `/admin/categorias/{id}` | `borrarCategoriaAdminHttp` |
| GET | `/admin/usuarios` | `usuariosAdminHttp` |
| POST | `/admin/usuarios` | `crearUsuarioAdminHttp` |
| GET | `/admin/usuarios/{id}` | `usuarioAdminHttp` |
| PATCH | `/admin/usuarios/{id}` | `editarUsuarioAdminHttp` |
| DELETE | `/admin/usuarios/{id}` | `borrarUsuarioAdminHttp` |
| GET | `/admin/recetas` | `recetasAdminHttp` |
| POST | `/admin/recetas` | `crearRecetaAdminHttp` |
| GET | `/admin/recetas/{id}` | `recetaAdminHttp` |
| PATCH | `/admin/recetas/{id}` | `editarRecetaAdminHttp` |
| DELETE | `/admin/recetas/{id}` | `borrarRecetaAdminHttp` |

404 para rutas desconocidas; 405 con Allow para métodos no admitidos. OPTIONS devuelve 204 para rutas conocidas. Las escrituras autenticadas requieren X-CSRF-Token.
