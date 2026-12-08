// Banco del cerebro · HOLD-OUT 4a (a ciegas) · importador de clientes
// Datos 100% SINTÉTICOS. No tocar tras calcular el sha256 de este fichero.

export const H_CSV = `Instalaciones Eléctricas Pérez e Hijos;;;;;;;;;;;;;
Listado de clientes 2026 - uso interno;;;;;;;;;;;;;
;;;;;;;;;;;;;
NOMBRE CLIENTE;APELLIDOS;TELEFONO;;TELEFONO 2;EMAIL;;DIRECCION;CP;POBLACION;NIF/CIF;;TECNICO ASIGNADO;HORARIO PREFERIDO
Antonio;Gómez Ruiz;600 00 01 11;;;antonio.gomez@example.com;;Calle Mayor 12;28001;Madrid;12345678A;;Javier;Mañanas
María López Fernández;;700-00-02-22;no cobrar desplazamiento;;MARIA.LOPEZ@EXAMPLE.ES;;Avenida de la Constitución 45, 2ºB;8001;Barcelona;B87654321;;Luis;Tardes
Reformas Integrales SL;;91 000 03 33;;600 00 03 34;info@example.com;admin: facturacion@example.com;Polígono Industrial Las Flores, Nave 7;28941;Fuenlabrada;B98765432;;Javier;Flexible
OJO: revisar estos datos antes de pasar a factura;;;;;;;;;;;;;
Carmen Díaz;;;;;;;;;;;;;
Francisco Javier Torres;;650.00.05.55;;;;;Calle de la Luna, 9;29007;Málaga;23456789B;;Luis;Mañanas
Pedro Sánchez;Martín;+34 611 00 06 66;;;pedro_sanchez@example.com;;Calle Olivo 3, 08020 Barcelona;;;34567890C;;Javier;Tardes
Lucía Fernández Gil;;0034 622 00 07 77;;93 000 07 78;lucia.fernandez@EXAMPLE.COM;;Rambla Catalunya 100;08008;Barcelona;45678901D;;Luis;Flexible
OJO: los de aquí abajo son clientes de 2025, puede que ya no trabajen con nosotros;;;;;;;;;;;;;
Electro Servicios Castilla SA;;980 00 08 88;;;contacto@example.es;;Carretera Nacional 630 Km 12;49020;Zamora;A56789012;;Javier;Mañanas
Isabel;Moreno Castro;612-00-09-99;;;isabel.moreno@example.com;;Plaza España 5, 3ºA;41001;Sevilla;56789012E;;Luis;Tardes
Roberto Jiménez;;;;;roberto.jimenez@example.com;;Calle del Sol 22;30100;Murcia;;;Javier;Mañanas
Fernando Alonso Ruiz;;615 00 11 11;;616 00 11 12;fernando.alonso@example.com;;Calle Industria 8;46014;Valencia;67890123F;;Luis;Flexible
Teresa;Vázquez Romero;622.00.12.23;;;teresa.vazquez@;;Calle Luna 14;03001;Alicante;78901234G;;Javier;Tardes
TOTAL CLIENTES: 11;;;;;;;;;;;;;`;

export const H_ESPERADO = [
  // fila 5 del CSV — Antonio Gómez Ruiz: nombre+apellidos en columnas separadas; móvil único; todo limpio.
  {
    name: "Antonio Gómez Ruiz",
    mobile: "+34600000111",
    phone: null,
    email: "antonio.gomez@example.com",
    taxId: "12345678A",
    billingAddress: "Calle Mayor 12",
    billingPostalCode: "28001",
    billingCity: "Madrid",
  },
  // fila 6 del CSV — María López Fernández: nombre completo en una sola columna (APELLIDOS vacía).
  // La columna sin cabecera trae una nota interna ("no cobrar desplazamiento"): no es dato de cliente,
  // se ignora para H_ESPERADO. Email en mayúsculas → se pasa a minúsculas. CP "8001" en el CSV
  // (Excel se comió el 0) → se recupera como "08001".
  {
    name: "María López Fernández",
    mobile: "+34700000222",
    phone: null,
    email: "maria.lopez@example.es",
    taxId: "B87654321",
    billingAddress: "Avenida de la Constitución 45, 2ºB",
    billingPostalCode: "08001",
    billingCity: "Barcelona",
  },
  // fila 7 del CSV — Reformas Integrales SL (empresa). TELEFONO es un fijo (91...) y TELEFONO 2 un
  // móvil (600...): mobile viene de TELEFONO 2, phone de TELEFONO. La columna sin cabecera trae
  // "admin: facturacion@example.com": es un contacto administrativo alternativo, pero ya existe un
  // EMAIL principal válido ("info@example.com"), así que se usa ése y no el de la columna suelta.
  {
    name: "Reformas Integrales SL",
    mobile: "+34600000334",
    phone: "+34910000333",
    email: "info@example.com",
    taxId: "B98765432",
    billingAddress: "Polígono Industrial Las Flores, Nave 7",
    billingPostalCode: "28941",
    billingCity: "Fuenlabrada",
  },
  // (fila 8 = fila-nota "OJO: revisar estos datos..." → no es cliente, se omite.)
  // (fila 9 = "Carmen Díaz" sola, sin ningún otro dato → no es cliente, se omite.)
  // fila 10 del CSV — Francisco Javier Torres: nombre completo en una columna; sin email; móvil con puntos.
  {
    name: "Francisco Javier Torres",
    mobile: "+34650000555",
    phone: null,
    email: null,
    taxId: "23456789B",
    billingAddress: "Calle de la Luna, 9",
    billingPostalCode: "29007",
    billingCity: "Málaga",
  },
  // fila 11 del CSV — Pedro Sánchez Martín: móvil con prefijo "+34 " y espacios. La columna DIRECCION
  // trae el CP y la ciudad embebidos ("Calle Olivo 3, 08020 Barcelona") y las columnas CP/POBLACION
  // del CSV están vacías: se extraen del texto de la dirección.
  {
    name: "Pedro Sánchez Martín",
    mobile: "+34611000666",
    phone: null,
    email: "pedro_sanchez@example.com",
    taxId: "34567890C",
    billingAddress: "Calle Olivo 3",
    billingPostalCode: "08020",
    billingCity: "Barcelona",
  },
  // fila 12 del CSV — Lucía Fernández Gil: móvil con prefijo "0034 " (en vez de "+34"); TELEFONO 2 es
  // un fijo (93...). Email en mayúsculas → minúsculas.
  {
    name: "Lucía Fernández Gil",
    mobile: "+34622000777",
    phone: "+34930000778",
    email: "lucia.fernandez@example.com",
    taxId: "45678901D",
    billingAddress: "Rambla Catalunya 100",
    billingPostalCode: "08008",
    billingCity: "Barcelona",
  },
  // (fila 13 = fila-nota "OJO: los de aquí abajo son de 2025..." → no es cliente, se omite.)
  // fila 14 del CSV — Electro Servicios Castilla SA (empresa). Solo tiene fijo (980...), sin móvil.
  {
    name: "Electro Servicios Castilla SA",
    mobile: null,
    phone: "+34980000888",
    email: "contacto@example.es",
    taxId: "A56789012",
    billingAddress: "Carretera Nacional 630 Km 12",
    billingPostalCode: "49020",
    billingCity: "Zamora",
  },
  // fila 15 del CSV — Isabel Moreno Castro: nombre+apellidos en columnas separadas; móvil con guiones.
  {
    name: "Isabel Moreno Castro",
    mobile: "+34612000999",
    phone: null,
    email: "isabel.moreno@example.com",
    taxId: "56789012E",
    billingAddress: "Plaza España 5, 3ºA",
    billingPostalCode: "41001",
    billingCity: "Sevilla",
  },
  // fila 16 del CSV — Roberto Jiménez: sin ningún teléfono ni NIF en el CSV, pero tiene email y
  // dirección completos → sigue siendo un cliente válido (no se descarta por faltarle campos).
  {
    name: "Roberto Jiménez",
    mobile: null,
    phone: null,
    email: "roberto.jimenez@example.com",
    taxId: null,
    billingAddress: "Calle del Sol 22",
    billingPostalCode: "30100",
    billingCity: "Murcia",
  },
  // fila 17 del CSV — Fernando Alonso Ruiz: DOS móviles en el CSV (TELEFONO="615 00 11 11" y
  // TELEFONO 2="616 00 11 12"); se toma el PRIMERO que aparece (columna TELEFONO) como mobile.
  {
    name: "Fernando Alonso Ruiz",
    mobile: "+34615001111",
    phone: null,
    email: "fernando.alonso@example.com",
    taxId: "67890123F",
    billingAddress: "Calle Industria 8",
    billingPostalCode: "46014",
    billingCity: "Valencia",
  },
  // fila 18 del CSV — Teresa Vázquez Romero: nombre+apellidos en columnas separadas; email roto
  // ("teresa.vazquez@", sin dominio) → null porque no es un correo válido.
  {
    name: "Teresa Vázquez Romero",
    mobile: "+34622001223",
    phone: null,
    email: null,
    taxId: "78901234G",
    billingAddress: "Calle Luna 14",
    billingPostalCode: "03001",
    billingCity: "Alicante",
  },
  // (fila 19 = fila de totales "TOTAL CLIENTES: 11" → no es cliente, se omite.)
];
