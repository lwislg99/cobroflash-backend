// Examen ampliado del importador · PRODUCTOS 2 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (artículos genéricos, precios y códigos de barras inventados).
// No tocar: este fichero y su libro están anclados por sha256 en ampliado/ancla.json.
// Forma: EXCEL CON LOS PRECIOS COMO NÚMERO, guardados como los guarda Excel por dentro: el 8,47 que se ve en la celda
// está escrito «8.4700000000000006». Lleva además una columna de código de barras, y los códigos son números.

export const TIPO = 'productos';
export const LIBRO = 'productos-2.xlsx';
export const PORQUE = [
  '«8.4700000000000006» es 8,47: es como Excel guarda ese número, no un precio con dieciséis decimales.',
  'La referencia es «Código» (10025). El código de barras no tiene casilla, y no se mete en la de la referencia.',
  '«Descripción» es aquí el nombre del artículo: no hay otra columna que lo diga.',
];
export const HOJAS = [
  { nombre: 'Tarifa', filas: [
    ['Código', 'Código de barras', 'Descripción', 'Unidad', 'Coste', 'Precio'],
    [{ n: '10025' }, { n: '8400000100254' }, 'Disyuntor 16 A', 'ud', { n: '4.0999999999999996' }, { n: '8.4700000000000006' }],
    [{ n: '10026' }, { n: '8400000100261' }, 'Diferencial 40 A 30 mA', 'ud', { n: '21.5' }, { n: '39.950000000000003' }],
    [{ n: '10027' }, { n: '8400000100278' }, 'Cable H07V-K 2,5 mm azul', 'm', { n: '0.34999999999999998' }, { n: '0.81999999999999995' }],
    [{ n: '10028' }, { n: '8400000100285' }, 'Cuadro de superficie 24 módulos', 'ud', { n: '33' }, { n: '58' }],
    [{ n: '10029' }, { n: '8400000100292' }, 'Punto de recarga 7,4 kW', 'ud', { n: '612.29999999999995' }, { n: '1150' }],
    [{ n: '10030' }, null, 'Boletín eléctrico', null, null, { n: '120' }],
  ] },
];
export const ESPERADO = [
  { name: 'Disyuntor 16 A', description: null, price: 8.47, cost: 4.1, sku: '10025', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Diferencial 40 A 30 mA', description: null, price: 39.95, cost: 21.5, sku: '10026', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Cable H07V-K 2,5 mm azul', description: null, price: 0.82, cost: 0.35, sku: '10027', supplierRef: null, unit: 'm', isActive: true },
  { name: 'Cuadro de superficie 24 módulos', description: null, price: 58, cost: 33, sku: '10028', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Punto de recarga 7,4 kW', description: null, price: 1150, cost: 612.3, sku: '10029', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Boletín eléctrico', description: null, price: 120, cost: null, sku: '10030', supplierRef: null, unit: null, isActive: true },
];
