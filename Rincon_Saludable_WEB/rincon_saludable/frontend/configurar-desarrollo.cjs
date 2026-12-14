// npm start calcula la URL de Apache a partir de la carpeta actual.
// Para otra ubicacion/puerto: establecer RINCON_API_URL antes de npm start.
const fs = require('node:fs');
const path = require('node:path');
const proyecto = path.basename(path.dirname(__dirname));
const valor =
  process.env.RINCON_API_URL || `http://localhost/${encodeURIComponent(proyecto)}/public/api/`;
const url = new URL(valor);
if (
  !['http:', 'https:'].includes(url.protocol) ||
  url.username ||
  url.password ||
  url.search ||
  url.hash
) {
  throw new Error(
    'RINCON_API_URL debe ser una URL HTTP(S) de la API, sin credenciales ni parametros.',
  );
}
if (!url.pathname.endsWith('/')) url.pathname += '/';
const carpeta = path.join(__dirname, 'src/environments');
fs.mkdirSync(carpeta, { recursive: true });
fs.writeFileSync(
  path.join(carpeta, 'environment.development.ts'),
  '// Generado por configurar-desarrollo.cjs. Configurar RINCON_API_URL para otra ubicacion.\nexport const environment = { production: false, apiurl: ' +
    JSON.stringify(url.href) +
    ' };\n',
);
console.log('API de desarrollo: ' + url.href);
