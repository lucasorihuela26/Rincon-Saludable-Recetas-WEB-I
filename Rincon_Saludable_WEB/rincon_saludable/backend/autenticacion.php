<?php

require_once __DIR__ . '/conexion.php';
require_once __DIR__ . '/migraciones.php';
require_once __DIR__ . '/perfiles.php';

function abrirSesion(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('rincon_saludable_sesion');

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    if (!session_start()) {
        throw new RuntimeException('No se pudo iniciar la sesion.');
    }
}

function iniciarSesion(array $datos): array
{
    if (!is_string($datos['email'] ?? null)
        || !is_string($datos['clave'] ?? null)) {
        throw new InvalidArgumentException('Completa email y clave.');
    }

    $email = strtolower(trim($datos['email']));
    $clave = $datos['clave'];

    if ($email === '' || $clave === '') {
        throw new InvalidArgumentException('Completa email y clave.');
    }

    $conexion = obtenerConexion();
    asegurarVersionSesiones($conexion);
    $consulta = $conexion->prepare(
        'SELECT id, nombre, email, password_hash, rol, activo, version_sesion
         FROM usuarios WHERE email = :email LIMIT 1'
    );
    $consulta->execute(['email' => $email]);
    $usuario = $consulta->fetch();

    if (!$usuario
        || strlen($clave) > 72
        || strpos($clave, "\0") !== false
        || !password_verify($clave, $usuario['password_hash'])
        || (int) $usuario['activo'] !== 1) {
        throw new UnexpectedValueException('Email o clave incorrectos.');
    }

    abrirSesion();

    if (!session_regenerate_id(true)) {
        throw new RuntimeException('No se pudo renovar la sesion.');
    }

    $_SESSION = [];
    $_SESSION['id_usuario'] = (int) $usuario['id'];
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    $_SESSION['version_sesion'] = (int) $usuario['version_sesion'];

    return [
        'usuario' => [
            'id' => (int) $usuario['id'],
            'nombre' => $usuario['nombre'],
            'email' => $usuario['email'],
            'rol' => $usuario['rol'],
            'foto' => fotoPerfilUsuario((int) $usuario['id']),
        ],
        'csrf_token' => $_SESSION['csrf_token'],
    ];
}
