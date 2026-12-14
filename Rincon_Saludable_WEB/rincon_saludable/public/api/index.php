<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
require_once __DIR__ . '/../../backend/http.php';
require_once __DIR__ . '/../../backend/usuarios.php';
require_once __DIR__ . '/../../backend/autenticacion.php';
require_once __DIR__ . '/../../backend/compartidas.php';
require_once __DIR__ . '/../../backend/administracion.php';
require_once __DIR__ . '/../../backend/controladores.php';

try {
    corsHttp();
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
    if (!is_string($path) || !str_starts_with($path, $base . '/')) {
        responderJson(['ok' => false, 'mensaje' => 'Ruta no encontrada.'], 404);
    }
    $ruta = '/' . trim(substr($path, strlen($base)), '/');
    if (str_contains($ruta, '%') || isset($_GET['accion'])) responderJson(['ok' => false, 'mensaje' => 'Ruta no encontrada.'], 404);
    if (array_key_exists('id', $_GET)) responderJson(['ok' => false, 'mensaje' => 'El identificador debe formar parte de la ruta.'], 400);
    $metodo = strtoupper($_SERVER['REQUEST_METHOD']);
    $tabla = require __DIR__ . '/../../backend/rutas.php';
    $coincidencias = [];
    foreach ($tabla as $clave => $funcion) {
        [$verbo, $patron] = explode(' ', $clave, 2);
        $regex = '~^' . str_replace('\\{id\\}', '(?<id>[1-9][0-9]*)', preg_quote($patron, '~')) . '$~D';
        if (preg_match($regex, $ruta, $parametros)) $coincidencias[$verbo] = [$funcion, $parametros];
    }
    if ($coincidencias === []) responderJson(['ok' => false, 'mensaje' => 'Ruta no encontrada.'], 404);
    $permitidos = implode(', ', [...array_keys($coincidencias), 'OPTIONS']);
    if ($metodo === 'OPTIONS') {
        header('Allow: ' . $permitidos);
        header('Access-Control-Allow-Methods: ' . $permitidos);
        http_response_code(204); exit;
    }
    if (!isset($coincidencias[$metodo])) {
        header('Allow: ' . $permitidos);
        responderJson(['ok' => false, 'mensaje' => 'Metodo no permitido para esta ruta.'], 405);
    }
    [$funcion, $parametros] = $coincidencias[$metodo];
    $funcion($parametros);
} catch (JsonException $error) {
    responderJson(['ok' => false, 'mensaje' => 'El JSON recibido no es valido.'], 400);
} catch (InvalidArgumentException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 422);
} catch (DomainException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 409);
} catch (UnexpectedValueException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 401);
} catch (OutOfBoundsException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 404);
} catch (PermisoAdministracionException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 403);
} catch (ConfiguracionException $error) {
    responderJson(['ok' => false, 'mensaje' => $error->getMessage()], 503);
} catch (Throwable $error) {
    error_log('Rincon Saludable API: ' . $error->getMessage());
    responderJson(['ok' => false, 'mensaje' => 'Error interno. Revisa la configuracion y el registro del servidor.'], 500);
}
