// Banco del cerebro · HOLDOUT 3b (held-out, a ciegas) · importador de clientes
// Datos 100 % SINTÉTICOS: nombres inventados, móviles 6000003NN/7000003NN, fijos 9NN0003NN/8NN0003NN,
// correos @example.com/@example.es, NIF/CIF de relleno 000003NNX / B000003NN. Nada de producción.
// Quien construye el importador NO lee este fichero hasta después de medir.

export const H_CSV = `YAQU - LISTADO DE CLIENTES (exportado de Excel, no tocar formato)
Hoja mantenida por Marisa / Jose / Luis - actualizar mensual

Nombre;Apellidos;Mov;Tlfno.;E-mial;Teléfono;Domic.;Pob;;C.Post;Zona;Comercial;Pendiente €;Fecha;Notas
Manuel;Pérez Soto;600000301;;manuel.perez@example.com;;C/ Mayor 1, 2ºA;Madrid;00000301X;28001;Centro;Jose;0;01/02/2020;cliente antiguo
Lola;Jiménez Vidal;;910000302;;lola.jimenez@example.com;Avda. de la Paz 22, bajo;Valencia;00000302Y;46001;Este;Marta;120,50;15/03/2021;paga con retraso

Fontanería Hermanos Ruiz SL;;600 00 03 03 / 980000303;;FHRUIZ@EXAMPLE.COM;;Polígono Industrial Las Lomas, nave 7;Burgos;B00000303;09007;Norte;Jose;0;10/05/2019;revisar contrato anual
Navarro Díaz, Rosa María;;+34 700 00 03 04;;rosa.navarro@example.es;;Calle del Pilar 9, 1ºD;Zaragoza;;50004;Oeste;Marta;0;22/07/2022;
Nombre;Apellidos;Mov;Tlfno.;E-mial;Teléfono;Domic.;Pob;;C.Post;Zona;Comercial;Pendiente €;Fecha;Notas
Jordi;Soler Puig;+34600000305;;jordi.soler@example.com;;Rambla Nova 14, 4rt 2a;Barcelona;00000305Z;8003;Cataluña;Luis;0;05/09/2023;
Marina;Fernández Lago;;985000306;marina.fernandez@example.com;;Calle Covadonga 3;Gijón (Asturias);;33206;Norte;Jose;0;18/01/2020;
Pepe
Carlos;Ruiz Mena;;600000307 / 911000307;carlos.ruiz@example;;Calle Luna 3, bajo;Málaga;00000307Q;29001;Sur;Marta;45,00;30/11/2021;email dudoso
Encarna;Soto Blanco;;;encarna.soto@example.com;;Travesía del Carmen 5;Alicante;;03001;Este;Jose;0;12/04/2022;700000308
--- clientes de baja (no contactar) ---
Antonio;Molina Carrasco;6.00.00.03.09;;ANTONIO.MOLINA@EXAMPLE.COM;;Calle Sol 12, 3ºC;Sevilla;00000309F;41003;Centro;Luis;0;03/02/2020;
Transportes Vega SL;;;940000310;info@tvega.example.com;;Carretera Nacional 340, km 12;Cádiz;B00000310;11004;Sur;Marta;300,00;25/06/2019;cliente flota
Beatriz;Soler Núñez;;;;;;;00000311H;;Oeste;Jose;0;14/08/2020;solo tiene DNI
TOTALES;;;;;;;;;;;;465,50`;

export const H_ESPERADO = [
  { name: 'Manuel Pérez Soto', mobile: '+34600000301', phone: null, email: 'manuel.perez@example.com', taxId: '00000301X', billingAddress: 'C/ Mayor 1, 2ºA', billingPostalCode: '28001', billingCity: 'Madrid' },
  { name: 'Lola Jiménez Vidal', mobile: null, phone: '+34910000302', email: 'lola.jimenez@example.com', taxId: '00000302Y', billingAddress: 'Avda. de la Paz 22, bajo', billingPostalCode: '46001', billingCity: 'Valencia' },
  { name: 'Fontanería Hermanos Ruiz SL', mobile: '+34600000303', phone: '+34980000303', email: 'fhruiz@example.com', taxId: 'B00000303', billingAddress: 'Polígono Industrial Las Lomas, nave 7', billingPostalCode: '09007', billingCity: 'Burgos' },
  { name: 'Navarro Díaz, Rosa María', mobile: '+34700000304', phone: null, email: 'rosa.navarro@example.es', taxId: null, billingAddress: 'Calle del Pilar 9, 1ºD', billingPostalCode: '50004', billingCity: 'Zaragoza' },
  { name: 'Jordi Soler Puig', mobile: '+34600000305', phone: null, email: 'jordi.soler@example.com', taxId: '00000305Z', billingAddress: 'Rambla Nova 14, 4rt 2a', billingPostalCode: '08003', billingCity: 'Barcelona' },
  { name: 'Marina Fernández Lago', mobile: null, phone: '+34985000306', email: 'marina.fernandez@example.com', taxId: null, billingAddress: 'Calle Covadonga 3', billingPostalCode: '33206', billingCity: 'Gijón' },
  { name: 'Carlos Ruiz Mena', mobile: '+34600000307', phone: '+34911000307', email: null, taxId: '00000307Q', billingAddress: 'Calle Luna 3, bajo', billingPostalCode: '29001', billingCity: 'Málaga' },
  { name: 'Encarna Soto Blanco', mobile: '+34700000308', phone: null, email: 'encarna.soto@example.com', taxId: null, billingAddress: 'Travesía del Carmen 5', billingPostalCode: '03001', billingCity: 'Alicante' },
  { name: 'Antonio Molina Carrasco', mobile: '+34600000309', phone: null, email: 'antonio.molina@example.com', taxId: '00000309F', billingAddress: 'Calle Sol 12, 3ºC', billingPostalCode: '41003', billingCity: 'Sevilla' },
  { name: 'Transportes Vega SL', mobile: null, phone: '+34940000310', email: 'info@tvega.example.com', taxId: 'B00000310', billingAddress: 'Carretera Nacional 340, km 12', billingPostalCode: '11004', billingCity: 'Cádiz' },
  { name: 'Beatriz Soler Núñez', mobile: null, phone: null, email: null, taxId: '00000311H', billingAddress: null, billingPostalCode: null, billingCity: null },
];
