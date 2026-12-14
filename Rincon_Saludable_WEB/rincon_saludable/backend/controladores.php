<?php

function estadoHttp(array $p): never {
    $cantidad = (int) obtenerConexion()->query('SELECT COUNT(*) FROM categorias')->fetchColumn();
    responderJson(['ok' => true, 'mensaje' => 'Conexion correcta con la base de datos.', 'categorias' => $cantidad]);
}
function registrarHttp(array $p): never
{
    responderJson(['ok' => true, 'mensaje' => 'Usuario registrado correctamente.', 'usuario' => registrarUsuario(leerDatosJson())], 201);
}

function loginHttp(array $p): never {
    $sesion = iniciarSesion(leerDatosJson());
    responderJson(['ok' => true, 'mensaje' => 'Sesion iniciada correctamente.'] + $sesion);
}
function sesionHttp(array $p): never
{
    responderJson(['ok' => true, 'mensaje' => 'Sesion activa.', 'usuario' => obtenerUsuarioActual(), 'csrf_token' => $_SESSION['csrf_token']]);
}

function logoutHttp(array $p): never {
    usuarioParaEscritura();
    $parametros = session_get_cookie_params(); $nombre = session_name(); $_SESSION = [];
    if (!session_destroy()) throw new RuntimeException('No se pudo cerrar la sesion.');
    setcookie($nombre, '', ['expires' => time() - 3600, 'path' => $parametros['path'], 'domain' => $parametros['domain'], 'secure' => $parametros['secure'], 'httponly' => $parametros['httponly'], 'samesite' => $parametros['samesite'] ?? 'Lax']);
    responderJson(['ok' => true, 'mensaje' => 'Sesion cerrada correctamente.']);
}
function categoriasHttp(array $p): never
{
    obtenerUsuarioActual();
    responderJson(['ok' => true, 'categorias' => listarCategorias()]);
}

function usuariosHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'usuarios' => buscarUsuarios($_GET['buscar'] ?? '', $u['id'])]);
}

function recetasHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'recetas' => listarMisRecetas($u['id'])]);
}

function recetaHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'receta' => obtenerMiReceta(idRuta($p), $u['id'])]);
}

function crearRecetaHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'receta' => crearReceta(leerDatosJson(), $u['id'])], 201);
}

function editarRecetaHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'receta' => actualizarReceta(idRuta($p), leerDatosJson(), $u['id'])]);
}

function borrarRecetaHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'receta' => borrarReceta(idRuta($p), $u['id'])]);
}

function recibidasHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'recetas' => listarRecetasRecibidas($u['id'])]);
}

function destinatariosHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'usuarios' => listarDestinatarios(idRuta($p), $u['id'])]);
}

function guardarDestinatariosHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'compartida' => guardarDestinatarios(idRuta($p), leerDatosJson(), $u['id'])]);
}

function imagenHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderImagen(obtenerImagenVisible(idRuta($p), $u['id'], $u['rol'] === 'administrador'), 'receta-' . idRuta($p));
}

function subirImagenHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'receta' => subirImagenReceta(idRuta($p), archivoSubido(), $u['id'])]);
}

function quitarImagenHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'receta' => quitarImagenReceta(idRuta($p), $u['id'])]);
}

function perfilHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderJson(['ok' => true, 'perfil' => obtenerMiPerfil($u['id'])]);
}

function editarPerfilHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'perfil' => actualizarMiPerfil($u['id'], leerDatosJson())]);
}

function fotoPerfilHttp(array $p): never
{
    $u = obtenerUsuarioActual();
    responderImagen(obtenerFotoPerfil($u['id']), 'perfil');
}

function subirFotoPerfilHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'perfil' => subirFotoPerfil($u['id'], archivoSubido())]);
}

function quitarFotoPerfilHttp(array $p): never
{
    $u = usuarioParaEscritura();
    responderJson(['ok' => true, 'perfil' => quitarFotoPerfil($u['id'])]);
}

function categoriasAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'categorias' => listarCategoriasAdmin()]);
}

function categoriaAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'categoria' => obtenerCategoriaAdmin(idRuta($p))]);
}

function crearCategoriaAdminHttp(array $p): never
{
    usuarioParaEscritura(true);
    responderJson(['ok' => true, 'categoria' => crearCategoriaAdmin(leerDatosJson())], 201);
}

function editarCategoriaAdminHttp(array $p): never
{
    usuarioParaEscritura(true);
    responderJson(['ok' => true, 'categoria' => actualizarCategoriaAdmin(idRuta($p), leerDatosJson())]);
}

function borrarCategoriaAdminHttp(array $p): never
{
    usuarioParaEscritura(true);
    responderJson(['ok' => true, 'categoria' => borrarCategoriaAdmin(idRuta($p))]);
}

function usuariosAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'usuarios' => listarUsuariosAdmin()]);
}

function usuarioAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'usuario' => obtenerUsuarioAdmin(idRuta($p))]);
}

function crearUsuarioAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'usuario' => crearUsuarioAdmin(leerDatosJson(), $u['id'])], 201);
}

function editarUsuarioAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'usuario' => actualizarUsuarioAdmin(idRuta($p), leerDatosJson(), $u['id'])]);
}

function borrarUsuarioAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'usuario' => borrarUsuarioAdmin(idRuta($p), $u['id'])]);
}

function recetasAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'recetas' => listarRecetasAdmin()]);
}

function recetaAdminHttp(array $p): never
{
    exigirAdministrador();
    responderJson(['ok' => true, 'receta' => obtenerRecetaAdmin(idRuta($p))]);
}

function crearRecetaAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'receta' => crearRecetaAdmin(leerDatosJson(), $u['id'])], 201);
}

function editarRecetaAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'receta' => actualizarRecetaAdmin(idRuta($p), leerDatosJson(), $u['id'])]);
}

function borrarRecetaAdminHttp(array $p): never
{
    $u = usuarioParaEscritura(true);
    responderJson(['ok' => true, 'receta' => borrarRecetaAdmin(idRuta($p), $u['id'])]);
}

