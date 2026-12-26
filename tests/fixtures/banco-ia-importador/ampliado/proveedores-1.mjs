// Examen ampliado del importador · PROVEEDORES 1 · SCRUM-2094 (S5)
// Datos 100% SINTÉTICOS (empresas inventadas, @example.*, NIF con su control bien calculado, cuentas de ceros).
// No tocar: este fichero está anclado por sha256 en ampliado/ancla.json.
// Forma: FICHA DE COMPRAS ANTIGUA, con el FAX antes que el teléfono, la web, la forma de pago y la cuenta bancaria.

export const TIPO = 'proveedores';
export const PORQUE = [
  'El teléfono es «Teléfono», no «Fax»: al fax no contesta nadie.',
  'Vidrios Lucero solo tiene fax: su teléfono se queda vacío. Poner ahí el fax sería inventarlo.',
  'La cuenta bancaria, la web y la forma de pago no tienen casilla en la ficha, y no se meten en las notas sin decirlo.',
  'Sin columna de razón social, la razón social se queda vacía.',
];
export const FICHERO = `Cód.;Proveedor;Fax;Teléfono;Web;Correo pedidos;CIF;Forma de pago;IBAN
001;Maderas Robledal;910 473 119;910 473 111;www.example.com;robledal@example.com;B47301114;Transferencia 60 días;ES00 0000 0000 0000 0000 0001
002;Vidrios Lucero;910 473 129;;;lucero@example.es;B47301122;Contado;ES00 0000 0000 0000 0000 0002
003;Aislamientos Nevada;;910 473 113;www.example.net;;A47301130;Giro 30 días;
004;Ferretería El Candil;910 473 149;644 473 114;;candil@example.com;47300114Q;Contado;
005;Áridos del Páramo;910 473 159;910 473 115;;aridos@example.com;;Transferencia;ES00 0000 0000 0000 0000 0005`;
export const ESPERADO = [
  { name: 'Maderas Robledal', legalName: null, taxId: 'B47301114', phone: '910473111', email: 'robledal@example.com', notes: null },
  { name: 'Vidrios Lucero', legalName: null, taxId: 'B47301122', phone: null, email: 'lucero@example.es', notes: null },
  { name: 'Aislamientos Nevada', legalName: null, taxId: 'A47301130', phone: '910473113', email: null, notes: null },
  { name: 'Ferretería El Candil', legalName: null, taxId: '47300114Q', phone: '644473114', email: 'candil@example.com', notes: null },
  { name: 'Áridos del Páramo', legalName: null, taxId: null, phone: '910473115', email: 'aridos@example.com', notes: null },
];
