<?php
class ConfiguracionException extends RuntimeException {}
function cargarConfiguracion(): array
{
    static $config;
    if ($config !== null) return $config;
    $archivo = __DIR__ . '/../config/config.php';
    if (!is_file($archivo)) throw new ConfiguracionException('Copia config/config.example.php a config/config.php y completa tus datos de conexion.');
    $valor = require $archivo;
    if (!is_array($valor)) throw new ConfiguracionException('La configuracion debe devolver un arreglo PHP.');
    foreach (['db_host', 'db_nombre', 'db_usuario', 'db_clave'] as $clave) {
        if (!isset($valor[$clave]) || !is_string($valor[$clave])) throw new ConfiguracionException('Revisa los datos de conexion en config/config.php.');
    }
    $config = $valor;
    return $config;
}
function obtenerConexion(): PDO
{
    static $conexion = null;
    if ($conexion === null) {
        $c = cargarConfiguracion();
        $dsn = 'mysql:host=' . $c['db_host'] . ';port=' . ($c['db_port'] ?? 3306) . ';dbname=' . $c['db_nombre'] . ';charset=utf8mb4';
        $conexion = new PDO($dsn, $c['db_usuario'], $c['db_clave'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false]);
    }
    return $conexion;
}
