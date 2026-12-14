<?php
// Actualizacion de estructura, sin importar datos ni reemplazar cuentas.
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require_once __DIR__ . '/../backend/conexion.php';
require_once __DIR__ . '/../backend/migraciones.php';
try {
    $conexion = obtenerConexion();
    asegurarVersionSesiones($conexion);
    if ((int) $conexion->query('SELECT COUNT(*) FROM recetas WHERE minutos < 1')->fetchColumn() > 0) {
        throw new RuntimeException('Hay recetas con tiempo menor a 1. Corregilas antes de aplicar la restriccion. No se modificaron sus datos.');
    }
    $consulta = $conexion->query("SELECT CHECK_CLAUSE FROM information_schema.CHECK_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND CONSTRAINT_NAME = 'ck_recetas_minutos'");
    $clausula = $consulta->fetchColumn();
    $normalizada = $clausula === false ? '' : preg_replace('/[\\s`\(\)]/', '', strtolower($clausula));
    if ($normalizada !== 'minutos>=1') {
        if ($clausula !== false) {
            $maria = stripos((string) $conexion->getAttribute(PDO::ATTR_SERVER_VERSION), 'MariaDB') !== false;
            $conexion->exec('ALTER TABLE recetas DROP ' . ($maria ? 'CONSTRAINT' : 'CHECK') . ' ck_recetas_minutos');
        }
        $conexion->exec('ALTER TABLE recetas ADD CONSTRAINT ck_recetas_minutos CHECK (minutos >= 1)');
    }
    echo "Base actualizada: version de sesiones y minutos >= 1. Cuentas, recetas y fotos conservadas.\n";
} catch (Throwable $error) {
    fwrite(STDERR, $error->getMessage() . "\n");
    exit(1);
}
