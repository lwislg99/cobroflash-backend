// Examen ampliado del importador · PRODUCTOS 3 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (artículos genéricos y precios inventados).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: EXPORTACIÓN DE UNA TIENDA EN LÍNEA. Separado por comas, decimales con punto, comas y comillas dentro de los
// textos, un detalle partido en dos líneas y una columna «Descatalogado» que dice lo contrario que «activo».

export const TIPO = 'productos';
export const PORQUE = [
  'El nombre es «Producto» entero, con su medida: las comillas dobles seguidas son una pulgada, no el final del texto.',
  '«Detalle» es la descripción, aunque ocupe dos líneas: sigue siendo el mismo artículo.',
  'Aquí el punto es el decimal (3.20 son tres euros con veinte): lo aclara toda la columna.',
  '«Descatalogado: Sí» quiere decir que ya NO está activo. Leerlo al revés sacaría a la venta lo que no hay.',
];
export const FICHERO = `SKU,Producto,Detalle,Unidad,Precio venta,Coste,Descatalogado
P-100,"Tubo PVC 1/2"" presión","Gris, en barra de 3 m",m,3.20,1.75,No
P-101,"Codo PVC 1/2"" 90 grados",,ud,0.85,0.30,No
P-102,Mampara de ducha fija,"Vidrio templado 8 mm
Incluye perfil y tornillos",ud,289.00,171.40,No
P-103,"Plato de ducha, resina 120x70",Blanco,ud,215.50,118.00,Sí
P-104,Silicona neutra 280 ml,"Transparente, antimoho",ud,6.90,3.15,No
P-105,Cinta de teflón,,ud,1.20,0.40,Sí`;
export const ESPERADO = [
  { name: 'Tubo PVC 1/2" presión', description: 'Gris, en barra de 3 m', price: 3.2, cost: 1.75, sku: 'P-100', supplierRef: null, unit: 'm', isActive: true },
  { name: 'Codo PVC 1/2" 90 grados', description: null, price: 0.85, cost: 0.3, sku: 'P-101', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Mampara de ducha fija', description: 'Vidrio templado 8 mm Incluye perfil y tornillos', price: 289, cost: 171.4, sku: 'P-102', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Plato de ducha, resina 120x70', description: 'Blanco', price: 215.5, cost: 118, sku: 'P-103', supplierRef: null, unit: 'ud', isActive: false },
  { name: 'Silicona neutra 280 ml', description: 'Transparente, antimoho', price: 6.9, cost: 3.15, sku: 'P-104', supplierRef: null, unit: 'ud', isActive: true },
  { name: 'Cinta de teflón', description: null, price: 1.2, cost: 0.4, sku: 'P-105', supplierRef: null, unit: 'ud', isActive: false },
];
