// Examen ampliado del importador · CLIENTES 4 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (nombres combinados de dos listas, @example.*, NIF con su letra de control bien calculada).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json, y su texto, también (`shaFichero`).
// Forma: CARTERA LARGA, 200 clientes, sacada de un programa que imprime por páginas: cada 50 clientes repite la
// cabecera y pone «Página N». Al final se repiten seis clientes de la primera página, y cierra una fila de total.
// Las 200 filas se calculan aquí, sin azar: el fichero de entrada es siempre el mismo.

export const TIPO = 'clientes';
export const PORQUE = [
  'Entran 200, uno por persona: es la cartera entera, y ninguno se puede perder por el camino.',
  'La cabecera repetida y «Página N» no son clientes.',
  'Los seis del final son los mismos de la primera página (mismo NIF y mismo móvil): no entran dos veces.',
  '«Total de clientes» es un recuento, no un cliente.',
  'Uno de cada siete no trae correo y uno de cada nueve no trae NIF: se quedan vacíos.',
];
const NOMBRES = ['Adela', 'Bruno', 'Carla', 'Darío', 'Elisa', 'Fermín', 'Gloria', 'Héctor', 'Inés', 'Joel', 'Karina', 'Leo', 'Mireia', 'Nacho', 'Olivia', 'Pablo', 'Rocío', 'Samuel', 'Tania', 'Unai'];
const APELLIDOS = ['Aguado Rey', 'Blanco Soler', 'Crespo Vila', 'Durán Mora', 'Esteve Pons', 'Fuentes Lara', 'Gallego Ros', 'Hidalgo Sáez', 'Iglesias Coll', 'Jurado Paz'];
const PUEBLOS = [['28013', 'Madrid'], ['08015', 'Barcelona'], ['46003', 'Valencia'], ['41003', 'Sevilla'], ['50004', 'Zaragoza'], ['29012', 'Málaga'], ['03002', 'Alicante'], ['33003', 'Oviedo'], ['15004', 'A Coruña'], ['06002', 'Badajoz']];
const CALLES = ['Calle Mayor', 'Avenida del Puerto', 'Plaza del Sol', 'Calle Cervantes', 'Paseo del Prado', 'Calle de la Fuente', 'Ronda Sur'];
const limpio = (s) => s.normalize('NFD').replace(/[^A-Za-z]/g, '').toLowerCase();
const personas = Array.from({ length: 200 }, (_, i) => {
  const nombre = NOMBRES[i % 20], apellidos = APELLIDOS[Math.floor(i / 20)];
  const [cp, pueblo] = PUEBLOS[(i * 3) % 10];
  const n = 47310000 + i;
  return {
    nombre: `${nombre} ${apellidos}`, movil: `6444${String(74000 + i)}`,
    correo: i % 7 === 6 ? null : `${limpio(nombre)}.${limpio(apellidos)}@example.com`,
    nif: i % 9 === 8 ? null : `${n}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`,
    calle: `${CALLES[i % 7]} ${(i % 90) + 1}`, cp, pueblo,
  };
});
const CABECERA = 'Nº;Nombre y apellidos;NIF;Móvil;Correo electrónico;Dirección;C.P.;Población';
const fila = (p, i) => [i + 1, p.nombre, p.nif ?? '', `${p.movil.slice(0, 3)} ${p.movil.slice(3, 6)} ${p.movil.slice(6)}`, p.correo ?? '', p.calle, p.cp, p.pueblo].join(';');
const lineas = [];
for (let pagina = 0; pagina < 4; pagina++) {
  lineas.push(CABECERA);
  for (let i = pagina * 50; i < pagina * 50 + 50; i++) lineas.push(fila(personas[i], i));
  lineas.push(`Página ${pagina + 1};;;;;;;`);
}
for (let i = 0; i < 6; i++) lineas.push(fila(personas[i * 5], 200 + i));
lineas.push('Total de clientes;206;;;;;;');

export const FICHERO = lineas.join('\n');
export const ESPERADO = personas.map((p) => ({ name: p.nombre, mobile: `+34${p.movil}`, phone: null, email: p.correo, taxId: p.nif, billingAddress: p.calle, billingPostalCode: p.cp, billingCity: p.pueblo }));
