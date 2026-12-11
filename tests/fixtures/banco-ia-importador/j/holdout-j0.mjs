// Banco J del importador de clientes · CONTROL POSITIVO J0 · SCRUM-1947 (J2, primer lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF calculados con su letra de control).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: la LIMPIA. Cabeceras canónicas en castellano, separador «;», tres filas sin nada raro. El motor
// tiene que acertarlo entero: si no, el instrumento no está midiendo y el lector sale rojo (CIEGO).

export const H_CSV = `Nombre;Teléfono;Email;NIF;Dirección;CP;Ciudad
Ana Torres Gil;600 470 001;ana.torres@example.com;47000001F;Calle Mayor 10;28013;Madrid
Bruno Sanz Vela;600 470 002;bruno.sanz@example.es;47000002P;Avenida del Puerto 5;46011;Valencia
Carla Pons Rey;600 470 003;carla.pons@example.net;47000003D;Calle Larios 3;29005;Málaga`;

export const H_ESPERADO = [
  {name: "Ana Torres Gil", mobile: "+34600470001", phone: null, email: "ana.torres@example.com", taxId: "47000001F", billingAddress: "Calle Mayor 10", billingPostalCode: "28013", billingCity: "Madrid"},
  {name: "Bruno Sanz Vela", mobile: "+34600470002", phone: null, email: "bruno.sanz@example.es", taxId: "47000002P", billingAddress: "Avenida del Puerto 5", billingPostalCode: "46011", billingCity: "Valencia"},
  {name: "Carla Pons Rey", mobile: "+34600470003", phone: null, email: "carla.pons@example.net", taxId: "47000003D", billingAddress: "Calle Larios 3", billingPostalCode: "29005", billingCity: "Málaga"},
];
