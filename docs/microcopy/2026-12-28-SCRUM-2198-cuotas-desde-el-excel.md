# Las cuotas de mantenimiento que trae un Excel de instalaciones

**Aprobado por el orquestador por delegación del fundador** el 2026-12-28 — SCRUM-2198 comentario 25390.

Se pinta en `public/dashboard/js/traerInstalaciones.js`, dentro de «Traer instalaciones de un Excel». Solo la ve el administrador, y solo con
el interruptor de mantenimientos encendido en su empresa. Hoy está apagado. Si el Excel no trae ninguna cuota, no se lee nada de esto.

Ya estaban firmados y no se tocan: «Al empezar el periodo», «Al acabar el periodo», «Después de la revisión», «Por ejemplo: {muestras}»,
«Cada {n} meses», «Contesta esta pregunta para seguir.», «Tu Excel no lo dice. Lo pondremos en todas.», y las preguntas del punto y la coma del importador de productos.

## 1 · Qué es cada columna

> Cuota de mantenimiento

> Cuota de conexión con la central

> IVA de la cuota

> Cada cuánto se factura

> Facturado hasta

> Batería incluida en la cuota

## 2 · Las preguntas, en «Columnas»

Ninguna viene contestada. El IVA y cada cuánto solo se preguntan si no hay una columna que lo diga.

> ¿Las cuotas llevan el IVA incluido?

> Sí, llevan el IVA

> No, son sin IVA

> ¿Qué IVA lleva la cuota?

> {iva} %

> ¿Cada cuánto se factura la cuota?

> No lo dice ninguna columna. El importe de cada fila será el de cada factura.

> ¿Cuándo se factura?

## 3 · La fecha que se puede leer de dos formas, en «Revisar»

Solo sale si alguna fila trae una fecha suelta que no es fin de mes, con la primera de las suyas de ejemplo. Lo de «Hay {n} filas así» también va
debajo de la pregunta del punto y la coma.

> En «Facturado hasta» pone {fecha}. ¿Ese día ya está facturado?

> Sí: lo siguiente se factura desde el {dia}

> No: ese día empieza lo siguiente, el {dia}

> Hay 1 fila así.

> Hay {n} filas así. La respuesta vale para todas.

> Antes, contesta lo que falta de las cuotas.

## 4 · Qué se va a hacer, en «Revisar»

> Se pone también 1 cuota.

> Se ponen también {n} cuotas.

> De ellas, {n} en instalaciones que ya tenías sin cuota.

> Se va a poner 1 cuota

> Se van a poner {n} cuotas

> En instalaciones que ya tenías sin cuota.

> Poner una cuota no hace ninguna factura.

> Poner 1 cuota

> Poner {n} cuotas

> Poniendo…

> Cuota de {total} con IVA, {cada}

> Se factura desde el {fecha}

> Ya la tienes: solo se le pone la cuota

## 5 · Lo que se dice de una fila

Detrás va lo que ponía la celda y su columna.

> Sin cuota: no trae importe

> Sin cuota: el importe es 0

> Sin cuota: no se entiende el importe

> Sin cuota: el importe puede llevar miles o decimales

> Sin cuota: el importe tiene más de dos decimales

> Sin cuota: el importe es demasiado alto

> Sin cuota: no dice el IVA

> Sin cuota: ese IVA no se entiende o no existe

> Sin cuota: no dice cada cuánto se factura

> Sin cuota: no se entiende cada cuánto se factura

> Sin cuota: el título de la columna dice otro periodo, y se factura

> Sin cuota: no se entiende hasta cuándo está facturada

> Sin cuota: «facturado hasta» puede ser día/mes o mes/día

> Sin cuota: no se entiende si lleva la batería

> Sin cuota: en YaQu es un aparato de otra instalación

> Sin cuota: se parece a más de una instalación tuya. Pon su número de serie

> Cuota sin fecha: no dice hasta cuándo está facturada

> Comprueba el año de «facturado hasta». Se facturaría desde el

> Se factura desde un fin de mes: comprueba que ese día no está ya facturado

> Con ese IVA el importe no sale justo. La factura sumará

> Otra fila de esta instalación trae otra cuota: vale la primera

> Ya tiene cuota: no se cambia

## 6 · Al terminar, y en «Importaciones anteriores»

> Se ha puesto también 1 cuota.

> Se han puesto también {n} cuotas.

> Se ha puesto 1 cuota

> Se han puesto {n} cuotas

> 1 cuota

> {n} cuotas

> {instalaciones}, {detectores}, {revisiones} y {cuotas}

## 7 · Al deshacer

> También se quita 1 cuota que puso esta importación.

> También se quitan {n} cuotas que puso esta importación.

> Se quita 1 cuota. Su instalación se queda.

> Se quitan {n} cuotas. Sus instalaciones se quedan.

> Quitar 1 cuota

> Quitar {n} cuotas

> 1 cuota se queda, porque ya se ha usado o cambiado:

> {n} cuotas se quedan, porque ya se han usado o cambiado:

> También se ha quitado 1 cuota.

> También se han quitado {n} cuotas.

> Se ha quitado 1 cuota.

> Se han quitado {n} cuotas.

Por qué se queda una:

> su cuota ya tiene algo facturado o cerrado

> le habéis cambiado la cuota
