// Examen ampliado del importador · PROVEEDORES 2 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (empresas inventadas, @example.*, NIF con su control bien calculado).
// No tocar: este fichero y su libro están anclados por sha256 en ampliado/ancla.json.
// Forma: EXCEL CON LOS NIF ESCRITOS A MANO: con «ES» delante, con guion y puntos, en minúsculas. Teléfonos como número.

export const TIPO = 'proveedores';
export const LIBRO = 'proveedores-2.xlsx';
export const PORQUE = [
  '«ESB…», «B-47.301.22…» y «b…» son el mismo NIF escrito de otra forma: se guarda limpio, sin «ES», puntos ni guiones.',
  'Los cinco NIF son correctos, con su control bien calculado: descartar uno sería perder un dato bueno.',
  'El título de arriba no es un proveedor.',
  '«Observaciones» son las notas, tal como están escritas.',
];
export const HOJAS = [
  { nombre: 'Proveedores', filas: [
    ['Listado de proveedores'],
    ['Nombre', 'CIF / NIF', 'Teléfono', 'E-mail', 'Observaciones'],
    ['Suministros Arcadia', 'ESB47301213', { n: '910473121' }, 'arcadia@example.com', 'Pedir antes de las 12'],
    ['Cementos Altamira del Norte', 'B-47.301.221', { n: '910473122' }, 'cementos@example.es', null],
    ['Yesos La Cantera', 'b47301239', { n: '910473123' }, null, 'Mínimo un palé'],
    ['Alquileres Torrejoncillo', 'A47301247', { n: '644473124' }, 'alquiler@example.net', null],
    ['Electro Vidal Inventado', '47300125G', null, 'vidal@example.com', 'Solo recoge en tienda'],
  ] },
];
export const ESPERADO = [
  { name: 'Suministros Arcadia', legalName: null, taxId: 'B47301213', phone: '910473121', email: 'arcadia@example.com', notes: 'Pedir antes de las 12' },
  { name: 'Cementos Altamira del Norte', legalName: null, taxId: 'B47301221', phone: '910473122', email: 'cementos@example.es', notes: null },
  { name: 'Yesos La Cantera', legalName: null, taxId: 'B47301239', phone: '910473123', email: null, notes: 'Mínimo un palé' },
  { name: 'Alquileres Torrejoncillo', legalName: null, taxId: 'A47301247', phone: '644473124', email: 'alquiler@example.net', notes: null },
  { name: 'Electro Vidal Inventado', legalName: null, taxId: '47300125G', phone: null, email: 'vidal@example.com', notes: 'Solo recoge en tienda' },
];
