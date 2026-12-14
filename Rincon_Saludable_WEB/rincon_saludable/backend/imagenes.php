<?php

require_once __DIR__ . '/recetas.php';

function prepararDirectorioImagenes(): void
{
    $directorio = __DIR__ . '/../storage/imagenes';
    if (!is_dir($directorio) && !@mkdir($directorio, 0750, true) && !is_dir($directorio)) {
        throw new RuntimeException('No se pudo crear el directorio de imagenes.');
    }

    // En Apache/XAMPP, los archivos se sirven exclusivamente a traves de la API.
    $guardia = $directorio . '/.htaccess';
    $contenido = "Require all denied\n";
    if (!is_file($guardia)) {
        if (@file_put_contents($guardia, $contenido, LOCK_EX) === false) {
            throw new RuntimeException('No se pudo proteger el directorio de imagenes.');
        }
    }
    if (@file_get_contents($guardia) !== $contenido) {
        throw new RuntimeException('El directorio de imagenes no tiene la proteccion esperada.');
    }
}

function bloquearRecetaImagen(PDO $conexion, int $idReceta, int $idUsuario): array
{
    $consulta = $conexion->prepare(
        'SELECT imagen FROM recetas WHERE id = :id AND id_usuario = :id_usuario FOR UPDATE'
    );
    $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
    $receta = $consulta->fetch();
    if ($receta === false) {
        throw new OutOfBoundsException('La receta no existe o no te pertenece.');
    }
    return $receta;
}

function validarArchivoImagen(array $archivo): array
{
    $error = $archivo['error'] ?? UPLOAD_ERR_NO_FILE;
    if ($error === UPLOAD_ERR_INI_SIZE || $error === UPLOAD_ERR_FORM_SIZE) {
        throw new InvalidArgumentException('La imagen supera el limite del servidor. Proba con una mas pequena.');
    }
    if ($error !== UPLOAD_ERR_OK || !is_string($archivo['tmp_name'] ?? null)
        || !is_uploaded_file($archivo['tmp_name'])) {
        throw new InvalidArgumentException('No se recibio una imagen valida. Revisa el archivo y el limite de subida del servidor.');
    }

    $temporal = $archivo['tmp_name'];
    $tamano = filesize($temporal);
    if ($tamano === false || $tamano < 1 || $tamano > 5 * 1024 * 1024) {
        throw new InvalidArgumentException('La imagen debe pesar como maximo 5 MB.');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($temporal);
    $formatos = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    if (!isset($formatos[$mime])) {
        throw new InvalidArgumentException('Usa una imagen JPG, PNG o WEBP.');
    }
    $dimensiones = @getimagesize($temporal);
    if ($dimensiones === false || ($dimensiones['mime'] ?? '') !== $mime
        || $dimensiones[0] < 1 || $dimensiones[1] < 1
        || $dimensiones[0] > 12000 || $dimensiones[1] > 12000
        || $dimensiones[0] * $dimensiones[1] > 40000000) {
        throw new InvalidArgumentException('La imagen no es valida o supera los 40 megapixeles.');
    }

    return ['temporal' => $temporal, 'extension' => $formatos[$mime]];
}

function subirImagenReceta(int $idReceta, array $archivo, int $idUsuario): array
{
    obtenerMiReceta($idReceta, $idUsuario);
    $validado = validarArchivoImagen($archivo);
    $temporal = $validado['temporal'];
    prepararDirectorioImagenes();
    $nombre = bin2hex(random_bytes(16)) . '.' . $validado['extension'];
    $ruta = rutaArchivoImagen($nombre);
    if ($ruta === null || !move_uploaded_file($temporal, $ruta)) {
        throw new RuntimeException('No se pudo guardar la imagen.');
    }

    $conexion = obtenerConexion();
    try {
        $conexion->beginTransaction();
        $anterior = bloquearRecetaImagen($conexion, $idReceta, $idUsuario);
        $consulta = $conexion->prepare(
            'UPDATE recetas SET imagen = :imagen WHERE id = :id AND id_usuario = :id_usuario'
        );
        $consulta->execute(['imagen' => $nombre, 'id' => $idReceta, 'id_usuario' => $idUsuario]);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        eliminarArchivoImagen($nombre);
        throw $error;
    }
    eliminarArchivoImagen($anterior['imagen']);
    return ['id' => $idReceta, 'imagen' => $nombre];
}

function quitarImagenReceta(int $idReceta, int $idUsuario): array
{
    $conexion = obtenerConexion();
    $conexion->beginTransaction();
    try {
        $anterior = bloquearRecetaImagen($conexion, $idReceta, $idUsuario);
        $consulta = $conexion->prepare(
            'UPDATE recetas SET imagen = NULL WHERE id = :id AND id_usuario = :id_usuario'
        );
        $consulta->execute(['id' => $idReceta, 'id_usuario' => $idUsuario]);
        $conexion->commit();
    } catch (Throwable $error) {
        if ($conexion->inTransaction()) $conexion->rollBack();
        throw $error;
    }
    eliminarArchivoImagen($anterior['imagen']);
    return ['id' => $idReceta, 'imagen' => null];
}

function obtenerImagenVisible(int $idReceta, int $idUsuario, bool $esAdministrador = false): array
{
    $consulta = obtenerConexion()->prepare(
        'SELECT r.imagen FROM recetas r
         JOIN usuarios u ON u.id = r.id_usuario
         WHERE r.id = :id AND (
             :administrador = 1 OR r.id_usuario = :autor
             OR (u.activo = 1 AND EXISTS (
                 SELECT 1 FROM recetas_compartidas rc
                 WHERE rc.id_receta = r.id AND rc.id_usuario = :destinatario
             ))
         )'
    );
    // Este permiso lo determina el rol consultado en BD por la API.
    $consulta->execute([
        'id' => $idReceta, 'autor' => $idUsuario, 'destinatario' => $idUsuario,
        'administrador' => $esAdministrador ? 1 : 0
    ]);
    $receta = $consulta->fetch();
    $ruta = $receta === false ? null : rutaArchivoImagen($receta['imagen']);
    if ($ruta === null || !is_file($ruta) || !is_readable($ruta)) {
        throw new OutOfBoundsException('La imagen no existe o no tenes acceso.');
    }

    $extension = pathinfo($ruta, PATHINFO_EXTENSION);
    $tipos = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];
    return ['ruta' => $ruta, 'mime' => $tipos[$extension], 'extension' => $extension];
}
