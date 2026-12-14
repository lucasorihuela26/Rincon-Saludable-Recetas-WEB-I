<?php

require_once __DIR__ . '/conexion.php';
require_once __DIR__ . '/recetas.php';
require_once __DIR__ . '/perfiles.php';
require_once __DIR__ . '/migraciones.php';

class PermisoAdministracionException extends RuntimeException {}

function listarCategoriasAdmin(): array
{
    $consulta = obtenerConexion()->query(
        'SELECT c.id, c.nombre, COUNT(r.id) AS recetas
         FROM categorias c LEFT JOIN recetas r ON r.id_categoria = c.id
         GROUP BY c.id, c.nombre ORDER BY c.nombre, c.id'
    );
    $categorias = $consulta->fetchAll();
    foreach ($categorias as &$categoria) {
        $categoria['id'] = (int) $categoria['id'];
        $categoria['recetas'] = (int) $categoria['recetas'];
    }
    unset($categoria);
    return $categorias;
}

function validarNombreCategoria(array $datos): string
{
    if (!is_string($datos['nombre'] ?? null)) {
        throw new InvalidArgumentException('Completa el nombre de la categoria.');
    }
    $nombre = trim($datos['nombre']);
    if ($nombre === '' || mb_strlen($nombre, 'UTF-8') > 100) {
        throw new InvalidArgumentException('El nombre debe tener entre 1 y 100 caracteres.');
    }
    return $nombre;
}

function obtenerCategoriaAdmin(int $id): array
{
    $consulta = obtenerConexion()->prepare('SELECT id, nombre FROM categorias WHERE id = :id');
    $consulta->execute(['id' => $id]);
    $categoria = $consulta->fetch();
    if ($categoria === false) {
        throw new OutOfBoundsException('La categoria no existe.');
    }
    $categoria['id'] = (int) $categoria['id'];
    return $categoria;
}

function crearCategoriaAdmin(array $datos): array
{
    $nombre = validarNombreCategoria($datos);
    $conexion = obtenerConexion();
    $consulta = $conexion->prepare('INSERT INTO categorias (nombre) VALUES (:nombre)');
    try {
        $consulta->execute(['nombre' => $nombre]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException('Ya existe una categoria con ese nombre.', 0, $error);
        }
        throw $error;
    }
    return ['id' => (int) $conexion->lastInsertId(), 'nombre' => $nombre];
}

function actualizarCategoriaAdmin(int $id, array $datos): array
{
    obtenerCategoriaAdmin($id);
    $nombre = validarNombreCategoria($datos);
    $consulta = obtenerConexion()->prepare('UPDATE categorias SET nombre = :nombre WHERE id = :id');
    try {
        $consulta->execute(['nombre' => $nombre, 'id' => $id]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException('Ya existe una categoria con ese nombre.', 0, $error);
        }
        throw $error;
    }
    // Cero filas modificadas tambien puede significar que el nombre no cambio.
    if ($consulta->rowCount() === 0) obtenerCategoriaAdmin($id);
    return ['id' => $id, 'nombre' => $nombre];
}

function borrarCategoriaAdmin(int $id): array
{
    $consulta = obtenerConexion()->prepare('DELETE FROM categorias WHERE id = :id');
    $consulta->execute(['id' => $id]);
    if ($consulta->rowCount() === 0) {
        throw new OutOfBoundsException('La categoria no existe.');
    }
    // La clave foranea SET NULL conserva las recetas que usaban la categoria.
    return ['id' => $id];
}

function listarUsuariosAdmin(): array
{
    $consulta = obtenerConexion()->query(
        'SELECT u.id, u.nombre, u.email, u.rol, u.activo, u.creado_en,
                (SELECT COUNT(*) FROM recetas r WHERE r.id_usuario = u.id) AS recetas
         FROM usuarios u ORDER BY u.nombre, u.id'
    );
    $usuarios = $consulta->fetchAll();
    foreach ($usuarios as &$usuario) {
        $usuario['id'] = (int) $usuario['id'];
        $usuario['activo'] = (int) $usuario['activo'];
        $usuario['recetas'] = (int) $usuario['recetas'];
    }
    unset($usuario);
    return $usuarios;
}

function obtenerUsuarioAdmin(int $id, bool $bloquear = false): array
{
    // Nunca devolver el hash de la clave, ni siquiera al administrador.
    $sql = 'SELECT id, nombre, email, rol, activo, creado_en FROM usuarios WHERE id = :id';
    if ($bloquear) $sql .= ' FOR UPDATE';
    $consulta = obtenerConexion()->prepare($sql);
    $consulta->execute(['id' => $id]);
    $usuario = $consulta->fetch();
    if ($usuario === false) throw new OutOfBoundsException('El usuario no existe.');
    $usuario['id'] = (int) $usuario['id'];
    $usuario['activo'] = (int) $usuario['activo'];
    return $usuario;
}

function validarUsuarioAdmin(array $datos, bool $nuevo, array $actual = []): array
{
    $valores = array_replace(['rol' => 'usuario', 'activo' => 1], $actual, $datos);
    if (!is_string($valores['nombre'] ?? null) || !is_string($valores['email'] ?? null)) {
        throw new InvalidArgumentException('Completa nombre y email.');
    }
    $nombre = trim($valores['nombre']);
    $email = strtolower(trim($valores['email']));
    if ($nombre === '' || mb_strlen($nombre, 'UTF-8') > 100) {
        throw new InvalidArgumentException('El nombre debe tener entre 1 y 100 caracteres.');
    }
    if (strlen($email) > 190 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException('Ingresa un email valido.');
    }
    if (!is_string($valores['rol']) || !in_array($valores['rol'], ['usuario', 'administrador'], true)) {
        throw new InvalidArgumentException('Selecciona un rol valido.');
    }
    if (!in_array($valores['activo'], [0, 1, false, true, '0', '1'], true)) {
        throw new InvalidArgumentException('Selecciona un estado valido.');
    }
    $clave = $datos['clave'] ?? '';
    if (!is_string($clave)) throw new InvalidArgumentException('La clave debe ser texto.');
    if (($nuevo || $clave !== '') && (strlen($clave) < 8 || strlen($clave) > 72 || strpos($clave, "\0") !== false)) {
        throw new InvalidArgumentException('La clave debe tener entre 8 y 72 bytes y no contener caracteres nulos.');
    }
    return [
        'nombre' => $nombre,
        'email' => $email,
        'rol' => $valores['rol'],
        'activo' => (int) $valores['activo'],
        'hash' => $clave === '' ? null : password_hash($clave, PASSWORD_DEFAULT),
    ];
}

function bloquearAdministradoresActivos(PDO $conexion, int $idAdministrador): array
{
    // Serializar cambios de cuentas y volver a autorizar dentro de la transaccion.
    // Dos administradores no pueden desactivarse mutuamente dejando cero activos.
    $consulta = $conexion->query(
        "SELECT id FROM usuarios WHERE rol = 'administrador' AND activo = 1 ORDER BY id FOR UPDATE"
    );
    $ids = array_map('intval', $consulta->fetchAll(PDO::FETCH_COLUMN));
    if (!in_array($idAdministrador, $ids, true)) {
        throw new PermisoAdministracionException('Tu cuenta ya no tiene permisos de administrador.');
    }
    return $ids;
}

function crearUsuarioAdmin(array $datos, int $idAdministrador): array
{
    $datos = validarUsuarioAdmin($datos, true);
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearAdministradoresActivos($conexion, $idAdministrador);
        $consulta = $conexion->prepare(
            'INSERT INTO usuarios (nombre, email, password_hash, rol, activo)
             VALUES (:nombre, :email, :hash, :rol, :activo)'
        );
        $consulta->execute($datos);
        $usuario = obtenerUsuarioAdmin((int) $conexion->lastInsertId());
        $conexion->commit();
        return $usuario;
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        if ($error instanceof PDOException && (int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException('Ese email ya esta registrado.', 0, $error);
        }
        throw $error;
    }
}

function actualizarUsuarioAdmin(int $id, array $datos, int $idAdministrador): array
{
    $conexion = obtenerConexion();
    asegurarVersionSesiones($conexion);
    $conexion->beginTransaction();
    try {
        $administradores = bloquearAdministradoresActivos($conexion, $idAdministrador);
        $actual = obtenerUsuarioAdmin($id, true);
        $datos = validarUsuarioAdmin($datos, false, $actual);
        if ($id === $idAdministrador && ($datos['rol'] !== 'administrador' || $datos['activo'] !== 1)) {
            throw new DomainException('Tu propia cuenta debe conservar el rol administrador y permanecer activa.');
        }
        if ($actual['rol'] === 'administrador' && $actual['activo'] === 1
            && ($datos['rol'] !== 'administrador' || $datos['activo'] !== 1)
            && count($administradores) <= 1) {
            throw new DomainException('Debe quedar al menos un administrador activo.');
        }

        $sql = 'UPDATE usuarios SET nombre = :nombre, email = :email, rol = :rol, activo = :activo';
        $parametros = [
            'nombre' => $datos['nombre'], 'email' => $datos['email'],
            'rol' => $datos['rol'], 'activo' => $datos['activo'], 'id' => $id
        ];
        if ($datos['hash'] !== null) {
            $sql .= ', password_hash = :hash';
            $parametros['hash'] = $datos['hash'];
        }
        if ($datos['hash'] !== null || $datos['activo'] !== $actual['activo'] || $datos['rol'] !== $actual['rol']) {
            $sql .= ', version_sesion = version_sesion + 1';
        }
        $sql .= ' WHERE id = :id';
        $consulta = $conexion->prepare($sql);
        $consulta->execute($parametros);
        // Guardar sin cambios es valido: la fila ya fue comprobada y bloqueada.
        $usuario = obtenerUsuarioAdmin($id);
        $conexion->commit();
        return $usuario;
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        if ($error instanceof PDOException && (int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException('Ese email ya esta registrado.', 0, $error);
        }
        throw $error;
    }
}

function borrarUsuarioAdmin(int $id, int $idAdministrador): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        $administradores = bloquearAdministradoresActivos($conexion, $idAdministrador);
        $actual = obtenerUsuarioAdmin($id, true);
        if ($id === $idAdministrador) throw new DomainException('No podes borrar tu propia cuenta.');
        if ($actual['rol'] === 'administrador' && $actual['activo'] === 1 && count($administradores) <= 1) {
            throw new DomainException('Debe quedar al menos un administrador activo.');
        }
        $consulta = $conexion->prepare('SELECT imagen FROM recetas WHERE id_usuario = :id FOR UPDATE');
        $consulta->execute(['id' => $id]);
        $imagenes = $consulta->fetchAll(PDO::FETCH_COLUMN);
        $fotoPerfil = fotoPerfilUsuario($id);
        $consulta = $conexion->prepare('DELETE FROM usuarios WHERE id = :id');
        $consulta->execute(['id' => $id]);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
    foreach ($imagenes as $nombre) eliminarArchivoImagen($nombre);
    eliminarArchivoImagen($fotoPerfil);
    return ['id' => $id];
}

function normalizarRecetaAdmin(array $receta): array
{
    $receta['id'] = (int) $receta['id'];
    $receta['id_usuario'] = (int) $receta['id_usuario'];
    $receta['minutos'] = (int) $receta['minutos'];
    $receta['id_categoria'] = $receta['id_categoria'] === null
        ? null : (int) $receta['id_categoria'];
    $receta['autor_activo'] = (int) $receta['autor_activo'];
    return $receta;
}

function listarRecetasAdmin(): array
{
    $consulta = obtenerConexion()->query(
        'SELECT r.*, c.nombre AS categoria, u.nombre AS autor, u.email AS autor_email,
                u.activo AS autor_activo
         FROM recetas r JOIN usuarios u ON u.id = r.id_usuario
         LEFT JOIN categorias c ON c.id = r.id_categoria
         ORDER BY r.creado_en DESC, r.id DESC'
    );
    return array_map('normalizarRecetaAdmin', $consulta->fetchAll());
}

function obtenerRecetaAdmin(int $id): array
{
    $consulta = obtenerConexion()->prepare(
        'SELECT r.*, c.nombre AS categoria, u.nombre AS autor, u.email AS autor_email,
                u.activo AS autor_activo
         FROM recetas r JOIN usuarios u ON u.id = r.id_usuario
         LEFT JOIN categorias c ON c.id = r.id_categoria WHERE r.id = :id'
    );
    $consulta->execute(['id' => $id]);
    $receta = $consulta->fetch();
    if ($receta === false) throw new OutOfBoundsException('La receta no existe.');
    return normalizarRecetaAdmin($receta);
}

function bloquearRecetaAdmin(PDO $conexion, int $id): array
{
    $consulta = $conexion->prepare('SELECT * FROM recetas WHERE id = :id FOR UPDATE');
    $consulta->execute(['id' => $id]);
    $receta = $consulta->fetch();
    if ($receta === false) throw new OutOfBoundsException('La receta no existe.');
    return $receta;
}

function crearRecetaAdmin(array $datos, int $idAdministrador): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearAdministradoresActivos($conexion, $idAdministrador);
        // Las altas desde el panel pertenecen al administrador que las crea.
        $receta = crearReceta($datos, $idAdministrador);
        $conexion->commit();
        return $receta;
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
}

function actualizarRecetaAdmin(int $id, array $datos, int $idAdministrador): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearAdministradoresActivos($conexion, $idAdministrador);
        $actual = bloquearRecetaAdmin($conexion, $id);
        $datos = validarDatosReceta(array_replace($actual, $datos));
        // El autor y la foto no se modifican con este formulario.
        $consulta = $conexion->prepare(
            'UPDATE recetas SET titulo = :titulo, ingredientes = :ingredientes,
             preparacion = :preparacion, minutos = :minutos, id_categoria = :id_categoria
             WHERE id = :id'
        );
        $consulta->execute([
            'titulo' => $datos['titulo'], 'ingredientes' => $datos['ingredientes'],
            'preparacion' => $datos['preparacion'], 'minutos' => $datos['minutos'],
            'id_categoria' => $datos['id_categoria'], 'id' => $id
        ]);
        // Un guardado sin cambios tambien es correcto: la receta esta bloqueada.
        $conexion->commit();
        return ['id' => $id];
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        if ($error instanceof PDOException && (int) ($error->errorInfo[1] ?? 0) === 1452) {
            throw new InvalidArgumentException('La categoria seleccionada ya no existe.', 0, $error);
        }
        throw $error;
    }
}

function borrarRecetaAdmin(int $id, int $idAdministrador): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        bloquearAdministradoresActivos($conexion, $idAdministrador);
        $receta = bloquearRecetaAdmin($conexion, $id);
        $consulta = $conexion->prepare('DELETE FROM recetas WHERE id = :id');
        $consulta->execute(['id' => $id]);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
    eliminarArchivoImagen($receta['imagen']);
    return ['id' => $id];
}
