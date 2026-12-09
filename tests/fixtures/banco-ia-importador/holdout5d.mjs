// Banco del cerebro · HOLD-OUT 5d (a ciegas) · importador de clientes · SCRUM-1975 ④ (S2)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/CIF calculados). No tocar tras calcular el
// sha256 de este fichero: su registro en el instrumento (tests/_banco-ia-importador.mjs) es del carril J/1947.
// Forma: encabezados en INGLÉS (exportado de otra herramienta), nombre en «First name» + «Last name»,
// columnas que sobran («Created», «Balance») y la fila 4 REPETIDA (mismo email): entra una sola vez.

export const H_CSV = `First name;Last name;Phone;Email;Address;Zip;City;Tax ID;Created;Balance
Nuria;Campos Leal;644 54 00 01;nuria.campos@example.com;Carrer de Mallorca 200, 4t 2a;08036;Barcelona;54000001A;2026-01-14;120,50
Jordi;Puig;655540002;jordi.puig@example.cat;Carrer Major 7;17001;Girona;54000002G;2026-02-03;0
Nuria;Campos Leal;644 54 00 01;nuria.campos@example.com;Carrer de Mallorca 200, 4t 2a;08036;Barcelona;54000001A;2026-01-14;120,50
Elena;;972 54 00 03;;Plaça del Vi 1;17004;Girona;54000003M;2026-03-21;45`;

export const H_ESPERADO = [
  {name: "Nuria Campos Leal", mobile: "+34644540001", phone: null, email: "nuria.campos@example.com", taxId: "54000001A", billingAddress: "Carrer de Mallorca 200, 4t 2a", billingPostalCode: "08036", billingCity: "Barcelona"},
  {name: "Jordi Puig", mobile: "+34655540002", phone: null, email: "jordi.puig@example.cat", taxId: "54000002G", billingAddress: "Carrer Major 7", billingPostalCode: "17001", billingCity: "Girona"},
  {name: "Elena", mobile: null, phone: "+34972540003", email: null, taxId: "54000003M", billingAddress: "Plaça del Vi 1", billingPostalCode: "17004", billingCity: "Girona"},
];
