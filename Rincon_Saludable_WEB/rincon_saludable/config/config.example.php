<?php
// Copiar a config.php y completar con el usuario de esta base (no root).
return [
    'db_host' => '127.0.0.1',
    'db_port' => 3306,
    'db_nombre' => 'rincon_saludable',
    'db_usuario' => 'rincon_usuario',
    'db_clave' => 'CAMBIAR_POR_UNA_CLAVE_SEGURA',
    // URL exacta del frontend de desarrollo. Ajustar si se cambia ng serve --port.
    'cors_origins' => ['http://localhost:4200'],
];
