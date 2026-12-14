<?php
// Actualizacion no destructiva para instalaciones anteriores al 08/12/2026.
function asegurarVersionSesiones(PDO $conexion): void
{
    static $lista = false;
    if ($lista) return;
    try { $conexion->query('SELECT version_sesion FROM usuarios LIMIT 0'); }
    catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) !== 1054) throw $error;
        try { $conexion->exec('ALTER TABLE usuarios ADD COLUMN version_sesion INT UNSIGNED NOT NULL DEFAULT 1'); }
        catch (PDOException $carrera) { if ((int) ($carrera->errorInfo[1] ?? 0) !== 1060) throw $carrera; }
    }
    $lista = true;
}
