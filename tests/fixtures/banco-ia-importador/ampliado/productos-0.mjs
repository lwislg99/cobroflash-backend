// Examen ampliado del importador · PRODUCTOS 0 (CONTROL) · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (artículos genéricos y precios inventados).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: TARIFA LIMPIA, con las cabeceras de siempre. Tiene que salir entera: si no, el examen está CIEGO.

export const TIPO = 'productos';
export const CONTROL = true;
export const PORQUE = [
  'Es el control positivo: cada columna se llama como su campo y no hay nada que interpretar.',
];
export const FICHERO = `Referencia;Nombre;Descripción;Unidad;Precio;Coste
F-001;Grifo monomando de lavabo;Cromado, con latiguillos;ud;64,50;38,20
F-002;Llave de escuadra;Media pulgada;ud;7,95;3,10
F-003;Tubo multicapa 20 mm;Barra de 4 metros;m;3,40;1,85
F-004;Mano de obra oficial;;h;38,00;`;
export const ESPERADO = [
  { name: 'Grifo monomando de lavabo', description: 'Cromado, con latiguillos', price: 64.5, cost: 38.2, sku: 'F-001', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Llave de escuadra', description: 'Media pulgada', price: 7.95, cost: 3.1, sku: 'F-002', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Tubo multicapa 20 mm', description: 'Barra de 4 metros', price: 3.4, cost: 1.85, sku: 'F-003', supplierRef: null, unit: 'm', isActive: true },
  { name: 'Mano de obra oficial', description: null, price: 38, cost: null, sku: 'F-004', supplierRef: null, unit: 'h', isActive: true },
];
