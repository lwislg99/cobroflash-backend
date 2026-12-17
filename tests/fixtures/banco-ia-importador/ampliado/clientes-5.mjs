// Examen ampliado del importador · CLIENTES 5 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (marcas y talleres inventados).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: UN FICHERO QUE NO ES DE CLIENTES. Es el inventario de herramienta, subido por error a «Importar clientes».
// Lleva nombres y teléfonos, que son los del servicio técnico de cada máquina.

export const TIPO = 'clientes';
export const PORQUE = [
  'La respuesta buena es NADIE: un taladro no es un cliente, y el taller que lo repara tampoco.',
  'Que haya una columna de teléfonos no convierte el fichero en una cartera de clientes.',
  'Cada cliente que salga de aquí es inventado, y al profesional le tocaría borrarlo a mano.',
];
export const FICHERO = `Inventario de herramienta;;;;;
Herramienta;Marca;Nº de serie;Comprada;Servicio técnico;Teléfono servicio técnico
Taladro percutor;Martex;MX-20931;03/02/2024;Reparaciones Inventadas Uno;910 473 201
Amoladora 125 mm;Martex;MX-11820;17/05/2023;Reparaciones Inventadas Uno;910 473 201
Sierra de calar;Corvina;CV-5512;22/09/2025;Taller Inventado Dos;910 473 202
Nivel láser;Lumbra;LB-0087;11/01/2026;Taller Inventado Dos;910 473 202
Compresor 50 l;Aerolín;AE-7741;30/06/2022;;
Escalera 3 tramos;;;14/03/2021;;`;
export const ESPERADO = [];
