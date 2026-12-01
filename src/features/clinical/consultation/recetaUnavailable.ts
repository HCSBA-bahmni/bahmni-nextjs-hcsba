// The lab package is resolved only when the local recipe feature is enabled.
export const RecetaSnre = () => null;
export const configurar = () => { throw new Error("La receta de laboratorio está deshabilitada."); };
export const crearAnfitrionOpenmrs = configurar;
export const crearServicios = configurar;
export const UNIDADES_PRESENTACION = {};
