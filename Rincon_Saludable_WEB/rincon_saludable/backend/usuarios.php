<?php

require_once __DIR__ . '/conexion.php';

function registrarUsuario(array $datos): array
{
    // Comprobar que se recibieron los tres campos como texto.
    if (!is_string($datos['nombre'] ?? null)
        || !is_string($datos['email'] ?? null)
        || !is_string($datos['clave'] ?? null)) {
        throw new InvalidArgumentException(
            'Completa nombre, email y clave.'
        );
    }

    $nombre = trim($datos['nombre']);
    $email = strtolower(trim($datos['email']));
    $clave = $datos['clave'];

    if ($nombre === '' || mb_strlen($nombre, 'UTF-8') > 100) {
        throw new InvalidArgumentException(
            'El nombre debe tener entre 1 y 100 caracteres.'
        );
    }

    if (strlen($email) > 190
        || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new InvalidArgumentException(
            'Ingresa un email valido.'
        );
    }

    // Con bcrypt, las claves no deben superar los 72 bytes.
    if (strlen($clave) < 8 || strlen($clave) > 72
        || strpos($clave, "\0") !== false) {
        throw new InvalidArgumentException(
            'La clave debe tener entre 8 y 72 bytes y no contener caracteres nulos.'
        );
    }

    $conexion = obtenerConexion();
    $hash = password_hash($clave, PASSWORD_DEFAULT);

    // El registro siempre crea un usuario común.
    $sql = "INSERT INTO usuarios
                (nombre, email, password_hash, rol)
            VALUES
                (:nombre, :email, :password_hash, 'usuario')";

    try {
        $consulta = $conexion->prepare($sql);

        $consulta->execute([
            'nombre' => $nombre,
            'email' => $email,
            'password_hash' => $hash,
        ]);

    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            throw new DomainException(
                'Ese email ya esta registrado.',
                0,
                $error
            );
        }

        throw $error;
    }

    // La respuesta no incluye la contraseña ni su hash.
    return [
        'id' => (int) $conexion->lastInsertId(),
        'nombre' => $nombre,
        'email' => $email,
        'rol' => 'usuario',
    ];
}