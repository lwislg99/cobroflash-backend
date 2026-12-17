// SCRUM-2093 (S1) · LOS EJEMPLOS QUE VAN DENTRO DE LA PREGUNTA (variantes b y c).
//
// 100 % inventados, escritos ANTES de pedirle nada al modelo y sin retocarlos después de ver las cifras.
// Nadie de aquí existe: correos en example.com y NIF de relleno. `medir.mjs` comprueba que ninguna celda
// de aquí sale en los exámenes (si saliera, la pregunta llevaría la respuesta dentro).
//
// Cada uno enseña una dificultad GENERAL de un fichero de oficio, no un fichero concreto:
//   ① filas de título encima, abreviaturas y columnas que no interesan (código, fecha, saldo);
//   ② sin fila de títulos;
//   ③ títulos que engañan: lo que manda es el contenido;
//   ④ nombre partido en dos columnas, una que mezcla teléfono y correo, y fila de totales.
//
// `cabecera` es el índice desde 0, como se numeran las filas en la pregunta; -1 = no tiene.
export const EJEMPLOS = [
  {
    filas: [
      ['Fontanería Robledal - listado', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', ''],
      ['Cód.', 'Cliente', 'Tlf.', 'N.I.F.', 'Dom.', 'C.P.', 'Pobl.', 'Saldo'],
      ['0007', 'Eusebio Cantalapiedra Orozco', '611 20 30 41', '11111111H', 'C/ Alameda Vieja 3', '37001', 'Santa Marta', '120,50'],
      ['0008', 'Talleres Quintanilla SL', '923 11 20 31', 'B12345674', 'Pol. El Montalvo nave 6', '37188', 'Carbajosa', '0,00'],
      ['0011', 'Remedios Altolaguirre', '', '22222222J', 'Av. del Tormes 88', '37003', 'Villamayor', '45,00'],
    ],
    cabecera: 2,
    columnas: ['ignorar', 'nombre', 'telefono', 'nif', 'direccion', 'cp', 'ciudad', 'ignorar'],
  },
  {
    filas: [
      ['Casilda Berruguete', 'casilda.b@example.com', '622 31 42 53', 'Plaza del Olmo 4, 2º A', 'prefiere que le escriban'],
      ['Bar El Trébol Azul', 'trebolazul@example.com', '622 31 42 54', 'C/ Herreros 19', ''],
      ['Isidoro Zubizarreta', '', '944 10 20 33', 'Camino de la Ermita s/n', 'tiene perro'],
    ],
    cabecera: -1,
    columnas: ['nombre', 'correo', 'telefono', 'direccion', 'notas'],
  },
  {
    filas: [
      ['Ref', 'Contacto', 'Datos', 'Zona', 'Otros', 'Alta'],
      ['R-31', '633 40 51 62', 'Leocadia Mondragón', 'Cuenca', '33333333P', '12/03/2021'],
      ['R-32', '633 40 51 63', 'Hermanos Escudero CB', 'Tarancón', 'E12345674', '30/06/2022'],
      ['R-35', '969 22 10 11', 'Fermín Valdeolivas', 'Cuenca', '', '04/11/2022'],
    ],
    cabecera: 0,
    columnas: ['ignorar', 'telefono', 'nombre', 'ciudad', 'nif', 'ignorar'],
  },
  {
    filas: [
      ['NOMBRE', 'APELL.', 'TFNO/MAIL', 'CALLE', 'OBSERV.', 'IMPORTE'],
      ['Gumersindo', 'Arrizabalaga Peña', '644 50 61 72 gumer@example.com', 'Rda. de Poniente 7', 'paga en mano', '310'],
      ['Visitación', 'Cifuentes', 'visi.cif@example.com', 'C/ La Fragua 22', '', '95'],
      ['Teodoro', 'Monreal Ibarz', '644 50 61 73', 'Trav. del Horno 5', 'portal 2', '180'],
      ['TOTAL', '', '', '', '', '585'],
    ],
    cabecera: 0,
    columnas: ['nombre', 'apellidos', 'contacto', 'direccion', 'notas', 'ignorar'],
  },
];
