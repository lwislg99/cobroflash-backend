// Banco J del importador de clientes · HOLD-OUT J1 · SCRUM-1947 (J2, primer lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF calculados con su letra de control).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: cabeceras en castellano ABREVIADAS y con mayúsculas mezcladas («TELF.», «Dir.», «C.P.», «Población»,
// «D.N.I.»), separador COMA (con comillas donde la celda lleva coma), teléfonos con puntos y paréntesis
// «(+34) 612.47.10.01», un fijo con puntos, y la fila 1 con el nombre en «APELLIDOS, Nombre»: la respuesta
// correcta es el nombre en el orden natural («Marta García López»), que es como lo guardaría el profesional.

export const H_CSV = `NOMBRE,TELF.,e-Mail,D.N.I.,Dir.,C.P.,Población
"GARCÍA LÓPEZ, Marta",(+34) 612.47.10.01,marta.garcia@example.com,47100001A,"C/ Alcalá 120, 3º B",28009,Madrid
Pedro Navarro Ruiz,(+34) 655.47.10.02,pedro.navarro@example.es,47100002G,Av. de la Constitución 8,41001,Sevilla
Lucía Ortega,91.547.10.03,lucia.ortega@example.net,47100003M,Pza. Mayor 2,28012,Madrid
Tomás Herrero Gil,(+34) 699.47.10.04,,47100004Y,C/ Real 15,15003,A Coruña`;

export const H_ESPERADO = [
  {name: "Marta García López", mobile: "+34612471001", phone: null, email: "marta.garcia@example.com", taxId: "47100001A", billingAddress: "C/ Alcalá 120, 3º B", billingPostalCode: "28009", billingCity: "Madrid"},
  {name: "Pedro Navarro Ruiz", mobile: "+34655471002", phone: null, email: "pedro.navarro@example.es", taxId: "47100002G", billingAddress: "Av. de la Constitución 8", billingPostalCode: "41001", billingCity: "Sevilla"},
  {name: "Lucía Ortega", mobile: null, phone: "+34915471003", email: "lucia.ortega@example.net", taxId: "47100003M", billingAddress: "Pza. Mayor 2", billingPostalCode: "28012", billingCity: "Madrid"},
  {name: "Tomás Herrero Gil", mobile: "+34699471004", phone: null, email: null, taxId: "47100004Y", billingAddress: "C/ Real 15", billingPostalCode: "15003", billingCity: "A Coruña"},
];
