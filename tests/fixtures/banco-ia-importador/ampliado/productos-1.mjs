// Examen ampliado del importador · PRODUCTOS 1 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (artículos genéricos y precios inventados).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: LISTA PROPIA CON TRES IMPORTES por artículo (coste, venta sin IVA y venta con IVA), membrete, filas de familia
// y un pie con una nota.

export const TIPO = 'productos';
export const PORQUE = [
  'El precio del catálogo es «Venta sin IVA»: el IVA lo pone después la factura. Con el otro se cobraría dos veces.',
  '«Coste» es lo que le cuesta al profesional, y va a su casilla, nunca al precio.',
  'La caldera de 24 kW NO entra: pone «consultar», y un precio que no está escrito no se inventa.',
  'Las familias («CALEFACCIÓN»), el membrete y la nota del pie no son artículos.',
];
export const FICHERO = `Instalaciones Inventadas - Lista de precios 2026;;;;;
Importes en euros;;;;;
;;;;;
Ref.;Artículo;Ud.;Coste;Venta sin IVA;Venta con IVA
CALEFACCIÓN;;;;;
CA-10;Radiador de aluminio 10 elementos;ud;92,40;148,00;179,08
CA-11;Válvula termostática;ud;11,25;19,90;24,08
CA-12;Caldera de condensación 24 kW;ud;consultar;consultar;consultar
CA-13;Caldera de condensación 30 kW;ud;1.085,00;1.640,00;1.984,40
CLIMATIZACIÓN;;;;;
CL-01;Split 3.000 frigorías;ud;412,00;689,50;834,30
CL-02;Línea frigorífica 1/4 - 3/8;m;6,80;12,00;14,52
CL-03;Puesta en marcha;h;;45,00;54,45
Precios válidos hasta el 31/12/2026;;;;;`;
export const ESPERADO = [
  { name: 'Radiador de aluminio 10 elementos', description: null, price: 148, cost: 92.4, sku: 'CA-10', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Válvula termostática', description: null, price: 19.9, cost: 11.25, sku: 'CA-11', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Caldera de condensación 30 kW', description: null, price: 1640, cost: 1085, sku: 'CA-13', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Split 3.000 frigorías', description: null, price: 689.5, cost: 412, sku: 'CL-01', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Línea frigorífica 1/4 - 3/8', description: null, price: 12, cost: 6.8, sku: 'CL-02', supplierRef: null, unit: 'm', isActive: true },
  { name: 'Puesta en marcha', description: null, price: 45, cost: null, sku: 'CL-03', supplierRef: null, unit: 'h', isActive: true },
];
