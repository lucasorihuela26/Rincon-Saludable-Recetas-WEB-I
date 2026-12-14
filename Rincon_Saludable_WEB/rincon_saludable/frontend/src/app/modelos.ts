export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: 'usuario' | 'administrador';
  foto?: string | null;
}

export interface PerfilUsuario extends Usuario {
  descripcion: string;
  foto: string | null;
}

export interface RespuestaPerfil extends RespuestaApi {
  perfil: PerfilUsuario;
}

export interface RespuestaApi {
  ok: boolean;
  mensaje?: string;
}

export interface RespuestaSesion extends RespuestaApi {
  usuario: Usuario;
  csrf_token: string;
}

export interface Receta {
  id: number;
  id_usuario: number;
  id_categoria: number | null;
  titulo: string;
  ingredientes: string;
  preparacion: string;
  minutos: number;
  categoria: string | null;
  imagen: string | null;
}

export interface RespuestaRecetas extends RespuestaApi {
  recetas: Receta[];
}

export interface Categoria {
  id: number;
  nombre: string;
}

export interface RespuestaCategorias extends RespuestaApi {
  categorias: Categoria[];
}

export interface DatosReceta {
  titulo: string;
  ingredientes: string;
  preparacion: string;
  minutos: number;
  id_categoria: number | null;
}

export interface RespuestaDetalleReceta extends RespuestaApi {
  receta: Receta;
}

// Crear, editar y borrar devuelven solamente el id confirmado por PHP.
export interface RespuestaCambioReceta extends RespuestaApi {
  receta: { id: number };
}

export interface RespuestaImagenReceta extends RespuestaApi {
  receta: { id: number; imagen: string | null };
}
