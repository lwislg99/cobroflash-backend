// Banco del cerebro propio · HOLDOUT 2 (a ciegas) · importador de clientes
// Datos 100 % SINTÉTICOS: nombres inventados, móviles 6000001NN/7000001NN, fijos
// 9NN0001NN/8NN0001NN, NIF/CIF de relleno 000001NNX/B000001NN/H000001NNX, correos
// @example.com/@example.es/@*.example.com. Nada de producción, nada real.
// NO TOCAR tras calcular el sha256 (va en el informe de evaluación).

export const H_CSV = `LISTADO DE CLIENTES - NOVIEMBRE 2026

Nombre\tApellidos\tTfnos\tMail\tNIF\tDireccion\tCP\tPoblac.\tZona\tComercial\tEstado
Antonio\tGarcía Pérez\t600000101\t antonio.garcia@example.com\t00000101X\tC/ Olmo 4, 2ºA\t28004\tMadrid\tCentro\tJavi\tActivo
Moreno, Isabel\t\t915000112 / 600000102\t ISABEL.MORENO@EXAMPLE.ES \t\tAvda. Constitución 9, bajo\t\t\tSur\t\tActivo
Instalaciones Hermanos Castro S.L.\t\t823000103\tinfo@hcastro.example.com\tB00000103\tPolígono Industrial Las Lomas, s/n\t06200\tAlconchel\tExtremadura\tMaría\tPagan 60 días
Fernández Soto, Rocío\t\t700000104\trocio.fs@example\t\tCalle Alpujarra 3\t4005\tAlmería\t\t\t
Lucía\tNavarro Blas\t600000105, 700000115\tlucia.navarro@example.com\t00000105Y\tPlaza de la Fuente 2, 1ºA\t18008\tGranada\tEste\tPedro\tActivo

Nombre\tApellidos\tTfnos\tMail\tNIF\tDireccion\tCP\tPoblac.\tZona\tComercial\tEstado
NOTA: revisar impagados del trimestre antes de facturar
Manuel\tIbáñez\t\tMANUEL.IBANEZ@EXAMPLE.COM\t\t\t\t\t\t\tPendiente datos
Pendiente\tpor confirmar\t\t\t\t\t\t\t\t\t
\tTorres Molina\t911000108\ttorres.molina@example.com\t\tCalle Sur 14, bajo B\t23001\tJaén (Jaén)\t\t\tActivo
Comunidad de Propietarios Mirador del Pinar\t\t600000109\t  presidente.mirador@example.com  \tH00000109\tAvenida del Pinar 22\t30002\tMurcia\t\t\tActivo
Beatriz\tCampos Vidal\t922000110 / 823000110\tbeatriz.campos@example.com\t00000110W\tC/ Mayor 7, 4ºC\t37002\tSalamanca\t\t\tActivo

  Francisco Javier Delgado  \t\t+34 600-000-111\t\t\tCamino Viejo, s/n\t41300\t\t\t\t
Pablo\tSerrano Cano\t700000112\tpablo.serrano@example.com\t00000112K\tC/ Nueva 1, 1ºA\t08015\tBarcelona\tCataluña\t\tActivo
TOTAL CLIENTES: 11`;

export const H_ESPERADO = [
  { name: 'Antonio García Pérez', mobile: '+34600000101', phone: null, email: 'antonio.garcia@example.com', taxId: '00000101X', billingAddress: 'C/ Olmo 4, 2ºA', billingPostalCode: '28004', billingCity: 'Madrid' },
  { name: 'Moreno, Isabel', mobile: '+34600000102', phone: '+34915000112', email: 'isabel.moreno@example.es', taxId: null, billingAddress: 'Avda. Constitución 9, bajo', billingPostalCode: null, billingCity: null },
  { name: 'Instalaciones Hermanos Castro S.L.', mobile: null, phone: '+34823000103', email: 'info@hcastro.example.com', taxId: 'B00000103', billingAddress: 'Polígono Industrial Las Lomas, s/n', billingPostalCode: '06200', billingCity: 'Alconchel' },
  { name: 'Fernández Soto, Rocío', mobile: '+34700000104', phone: null, email: null, taxId: null, billingAddress: 'Calle Alpujarra 3', billingPostalCode: '04005', billingCity: 'Almería' },
  { name: 'Lucía Navarro Blas', mobile: '+34600000105', phone: null, email: 'lucia.navarro@example.com', taxId: '00000105Y', billingAddress: 'Plaza de la Fuente 2, 1ºA', billingPostalCode: '18008', billingCity: 'Granada' },
  { name: 'Manuel Ibáñez', mobile: null, phone: null, email: 'manuel.ibanez@example.com', taxId: null, billingAddress: null, billingPostalCode: null, billingCity: null },
  { name: 'Torres Molina', mobile: null, phone: '+34911000108', email: 'torres.molina@example.com', taxId: null, billingAddress: 'Calle Sur 14, bajo B', billingPostalCode: '23001', billingCity: 'Jaén' },
  { name: 'Comunidad de Propietarios Mirador del Pinar', mobile: '+34600000109', phone: null, email: 'presidente.mirador@example.com', taxId: 'H00000109', billingAddress: 'Avenida del Pinar 22', billingPostalCode: '30002', billingCity: 'Murcia' },
  { name: 'Beatriz Campos Vidal', mobile: null, phone: '+34922000110', email: 'beatriz.campos@example.com', taxId: '00000110W', billingAddress: 'C/ Mayor 7, 4ºC', billingPostalCode: '37002', billingCity: 'Salamanca' },
  { name: 'Francisco Javier Delgado', mobile: '+34600000111', phone: null, email: null, taxId: null, billingAddress: 'Camino Viejo, s/n', billingPostalCode: '41300', billingCity: null },
  { name: 'Pablo Serrano Cano', mobile: '+34700000112', phone: null, email: 'pablo.serrano@example.com', taxId: '00000112K', billingAddress: 'C/ Nueva 1, 1ºA', billingPostalCode: '08015', billingCity: 'Barcelona' },
];
