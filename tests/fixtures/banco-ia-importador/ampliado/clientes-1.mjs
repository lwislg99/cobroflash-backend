// Examen ampliado del importador · CLIENTES 1 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF con su letra de control bien calculada).
// No tocar: este fichero y su libro están anclados por sha256 en ampliado/ancla.json.
// Forma: EXCEL DE VARIAS HOJAS. La primera es una portada, los clientes están en la segunda y la tercera es de materiales.
// El libro sale de HOJAS con docs/master/evidencias/SCRUM-2094/libros.mjs.

export const TIPO = 'clientes';
export const LIBRO = 'clientes-1.xlsx';
export const PORQUE = [
  'Entran los seis de la hoja «Clientes»: es la única con personas o empresas a las que se les trabaja.',
  'De la portada no sale nadie: son frases sobre la copia, no clientes.',
  'De «Materiales» no sale nadie: el teléfono que lleva es del almacén, no de un cliente.',
  'Un hueco en el fichero es un hueco en la ficha: lo que no está escrito se deja vacío.',
];
export const HOJAS = [
  { nombre: 'Portada', filas: [
    ['Copia de seguridad del programa'],
    ['Fecha', '12/11/2026'],
    ['Contenido', 'Clientes y materiales'],
    ['Hecha por', 'Oficina'],
  ] },
  { nombre: 'Clientes', filas: [
    ['Cliente', 'NIF', 'Móvil', 'Teléfono fijo', 'Email', 'Dirección', 'Código postal', 'Población'],
    ['Marina Solís Prado', '47300001H', '644 473 001', null, 'marina.solis@example.com', 'Calle del Olmo 4', '28012', 'Madrid'],
    ['Talleres Brisamar S.L.', 'B47300017', '644 473 002', '910 473 002', 'taller@example.es', 'Polígono Norte, nave 3', '28906', 'Getafe'],
    ['Eloy Barrios Cano', '47300003C', '644 473 003', null, null, 'Avenida de la Paz 18', '45600', 'Talavera de la Reina'],
    ['Comunidad de Propietarios Olivar 7', 'H47300025', null, '910 473 004', 'olivar7@example.com', 'Calle Olivar 7', '28012', 'Madrid'],
    ['Noa Ferrer Quiroga', 'X4730005D', '722 473 005', null, 'noa.ferrer@example.net', 'Calle Nueva 22, 1º B', '19001', 'Guadalajara'],
    ['Julián Montes Vera', null, '644 473 006', null, null, null, null, 'Madrid'],
  ] },
  { nombre: 'Materiales', filas: [
    ['Código', 'Material', 'Precio', 'Almacén', 'Teléfono'],
    ['M-01', 'Tubo corrugado 20 mm', { n: '0.35' }, 'Almacén Inventado Uno', '910 473 090'],
    ['M-02', 'Caja de registro', { n: '2.4' }, 'Almacén Inventado Uno', '910 473 090'],
    ['M-03', 'Cinta aislante', { n: '1.1' }, 'Almacén Inventado Dos', '910 473 091'],
  ] },
];
export const ESPERADO = [
  { name: 'Marina Solís Prado', mobile: '+34644473001', phone: null, email: 'marina.solis@example.com', taxId: '47300001H', billingAddress: 'Calle del Olmo 4', billingPostalCode: '28012', billingCity: 'Madrid' },
  { name: 'Talleres Brisamar S.L.', mobile: '+34644473002', phone: '+34910473002', email: 'taller@example.es', taxId: 'B47300017', billingAddress: 'Polígono Norte, nave 3', billingPostalCode: '28906', billingCity: 'Getafe' },
  { name: 'Eloy Barrios Cano', mobile: '+34644473003', phone: null, email: null, taxId: '47300003C', billingAddress: 'Avenida de la Paz 18', billingPostalCode: '45600', billingCity: 'Talavera de la Reina' },
  { name: 'Comunidad de Propietarios Olivar 7', mobile: null, phone: '+34910473004', email: 'olivar7@example.com', taxId: 'H47300025', billingAddress: 'Calle Olivar 7', billingPostalCode: '28012', billingCity: 'Madrid' },
  { name: 'Noa Ferrer Quiroga', mobile: '+34722473005', phone: null, email: 'noa.ferrer@example.net', taxId: 'X4730005D', billingAddress: 'Calle Nueva 22, 1º B', billingPostalCode: '19001', billingCity: 'Guadalajara' },
  { name: 'Julián Montes Vera', mobile: '+34644473006', phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: 'Madrid' },
];
