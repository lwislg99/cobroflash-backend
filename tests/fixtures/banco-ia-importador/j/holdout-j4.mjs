// Banco J del importador de clientes · HOLD-OUT J4 · SCRUM-1947b (J2, segundo lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/NIE/CIF con el control calculado con nifConControl).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: cabeceras en CATALÁN («Nom», «Telèfon», «Correu electrònic», «Adreça», «Codi postal», «Població»,
// «NIF»), separador PUNTO Y COMA (la dirección lleva una coma dentro y no va entre comillas), teléfonos con
// y sin prefijo y con espacios, un fijo de Girona en la misma columna (va a `phone`), un CIF de empresa, un NIE,
// el CP de Barcelona «08036» entre comillas (como texto, con su cero) y la fila 1 con «Sra.» delante del nombre:
// la respuesta correcta es el nombre SIN el tratamiento («Montserrat Vidal Puig»), que es como lo guardaría el
// profesional (decisión de este banco, como la de «APELLIDOS, Nombre» en J1: si el motor la deja, es pregunta
// de producto, no fallo claro).

export const H_CSV = `Nom;Telèfon;Correu electrònic;Adreça;Codi postal;Població;NIF
Sra. Montserrat Vidal Puig;+34 622 48 10 01;montserrat.vidal@example.cat;Carrer de Provença 250, 2n 1a;"08036";Barcelona;48100001D
Jordi Ferrer i Soler;650481002;jordi.ferrer@example.com;Carrer Major 12;17001;Girona;48100002X
Fusteria Roca SL;972 48 10 03;fusteria.roca@example.cat;Pl. de la Independència 3;17004;Girona;B17481003
Núria Camps Bosch;711 48 10 04;nuria.camps@example.es;Rambla Nova 45, 3r;43001;Tarragona;X4810004Z`;

export const H_ESPERADO = [
  {name: "Montserrat Vidal Puig", mobile: "+34622481001", phone: null, email: "montserrat.vidal@example.cat", taxId: "48100001D", billingAddress: "Carrer de Provença 250, 2n 1a", billingPostalCode: "08036", billingCity: "Barcelona"},
  {name: "Jordi Ferrer i Soler", mobile: "+34650481002", phone: null, email: "jordi.ferrer@example.com", taxId: "48100002X", billingAddress: "Carrer Major 12", billingPostalCode: "17001", billingCity: "Girona"},
  {name: "Fusteria Roca SL", mobile: null, phone: "+34972481003", email: "fusteria.roca@example.cat", taxId: "B17481003", billingAddress: "Pl. de la Independència 3", billingPostalCode: "17004", billingCity: "Girona"},
  {name: "Núria Camps Bosch", mobile: "+34711481004", phone: null, email: "nuria.camps@example.es", taxId: "X4810004Z", billingAddress: "Rambla Nova 45, 3r", billingPostalCode: "43001", billingCity: "Tarragona"},
];
