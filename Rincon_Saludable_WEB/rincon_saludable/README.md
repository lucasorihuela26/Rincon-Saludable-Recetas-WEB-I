# Rincón Saludable

**Autor:** Orihuela, Lucas  
**Materia:** Programación Web I  
**Carrera:** Tecnicatura en Programación de Sistemas — UCES  
**Fecha de presentación:** 09/12/2026

## Presentación

Recetario con registro, inicio y cierre de sesión, recetas personales con foto y
categoría, búsqueda de destinatarios y permisos para compartir. Cada persona puede
editar su perfil y foto. El administrador gestiona categorías, usuarios y recetas
de todos los autores.

Frontend Angular **22.3.0**, compilado con las dependencias exactas del
`package-lock.json` entregado. Backend PHP con PDO y MySQL/MariaDB. Se conservan
sesiones mediante cookies y protección CSRF.

## Instalar en otra PC o servidor

Se necesita Apache 2.4 con `mod_rewrite` y `.htaccess` habilitados; PHP 8.1 o posterior con
`pdo_mysql`, `mbstring` y `fileinfo`; y MySQL 8.0.16 o posterior, o MariaDB con
restricciones CHECK habilitadas. La aplicación compilada no requiere Node.js.
PHP debe permitir archivos de 5 MB y un `post_max_size` mayor, por ejemplo 8 MB.
`storage/imagenes/` debe permitir escritura a PHP.

1. Extraer la carpeta completa del proyecto. En XAMPP puede ubicarse en
   `C:\xampp\htdocs\rincon_saludable`. También funciona con otro nombre de carpeta
   o con el directorio público de Apache apuntando a `public/`.
2. Crear o seleccionar una **base vacía** con el usuario provisto por el servidor.
   Para restaurar las cuentas y recetas del respaldo, importar únicamente
   `recursos/rincon_saludable.sql`. Para empezar sin datos, importar únicamente
   `recursos/esquema.sql`. **No importar ambos ni importar encima de una base en uso.**
3. Copiar `config/config.example.php` como `config/config.php` y completar host,
   puerto, base, usuario y contraseña. Este archivo local está excluido de la
   entrega. Usar un usuario de la base con contraseña, con permisos sobre esa base.
   El hosting puede proporcionar ese usuario; no se requiere acceso root para
   ejecutar el sitio.
4. Iniciar Apache y MySQL. Abrir la URL correspondiente a `public/`; por ejemplo,
   `http://localhost/rincon_saludable/public/`. La ruta base de producción se adapta
   a la carpeta desde `public/index.php`.
5. Ingresar con las cuentas restauradas y sus contraseñas originales. Si se usó el
   esquema vacío, registrar la primera cuenta y asignarle el rol de administrador
   mediante la herramienta de la base:

   ```sql
   UPDATE usuarios SET rol = 'administrador' WHERE email = 'correo-real-de-la-cuenta@example.com';
   ```

El respaldo incluido conserva 2 usuarios, 7 recetas, 4 categorías, 1 perfil, 1
permiso compartido y sus 8 fotos. Los hashes originales se conservaron; no se
restablecieron las contraseñas. El respaldo de datos corresponde a la exportación actualizada del 08/12/2026.
Se conserva la restricción `CHECK (minutos >= 1)` también en el respaldo SQL.
Ambos SQL contienen `CHECK (minutos >= 1)` y `version_sesion DEFAULT 1`.

En XAMPP, para crear un usuario propio de desarrollo, un administrador de la base
puede ejecutar, reemplazando la clave de ejemplo antes de usarla:

```sql
CREATE USER 'rincon_usuario'@'127.0.0.1' IDENTIFIED BY 'REEMPLAZAR_POR_TU_CLAVE_SEGURA';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
ON rincon_saludable.* TO 'rincon_usuario'@'127.0.0.1';
```

## Actualizar una instalación existente

1. Conservar un respaldo de la base y de `storage/imagenes/`.
2. Copiar los archivos de esta entrega conservando el `config/config.php` local y
   las fotos. La entrega contiene solo el ejemplo de configuración.
3. Ejecutar una vez la actualización de estructura, desde una terminal de Windows:

   ```bat
   C:\xampp\php\php.exe C:\xampp\htdocs\rincon_saludable\recursos\actualizar_bd.php
   ```

   El script es idempotente: agrega la versión de sesión y comprueba la
   restricción de minutos. No importa datos, no cambia contraseñas y no borra
   recetas. Si encuentra tiempos menores a 1, pide corregirlos antes de agregar
   el CHECK. El usuario de la base necesita permiso ALTER. El login también
   contempla la incorporación de `version_sesion` para instalaciones anteriores.
4. Eliminar las páginas `public/prueba-*.html` que puedan quedar de la versión
   anterior. Esta entrega ya no las incluye. Eliminar cualquier README de
   `public/`; la documentación pertenece a la raíz del proyecto.
5. Recargar con `Ctrl+F5` e iniciar sesión nuevamente. Las sesiones anteriores a
   la actualización se rechazan por no contener la versión de sesión.

No reimportar los SQL de esta entrega sobre la instalación que ya tiene datos.

## Desarrollo: npm start sin proxy

Desde `frontend/`, preparar dependencias e iniciar:

```bat
npm ci
npm start
```

El ciclo `prestart` ejecuta `configurar-desarrollo.cjs`. Por defecto detecta el
nombre de la carpeta del proyecto y genera `src/environments/environment.development.ts`
con su URL de Apache. El nombre no está fijado en el servicio y no se fuerza el
puerto 80. Si Apache usa otro puerto, carpeta, alias o servidor, configurar la URL
completa antes de arrancar, por ejemplo:

```bat
set "RINCON_API_URL=http://localhost:8080/mi_carpeta/public/api/"
npm start
```

Angular reemplaza `environment.ts` por `environment.development.ts` mediante
`fileReplacements` en `angular.json`. Producción usa exactamente `apiurl: 'api/'`;
desarrollo usa la URL absoluta de Apache. El servicio arma rutas y query strings
de búsqueda, sin `document.baseURI`, sin selector de acciones y sin proxy.

Para desarrollo, `config/config.php` debe permitir el origen exacto del frontend:

```php
'cors_origins' => ['http://localhost:4200'],
```

Si se conserva un archivo de configuración anterior, agregar esa entrada. Si se
cambia el puerto de Angular, ajustar el origen permitido. Usar el mismo nombre de
host para frontend y API, por ejemplo `localhost` en ambos, para que las cookies
SameSite funcionen entre sus puertos. El servidor responde CORS con credenciales
solo a orígenes permitidos y conserva CSRF para las escrituras.

Para volver a generar lo que sirve Apache:

```bat
npm run build:apache
```

El script verifica que las versiones instaladas coincidan con el lock, compila,
copia los recursos y licencias a `public/`, retira compilados obsoletos y páginas
de prueba, y registra versiones y SHA-256 del lock en `recursos/compilacion.json`.
No se necesita Node.js para abrir el resultado desde Apache.

## API REST

El punto de entrada es `public/api/index.php`. Apache envía las rutas `api/` a ese
archivo mediante `public/api/.htaccess`. La tabla `backend/rutas.php` relaciona
**método + ruta → función**; los controladores están en `backend/controladores.php`.
La tabla completa también está documentada en `recursos/RUTAS_API.md`.

| Operación | Método y ruta relativa a api/ |
| --- | --- |
| Registrar cuenta | `POST /usuarios` |
| Login / logout / sesión | `POST /login`, `POST /logout`, `GET /sesion` |
| Buscar destinatarios | `GET /usuarios?buscar=texto` |
| Categorías disponibles | `GET /categorias` |
| Recetas propias | `GET /recetas`, `POST /recetas` |
| Una receta | `GET /recetas/5`, `PATCH /recetas/5`, `DELETE /recetas/5` |
| Permisos compartidos | `GET /recetas/5/destinatarios`, `PUT /recetas/5/destinatarios` |
| Recetas recibidas | `GET /recetas/compartidas` |
| Foto de receta | `GET`, `POST`, `DELETE /recetas/5/imagen` |
| Datos propios | `GET /perfil`, `PATCH /perfil` |
| Foto personal | `GET`, `POST`, `DELETE /perfil/foto` |
| Gestión administrativa | `/admin/categorias`, `/admin/usuarios`, `/admin/recetas`, con identificadores en la ruta |

Las rutas desconocidas responden **404 JSON**, sin caer en el frontend. Un método
no disponible para una ruta existente responde **405 y Allow**. OPTIONS permite
los preflight de desarrollo. Las altas responden 201; lecturas y cambios exitosos,
200. Se conservan 401, 403, 404, 409 y 422 según sesión, permisos, existencia,
conflicto y validación. Los errores internos no muestran credenciales ni trazas.

Las escrituras autenticadas requieren la cookie de sesión y `X-CSRF-Token`,
obtenido del login o de `GET /sesion`. El multipart de fotos usa el campo `imagen`.
El identificador pertenece a la ruta; `?accion=...` y los ids como query dejaron
de ser una interfaz admitida.

## Sesiones y permisos

El login guarda `version_sesion` junto al usuario. Cada solicitud autenticada
consulta la cuenta y compara esa versión con la de la base. Cambiar la contraseña,
el estado o el rol incrementa la versión dentro de la transacción de edición.
Así, desactivar y reactivar sin visitas intermedias **no revive cookies anteriores**.
Un cambio solo de nombre o correo conserva la sesión. Cambiar la propia clave
cierra la sesión del frontend y pide ingresar de nuevo.

Las recetas y fotos se autorizan por propietario, destinatario o privilegio
administrativo. El perfil siempre corresponde a la sesión; no acepta cambios de
rol ni de cuenta desde sus campos. Las fotos se validan por contenido y tamaño,
se guardan con nombres aleatorios y se sirven a través de la API. El acceso web
a backend, configuración, recursos, fuentes y almacenamiento está bloqueado.

## Postman y verificaciones

Importar `recursos/Rincon_Saludable.postman_collection.json`. Completar `baseUrl`
(sin barra final), `adminEmail` y `adminClave` con una cuenta administradora de
prueba. Configurar como Working Directory la raíz del proyecto para enviar la
foto de ejemplo que ya está en `storage/imagenes/`. Ejecutar las carpetas en orden.

La colección tiene 69 solicitudes: incluye 200 y un 401/404 por recurso, altas 201,
405 y pruebas de contenido. Los casos sin sesión deshabilitan el cookie jar de
esa solicitud. Usa cuentas y recetas temporales, y las elimina al terminar; las
pruebas de perfil se realizan en una cuenta temporal, no sobre el perfil real del
administrador. Las claves del administrador no están incluidas en la colección.

Se ejecutó la colección mediante Newman: **69 solicitudes, 136 aserciones, 0 fallos**.
El resumen se guarda en `recursos/validacion_postman.json`. También se comprobaron
con Apache, PHP y MariaDB reales las rutas, propietarios, compartir/revocar,
fotos, perfil, cambios de contraseña, invalidación tras desactivar/reactivar,
restricciones de los dos SQL y el arranque con `npm start` sin parámetros de proxy.
Las pruebas se realizaron sobre bases y archivos aislados, no sobre la instalación
local del autor.

Para ejecutar las pruebas de Angular y el cálculo de contraste:

```bat
cd frontend
npm test -- --watch=false
cd ..
node pruebas/verificar_contraste.mjs
```

Foco azul de 3 px con separación, bordes más oscuros y placeholders opacos. Se
midieron placeholders 6,10:1, bordes entre 4,42:1 y 4,76:1, y foco entre 9,18:1 y
9,80:1 sobre los fondos usados. La comprobación cubre estos contrastes; no es una
auditoría de todos los criterios WCAG del sitio.

## Uso

**Usuario:** registrarse o ingresar, crear y editar sus recetas, agregar una foto,
buscar destinatarios y guardar o revocar permisos. Compartidas conmigo muestra
lo recibido. Tocar el nombre/avatar de la cabecera abre Mi perfil: nombre, correo,
descripción opcional y foto. El correo nuevo se usa para el siguiente ingreso.

**Administrador:** acceder a Categorías, Usuarios y Recetas desde Administración.
Puede crear, editar, activar, desactivar y eliminar cuentas, y gestionar contenido
de otros autores. Su propia cuenta conserva el rol y estado, y no se permite
borrarla. Eliminar categorías conserva las recetas sin categoría. Eliminar cuentas
borra también sus recetas, fotos y permisos. Las eliminaciones piden confirmación.

## Bibliotecas, material externo y declaración de IA

- Angular y Angular CLI 22.3.0: interfaz, formularios, rutas y compilación.
  <https://angular.dev/>. MIT.
- RxJS: suscripciones. <https://rxjs.dev/>. Apache-2.0.
- tslib: auxiliares de TypeScript. <https://github.com/microsoft/tslib>. 0BSD.
- TypeScript: tipado y compilación. <https://www.typescriptlang.org/>. Apache-2.0.
- Vitest y jsdom: pruebas del frontend. <https://vitest.dev/> y
  <https://github.com/jsdom/jsdom>. MIT.
- Prettier: formato. <https://prettier.io/>. MIT.
- XAMPP: entorno local. <https://www.apachefriends.org/>.
- Newman: ejecución externa de la colección Postman para validar esta entrega.
  <https://github.com/postmanlabs/newman>. No se agregó como dependencia de la aplicación.
- Avisos de dependencias compiladas: `public/3rdpartylicenses.txt`; versiones
  exactas: `frontend/package-lock.json`.

**Qué se pidió a la IA:** apoyo con el recetario, formularios y perfil; generación
de la foto de ensalada y de seis fotos de recetas de ejemplo; posteriormente,
corrección de rutas REST, ambientes de Angular, sesiones, SQL, contraste y entrega
según la devolución docente. La fotografía de perfil fue aportada por el autor.

**Qué se cambió con esa asistencia:** se redactaron y ajustaron componentes,
servicios y CSS; funciones PHP de persistencia y permisos; la tabla y el despacho
REST; configuración por environments y CORS; versión de sesión; restricciones SQL;
colección de Postman, scripts de compilación y esta documentación. Se conservaron
los datos del respaldo y las fotografías aportadas. No se generaron contraseñas
nuevas para las cuentas restauradas.

**Qué se verificó:** compilación con el lock, pruebas de Angular, colección de
Postman ejecutada con Newman, integración del frontend compilado con Apache/PHP/
MariaDB, errores HTTP, CSRF, propiedad y permisos, fotos, perfil, invalidación de
sesiones, las dos restricciones SQL, arranque del servidor de desarrollo y los
contrastes indicados. Las comprobaciones automatizadas se ejecutaron en el entorno
de trabajo de la asistencia. El autor debe revisar, comprender y poder explicar
el código que presenta; esta declaración distingue esa asistencia de su revisión
personal.

Fuentes para la corrección: [environments de Angular](https://angular.dev/tools/cli/environments),
[contraste de controles W3C](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast),
[contraste de texto W3C](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum) y
[pruebas de Postman](https://learning.postman.com/docs/tests-and-scripts/write-scripts/test-scripts).

## Decisiones que difieren de algunos ejemplos de clase

| Decisión conservada | Aplicación en este proyecto |
| --- | --- |
| PDO en lugar de mysqli | Consultas preparadas y transacciones. |
| Sesiones + CSRF en lugar de JWT | Cookies HttpOnly, autorización actual y versiones que revocan sesiones. |
| fetch en lugar de HttpClient | Servicio central con environments y credenciales incluidas. |
| CSS propio en lugar de Bootstrap | Diseño responsive y contraste comprobado de los controles solicitados. |
| Backend por dominio | Persistencia por tema y controladores HTTP separados; entrada REST única. |
| config.php en lugar de .env | Archivo local ignorado y ejemplo sin credenciales reales en la entrega. |