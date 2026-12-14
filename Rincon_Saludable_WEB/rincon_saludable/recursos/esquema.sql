-- Rincon Saludable - Estructura inicial de la base de datos.
-- Importar una sola vez en una base vacia previamente seleccionada.
-- No crea bases ni usuarios de MySQL: compatible con un hosting sin acceso root.

SET NAMES utf8mb4;

-- Usuarios del sitio. PHP guardara el resultado de password_hash().
CREATE TABLE usuarios (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('usuario', 'administrador') NOT NULL DEFAULT 'usuario',
    activo TINYINT(1) NOT NULL DEFAULT 1,
    version_sesion INT UNSIGNED NOT NULL DEFAULT 1,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos opcionales de Mi perfil. Separados para conservar las cuentas existentes.
CREATE TABLE perfiles_usuarios (
    id_usuario INT UNSIGNED NOT NULL PRIMARY KEY,
    descripcion VARCHAR(500) NOT NULL DEFAULT '',
    foto VARCHAR(255) NULL,
    CONSTRAINT fk_perfil_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Categorias que podra administrar el administrador.
CREATE TABLE categorias (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cada receta pertenece a un usuario y puede tener una categoria.
-- imagen guarda una referencia al archivo, no sus bytes.
CREATE TABLE recetas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT UNSIGNED NOT NULL,
    id_categoria INT UNSIGNED NULL,
    titulo VARCHAR(150) NOT NULL,
    ingredientes TEXT NOT NULL,
    preparacion TEXT NOT NULL,
    minutos INT UNSIGNED NOT NULL,
    imagen VARCHAR(255) NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_recetas_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_recetas_categoria FOREIGN KEY (id_categoria)
        REFERENCES categorias(id) ON DELETE SET NULL,
    CONSTRAINT ck_recetas_minutos CHECK (minutos >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Un registro por receta y destinatario. No permite compartirla dos veces
-- con la misma persona. Los permisos se comprobaran tambien en la API.
CREATE TABLE recetas_compartidas (
    id_receta INT UNSIGNED NOT NULL,
    id_usuario INT UNSIGNED NOT NULL,
    compartido_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_receta, id_usuario),
    INDEX idx_compartidas_usuario (id_usuario),
    CONSTRAINT fk_compartidas_receta FOREIGN KEY (id_receta)
        REFERENCES recetas(id) ON DELETE CASCADE,
    CONSTRAINT fk_compartidas_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ajustes iniciales. El instalador permitira elegir estos valores.
CREATE TABLE configuracion (
    clave VARCHAR(50) PRIMARY KEY,
    valor VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO categorias (nombre) VALUES
    ('Desayunos'),
    ('Almuerzos'),
    ('Meriendas'),
    ('Cenas');

INSERT INTO configuracion (clave, valor) VALUES
    ('nombre_sitio', 'Rincón Saludable'),
    ('tema', 'natural');
