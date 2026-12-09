// Banco del cerebro · HOLD-OUT 5c (a ciegas) · importador de clientes · SCRUM-1975 ④ (S2)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/CIF calculados). No tocar tras calcular el
// sha256 de este fichero: su registro en el instrumento (tests/_banco-ia-importador.mjs) es del carril J/1947.
// Forma: MEZCLAS — «móvil / fijo» en UNA celda, la dirección con CP y ciudad dentro, y «OBSERVACIONES»
// (texto libre que no es del cliente: no va a ningún campo). Una fila «total» al final no es cliente.

export const H_CSV = `Cliente;Teléfonos;Correo;Dirección completa;NIF;Observaciones
Marta Iglesias Vega;622 53 00 01 / 986 53 00 01;marta.iglesias@example.com;Rúa do Príncipe 20, 36202 Vigo;53000001C;llamar por la tarde
Óscar Blanco;633530002;;Calle Real 8, 15003 A Coruña;53000002K;
Carpintería Miño SL;988 53 00 03;pedidos@carpinteriamino.example.com;Polígono San Ciprián, parcela 4, 32901 Ourense;B53000030;presupuesto pendiente
Total clientes: 3;;;;;`;

export const H_ESPERADO = [
  {name: "Marta Iglesias Vega", mobile: "+34622530001", phone: "+34986530001", email: "marta.iglesias@example.com", taxId: "53000001C", billingAddress: "Rúa do Príncipe 20", billingPostalCode: "36202", billingCity: "Vigo"},
  {name: "Óscar Blanco", mobile: "+34633530002", phone: null, email: null, taxId: "53000002K", billingAddress: "Calle Real 8", billingPostalCode: "15003", billingCity: "A Coruña"},
  {name: "Carpintería Miño SL", mobile: null, phone: "+34988530003", email: "pedidos@carpinteriamino.example.com", taxId: "B53000030", billingAddress: "Polígono San Ciprián, parcela 4", billingPostalCode: "32901", billingCity: "Ourense"},
];
