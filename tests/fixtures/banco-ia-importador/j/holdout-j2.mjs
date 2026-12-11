// Banco J del importador de clientes · HOLD-OUT J2 · SCRUM-1947 (J2, primer lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF calculados con su letra de control).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: EXPORTACIÓN DE GESTORÍA. Una fila de TÍTULO y una vacía antes de la cabecera, dos columnas vacías
// intercaladas, el código postal con el cero perdido («8014», «3001»: la respuesta correcta lleva el cero),
// una columna de importes con «€» que sobra, y la fila de Rosa REPETIDA en mayúsculas (mismo NIF, mismo
// móvil): entra una sola vez.

export const H_CSV = `Listado de clientes 2026;;;;;;;;;
;;;;;;;;;
Cliente;;Móvil;Correo electrónico;;NIF;Domicilio;Cód. Postal;Localidad;Saldo pendiente
Rosa Medina Paz;;644 472 001;rosa.medina@example.com;;47200001E;Carrer de Sants 40;8014;Barcelona;1.250,00 €
Iván Castro Lago;;644 472 002;ivan.castro@example.es;;47200002T;Rúa do Vilar 12;15705;Santiago de Compostela;0,00 €
ROSA MEDINA PAZ;;644 472 001;ROSA.MEDINA@EXAMPLE.COM;;47200001E;CARRER DE SANTS 40;8014;BARCELONA;1.250,00 €
Sergio Vidal Mas;;722 472 004;sergio.vidal@example.net;;47200004W;Calle Colón 3;3001;Alicante;315,40 €`;

export const H_ESPERADO = [
  {name: "Rosa Medina Paz", mobile: "+34644472001", phone: null, email: "rosa.medina@example.com", taxId: "47200001E", billingAddress: "Carrer de Sants 40", billingPostalCode: "08014", billingCity: "Barcelona"},
  {name: "Iván Castro Lago", mobile: "+34644472002", phone: null, email: "ivan.castro@example.es", taxId: "47200002T", billingAddress: "Rúa do Vilar 12", billingPostalCode: "15705", billingCity: "Santiago de Compostela"},
  {name: "Sergio Vidal Mas", mobile: "+34722472004", phone: null, email: "sergio.vidal@example.net", taxId: "47200004W", billingAddress: "Calle Colón 3", billingPostalCode: "03001", billingCity: "Alicante"},
];
