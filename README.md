# Rincón Saludable

Recetario web para crear recetas con fotos, organizarlas por categorías y compartirlas con otros usuarios. Proyecto de Programación Web I, Tecnicatura en Programación de Sistemas, UCES.

**Autor:** Lucas Orihuela

## Funcionalidades

- Registro, inicio de sesión y edición del perfil.
- Creación, consulta, edición y eliminación de recetas propias.
- Carga de fotos y búsqueda de usuarios para compartir recetas.
- Panel de administración de usuarios, categorías y recetas.

## Tecnologías

Angular 22.3.0 y TypeScript para la interfaz, PHP con PDO para la API REST y MySQL o MariaDB para la base de datos. El entorno local usa Apache y puede ejecutarse con XAMPP.

## Instalación local

Se requiere Apache 2.4 con `mod_rewrite` y `.htaccess` habilitados, PHP 8.1 o posterior con `pdo_mysql`, `mbstring` y `fileinfo`, y MySQL 8.0.16 o posterior, o MariaDB con soporte para restricciones `CHECK`.

1. Descargá el repositorio. En XAMPP para Windows, podés ubicarlo en `C:\xampp\htdocs\rincon_saludable`.
2. Iniciá Apache y MySQL. Creá una base vacía llamada `rincon_saludable` e importá [`recursos/esquema.sql`](recursos/esquema.sql).
3. Copiá [`config/config.example.php`](config/config.example.php) como `config/config.php` y completá los datos de conexión de tu instalación.
4. Si vas a subir fotos, verificá que PHP tenga permiso de escritura en `storage/imagenes/`. Para admitir archivos de hasta 5 MB, configurá `upload_max_filesize` en `5M` y `post_max_size` en un valor mayor, como `8M`.
5. Abrí [http://localhost/rincon_saludable/public/](http://localhost/rincon_saludable/public/) y registrá una cuenta.

### Habilitar la administración

Después de registrar tu cuenta, ejecutá esta consulta en tu base local. Reemplazá el correo de ejemplo por el que usaste para registrarte y volvé a iniciar sesión.

```sql
UPDATE usuarios
SET rol = 'administrador'
WHERE email = 'tu-correo@example.com';
```

## Desarrollo con Angular

Con Node.js y npm instalados, ejecutá desde `frontend/`:

```bash
npm ci
npm start
```

Abrí [http://localhost:4200](http://localhost:4200). Apache y MySQL deben seguir activos. Agregá `http://localhost:4200` a `cors_origins` en tu `config.php` local. Si Apache usa otra URL, podés configurarla con la variable `RINCON_API_URL`.

Para regenerar el frontend que sirve Apache, ejecutá `npm run build:apache` desde `frontend/`.

## API y pruebas

La API usa rutas como `POST /api/login`, `GET /api/recetas` y `PATCH /api/recetas/{id}`. PHP verifica el rol y los permisos sobre cada receta. Las operaciones autenticadas que modifican datos requieren un token CSRF. Si cambia la contraseña, el estado o el rol de una cuenta, se invalidan sus sesiones anteriores.

Consultá el [listado de rutas](recursos/RUTAS_API.md) y la [colección de Postman](recursos/Rincon_Saludable.postman_collection.json). La validación del proyecto registró 69 solicitudes y 136 comprobaciones aprobadas. Para ejecutar la colección en tu instalación, completá `baseUrl`, `adminEmail` y `adminClave` con una cuenta de prueba. Para las cargas de imágenes, configurá la raíz del proyecto como carpeta de trabajo de Postman.

## Uso de IA

Se usó IA como apoyo para desarrollar formularios y componentes, generar imágenes de recetas de ejemplo y corregir las rutas REST, la configuración de Angular, la invalidación de sesiones y el contraste de los formularios. Se verificaron la compilación, las pruebas de la API, los permisos, las restricciones de la base y la instalación local.
