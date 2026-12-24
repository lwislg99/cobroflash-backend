# SCRUM-1242 — Un artículo se cita por el texto consolidado y con su fecha de vigencia

**Medido contra:** `origin/main` = `4a1e4ccd62f4d9b5ef47c9233ac5b234d8d6f151` · 2026-12-24T02:16:35Z

Puesto S0, solo documentación. Firma: SCRUM-1656 c.24582 (orquestador, por delegación).

## Qué cambia en `docs/equipo/00-normas-comunes.md`

- **A26, nueva.** Sale de la propuesta de la J5 (28-sep-2026), más corta y con su control. No entra en el
  arranque: la trae la tabla de la A1 cuando se va a citar un artículo.
- **A25:** el «hilo vivo» deja de nombrar SCRUM-1070, que está Finalizada. Sigue SCRUM-996, abierta.

## Lo que se comprobó al traerla, y qué corrige de la propuesta

| afirmación de la propuesta | medido hoy en el BOE |
|---|---|
| el art. 37 del RIVA se suprimió en 1998 | **No.** Tiene dos versiones: la de 1993 lleva la lista de actividades con el 504.2; la que rige desde el 18-ene-1998 ya no la lleva. Lo que se quitó fue la lista, no el artículo. |
| la API consolidada da «el texto vigente» | Da **todas** las versiones de cada artículo, y la original va primero. Leer la primera es caer en el mismo fallo. Por eso la norma dice «la última en vigor». |
| el control: buscar un artículo reciente | Funciona. LIVA publicada (`diario_boe/xml.php`): está el art. 163 y no el 163 decies. LIVA consolidada (API): está el 163 decies. |

Direcciones usadas: `datosabiertos/api/legislacion-consolidada/id/BOE-A-1992-28925/texto/bloque/a37`,
`…/id/BOE-A-1992-28740/texto` y `diario_boe/xml.php?id=BOE-A-1992-28740`.

## Lo que esta norma no arregla

Las citas de leyes que ya están en `docs/` sin dirección ni fecha siguen sin auditar. La norma vale para las
nuevas; ningún guard la vigila.

A9: comprobación → `tests/scrum267-ancla-de-medicion.test.mjs`
