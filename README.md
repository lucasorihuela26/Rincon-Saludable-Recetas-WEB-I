# Rincón Saludable

Rincón Saludable es un recetario web donde podés crear recetas con fotos, organizarlas por categorías y compartirlas con otros usuarios. El proyecto se desarrolló para Programación Web I de la Tecnicatura en Programación de Sistemas de UCES.

**Autor:** Lucas Orihuela

## Funciones principales

- Registro, inicio y cierre de sesión.
- Creación, consulta, edición y eliminación de recetas propias.
- Carga, reemplazo y eliminación de fotos.
- Búsqueda de usuarios y gestión de permisos para compartir recetas.
- Edición del perfil personal y de su foto.
- Administración de usuarios, categorías y recetas.

## Tecnologías

- **Frontend:** Angular 22.3.0, TypeScript y CSS.
- **Backend:** PHP con PDO y una API REST.
- **Base de datos:** MySQL o MariaDB.
- **Servidor web:** Apache. Para desarrollo local se puede usar XAMPP.

## Instalación local

Se requiere Apache 2.4 con `mod_rewrite` y `.htaccess` habilitados, PHP 8.1 o posterior con las extensiones `pdo_mysql`, `mbstring` y `fileinfo`, y MySQL 8.0.16 o posterior, o MariaDB con soporte para restricciones `CHECK`.

1. Descargá o cloná el repositorio. Si usás XAMPP en Windows, ubicá la carpeta en `C:\xampp\htdocs\rincon_saludable`.
2. Iniciá Apache y MySQL. Creá una base vacía llamada `rincon_saludable` e importá [`recursos/esquema.sql`](recursos/esquema.sql).
3. Copiá [`config/config.example.php`](config/config.example.php) como `config/config.php`. Completá los datos de conexión con un usuario de MySQL que tenga permisos sobre esa base.
4. Verificá que PHP pueda escribir en `storage/imagenes/`. Para admitir fotos de hasta 5 MB, configurá `upload_max_filesize` en al menos `5M` y `post_max_size` en un valor mayor, como `8M`.
5. Abrí [http://localhost/rincon_saludable/public/](http://localhost/rincon_saludable/public/) y registrá tu cuenta.

El proyecto incluye el frontend compilado en `public/`. Para abrirlo desde Apache alcanza con los requisitos anteriores.

### Crear una cuenta administradora

Después de registrar una cuenta, ejecutá esta consulta en tu base local. Reemplazá el correo de ejemplo por el de la cuenta que registraste.

```sql
UPDATE usuarios
SET rol = 'administrador'
WHERE email = 'tu-correo@example.com';
```

Volvé a iniciar sesión para acceder al panel de administración.

## Desarrollo con Angular

Con Node.js y npm instalados, ejecutá:

```bash
cd frontend
npm ci
npm start
```

Abrí [http://localhost:4200](http://localhost:4200). Apache y MySQL deben seguir en ejecución porque Angular consulta la API PHP.

`npm start` calcula la URL de la API a partir de la carpeta del proyecto. Si Apache usa otro puerto o ubicación, podés indicar la URL completa mediante `RINCON_API_URL`. En CMD de Windows, por ejemplo:

```bat
set "RINCON_API_URL=http://localhost:8080/mi_carpeta/public/api/"
npm start
```

En `config/config.php`, agregá el origen de Angular a `cors_origins`. Para el puerto habitual, usá `http://localhost:4200`.

Para volver a compilar el frontend que sirve Apache, ejecutá `npm run build:apache` desde `frontend/`. El proyecto usa `package-lock.json` para fijar las versiones de las dependencias.

## API REST

Apache dirige las solicitudes de la API a `public/api/index.php` mediante `.htaccess`. La tabla de rutas en `backend/rutas.php` vincula cada método y ruta con su controlador.

| Método y ruta | Operación |
| --- | --- |
| `POST /api/usuarios` | Registrar una cuenta |
| `POST /api/login` | Iniciar sesión |
| `GET /api/recetas` | Listar recetas propias |
| `POST /api/recetas` | Crear una receta |
| `PATCH /api/recetas/{id}` | Editar una receta |
| `DELETE /api/recetas/{id}` | Eliminar una receta |
| `GET /api/recetas/compartidas` | Listar recetas recibidas |
| `PUT /api/recetas/{id}/destinatarios` | Actualizar quién puede ver una receta |
| `GET /api/perfil` | Consultar el perfil propio |

Las rutas desconocidas devuelven `404`. Si la ruta existe pero el método no está habilitado, la API devuelve `405` con el encabezado `Allow`. El detalle de los endpoints está en [`recursos/RUTAS_API.md`](recursos/RUTAS_API.md).

## Sesiones y permisos

El backend guarda las contraseñas como hashes y usa cookies de sesión `HttpOnly`. Las operaciones autenticadas que modifican datos requieren un token CSRF. PHP comprueba los permisos según el rol del usuario y su relación con la receta.

Si cambia la contraseña, el rol o el estado de una cuenta, se incrementa su versión de sesión. En la siguiente solicitud, el servidor compara esa versión y rechaza las sesiones anteriores.

## Pruebas

La [colección de Postman](recursos/Rincon_Saludable.postman_collection.json) cubre sesiones, recetas, permisos, imágenes, perfiles y administración. La validación del proyecto registró **69 solicitudes y 136 comprobaciones aprobadas**.

Para ejecutarla, configurá `baseUrl`, `adminEmail` y `adminClave` con los datos de tu instalación de prueba. Para las solicitudes de carga de imágenes, configurá la raíz del proyecto como carpeta de trabajo de Postman y seleccioná un archivo de prueba local si la imagen original no está disponible.

## Uso de IA

Se usó IA como apoyo para desarrollar formularios y componentes del recetario, generar imágenes de recetas de ejemplo y aplicar correcciones en las rutas REST, la configuración de Angular, las sesiones y el contraste de los formularios.

Se verificaron la compilación con el archivo de dependencias, las pruebas de la API, los permisos, la invalidación de sesiones, las restricciones de la base y el funcionamiento con Apache, PHP y MariaDB.
