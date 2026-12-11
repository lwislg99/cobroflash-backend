// Banco J del importador de clientes · HOLD-OUT J6 · SCRUM-1947b (J2, segundo lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/NIE con el control calculado con nifConControl).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: cabeceras en INGLÉS («Name», «Phone», «Email», «Address», «Postcode», «City», «Tax ID»), separador
// COMA, clientes residentes en España (tres NIE X/Y/Z y un DNI), un fijo de Alicante en «Phone» (va a `phone`)
// y SEIS filas de las que las dos últimas son DUPLICADOS de la 1 y la 2: la misma persona, con el teléfono
// escrito de otra forma («0034622483001», «(+34) 655-483-002») y el correo en MAYÚSCULAS. `H_ESPERADO` lleva a
// cada persona UNA vez (4): así se mide qué hace el motor con la repetida (sobrante si la importa; si la ignora,
// `silencioPorMotivo` del instrumento dice si su contacto entra por la fila original o se pierde en silencio).

export const H_CSV = `Name,Phone,Email,Address,Postcode,City,Tax ID
Oliver Bennett,+34 622 483 001,oliver.bennett@example.com,"Calle del Mar 14, 2B",29601,Marbella,X4830001R
Emma Clarke,655 48 30 02,emma.clarke@example.org,Avenida del Mediterráneo 7,03503,Benidorm,Y4830002Q
James Walker,965 48 30 03,james.walker@example.net,Calle San Fernando 30,03001,Alicante,Z4830004D
Laura Martín Pérez,+34 711 483 004,laura.martin@example.es,Passeig Marítim 12,07014,Palma,48300003A
Oliver Bennett,0034622483001,OLIVER.BENNETT@EXAMPLE.COM,"Calle del Mar 14, 2B",29601,Marbella,X4830001R
Emma Clarke,(+34) 655-483-002,EMMA.CLARKE@EXAMPLE.ORG,Avenida del Mediterráneo 7,03503,Benidorm,Y4830002Q`;

export const H_ESPERADO = [
  {name: "Oliver Bennett", mobile: "+34622483001", phone: null, email: "oliver.bennett@example.com", taxId: "X4830001R", billingAddress: "Calle del Mar 14, 2B", billingPostalCode: "29601", billingCity: "Marbella"},
  {name: "Emma Clarke", mobile: "+34655483002", phone: null, email: "emma.clarke@example.org", taxId: "Y4830002Q", billingAddress: "Avenida del Mediterráneo 7", billingPostalCode: "03503", billingCity: "Benidorm"},
  {name: "James Walker", mobile: null, phone: "+34965483003", email: "james.walker@example.net", taxId: "Z4830004D", billingAddress: "Calle San Fernando 30", billingPostalCode: "03001", billingCity: "Alicante"},
  {name: "Laura Martín Pérez", mobile: "+34711483004", phone: null, email: "laura.martin@example.es", taxId: "48300003A", billingAddress: "Passeig Marítim 12", billingPostalCode: "07014", billingCity: "Palma"},
];
