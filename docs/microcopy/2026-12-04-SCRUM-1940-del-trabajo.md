# «Del trabajo»: la marca de la tarea heredada en el parte

Una firma, por la delegación general (SCRUM-1656, comentario 21978), uso nº50:

**Aprobado por el orquestador por delegación del fundador** el 4-dic-2026 — SCRUM-1656 comentario 23192, firma nº50 (mensaje del orquestador a S4 sobre SCRUM-1940: «"Del trabajo" tal cual lo propones + los reusos que citas»).

**Aplicado en el mismo acto** (regla 30). Ticket: SCRUM-1940.

## Texto aprobado, literal (clave en `TEXTOS` de `public/dashboard/js/parteDetailView.js`)

> Del trabajo

| Clave | Texto | Dónde |
|---|---|---|
| `delTrabajo` | Del trabajo | marca pequeña sobre el párrafo de la tarea heredada del trabajo, dentro de «Qué hay que hacer» |

Los puntos propios del parte van debajo, en lista y **sin** marca: se distinguen por la forma (párrafo bajo «Del
trabajo» frente a lista).

## Lo que se pinta y NO es un texto nuevo (reusos cubiertos por la misma firma)

- **«Añadir»** (`aManoAnadir`, SCRUM-1656 comentario 23182): el botón que añade un punto propio. Estrena sitio.
- **«Quitar»** (`tramoQuitar`, SCRUM-1656 comentario 23182): el botón de cada punto propio, solo en borrador.
- **«No se ha podido guardar el cambio — vuelve a intentarlo»** (`noSeGuardoElCambio`, SCRUM-1302 comentario 18288):
  cuando falla guardar un punto.
- **«Qué hay que hacer»** (`queHayQueHacer`, SCRUM-1662 comentario 21548): nombre accesible y pista de la casilla; y
  rótulo del bloque propio solo cuando el trabajo no tiene tarea (una vez por hoja).
