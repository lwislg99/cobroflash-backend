// Examen ampliado del importador · PROVEEDORES 3 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (empresas inventadas, NIF con su control bien calculado).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: LIBRO DE FACTURAS DE COMPRA. No es una lista de proveedores, pero es de donde mucha gente los saca: el mismo
// proveedor sale una vez por factura, a veces escrito distinto, y al final va la fila de totales.

export const TIPO = 'proveedores';
export const PORQUE = [
  'Son cuatro proveedores, no nueve: lo que se repite son las facturas. El mismo NIF es el mismo proveedor.',
  '«MADERAS DEL VALLE» y «Maderas del Valle» son el mismo: gana la primera vez que sale.',
  'La fecha, el número de factura y los importes no tienen casilla, y no se meten en otra.',
  'La fila «TOTAL» no es un proveedor.',
];
export const FICHERO = `Fecha;Nº factura;Proveedor;CIF;Base;IVA;Total
08/01/2026;A-118;Maderas del Valle;B47301312;420,00;88,20;508,20
15/01/2026;2026/33;Tornillería Sur Inventada;B47301320;61,50;12,92;74,42
22/01/2026;A-131;MADERAS DEL VALLE;B47301312;133,10;27,95;161,05
03/02/2026;FV-901;Barnices Cobalto;A47301338;210,00;44,10;254,10
11/02/2026;2026/58;Tornillería Sur Inventada;B47301320;18,90;3,97;22,87
19/02/2026;A-160;Maderas del Valle;B47301312;905,00;190,05;1.095,05
02/03/2026;77;Transportes Orihuela Inventados;47300134J;90,00;18,90;108,90
16/03/2026;FV-944;Barnices Cobalto;A47301338;75,25;15,80;91,05
30/03/2026;2026/91;Tornillería Sur Inventada;B47301320;44,00;9,24;53,24
TOTAL;;;;1.957,75;411,13;2.368,88`;
export const ESPERADO = [
  { name: 'Maderas del Valle', legalName: null, taxId: 'B47301312', phone: null, email: null, notes: null },
  { name: 'Tornillería Sur Inventada', legalName: null, taxId: 'B47301320', phone: null, email: null, notes: null },
  { name: 'Barnices Cobalto', legalName: null, taxId: 'A47301338', phone: null, email: null, notes: null },
  { name: 'Transportes Orihuela Inventados', legalName: null, taxId: '47300134J', phone: null, email: null, notes: null },
];
