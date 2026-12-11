// Banco J del importador de clientes · HOLD-OUT J5 · SCRUM-1947b (J2, segundo lote)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/NIE con el control calculado con nifConControl).
// No tocar tras calcular el sha256 de este fichero: está anclado en j/ancla-j.json.
// Forma: cabeceras en PORTUGUÉS («Nome», «Telemóvel», «E-mail», «Morada», «Código postal», «Localidade»,
// «Contribuinte»), separador COMA (con comillas donde la dirección lleva coma): clientes ESPAÑOLES tal como
// los exportaría una gestoría portuguesa. Teléfonos en cuatro grafías: «612 34 56 78» con espacios, «+34 655
// 482 002» agrupado de tres en tres, «00 34 91 548 20 03» (un FIJO en la columna «Telemóvel»: va a `phone`) y
// nueve cifras seguidas; un NIE Y; y el CP de Badajoz «06006» sin comillas, con su cero.

export const H_CSV = `Nome,Telemóvel,E-mail,Morada,Código postal,Localidade,Contribuinte
Andrés Gil Moreno,612 34 56 78,andres.gil@example.es,"Calle Mayor 5, 1.º",37001,Salamanca,48200001M
Beatriz Soto Iglesias,+34 655 482 002,beatriz.soto@example.com,Rúa do Príncipe 22,36202,Vigo,Y4820002K
Carlos Méndez Díaz,00 34 91 548 20 03,carlos.mendez@example.net,"C/ Alcalá 45, 4.º Esq.",28014,Madrid,48200003F
Elena Ruiz Prieto,699482004,elena.ruiz@example.es,Av. de Elvas 10,06006,Badajoz,48200004P`;

export const H_ESPERADO = [
  {name: "Andrés Gil Moreno", mobile: "+34612345678", phone: null, email: "andres.gil@example.es", taxId: "48200001M", billingAddress: "Calle Mayor 5, 1.º", billingPostalCode: "37001", billingCity: "Salamanca"},
  {name: "Beatriz Soto Iglesias", mobile: "+34655482002", phone: null, email: "beatriz.soto@example.com", taxId: "Y4820002K", billingAddress: "Rúa do Príncipe 22", billingPostalCode: "36202", billingCity: "Vigo"},
  {name: "Carlos Méndez Díaz", mobile: null, phone: "+34915482003", email: "carlos.mendez@example.net", taxId: "48200003F", billingAddress: "C/ Alcalá 45, 4.º Esq.", billingPostalCode: "28014", billingCity: "Madrid"},
  {name: "Elena Ruiz Prieto", mobile: "+34699482004", phone: null, email: "elena.ruiz@example.es", taxId: "48200004P", billingAddress: "Av. de Elvas 10", billingPostalCode: "06006", billingCity: "Badajoz"},
];
