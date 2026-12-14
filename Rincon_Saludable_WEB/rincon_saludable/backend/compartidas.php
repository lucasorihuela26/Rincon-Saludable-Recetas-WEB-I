<?php

require_once __DIR__ . '/recetas.php';

function buscarUsuarios($busqueda, int $idUsuario): array
{
    if (!is_string($busqueda)) {
        throw new InvalidArgumentException('La busqueda debe ser texto.');
    }
    $busqueda = trim($busqueda);
    if (mb_strlen($busqueda, 'UTF-8') < 2 || mb_strlen($busqueda, 'UTF-8') > 100) {
        throw new InvalidArgumentException('Busca entre 2 y 100 caracteres de un nombre o correo.');
    }

    // Escapar comodines para que la busqueda trate % y _ como texto literal.
    $patron = '%' . strtr($busqueda, ['!' => '!!', '%' => '!%', '_' => '!_']) . '%';
    $consulta = obtenerConexion()->prepare(
        "SELECT id, nombre, email FROM usuarios
         WHERE activo = 1 AND id <> :id_usuario
           AND (nombre LIKE :nombre ESCAPE '!' OR email LIKE :email ESCAPE '!')
         ORDER BY nombre, id LIMIT 20"
    );
    $consulta->execute(['id_usuario' => $idUsuario, 'nombre' => $patron, 'email' => $patron]);
    $usuarios = $consulta->fetchAll();
    foreach ($usuarios as &$usuario) {
        $usuario['id'] = (int) $usuario['id'];
    }
    unset($usuario);
    return $usuarios;
}

function listarDestinatarios(int $idReceta, int $idUsuario): array
{
    obtenerMiReceta($idReceta, $idUsuario);
    $consulta = obtenerConexion()->prepare(
        'SELECT u.id, u.nombre, u.email, u.activo
         FROM recetas_compartidas rc
         JOIN usuarios u ON u.id = rc.id_usuario
         WHERE rc.id_receta = :id_receta ORDER BY u.nombre, u.id'
    );
    $consulta->execute(['id_receta' => $idReceta]);
    $usuarios = $consulta->fetchAll();
    foreach ($usuarios as &$usuario) {
        $usuario['id'] = (int) $usuario['id'];
        $usuario['activo'] = (int) $usuario['activo'];
    }
    unset($usuario);
    return $usuarios;
}

function guardarDestinatarios(int $idReceta, array $datos, int $idUsuario): array
{
    obtenerMiReceta($idReceta, $idUsuario);
    if (!is_array($datos['usuarios'] ?? null) || count($datos['usuarios']) > 100) {
        throw new InvalidArgumentException('Envia una lista de hasta 100 usuarios.');
    }

    $ids = [];
    foreach ($datos['usuarios'] as $valor) {
        $id = enteroPositivoReceta($valor, 'Destinatario');
        if ($id === $idUsuario) {
            throw new InvalidArgumentException('Tu receta ya es tuya. Selecciona otros usuarios.');
        }
        $ids[] = $id;
    }
    $ids = array_values(array_unique($ids));
    sort($ids, SORT_NUMERIC);

    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        // Bloquear la receta y volver a comprobar el autor dentro de la transaccion.
        $consulta = $conexion->prepare(
            'SELECT id FROM recetas WHERE id = :id AND id_usuario = :id_usuario FOR UPDATE'
        );
        $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
        if ($consulta->fetch() === false) {
            throw new OutOfBoundsException('La receta no existe o no te pertenece.');
        }

        if ($ids !== []) {
            $marcas = implode(',', array_fill(0, count($ids), '?'));
            $consulta = $conexion->prepare(
                'SELECT id FROM usuarios WHERE activo = 1 AND id IN (' . $marcas . ')
                 ORDER BY id FOR UPDATE'
            );
            $consulta->execute($ids);
            if (count($consulta->fetchAll()) !== count($ids)) {
                throw new InvalidArgumentException('Algun destinatario no existe o esta inactivo.');
            }
        }

        // La seleccion enviada reemplaza a la anterior. Una lista vacia quita el acceso.
        $consulta = $conexion->prepare('DELETE FROM recetas_compartidas WHERE id_receta = :id');
        $consulta->execute(['id' => $idReceta]);
        $insertar = $conexion->prepare(
            'INSERT INTO recetas_compartidas (id_receta, id_usuario) VALUES (:receta, :usuario)'
        );
        foreach ($ids as $id) {
            $insertar->execute(['receta' => $idReceta, 'usuario' => $id]);
        }
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }

    return ['id_receta' => $idReceta, 'cantidad' => count($ids)];
}

function listarRecetasRecibidas(int $idUsuario): array
{
    $consulta = obtenerConexion()->prepare(
        'SELECT r.*, c.nombre AS categoria, u.nombre AS autor, rc.compartido_en
         FROM recetas_compartidas rc
         JOIN recetas r ON r.id = rc.id_receta
         JOIN usuarios u ON u.id = r.id_usuario
         LEFT JOIN categorias c ON c.id = r.id_categoria
         WHERE rc.id_usuario = :id_usuario AND u.activo = 1
         ORDER BY rc.compartido_en DESC, r.id DESC'
    );
    $consulta->execute(['id_usuario' => $idUsuario]);
    $recetas = $consulta->fetchAll();
    foreach ($recetas as &$receta) {
        $receta['id'] = (int) $receta['id'];
        $receta['id_usuario'] = (int) $receta['id_usuario'];
        $receta['minutos'] = (int) $receta['minutos'];
        $receta['id_categoria'] = $receta['id_categoria'] === null
            ? null : (int) $receta['id_categoria'];
    }
    unset($receta);
    return $recetas;
}
