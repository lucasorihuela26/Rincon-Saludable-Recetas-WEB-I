<?php

require_once __DIR__ . '/conexion.php';

function listarCategorias(): array
{
    $consulta = obtenerConexion()->query(
        'SELECT id, nombre FROM categorias ORDER BY nombre'
    );
    $categorias = $consulta->fetchAll();

    foreach ($categorias as &$categoria) {
        $categoria['id'] = (int) $categoria['id'];
    }
    unset($categoria);

    return $categorias;
}

function listarMisRecetas(int $idUsuario): array
{
    $consulta = obtenerConexion()->prepare(
        'SELECT r.*, c.nombre AS categoria
         FROM recetas r
         LEFT JOIN categorias c ON c.id = r.id_categoria
         WHERE r.id_usuario = :id_usuario
         ORDER BY r.creado_en DESC, r.id DESC'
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

function enteroPositivoReceta($valor, string $campo): int
{
    if (!is_int($valor) && !is_string($valor)) {
        throw new InvalidArgumentException($campo . ' debe ser un entero positivo.');
    }

    $numero = filter_var($valor, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1, 'max_range' => 4294967295]
    ]);

    if ($numero === false) {
        throw new InvalidArgumentException($campo . ' debe ser un entero positivo valido.');
    }

    return $numero;
}

function validarDatosReceta(array $datos): array
{
    foreach (['titulo', 'ingredientes', 'preparacion'] as $campo) {
        if (!is_string($datos[$campo] ?? null) || trim($datos[$campo]) === '') {
            throw new InvalidArgumentException('Completa el campo ' . $campo . '.');
        }
    }

    $titulo = trim($datos['titulo']);
    $ingredientes = trim($datos['ingredientes']);
    $preparacion = trim($datos['preparacion']);

    if (mb_strlen($titulo, 'UTF-8') > 150) {
        throw new InvalidArgumentException('El titulo no puede superar los 150 caracteres.');
    }

    if (strlen($ingredientes) > 65535 || strlen($preparacion) > 65535) {
        throw new InvalidArgumentException('El texto de la receta es demasiado largo.');
    }

    $minutos = enteroPositivoReceta($datos['minutos'] ?? null, 'Minutos');
    $idCategoria = $datos['id_categoria'] ?? null;

    // La categoria es opcional. Una receta sin categoria tambien debe listarse.
    if ($idCategoria === '') {
        $idCategoria = null;
    }
    if ($idCategoria !== null) {
        $idCategoria = enteroPositivoReceta($idCategoria, 'Categoria');
        $consulta = obtenerConexion()->prepare('SELECT id FROM categorias WHERE id = :id');
        $consulta->execute(['id' => $idCategoria]);

        if ($consulta->fetch() === false) {
            throw new InvalidArgumentException('La categoria seleccionada no existe.');
        }
    }

    return [
        'titulo' => $titulo,
        'ingredientes' => $ingredientes,
        'preparacion' => $preparacion,
        'minutos' => $minutos,
        'id_categoria' => $idCategoria,
    ];
}

function crearReceta(array $datos, int $idUsuario): array
{
    // La API debe tomar este id de la sesion, nunca del formulario.
    if ($idUsuario < 1) {
        throw new UnexpectedValueException('Debes iniciar sesion.');
    }

    $datos = validarDatosReceta($datos);
    $conexion = obtenerConexion();
    $consulta = $conexion->prepare(
        'INSERT INTO recetas
            (id_usuario, id_categoria, titulo, ingredientes, preparacion, minutos)
         VALUES
            (:id_usuario, :id_categoria, :titulo, :ingredientes, :preparacion, :minutos)'
    );

    try {
        $consulta->execute([
            'id_usuario' => $idUsuario,
            'id_categoria' => $datos['id_categoria'],
            'titulo' => $datos['titulo'],
            'ingredientes' => $datos['ingredientes'],
            'preparacion' => $datos['preparacion'],
            'minutos' => $datos['minutos'],
        ]);
    } catch (PDOException $error) {
        // Puede ocurrir si se borro el usuario o la categoria durante la peticion.
        if ((int) ($error->errorInfo[1] ?? 0) === 1452) {
            throw new InvalidArgumentException(
                'El usuario o la categoria ya no existe. Actualiza la pagina.', 0, $error
            );
        }
        throw $error;
    }

    return ['id' => (int) $conexion->lastInsertId()];
}

function obtenerMiReceta(int $idReceta, int $idUsuario): array
{
    $consulta = obtenerConexion()->prepare(
        'SELECT r.*, c.nombre AS categoria
         FROM recetas r
         LEFT JOIN categorias c ON c.id = r.id_categoria
         WHERE r.id = :id AND r.id_usuario = :id_usuario'
    );
    $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
    $receta = $consulta->fetch();

    if ($receta === false) {
        throw new OutOfBoundsException('La receta no existe o no te pertenece.');
    }

    $receta['id'] = (int) $receta['id'];
    $receta['id_usuario'] = (int) $receta['id_usuario'];
    $receta['minutos'] = (int) $receta['minutos'];
    $receta['id_categoria'] = $receta['id_categoria'] === null
        ? null : (int) $receta['id_categoria'];

    return $receta;
}

function actualizarReceta(int $idReceta, array $datos, int $idUsuario): array
{
    // Autorizar antes de validar. PATCH tambien permite cambios parciales.
    $actual = obtenerMiReceta($idReceta, $idUsuario);
    $datos = validarDatosReceta(array_replace($actual, $datos));
    $consulta = obtenerConexion()->prepare(
        'UPDATE recetas
         SET id_categoria = :id_categoria, titulo = :titulo,
             ingredientes = :ingredientes, preparacion = :preparacion,
             minutos = :minutos
         WHERE id = :id AND id_usuario = :id_usuario'
    );

    try {
        $consulta->execute([
            'id_categoria' => $datos['id_categoria'],
            'titulo' => $datos['titulo'],
            'ingredientes' => $datos['ingredientes'],
            'preparacion' => $datos['preparacion'],
            'minutos' => $datos['minutos'],
            'id' => $idReceta,
            'id_usuario' => $idUsuario,
        ]);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1452) {
            throw new InvalidArgumentException(
                'La categoria ya no existe. Actualiza la pagina.', 0, $error
            );
        }
        throw $error;
    }

    // MySQL puede informar cero filas cambiadas si se guardo sin cambios.
    // Eso no es un error: comprobar que la receta todavia pertenece al usuario.
    if ($consulta->rowCount() === 0) {
        obtenerMiReceta($idReceta, $idUsuario);
    }

    return ['id' => $idReceta];
}

function borrarReceta(int $idReceta, int $idUsuario): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        // Evitar que una subida concurrente deje una imagen sin receta.
        $consulta = $conexion->prepare(
            'SELECT imagen FROM recetas WHERE id = :id AND id_usuario = :id_usuario FOR UPDATE'
        );
        $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
        $receta = $consulta->fetch();
        if ($receta === false) {
            throw new OutOfBoundsException('La receta no existe o no te pertenece.');
        }

        $consulta = $conexion->prepare(
            'DELETE FROM recetas WHERE id = :id AND id_usuario = :id_usuario'
        );
        $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }

    eliminarArchivoImagen($receta['imagen']);
    return ['id' => $idReceta];
}

function rutaArchivoImagen(?string $nombre): ?string
{
    // Nunca aceptar rutas ni nombres suministrados por el navegador.
    if ($nombre === null || !preg_match('/\A[a-f0-9]{32}\.(jpg|png|webp)\z/', $nombre)) {
        return null;
    }
    return __DIR__ . '/../storage/imagenes/' . $nombre;
}

function eliminarArchivoImagen(?string $nombre): void
{
    $ruta = rutaArchivoImagen($nombre);
    if ($ruta !== null && is_file($ruta) && !@unlink($ruta)) {
        // La operacion en BD ya termino; no pedir al usuario que la repita.
        error_log('Rincon Saludable: no se pudo limpiar una imagen anterior.');
    }
}
