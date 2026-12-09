// Banco del cerebro · HOLD-OUT 5a (a ciegas) · importador de clientes · SCRUM-1975 ④ (S2)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/CIF calculados). No tocar tras calcular el
// sha256 de este fichero: su registro en el instrumento (tests/_banco-ia-importador.mjs) es del carril J/1947.
// Forma: columnas GIRADAS — email, móvil, NIF, población, CP, dirección y el NOMBRE al final.
// Fila 4 sin email ni móvil pero con NIF: entra. Fila 6 sin nombre: no entra.

export const H_CSV = `email;movil;nif;poblacion;cp;direccion;nombre
laura.sanz@example.com;611 51 00 01;51000001P;Valladolid;47001;Calle Santiago 4;Laura Sanz Ortega
pablo.rey@example.es;622510002;51000002D;León;24001;Avenida Ordoño II 10, 3ºB;Pablo Rey
taller@motoresdelnorte.example.com;983 51 00 03;B51000032;Valladolid;47012;Polígono Argales, nave 8;Motores del Norte SL
;;51000004B;Burgos;09001;Plaza Mayor 2;Raquel Gil Peña
sin.nombre@example.com;633 51 00 05;51000005N;Soria;42001;Calle Real 1;`;

export const H_ESPERADO = [
  {name: "Laura Sanz Ortega", mobile: "+34611510001", phone: null, email: "laura.sanz@example.com", taxId: "51000001P", billingAddress: "Calle Santiago 4", billingPostalCode: "47001", billingCity: "Valladolid"},
  {name: "Pablo Rey", mobile: "+34622510002", phone: null, email: "pablo.rey@example.es", taxId: "51000002D", billingAddress: "Avenida Ordoño II 10, 3ºB", billingPostalCode: "24001", billingCity: "León"},
  {name: "Motores del Norte SL", mobile: null, phone: "+34983510003", email: "taller@motoresdelnorte.example.com", taxId: "B51000032", billingAddress: "Polígono Argales, nave 8", billingPostalCode: "47012", billingCity: "Valladolid"},
  {name: "Raquel Gil Peña", mobile: null, phone: null, email: null, taxId: "51000004B", billingAddress: "Plaza Mayor 2", billingPostalCode: "09001", billingCity: "Burgos"},
];
