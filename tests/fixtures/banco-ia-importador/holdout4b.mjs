// Banco del cerebro · HOLD-OUT 4b (a ciegas) · importador de clientes (Excel)
// Datos 100% SINTÉTICOS. No tocar tras calcular el sha256 de holdout4b.xlsx y de este fichero.
//
// Estructura del Excel (hoja única "Clientes", 17 filas x 15 columnas A..O):
//   Fila 1: título del negocio. Filas 2-3: vacías. Fila 4: cabecera.
//   Filas 5-17: datos (11 clientes + 1 fila-nota en la fila 8 + 1 fila-solo-nombre
//   en la fila 12, que NO son clientes).
// Columnas: A NOMBRE PARTICULAR · B DIRECCION · C CP · D POBLACION · E NIF ·
//   F MOVIL · G TELEFONO · H EMAIL · I TELEFONO PORTERO (no es del cliente) ·
//   J HORARIO AVISOS (no es del cliente) · K Nº CUENTA (siempre vacía, no es del
//   cliente) · L FECHA ULTIMO AVISO (no es del cliente) · M/N/O sin cabecera.
export const H_ESPERADO = [
  // fila 5 — datos completos y limpios; CP ya en texto.
  {
    name: "Maria Jose Fernandez Lopez",
    mobile: "+34600000102",
    phone: null,
    email: "mariajose.fernandez@example.com",
    taxId: "12345678A",
    billingAddress: "C/ Alcala 45, 3ºB",
    billingPostalCode: "28009",
    billingCity: "Madrid",
  },
  // fila 6 — CP guardado como NÚMERO de Excel (8001): el 0 inicial debe
  // recuperarse a "08001". Columna I (TELEFONO PORTERO) tiene un teléfono fijo
  // que NO es del cliente (es del portero del edificio): no cuenta como phone.
  // Móvil con prefijo "+34" pegado, sin espacios.
  {
    name: "Antonio Ruiz Gomez",
    mobile: "+34600000203",
    phone: null,
    email: "antonio.ruiz@example.es",
    taxId: "23456789B",
    billingAddress: "Avda. Diagonal 120, 2º1ª",
    billingPostalCode: "08001",
    billingCity: "Barcelona",
  },
  // fila 7 — NIF en minúsculas en el Excel ("34567890c"): se normaliza a
  // mayúsculas. Sin móvil, solo fijo (empieza por 9).
  {
    name: "Isabel Moreno Diaz",
    mobile: null,
    phone: "+34911000220",
    email: null,
    taxId: "34567890C",
    billingAddress: "C/ Serrano 8",
    billingPostalCode: "28006",
    billingCity: "Madrid",
  },
  // fila 8 es una FILA-NOTA ("OJO - cambiar bombin...") → NO es cliente, se omite.
  // fila 9 — CP como NÚMERO (3005) → se recupera "03005". Móvil sucio con puntos
  // ("600.00.03.45"). Columna I trae otro teléfono de portero, ajeno al cliente.
  {
    name: "Francisco Javier Torres Molina",
    mobile: "+34600000345",
    phone: null,
    email: "fjtorres@example.com",
    taxId: "45678901D",
    billingAddress: "C/ Mayor 3",
    billingPostalCode: "03005",
    billingCity: "Alicante",
  },
  // fila 10 — columna N (sin cabecera) trae "gestor: pedro.gestor@example.com":
  // es el correo del GESTOR del cliente, no del cliente mismo, así que NO se usa
  // como email del cliente (decisión dudosa: se podría guardar como nota aparte,
  // pero no sustituye ni rellena el campo email, que viene vacío en columna H).
  {
    name: "Laura Jimenez Castro",
    mobile: "+34700000111",
    phone: null,
    email: null,
    taxId: "56789012E",
    billingAddress: "Pza. de España 2",
    billingPostalCode: "28008",
    billingCity: "Madrid",
  },
  // fila 11 — datos mínimos: solo nombre y móvil, todo lo demás vacío/null.
  {
    name: "Manuel Santos Vega",
    mobile: "+34600000456",
    phone: null,
    email: null,
    taxId: null,
    billingAddress: null,
    billingPostalCode: null,
    billingCity: null,
  },
  // fila 12 es una fila con SOLO un nombre ("Pedro Alonso") y nada más → NO es
  // cliente (no hay ningún otro dato que lo confirme como tal), se omite.
  // fila 13 — dirección con "Avda.". Columna M (sin cabecera) trae una nota
  // interna suelta ("pide factura a nombre de la empresa"): es una nota, no un
  // dato de contacto, no afecta a ningún campo de H_ESPERADO.
  {
    name: "Cristina Navarro Ruiz",
    mobile: "+34600000567",
    phone: null,
    email: "cristina.navarro@example.com",
    taxId: "67890123F",
    billingAddress: "Avda. de la Constitucion 56, bajo",
    billingPostalCode: "41001",
    billingCity: "Sevilla",
  },
  // fila 14 — email en MAYÚSCULAS en el Excel: se normaliza a minúsculas. Tiene
  // móvil y fijo.
  {
    name: "Rosa Maria Delgado Pardo",
    mobile: "+34600000678",
    phone: "+34912000333",
    email: "rosa.delgado@example.com",
    taxId: "78901234G",
    billingAddress: "C/ Gran Via 15, 4ºD",
    billingPostalCode: "28013",
    billingCity: "Madrid",
  },
  // fila 15 — móvil sucio con espacios irregulares ("700  00 07  89"). Columna L
  // trae una fecha de Excel (FECHA ULTIMO AVISO) que no es dato del cliente y no
  // aparece en H_ESPERADO.
  {
    name: "Jorge Luis Fernandez Pardo",
    mobile: "+34700000789",
    phone: null,
    email: "jorge.fernandez@example.com",
    taxId: "89012345H",
    billingAddress: "C/ Princesa 21",
    billingPostalCode: "28008",
    billingCity: "Madrid",
  },
  // fila 16 — columna O (sin cabecera) trae "marido: 600 00 08 90": es el móvil
  // de OTRA persona (el marido), no del cliente, así que NO cuenta como mobile
  // del cliente (que no tiene teléfono propio en las columnas F/G).
  {
    name: "Elena Castillo Ramos",
    mobile: null,
    phone: null,
    email: "elena.castillo@example.es",
    taxId: "90123456I",
    billingAddress: "C/ Velazquez 9",
    billingPostalCode: "28001",
    billingCity: "Madrid",
  },
  // fila 17 — cliente empresa (CIF letra+8, no DNI). Dirección con "Pza.".
  // Móvil con "+34" pegado y fijo sin espacios, ambos limpios.
  {
    name: "Instalaciones Soto S.L.",
    mobile: "+34600000901",
    phone: "+34911000912",
    email: null,
    taxId: "B87654321",
    billingAddress: "Pza. Mayor 1",
    billingPostalCode: "28400",
    billingCity: "Collado Villalba",
  },
];
