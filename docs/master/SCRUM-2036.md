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
