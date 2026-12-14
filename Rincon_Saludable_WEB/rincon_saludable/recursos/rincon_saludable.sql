-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 08-12-2026 a las 19:38:07
-- Versión del servidor: 10.11.19-MariaDB
-- Versión de PHP: 8.5.13

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `rincon_saludable`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `categorias`
--

CREATE TABLE `categorias` (
  `id` int(10) UNSIGNED NOT NULL,
  `nombre` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `categorias`
--

INSERT INTO `categorias` (`id`, `nombre`) VALUES
(2, 'Almuerzos'),
(4, 'Cenas'),
(1, 'Desayunos'),
(3, 'Meriendas');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `configuracion`
--

CREATE TABLE `configuracion` (
  `clave` varchar(50) NOT NULL,
  `valor` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `configuracion`
--

INSERT INTO `configuracion` (`clave`, `valor`) VALUES
('nombre_sitio', 'Rincón Saludable'),
('tema', 'natural');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `perfiles_usuarios`
--

CREATE TABLE `perfiles_usuarios` (
  `id_usuario` int(10) UNSIGNED NOT NULL,
  `descripcion` varchar(500) NOT NULL DEFAULT '',
  `foto` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `perfiles_usuarios`
--

INSERT INTO `perfiles_usuarios` (`id_usuario`, `descripcion`, `foto`) VALUES
(1, 'me gusta comer', '0f659a60be9c3ad15e2414f854e9fab1.jpg');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `recetas`
--

CREATE TABLE `recetas` (
  `id` int(10) UNSIGNED NOT NULL,
  `id_usuario` int(10) UNSIGNED NOT NULL,
  `id_categoria` int(10) UNSIGNED DEFAULT NULL,
  `titulo` varchar(150) NOT NULL,
  `ingredientes` text NOT NULL,
  `preparacion` text NOT NULL,
  `minutos` int(10) UNSIGNED NOT NULL,
  `imagen` varchar(255) DEFAULT NULL,
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  `actualizado_en` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  CONSTRAINT `ck_recetas_minutos` CHECK (`minutos` >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `recetas`
--

INSERT INTO `recetas` (`id`, `id_usuario`, `id_categoria`, `titulo`, `ingredientes`, `preparacion`, `minutos`, `imagen`, `creado_en`, `actualizado_en`) VALUES
(1, 1, 2, 'Ensalada saludable', 'Lechuga, tomate y zanahoria', 'Lavar, cortar y mezclar los ingredientes.', 10, '3895aece262e314666b88412d04c21be.png', '2026-11-29 22:54:29', '2026-12-04 16:18:10'),
(5, 1, 1, 'Avena con banana y canela', '½ taza de avena, 1 taza de leche, 1 banana y canela a gusto.', 'Calentar la leche con la avena y cocinar a fuego bajo durante 5 minutos, revolviendo. Servir con la banana cortada y espolvorear con canela.', 10, '593033187e781f2ee89bca8b02ee91ee.png', '2026-12-04 16:20:03', '2026-12-04 16:24:32'),
(6, 1, 1, 'Tostadas con palta y tomate', '2 rebanadas de pan integral, ½ palta, 1 tomate pequeño, jugo de limón y sal a gusto.', 'Tostar el pan. Pisar la palta con unas gotas de limón y una pizca de sal. Untar las tostadas y agregar el tomate cortado.', 10, '1cb3c56f7065e4003edd37c4b7cb99f4.png', '2026-12-04 16:20:54', '2026-12-04 16:24:49'),
(7, 1, 2, 'Ensalada de garbanzos', '1 taza de garbanzos cocidos, 1 tomate, ½ pepino, ½ zanahoria, 1 cucharada de aceite de oliva y jugo de limón.', 'Cortar el tomate y el pepino. Rallar la zanahoria. Mezclar con los garbanzos y condimentar con aceite de oliva y limón.', 15, 'f0effb989b03102eebce15b71f159886.png', '2026-12-04 16:21:15', '2026-12-04 16:25:11'),
(8, 1, 2, 'Arroz con verduras', '½ taza de arroz, 1 taza de agua, ½ cebolla, 1 zanahoria pequeña, ½ zucchini, 1 cucharada de aceite y sal a gusto.', 'Cocinar el arroz con el agua según las indicaciones del paquete. Cortar las verduras y saltearlas con el aceite hasta que estén tiernas. Incorporar el arroz cocido y mezclar.', 30, '5c79d783d50e9fc70ff34e2b60459e93.png', '2026-12-04 16:21:41', '2026-12-04 16:25:30'),
(9, 1, 3, 'Yogur con frutas y avena', '1 pote de yogur natural, ½ banana, ½ manzana y 2 cucharadas de avena.', 'Lavar la manzana y cortar las frutas en pequeños trozos. Colocar el yogur en un recipiente, agregar las frutas y terminar con la avena.', 5, 'eb6c47709cf2f0e79f8ff2ef0883b2a1.png', '2026-12-04 16:22:04', '2026-12-04 16:25:48'),
(10, 1, 4, 'Crema de calabaza y zanahoria', '300 g de calabaza, 1 zanahoria, ½ cebolla, 2 tazas de agua, 1 cucharada de aceite y sal a gusto.', 'Pelar y cortar las verduras. Saltear la cebolla con el aceite, agregar la calabaza, la zanahoria y el agua. Cocinar hasta que estén tiernas. Dejar entibiar, procesar y volver a calentar antes de servir.', 30, 'af88c566c0eb3f257c9b1d600bd8dc1f.png', '2026-12-04 16:22:32', '2026-12-04 16:26:00');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `recetas_compartidas`
--

CREATE TABLE `recetas_compartidas` (
  `id_receta` int(10) UNSIGNED NOT NULL,
  `id_usuario` int(10) UNSIGNED NOT NULL,
  `compartido_en` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `recetas_compartidas`
--

INSERT INTO `recetas_compartidas` (`id_receta`, `id_usuario`, `compartido_en`) VALUES
(1, 3, '2026-12-04 16:18:27'),
(10, 3, '2026-12-07 00:54:37');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `id` int(10) UNSIGNED NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `email` varchar(190) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `rol` enum('usuario','administrador') NOT NULL DEFAULT 'usuario',
  `activo` tinyint(1) NOT NULL DEFAULT 1,
  `creado_en` timestamp NOT NULL DEFAULT current_timestamp(),
  `version_sesion` int(10) UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`id`, `nombre`, `email`, `password_hash`, `rol`, `activo`, `creado_en`, `version_sesion`) VALUES
(1, 'Lucas Prueba', 'lucas.prueba@example.com', '$2y$12$P0UUrx9NXWLk5QlEgugONOg6SbknIfJSG5MQ9DJXgFdq77kwlucDa', 'administrador', 1, '2026-11-28 02:53:13', 1),
(3, 'Ana Prueba', 'ana.prueba@example.com', '$2y$12$oTQqn1eehC7CVf6dlyJrF.zrZ/NmvzvjVROjxyIRjOnI/ntZEVVlu', 'usuario', 1, '2026-11-29 22:57:44', 4);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `categorias`
--
ALTER TABLE `categorias`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `nombre` (`nombre`);

--
-- Indices de la tabla `configuracion`
--
ALTER TABLE `configuracion`
  ADD PRIMARY KEY (`clave`);

--
-- Indices de la tabla `perfiles_usuarios`
--
ALTER TABLE `perfiles_usuarios`
  ADD PRIMARY KEY (`id_usuario`);

--
-- Indices de la tabla `recetas`
--
ALTER TABLE `recetas`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_recetas_usuario` (`id_usuario`),
  ADD KEY `fk_recetas_categoria` (`id_categoria`);

--
-- Indices de la tabla `recetas_compartidas`
--
ALTER TABLE `recetas_compartidas`
  ADD PRIMARY KEY (`id_receta`,`id_usuario`),
  ADD KEY `idx_compartidas_usuario` (`id_usuario`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `categorias`
--
ALTER TABLE `categorias`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT de la tabla `recetas`
--
ALTER TABLE `recetas`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `perfiles_usuarios`
--
ALTER TABLE `perfiles_usuarios`
  ADD CONSTRAINT `fk_perfil_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `recetas`
--
ALTER TABLE `recetas`
  ADD CONSTRAINT `fk_recetas_categoria` FOREIGN KEY (`id_categoria`) REFERENCES `categorias` (`id`) ON DELETE SET NULL,
  ADD CONSTRAINT `fk_recetas_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;

--
-- Filtros para la tabla `recetas_compartidas`
--
ALTER TABLE `recetas_compartidas`
  ADD CONSTRAINT `fk_compartidas_receta` FOREIGN KEY (`id_receta`) REFERENCES `recetas` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_compartidas_usuario` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
