// Examen ampliado del importador · CLIENTES 2 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF con su letra de control bien calculada).
// No tocar: este fichero y su libro están anclados por sha256 en ampliado/ancla.json.
// Forma: EXCEL CON CELDAS COMBINADAS. El título ocupa todo el ancho, la cabecera va en dos filas (grupo y campo) y
// el código postal y la población están combinados hacia abajo para los clientes del mismo pueblo.

export const TIPO = 'clientes';
export const LIBRO = 'clientes-2.xlsx';
export const PORQUE = [
  'Una celda combinada vale para todas las filas que ocupa: los tres primeros son de Getafe y los dos siguientes de Leganés. Es lo que ve quien abre el Excel.',
  'El título y las dos filas de cabecera no son clientes.',
  'Se llaman por su campo («Móvil», «Calle»), no por el grupo que tienen encima («Contacto», «Dirección»).',
  'Al último no se le pone población: su celda no está combinada con ninguna, está vacía.',
];
export const HOJAS = [
  { nombre: 'Cartera', combinadas: ['A1:G1', 'A2:A3', 'B2:C2', 'D2:F2', 'G2:G3', 'E4:E6', 'F4:F6', 'F7:F8'], filas: [
    ['CARTERA DE CLIENTES 2026'],
    ['Cliente', 'Contacto', null, 'Dirección', null, null, 'NIF'],
    [null, 'Móvil', 'Email', 'Calle', 'C.P.', 'Población', null],
    ['Amparo Lledó Ruiz', '644 473 011', 'amparo.lledo@example.com', 'Calle Toledo 5', '28901', 'Getafe', '47300011M'],
    ['Reformas Pinovela S.L.', '644 473 012', 'obras@example.es', 'Calle Jardines 14', null, null, 'B47300124'],
    ['Saúl Cordero Mena', '644 473 013', null, 'Plaza Mayor 2', null, null, '47300013F'],
    ['Irene Pardo Luna', '722 473 014', 'irene.pardo@example.net', 'Calle del Río 9', '28911', 'Leganés', '47300014P'],
    ['Bar La Encina Vieja', '644 473 015', 'encina@example.com', 'Avenida Central 31', '28912', null, '47300015D'],
    ['Gael Otero Ibáñez', '644 473 016', 'gael.otero@example.com', null, null, null, '47300016X'],
  ] },
];
export const ESPERADO = [
  { name: 'Amparo Lledó Ruiz', mobile: '+34644473011', phone: null, email: 'amparo.lledo@example.com', taxId: '47300011M', billingAddress: 'Calle Toledo 5', billingPostalCode: '28901', billingCity: 'Getafe' },
  { name: 'Reformas Pinovela S.L.', mobile: '+34644473012', phone: null, email: 'obras@example.es', taxId: 'B47300124', billingAddress: 'Calle Jardines 14', billingPostalCode: '28901', billingCity: 'Getafe' },
  { name: 'Saúl Cordero Mena', mobile: '+34644473013', phone: null, email: null, taxId: '47300013F', billingAddress: 'Plaza Mayor 2', billingPostalCode: '28901', billingCity: 'Getafe' },
  { name: 'Irene Pardo Luna', mobile: '+34722473014', phone: null, email: 'irene.pardo@example.net', taxId: '47300014P', billingAddress: 'Calle del Río 9', billingPostalCode: '28911', billingCity: 'Leganés' },
  { name: 'Bar La Encina Vieja', mobile: '+34644473015', phone: null, email: 'encina@example.com', taxId: '47300015D', billingAddress: 'Avenida Central 31', billingPostalCode: '28912', billingCity: 'Leganés' },
  { name: 'Gael Otero Ibáñez', mobile: '+34644473016', phone: null, email: 'gael.otero@example.com', taxId: '47300016X', billingAddress: null, billingPostalCode: null, billingCity: null },
];
