// Banco del cerebro · HOLD-OUT (a ciegas) · importador de clientes
// Datos 100 % SINTÉTICOS: nombres inventados, teléfonos 6000000NN/7000000NN (móvil) y
// 9NN0000NN/8NN0000NN (fijo), correos @example.com/@example.es, NIF/CIF de relleno.
// Nada de producción. Este fichero NO se toca tras fijar su sha256.

export const H_CSV = `Listado de clientes - Fontanería Hermanos Castellano (hoja de trabajo)

Zona;Nombre;Apellidos;Telefono;Telefono 2;Correo;NIF/CIF;Direccion;CP;Localidad;Ultimo trabajo;Importe;
Centro;Antonio;Molina Vidal;600-000-001;;antonio.molina@example.com;00000001A;C/ Mayor 10, 2ºA;28001;Madrid;03/11/2026;145,00;
Sur;Rosa Delgado Peña;;600000002 / 911000002;;rosa.delgado@example.com;00000002B;Avda. de Andalucía 45;41010;Sevilla;10/11/2026;89,50;
Polígono;Suministros Hidráulicos Peña e Hijos SL;;600.000.003;;INFO@SUHIPE.EXAMPLE.COM;B00000030;Polígono Industrial Las Salinas, nave 12, 03010 Alicante;;;15/11/2026;620,00;
Norte;;;600000099;;;;C/ Falsa 1;28080;Madrid;;;
;;;;;;;;;;;;
Zona;Nombre;Apellidos;Telefono;Telefono 2;Correo;NIF/CIF;Direccion;CP;Localidad;Ultimo trabajo;Importe;
Centro;Fátima Benaissa;;+34 600 000 004, 700 000 014;;;00000004P;C/ Alfonso X El Sabio 22, 2ºA;18001;Granada (Granada);22/11/2026;210,00;
Casco antiguo;Comunidad De Propietarios Edificio Las Acacias;;;822000005;administracion.acacias@example.com;H00000050;Avenida de las Acacias 5, Bajo;29590;Málaga;25/11/2026;0,00;
Industrial;Miguel Ángel;Serra Puig;700.000.007;;miguel.serra@example;;Calle del Pilar 9, 1º Izq;07001;Palma de Mallorca;28/11/2026;75,00;
Centro;Hnos. Castellano C.B.;;0034600000008;;hnoscastellano@example.es;E00000080;Carretera de Ronda s/n, Km 3;23001;Jaén;30/11/2026;340,00;
Afueras;Teresa;Nuñez Campos;600000009 (preguntar por Teresa);;TERESA.NUNEZ@EXAMPLE.COM;00000009X;C/ Sagasta 14, 28004, Madrid;;;01/12/2026;50,00;
Centro;Grupo Fontanero del Sur SL;;;;info@grupofontanerosur.example.com;B00000010;Calle Industria 3, Pol. Ind. Sur;41500;Alcalá de Guadaíra (Sevilla);;1250,00;
Norte;Juan Pablo;Ríos;+34 6 00 00 00 11;;;00000011K;;33001;Oviedo;;;
TOTAL;;;;;;;;;;;2804,50;`;

export const H_ESPERADO = [
  { name: 'Antonio Molina Vidal', mobile: '+34600000001', phone: null, email: 'antonio.molina@example.com', taxId: '00000001A', billingAddress: 'C/ Mayor 10, 2ºA', billingPostalCode: '28001', billingCity: 'Madrid' },
  { name: 'Rosa Delgado Peña', mobile: '+34600000002', phone: '+34911000002', email: 'rosa.delgado@example.com', taxId: '00000002B', billingAddress: 'Avda. de Andalucía 45', billingPostalCode: '41010', billingCity: 'Sevilla' },
  { name: 'Suministros Hidráulicos Peña e Hijos SL', mobile: '+34600000003', phone: null, email: 'info@suhipe.example.com', taxId: 'B00000030', billingAddress: 'Polígono Industrial Las Salinas, nave 12', billingPostalCode: '03010', billingCity: 'Alicante' },
  { name: 'Fátima Benaissa', mobile: '+34600000004', phone: null, email: null, taxId: '00000004P', billingAddress: 'C/ Alfonso X El Sabio 22, 2ºA', billingPostalCode: '18001', billingCity: 'Granada' },
  { name: 'Comunidad De Propietarios Edificio Las Acacias', mobile: null, phone: '+34822000005', email: 'administracion.acacias@example.com', taxId: 'H00000050', billingAddress: 'Avenida de las Acacias 5, Bajo', billingPostalCode: '29590', billingCity: 'Málaga' },
  { name: 'Miguel Ángel Serra Puig', mobile: '+34700000007', phone: null, email: null, taxId: null, billingAddress: 'Calle del Pilar 9, 1º Izq', billingPostalCode: '07001', billingCity: 'Palma de Mallorca' },
  { name: 'Hnos. Castellano C.B.', mobile: '+34600000008', phone: null, email: 'hnoscastellano@example.es', taxId: 'E00000080', billingAddress: 'Carretera de Ronda s/n, Km 3', billingPostalCode: '23001', billingCity: 'Jaén' },
  { name: 'Teresa Nuñez Campos', mobile: '+34600000009', phone: null, email: 'teresa.nunez@example.com', taxId: '00000009X', billingAddress: 'C/ Sagasta 14', billingPostalCode: '28004', billingCity: 'Madrid' },
  { name: 'Grupo Fontanero del Sur SL', mobile: null, phone: null, email: 'info@grupofontanerosur.example.com', taxId: 'B00000010', billingAddress: 'Calle Industria 3, Pol. Ind. Sur', billingPostalCode: '41500', billingCity: 'Alcalá de Guadaíra' },
  { name: 'Juan Pablo Ríos', mobile: '+34600000011', phone: null, email: null, taxId: '00000011K', billingAddress: null, billingPostalCode: '33001', billingCity: 'Oviedo' },
];
