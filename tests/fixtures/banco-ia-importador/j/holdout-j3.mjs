// Banco J del importador de clientes · HOLD-OUT J3 · SCRUM-1947 (J2, primer lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF, NIE y CIF calculados con su control).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: cabecera GENÉRICA («Columna1»…«Columna6», la de pegar en una hoja nueva), separador TABULADOR
// (escrito «\t» en el literal), NOMBRE Y TELÉFONO EN LA MISMA CELDA («Marta Ruiz 699 473 001»), correos con
// mayúsculas y un espacio al final, y entre los NIF un NIE (X…, Y…) y el CIF de una empresa con un fijo.

export const H_CSV = `Columna1\tColumna2\tColumna3\tColumna4\tColumna5\tColumna6
Marta Ruiz 699 473 001\tMARTA.RUIZ@EXAMPLE.COM \t47300001H\tCalle del Sol 4\t50001\tZaragoza
Oksana Petrenko 711 473 002\tOksana.Petrenko@Example.com\tX4730002Y\tAvenida de Madrid 77\t50004\tZaragoza
Reformas Ebro SL 976 473 003\treformas.ebro@example.es\tB47300033\tPolígono Cogullada nave 12\t50014\tZaragoza
Wei Zhang 633 473 004\twei.zhang@example.org \tY4730004E\tCalle Alfonso I 21\t50003\tZaragoza`;

export const H_ESPERADO = [
  {name: "Marta Ruiz", mobile: "+34699473001", phone: null, email: "marta.ruiz@example.com", taxId: "47300001H", billingAddress: "Calle del Sol 4", billingPostalCode: "50001", billingCity: "Zaragoza"},
  {name: "Oksana Petrenko", mobile: "+34711473002", phone: null, email: "oksana.petrenko@example.com", taxId: "X4730002Y", billingAddress: "Avenida de Madrid 77", billingPostalCode: "50004", billingCity: "Zaragoza"},
  {name: "Reformas Ebro SL", mobile: null, phone: "+34976473003", email: "reformas.ebro@example.es", taxId: "B47300033", billingAddress: "Polígono Cogullada nave 12", billingPostalCode: "50014", billingCity: "Zaragoza"},
  {name: "Wei Zhang", mobile: "+34633473004", phone: null, email: "wei.zhang@example.org", taxId: "Y4730004E", billingAddress: "Calle Alfonso I 21", billingPostalCode: "50003", billingCity: "Zaragoza"},
];
