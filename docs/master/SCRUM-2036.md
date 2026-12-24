# SCRUM-2036 · Cuatro parches de dependencias que cierran avisos de seguridad

**Medido contra:** `origin/main` = `32b42b80d796957cbc8ac5ec67f6a6f848d14524` · 2026-12-24T02:38:46Z (cabecera `Date:` de GitHub)

Puesto S5. **Entrega parcial: el ticket no se cierra con esto.** La lista de versiones la autorizó el orquestador antes de empujar.

A9: sin fallo que generalice — son subidas de parche, y la lista de lo que se mueve se comprobó contra el lock de main.

## Qué cambia

Solo `package-lock.json`. `package.json` no se toca, porque los rangos ya admitían estas versiones.

| paquete | de | a | por qué |
|---|---|---|---|
| nodemailer | 7.0.10 | 7.0.13 | cierra 1 aviso alto (GHSA-rcmh-qjqh-p98v) |
| @types/nodemailer | 7.0.3 | 7.0.12 | deja de traer el SDK de AWS, y con él fast-xml-parser: 7 avisos, 3 altos |
| defu | 6.1.4 | 6.1.7 | cierra 1 aviso alto |
| picomatch | 2.3.1 | 2.3.2 | cierra 1 aviso medio |

Se van 80 paquetes, todos de desarrollo. Recorriendo el lock de main, los 80 llegaban solo por `@types/nodemailer`. No entra ninguno.

## Qué queda en el ticket

- **nodemailer:** 20 avisos más, 4 altos. Los arregla la 10.1.4, que es un salto MAYOR. Hoy el código solo usa nodemailer si no hay `RESEND_API_KEY`; no se ha mirado si producción la tiene.
- **effect** (vía Prisma): 1 alto. Pide Prisma 6.19.3, que irá aparte y con su propia prueba.
- **minimatch 3** (desarrollo): 1 alto. Se dejó fuera porque la misma orden movía también minimatch 10.
- **minimatch 10** (vía archiver): 2 medios. Piden la 11.
- **zod:** 1 alto. Se queda en 4.1.11 por decisión (SCRUM-2022).

De los 35 avisos abiertos el 24-dic quedarían 25, 7 de ellos altos. Es la cuenta sobre la lista de GitHub: el recuento nuevo lo dará GitHub cuando esto esté en main.

## Pruebas

- `npm ci` y `npm run build` en verde, y el cliente de Prisma coincide con el esquema.
- Los 37 ficheros de test que nombran el correo: 357 pruebas, 353 en verde, 0 fallos y 4 saltadas porque piden base de datos.
- Un correo de prueba con nodemailer 7.0.13 y un PDF adjunto, generado en memoria sin enviarlo: destinatario, asunto y adjunto salen bien.

| aceptación | dónde se ve |
|---|---|
| Ningún crítico ni alto alcanzable | NO HECHO: zod sigue alcanzable, y nodemailer lo sería sin Resend |
| Cada aviso justificado | «Qué queda en el ticket», arriba |

## SCRUM-2036c · nodemailer, de 7.0.13 a 10.6.7 (S5, 24-dic-2026)

**Medido contra:** `origin/main` = `d708923d5ef5bcb2010f4932b8eb481b6e33b231` · 2026-12-24T13:51:25Z

**Permiso.** Luis, fundador, por escrito en la ventana del orquestador, 24-dic-2026 12:32:41Z, mensaje
`2b1fbc1a-9442-49f4-957a-08926e694b0f`: «sí, sube Prisma 6.19.3 y nodemailer 10.6.7 cuando pasen las pruebas». Cubre solo esas
dos piezas en esas versiones exactas. Lo transcribe el orquestador; quien escribe esto no ha abierto esa ventana.

**Qué cambia.** Un solo paquete en el lock. No entra ni sale ninguno. `package.json` lo fija en 10.6.7 exacta
(publicada el 13-dic-2026). Hay una 10.6.11 más nueva: no se coge porque se publicó el 22-dic-2026 y tiene dos días; la 11 es otro
salto mayor. `npm audit` no deja ningún aviso de nodemailer (antes 20, 4 de ellos altos).

**Qué se rompe.** El build, y solo por tipos: la 10 trae los suyos y ya no hay `nodemailer.Transporter`. En `email.service.ts` se
importa `Transporter` a secas; el JavaScript que sale es idéntico. `@types/nodemailer` deja de hacer falta: no se quita aquí.

**Cambios incompatibles de sus tres saltos, y si nos tocan:**
- 8.0: el error `NoAuth` pasa a `ENOAUTH`. No lo miramos en ningún sitio.
- 9.0: comprueba el certificado al descargar un adjunto por su dirección, al pedir permisos OAuth2 y al pasar por un proxy. Nuestros
  adjuntos van dentro del mensaje, no por dirección.
- 10.0: pide Node 20 o más. El CI usa la 24.

- Dentro de la 8.0.11: el transporte en memoria empieza a respetar `newline: 'unix'`. El `.eml` que se guarda en desarrollo sin Resend ni
  SMTP pasa de saltos CRLF a LF; el contenido es el mismo. No afecta a lo que sale por SMTP.

**Por dónde envía producción.** Con `RESEND_API_KEY` el código manda por la API de Resend y no llama a nodemailer. `docs/master/SCRUM-1114.md`
y `SCRUM-1196.md` dicen que producción va por Resend; aquí no se ha mirado ninguna variable de Railway. El paquete se carga igual al arrancar.

**El correo, 7.0.13 contra 10.6.7.** Diez correos (factura y presupuesto con PDF, nombre de fichero con eñe, copia oculta, responder-a, varios
destinatarios, dominio con eñe, salto de línea en el asunto) contra un SMTP local y en memoria: 20 de 20 iguales, quitando identificador,
fecha, separador y, en memoria, el salto de línea. La copia oculta no sale en el mensaje. Los errores de rechazo, sin servidor y
sin destinatario traen el mismo código y texto. Ningún correo real.

**Avisos, con `npm audit`:** de 13 paquetes señalados (10 altos) a 12 (9 altos); en avisos distintos, de 31 (12 altos) a 11 (8 altos).

**Pruebas**, sobre el merge con el main de arriba: `npm ci` y `npm run build` en verde. Los 120 ficheros de prueba que tocan el correo, con un
Postgres local desechable: 1.004 pruebas, 1.004 bien, 0 saltadas. La tanda entera no se ha corrido aquí con esta versión: la corre el CI.

A9: sin fallo que generalice — subida de una dependencia
