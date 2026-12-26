// Examen ampliado del importador · PROVEEDORES 0 (CONTROL) · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (empresas inventadas, @example.*, NIF con su control bien calculado).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: LISTA LIMPIA, con las cabeceras de siempre. Tiene que salir entera: si no, el examen está CIEGO.

export const TIPO = 'proveedores';
export const CONTROL = true;
export const PORQUE = [
  'Es el control positivo: cada columna se llama como su campo y no hay nada que interpretar.',
];
export const FICHERO = `Proveedor;Razón social;NIF;Teléfono;Correo;Notas
Cerámicas Altozano;Cerámicas Altozano Inventadas, S.L.;B47301015;910 473 101;pedidos@example.com;Reparte los martes
Hierros Valdemar;Hierros Valdemar Inventados, S.A.;A47301023;910 473 102;ventas@example.es;
Pinturas Celeste;Rita Campos Leal;47300103M;644 473 103;celeste@example.net;Pago a 30 días`;
export const ESPERADO = [
  { name: 'Cerámicas Altozano', legalName: 'Cerámicas Altozano Inventadas, S.L.', taxId: 'B47301015', phone: '910473101', email: 'pedidos@example.com', notes: 'Reparte los martes' },
  { name: 'Hierros Valdemar', legalName: 'Hierros Valdemar Inventados, S.A.', taxId: 'A47301023', phone: '910473102', email: 'ventas@example.es', notes: null },
  { name: 'Pinturas Celeste', legalName: 'Rita Campos Leal', taxId: '47300103M', phone: '644473103', email: 'celeste@example.net', notes: 'Pago a 30 días' },
];
