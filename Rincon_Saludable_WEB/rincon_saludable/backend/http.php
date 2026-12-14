<?php

function responderJson(array $datos, int $estado = 200): never
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

function leerDatosJson(): array
{
    $tipo = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if ($tipo !== 'application/json') responderJson(['ok' => false, 'mensaje' => 'Envia los datos como JSON.'], 415);
    $datos = json_decode(file_get_contents('php://input'), false, 512, JSON_THROW_ON_ERROR);
    if (!$datos instanceof stdClass) responderJson(['ok' => false, 'mensaje' => 'Se esperaba un objeto JSON.'], 400);
    return (array) $datos;
}

function obtenerUsuarioActual(): array
{
    abrirSesion();
    $id = $_SESSION['id_usuario'] ?? null;
    $version = $_SESSION['version_sesion'] ?? null;
    if (!is_int($id) || $id < 1 || !is_int($version)) throw new UnexpectedValueException('Debes iniciar sesion.');
    $conexion = obtenerConexion();
    asegurarVersionSesiones($conexion);
    $consulta = $conexion->prepare('SELECT id, nombre, email, rol, activo, version_sesion FROM usuarios WHERE id = :id');
    $consulta->execute(['id' => $id]);
    $usuario = $consulta->fetch();
    if (!$usuario || (int) $usuario['activo'] !== 1 || (int) $usuario['version_sesion'] !== $version) {
        $_SESSION = [];
        throw new UnexpectedValueException('Tu sesion vencio. Volve a iniciar sesion.');
    }
    return ['id' => (int) $usuario['id'], 'nombre' => $usuario['nombre'], 'email' => $usuario['email'],
        'rol' => $usuario['rol'], 'foto' => fotoPerfilUsuario((int) $usuario['id'])];
}

function exigirTokenCsrf(): void
{
    $recibido = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    $guardado = $_SESSION['csrf_token'] ?? '';
    if (!is_string($recibido) || !is_string($guardado) || $guardado === '' || !hash_equals($guardado, $recibido)) {
        responderJson(['ok' => false, 'mensaje' => 'Token de seguridad invalido.'], 403);
    }
}

function exigirAdministrador(): array
{
    $usuario = obtenerUsuarioActual();
    if ($usuario['rol'] !== 'administrador') responderJson(['ok' => false, 'mensaje' => 'Acceso exclusivo para administradores.'], 403);
    return $usuario;
}

function usuarioParaEscritura(bool $administracion = false): array
{
    $usuario = $administracion ? exigirAdministrador() : obtenerUsuarioActual();
    exigirTokenCsrf();
    return $usuario;
}

function idRuta(array $parametros): int
{
    return enteroPositivoReceta($parametros['id'] ?? null, 'Id');
}

function archivoSubido(): array
{
    $archivo = $_FILES['imagen'] ?? [];
    if (!is_array($archivo)) throw new InvalidArgumentException('Selecciona una imagen.');
    return $archivo;
}

function responderImagen(array $imagen, string $nombre): never
{
    $archivo = @fopen($imagen['ruta'], 'rb');
    if ($archivo === false) throw new OutOfBoundsException('La imagen no esta disponible.');
    $datos = fstat($archivo);
    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    header('Content-Type: ' . $imagen['mime']);
    header('Cache-Control: private, no-store');
    header('X-Content-Type-Options: nosniff');
    header('Content-Disposition: inline; filename="' . $nombre . '.' . $imagen['extension'] . '"');
    if ($datos !== false) header('Content-Length: ' . $datos['size']);
    fpassthru($archivo);
    fclose($archivo);
    exit;
}

function corsHttp(): void
{
    $origen = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origen === '') return;
    $actual = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https://' : 'http://') . ($_SERVER['HTTP_HOST'] ?? '');
    if ($origen === $actual) return;
    $config = cargarConfiguracion();
    if (!in_array($origen, $config['cors_origins'] ?? [], true)) {
        responderJson(['ok' => false, 'mensaje' => 'Origen no permitido. Configura cors_origins para desarrollo.'], 403);
    }
    header('Access-Control-Allow-Origin: ' . $origen);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Expose-Headers: Allow');
    header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
    header('Vary: Origin');
}
