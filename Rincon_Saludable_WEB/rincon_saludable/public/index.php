<?php
// Punto de entrada de la aplicación compilada. La API conserva su propio index.php.
declare(strict_types=1);

$plantilla = __DIR__ . '/aplicacion.html';
if (!is_file($plantilla) || !is_readable($plantilla)) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Falta la aplicación compilada. Ejecutá node compilar-apache.cjs desde frontend.';
    exit;
}
$html = file_get_contents($plantilla);
if ($html === false) {
    http_response_code(503);
    exit;
}

// Adaptar la base a la carpeta real permite recargar rutas y mover el proyecto.
$carpeta = trim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/index.php')), '/');
$base = $carpeta === '' ? '/' : '/' . $carpeta . '/';
$etiqueta = '<base href="' . htmlspecialchars($base, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '">';
$html = preg_replace_callback('/<base\b[^>]*>/i', static fn (): string => $etiqueta, $html, 1);

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
header('X-Content-Type-Options: nosniff');
echo $html;
