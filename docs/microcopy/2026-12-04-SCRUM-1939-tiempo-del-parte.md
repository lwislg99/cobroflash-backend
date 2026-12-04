# El tiempo del parte: «Empezar a trabajar» ⇄ «Parar», y el tiempo a mano

Una firma, por la delegación general (SCRUM-1656, comentario 21978), uso nº47:

**Aprobado por el orquestador por delegación del fundador** el 4-dic-2026 — SCRUM-1656 comentario 23182 (lienzo §4 de DISEÑO-1939-FICHAJE-PARTE.md, firmado por huella sha256 `4f575963a619aaea53a6cdc7bdbb1f1f801d91269d540b867051cbb9f5253af1`, con la corrección de `tramoFinAntesQueInicio`).

**Aplicado en el mismo acto** (regla 30). Ticket: SCRUM-1939. La huella del lienzo se comprobó el 4-dic-2026
contra el fichero de diseño antes de pintar nada: coincide.

## Textos aprobados, literales (clave en `TEXTOS` de `public/dashboard/js/parteDetailView.js`)

| Clave | Texto | Dónde |
|---|---|---|
| `tramoEmpezar` | Empezar a trabajar | botón grande, sin tramos hoy |
| `tramoSeguir` | Seguir trabajando | botón grande, parado con tramos hoy |
| `tramoParar` | Parar | botón mientras corre |
| `tramoDesde` | Trabajando desde las {hora} | bajo el botón corriendo |
| `tramoCorriendo` | corriendo | fila del tramo abierto |
| `tramosHoy` | Hoy | rótulo de la lista |
| `tramosTotal` | Total | fila final |
| `tramoAMano` | a mano | marca del tramo manual |
| `anadirAMano` | Añadir tiempo a mano | enlace secundario |
| `aManoRango` | De una hora a otra | modo 1 del manual |
| `aManoRato` | Un rato | modo 2 del manual |
| `aManoAnadir` | Añadir | confirmar manual |
| `tramoQuitar` | Quitar | al corregir un tramo |
| `pararAntesDeFirmar` | Para el tiempo antes de firmar | aviso al firmar con el tiempo corriendo |
| `tramoFinAntesQueInicio` | El fin es antes que el inicio | validación (corregido por el firmante: no «empiece») |

## Lo que se pinta y NO es un texto nuevo (dicho para que nadie lo tome por firmado sin serlo)

- **Unidades y cifras** («2 h 30 min», «+30 min», «+1 h», «+2 h», «h», «min»): el formato de duración que
  ya pinta «Tiempo en la obra» (`enHorasYMinutos`, SCRUM-1175). Los botones rápidos son esa duración con «+».
- **El día de un tramo que no es de hoy** («Ayer», «mié, 3 dic»): lo da el idioma del navegador (`Intl`), como
  cualquier fecha. Es lo que dice «desde ayer» en el tramo olvidado (opción (a) del diseño), en ámbar.
- **«Editar»** como nombre accesible del lápiz (✎): la palabra firmada en SCRUM-1656 comentario 22758; estrena sitio.
- **«No se ha podido guardar el cambio — vuelve a intentarlo»** cuando falla un gesto: el general que ya usa el parte (`noSeGuardoElCambio`).

⛔ Encuadre (diseño §4): nada de «fichar», «registro de jornada», «legal» ni «obligatorio» en lo que se ve.
