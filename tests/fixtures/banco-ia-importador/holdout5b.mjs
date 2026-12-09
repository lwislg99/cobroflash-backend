// Banco del cerebro · HOLD-OUT 5b (a ciegas) · importador de clientes · SCRUM-1975 ④ (S2)
// Datos 100% SINTÉTICOS (nombres inventados, @example.*, NIF/CIF calculados). No tocar tras calcular el
// sha256 de este fichero: su registro en el instrumento (tests/_banco-ia-importador.mjs) es del carril J/1947.
// Forma: ENCABEZADOS EN MAYÚSCULAS y abreviados, con puntos; un título arriba y una fila en blanco.
// Teléfono fijo (9xx) va a `phone`; móvil (6xx/7xx) a `mobile`. Email en mayúsculas → minúsculas.

export const H_CSV = `CLIENTES - ELECTRICIDAD Y FONTANERÍA SURESTE;;;;;;
;;;;;;
NOM.;TLF.;E-MAIL;DOMIC.;C.P.;POBL.;D.N.I./C.I.F.
JOSÉ LUIS MARTÍNEZ;968 52 00 01;JL.MARTINEZ@EXAMPLE.COM;C/ TRAPERÍA 12;30001;MURCIA;52000001Z
Reformas Segura SL;600-52-00-02;obras@reformassegura.example.es;Avda. Libertad 3;30009;Murcia;B52000023
Ana Belén Ros;711520003;;Calle Mayor 5, 1º;30201;Cartagena;52000003Q
Tomás Pérez;;tomas.perez@example.com;;;Lorca;52000004V`;

export const H_ESPERADO = [
  {name: "JOSÉ LUIS MARTÍNEZ", mobile: null, phone: "+34968520001", email: "jl.martinez@example.com", taxId: "52000001Z", billingAddress: "C/ TRAPERÍA 12", billingPostalCode: "30001", billingCity: "MURCIA"},
  {name: "Reformas Segura SL", mobile: "+34600520002", phone: null, email: "obras@reformassegura.example.es", taxId: "B52000023", billingAddress: "Avda. Libertad 3", billingPostalCode: "30009", billingCity: "Murcia"},
  {name: "Ana Belén Ros", mobile: "+34711520003", phone: null, email: null, taxId: "52000003Q", billingAddress: "Calle Mayor 5, 1º", billingPostalCode: "30201", billingCity: "Cartagena"},
  {name: "Tomás Pérez", mobile: null, phone: null, email: "tomas.perez@example.com", taxId: "52000004V", billingAddress: null, billingPostalCode: null, billingCity: "Lorca"},
];
