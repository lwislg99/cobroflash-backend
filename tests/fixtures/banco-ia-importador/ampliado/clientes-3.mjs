// Examen ampliado del importador · CLIENTES 3 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF con su letra de control bien calculada).
// No tocar: este fichero y su libro están anclados por sha256 en ampliado/ancla.json.
// Forma: HOJA DE LIBREOFFICE (.ods), guardada por LibreOffice. Nombre y apellidos en columnas distintas, teléfono y
// código postal escritos como NÚMERO (el cero de delante se ha perdido), una fecha de alta y una fila vacía por medio.

export const TIPO = 'clientes';
export const LIBRO = 'clientes-3.ods';
export const PORQUE = [
  'El nombre del cliente es el nombre MÁS los apellidos: con uno solo no se le encuentra.',
  'Un código postal español tiene cinco cifras: «8012» es 08012 (Barcelona) y «1001» es 01001 (Vitoria).',
  'El número de cliente y la fecha de alta no tienen casilla en la ficha: no se meten en otra.',
  'La fila vacía no corta el listado: los dos de debajo también entran.',
];
export const HOJAS = [
  { nombre: 'Hoja1', filas: [
    ['Nº', 'Nombre', 'Apellidos', 'DNI', 'Móvil', 'Correo', 'Domicilio', 'CP', 'Localidad', 'Alta'],
    [{ n: '1' }, 'Olga', 'Rivas Campo', '47300021S', { n: '644473021' }, 'olga.rivas@example.com', 'Carrer Gran 12', { n: '8012' }, 'Barcelona', { fecha: '2026-02-03' }],
    [{ n: '2' }, 'Mateo', 'Sanz Ortega', '47300022Q', { n: '644473022' }, null, 'Calle Dato 8', { n: '1001' }, 'Vitoria-Gasteiz', { fecha: '2026-03-17' }],
    [{ n: '3' }, 'Lucía', 'Navas Peral', '47300023V', { n: '722473023' }, 'lucia.navas@example.es', 'Calle Sierpes 40', { n: '41004' }, 'Sevilla', { fecha: '2026-05-22' }],
    [],
    [{ n: '4' }, 'Hugo', 'Cano Belmonte', null, { n: '644473024' }, 'hugo.cano@example.net', null, null, 'Girona', { fecha: '2026-06-01' }],
    [{ n: '5' }, 'Vera', 'Lozano Gil', 'Y4730025C', { n: '644473025' }, 'vera.lozano@example.com', 'Rambla Nova 3', { n: '43003' }, 'Tarragona', { fecha: '2026-09-30' }],
  ] },
];
export const ESPERADO = [
  { name: 'Olga Rivas Campo', mobile: '+34644473021', phone: null, email: 'olga.rivas@example.com', taxId: '47300021S', billingAddress: 'Carrer Gran 12', billingPostalCode: '08012', billingCity: 'Barcelona' },
  { name: 'Mateo Sanz Ortega', mobile: '+34644473022', phone: null, email: null, taxId: '47300022Q', billingAddress: 'Calle Dato 8', billingPostalCode: '01001', billingCity: 'Vitoria-Gasteiz' },
  { name: 'Lucía Navas Peral', mobile: '+34722473023', phone: null, email: 'lucia.navas@example.es', taxId: '47300023V', billingAddress: 'Calle Sierpes 40', billingPostalCode: '41004', billingCity: 'Sevilla' },
  { name: 'Hugo Cano Belmonte', mobile: '+34644473024', phone: null, email: 'hugo.cano@example.net', taxId: null, billingAddress: null, billingPostalCode: null, billingCity: 'Girona' },
  { name: 'Vera Lozano Gil', mobile: '+34644473025', phone: null, email: 'vera.lozano@example.com', taxId: 'Y4730025C', billingAddress: 'Rambla Nova 3', billingPostalCode: '43003', billingCity: 'Tarragona' },
];
