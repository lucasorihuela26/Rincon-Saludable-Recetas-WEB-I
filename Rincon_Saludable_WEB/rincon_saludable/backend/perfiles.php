<?php

require_once __DIR__ . '/conexion.php';
require_once __DIR__ . '/imagenes.php';

function asegurarTablaPerfiles(): void
{
    static $lista = false;
    if ($lista) return;
    $conexion = obtenerConexion();
    try {
        $conexion->query('SELECT id_usuario, descripcion, foto FROM perfiles_usuarios LIMIT 0');
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1146) throw $error;
        // Actualizacion compatible: no altera usuarios ni borra las recetas existentes.
        // Ejecutar fuera de las transacciones de escritura: CREATE TABLE hace commit en MySQL.
        $conexion->exec(
            "CREATE TABLE IF NOT EXISTS perfiles_usuarios (
                id_usuario INT UNSIGNED NOT NULL PRIMARY KEY,
                descripcion VARCHAR(500) NOT NULL DEFAULT '',
                foto VARCHAR(255) NULL,
                CONSTRAINT fk_perfil_usuario FOREIGN KEY (id_usuario)
                    REFERENCES usuarios(id) ON DELETE CASCADE
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
        );
    }
    $lista = true;
}

function fotoPerfilUsuario(int $idUsuario): ?string
{
    try {
        $consulta = obtenerConexion()->prepare('SELECT foto FROM perfiles_usuarios WHERE id_usuario = :id');
        $consulta->execute(['id' => $idUsuario]);
        $foto = $consulta->fetchColumn();
        return is_string($foto) && $foto !== '' ? $foto : null;
    } catch (PDOException $error) {
        // La sesion tambien funciona antes de abrir Mi perfil por primera vez.
        if ((int) ($error->errorInfo[1] ?? 0) === 1146) return null;
        throw $error;
    }
}

function obtenerMiPerfil(int $idUsuario): array
{
    asegurarTablaPerfiles();
    $consulta = obtenerConexion()->prepare(
        "SELECT u.id, u.nombre, u.email, u.rol,
                COALESCE(p.descripcion, '') AS descripcion, p.foto
         FROM usuarios u LEFT JOIN perfiles_usuarios p ON p.id_usuario = u.id
         WHERE u.id = :id AND u.activo = 1"
    );
    $consulta->execute(['id' => $idUsuario]);
    $perfil = $consulta->fetch();
    if ($perfil === false) throw new UnexpectedValueException('Debes iniciar sesion.');
    $perfil['id'] = (int) $perfil['id'];
    return $perfil;
}

function bloquearUsuarioPerfil(PDO $conexion, int $idUsuario): void
{
    // Mismo orden de bloqueo que la administracion: primero usuarios, luego su perfil.
    $consulta = $conexion->prepare('SELECT id FROM usuarios WHERE id = :id AND activo = 1 FOR UPDATE');
    $consulta->execute(['id' => $idUsuario]);
    if ($consulta->fetchColumn() === false) throw new UnexpectedValueException('Debes iniciar sesion.');
}

function actualizarMiPerfil(int $idUsuario, array $datos): array
{
    if (array_diff(array_keys($datos), ['nombre', 'email', 'descripcion']) !== []) {
        throw new InvalidArgumentException('Solo podes modificar tu nombre, correo y descripcion desde Mi perfil.');
    }
    foreach (['nombre', 'email', 'descripcion'] as $campo) {
        if (!is_string($datos[$campo] ?? null)) throw new InvalidArgumentException('Completa los datos de tu perfil.');
    }
    $nombre = trim($datos['nombre']);
    $email = strtolower(trim($datos['email']));
    $descripcion = trim($datos['descripcion']);
    if ($nombre === '' || mb_strlen($nombre, 'UTF-8') > 100) {
        throw new InvalidArgumentException('El nombre debe tener entre 1 y 100 caracteres.');
    }
    if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Ingresa un correo valido.');
    }
    if (mb_strlen($descripcion, 'UTF-8') > 500) {
        throw new InvalidArgumentException('La descripcion no puede superar los 500 caracteres.');
    }
    asegurarTablaPerfiles();
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearUsuarioPerfil($conexion, $idUsuario);
        $consulta = $conexion->prepare('UPDATE usuarios SET nombre = :nombre, email = :email WHERE id = :id');
        $consulta->execute(['nombre' => $nombre, 'email' => $email, 'id' => $idUsuario]);
        $consulta = $conexion->prepare(
            'INSERT INTO perfiles_usuarios (id_usuario, descripcion) VALUES (:id, :descripcion)
             ON DUPLICATE KEY UPDATE descripcion = VALUES(descripcion)'
        );
        $consulta->execute(['id' => $idUsuario, 'descripcion' => $descripcion]);
        $perfil = obtenerMiPerfil($idUsuario);
        $conexion->commit();
        return $perfil;
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        if ($error instanceof PDOException && (int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException('Ese correo ya esta registrado. Elegi otro.', 0, $error);
        }
        throw $error;
    }
}

function subirFotoPerfil(int $idUsuario, array $archivo): array
{
    asegurarTablaPerfiles();
    $validado = validarArchivoImagen($archivo);
    prepararDirectorioImagenes();
    $nombre = bin2hex(random_bytes(16)) . '.' . $validado['extension'];
    $ruta = rutaArchivoImagen($nombre);
    if ($ruta === null || !move_uploaded_file($validado['temporal'], $ruta)) {
        throw new RuntimeException('No se pudo guardar la foto de perfil.');
    }
    $conexion = obtenerConexion();
    try {
        $conexion->beginTransaction();
        bloquearUsuarioPerfil($conexion, $idUsuario);
        $anterior = fotoPerfilUsuario($idUsuario);
        $consulta = $conexion->prepare(
            'INSERT INTO perfiles_usuarios (id_usuario, foto) VALUES (:id, :foto)
             ON DUPLICATE KEY UPDATE foto = VALUES(foto)'
        );
        $consulta->execute(['id' => $idUsuario, 'foto' => $nombre]);
        $perfil = obtenerMiPerfil($idUsuario);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        eliminarArchivoImagen($nombre);
        throw $error;
    }
    eliminarArchivoImagen($anterior);
    return $perfil;
}

function quitarFotoPerfil(int $idUsuario): array
{
    asegurarTablaPerfiles();
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearUsuarioPerfil($conexion, $idUsuario);
        $anterior = fotoPerfilUsuario($idUsuario);
        $consulta = $conexion->prepare('UPDATE perfiles_usuarios SET foto = NULL WHERE id_usuario = :id');
        $consulta->execute(['id' => $idUsuario]);
        $perfil = obtenerMiPerfil($idUsuario);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
    eliminarArchivoImagen($anterior);
    return $perfil;
}

function obtenerFotoPerfil(int $idUsuario): array
{
    $ruta = rutaArchivoImagen(fotoPerfilUsuario($idUsuario));
    if ($ruta === null || !is_file($ruta) || !is_readable($ruta)) {
        throw new OutOfBoundsException('Todavia no tenes una foto de perfil.');
    }
    $extension = pathinfo($ruta, PATHINFO_EXTENSION);
    $tipos = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];
    return ['ruta' => $ruta, 'mime' => $tipos[$extension], 'extension' => $extension];
}
