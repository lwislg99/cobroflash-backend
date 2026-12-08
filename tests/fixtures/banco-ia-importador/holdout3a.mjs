// Banco del cerebro · HOLD-OUT 3a (a ciegas) · importador de clientes
// Datos 100% SINTÉTICOS. No tocar tras calcular el sha256 de este fichero.

export const H_CSV = `00000201A;10021;Antonio;Molina Reyes;600 00 02 01;antonio.molina@example.com;Calle del Olivo 11, 2ºA, 28045 Madrid;;;TEC-02;12/01/2026
;;;;;;;;;;
B00000202;10022;Climatización Vallejo SL;;934.00.02.01 / 600-00-02-02;INFO@VALLEJOCLIMA.EXAMPLE.COM;Avenida de la Industria 45, nave 3;8920;Sant Adrià de Besòs;TEC-05;03/02/2026
OJO - clientes con recibo devuelto, llamar antes del día 5;;;;;;;;;;
;10023;Beatriz;Camacho Soto;600 00 02 03 y 700 00 02 04;beatriz.camacho@example;Travesía del Puerto 9, bajo, 36201 Vigo;;;TEC-01;15/02/2026
NIF;EXPEDIENTE;NOMBRE;APELLIDOS;TELEFONO;EMAIL;DIRECCION;CP;CIUDAD;TECNICO;FECHA
00000204D;10024;Delgado Prieto, Francisco;;985 00 02 02;francisco.delgado@example.es;Calle Uría 22, 4ºC;33001;Oviedo;TEC-04;20/02/2026
;;Rosa;Delgado;;;;;;;
H00000205;10025;Comunidad de Propietarios Mirador del Sol;;600.00.02.05;presidente.mirador@example.com;Calle Sol 7, 46011 Valencia;;;TEC-06;25/02/2026
TOTAL FICHAS: 58;;;;;;;;;;
00000206X;10026;Irene;Nieto Campos;;irene.nieto@example.es;Plaza Mayor 3, 1ºIzda;;Cáceres;TEC-02;01/03/2026
;;;;;;;;;;
;10027;Manuel;Rubio;700000206;;;;;TEC-03;05/03/2026
Pendiente confirmar baja de dos clientes de la zona norte;;;;;;;;;;
00000208P;10028;Sonia;Vidal Pardo;;;;;;TEC-05;08/03/2026
;10029;Jorge;Esteban Molina;0034 700000207;jorge.esteban@EXAMPLE.COM;Rambla Nova 15, 3º1ª, 08001 Barcelona (Barcelona);;;TEC-01;10/03/2026
;;;;;;;;;;
B00000210;10030;Cerrajería Nocturna 24h;;600-00-02-08;urgencias@cerrajeria24.example.com;Calle Hierro 2;28936;;TEC-05;12/03/2026
;;Pablo;;;;;;;;
00000211K;10031;Teresa;Pascual Jiménez;+34 700 00 02 09;teresa.pascual@example.com;Gran Vía 101, 5ºA, 08036 Barcelona;;;TEC-04;18/03/2026
FIN DEL LISTADO - EXPORTADO 20/03/2026;;;;;;;;;;`;

export const H_ESPERADO = [
  { name: 'Antonio Molina Reyes', mobile: '+34600000201', phone: null, email: 'antonio.molina@example.com', taxId: '00000201A', billingAddress: 'Calle del Olivo 11, 2ºA', billingPostalCode: '28045', billingCity: 'Madrid' },
  { name: 'Climatización Vallejo SL', mobile: '+34600000202', phone: '+34934000201', email: 'info@vallejoclima.example.com', taxId: 'B00000202', billingAddress: 'Avenida de la Industria 45, nave 3', billingPostalCode: '08920', billingCity: 'Sant Adrià de Besòs' },
  { name: 'Beatriz Camacho Soto', mobile: '+34600000203', phone: null, email: null, taxId: null, billingAddress: 'Travesía del Puerto 9, bajo', billingPostalCode: '36201', billingCity: 'Vigo' },
  { name: 'Delgado Prieto, Francisco', mobile: null, phone: '+34985000202', email: 'francisco.delgado@example.es', taxId: '00000204D', billingAddress: 'Calle Uría 22, 4ºC', billingPostalCode: '33001', billingCity: 'Oviedo' },
  { name: 'Comunidad de Propietarios Mirador del Sol', mobile: '+34600000205', phone: null, email: 'presidente.mirador@example.com', taxId: 'H00000205', billingAddress: 'Calle Sol 7', billingPostalCode: '46011', billingCity: 'Valencia' },
  { name: 'Irene Nieto Campos', mobile: null, phone: null, email: 'irene.nieto@example.es', taxId: '00000206X', billingAddress: 'Plaza Mayor 3, 1ºIzda', billingPostalCode: null, billingCity: 'Cáceres' },
  { name: 'Manuel Rubio', mobile: '+34700000206', phone: null, email: null, taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null },
  { name: 'Sonia Vidal Pardo', mobile: null, phone: null, email: null, taxId: '00000208P', billingAddress: null, billingPostalCode: null, billingCity: null },
  { name: 'Jorge Esteban Molina', mobile: '+34700000207', phone: null, email: 'jorge.esteban@example.com', taxId: null, billingAddress: 'Rambla Nova 15, 3º1ª', billingPostalCode: '08001', billingCity: 'Barcelona' },
  { name: 'Cerrajería Nocturna 24h', mobile: '+34600000208', phone: null, email: 'urgencias@cerrajeria24.example.com', taxId: 'B00000210', billingAddress: 'Calle Hierro 2', billingPostalCode: '28936', billingCity: null },
  { name: 'Teresa Pascual Jiménez', mobile: '+34700000209', phone: null, email: 'teresa.pascual@example.com', taxId: '00000211K', billingAddress: 'Gran Vía 101, 5ºA', billingPostalCode: '08036', billingCity: 'Barcelona' },
];
