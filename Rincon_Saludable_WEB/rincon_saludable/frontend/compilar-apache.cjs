// Ejecutar desde frontend: node compilar-apache.cjs
// Compila Angular y actualiza solamente los archivos generados de public.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const frontend = __dirname;
const cli = path.join(frontend, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
if (!fs.existsSync(cli)) {
  console.error('Faltan las dependencias. Ejecutá npm ci en frontend y volvé a intentar.');
  process.exit(1);
}
// Exigir que el compilador y el runtime coincidan con el lock entregado.
const lock = JSON.parse(fs.readFileSync(path.join(frontend, 'package-lock.json'), 'utf8'));
const versiones = {};
for (const nombre of [
  '@angular/core',
  '@angular/compiler',
  '@angular/cli',
  '@angular/build',
  'typescript',
]) {
  const instalado = JSON.parse(
    fs.readFileSync(path.join(frontend, 'node_modules', nombre, 'package.json'), 'utf8'),
  ).version;
  const esperado = lock.packages['node_modules/' + nombre].version;
  if (instalado !== esperado) throw new Error(nombre + ' no coincide con el lock. Ejecutá npm ci.');
  versiones[nombre] = instalado;
}
const resultado = spawnSync(process.execPath, [cli, 'build', '--base-href=./'], {
  cwd: frontend,
  stdio: 'inherit',
});
if (resultado.error || resultado.status !== 0) {
  if (resultado.error) console.error(resultado.error.message);
  process.exit(resultado.status || 1);
}

const salida = path.join(frontend, 'dist', 'frontend', 'browser');
const destino = path.join(frontend, '..', 'public');
const indice = path.join(salida, 'index.html');
if (!fs.existsSync(indice)) {
  console.error('No se encontró dist/frontend/browser/index.html. No se copió la aplicación.');
  process.exit(1);
}
fs.mkdirSync(destino, { recursive: true });
for (const archivo of fs.readdirSync(salida)) {
  if (archivo === 'index.html') continue;
  fs.cpSync(path.join(salida, archivo), path.join(destino, archivo), {
    recursive: true,
  });
}
const licencias = path.join(frontend, 'dist', 'frontend', '3rdpartylicenses.txt');
if (fs.existsSync(licencias))
  fs.copyFileSync(licencias, path.join(destino, '3rdpartylicenses.txt'));
// Retirar compilados anteriores y paginas de prueba de la entrega publica.
const actuales = new Set(fs.readdirSync(salida));
for (const nombre of fs.readdirSync(destino)) {
  if (
    (/^(main|styles|polyfills|chunk)-.*\.(js|css)$/.test(nombre) && !actuales.has(nombre)) ||
    /^prueba-.*\.html$/.test(nombre) ||
    /^readme/i.test(nombre)
  ) {
    fs.rmSync(path.join(destino, nombre), { force: true });
  }
}
const crypto = require('node:crypto');
const datos = {
  versiones,
  lockSha256: crypto
    .createHash('sha256')
    .update(fs.readFileSync(path.join(frontend, 'package-lock.json')))
    .digest('hex'),
};
fs.writeFileSync(
  path.join(frontend, '..', 'recursos', 'compilacion.json'),
  JSON.stringify(datos, null, 2) + '\n',
);
// Publicar el HTML después de copiar los recursos que referencia.
fs.copyFileSync(indice, path.join(destino, 'aplicacion.html'));
console.log('\nAplicación lista en public. Abrí http://localhost/rincon_saludable/public/');
