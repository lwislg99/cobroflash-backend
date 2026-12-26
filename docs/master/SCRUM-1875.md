# SCRUM-1875 · los 11 tests del lado de Luis que filtraban CSS sin decir que es CSS (S3, 24-dic-2026)

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T01:35Z (hora de GitHub).

A9: comprobación → `docs/master/evidencias/SCRUM-1875/controles.mjs`
Versión: mantenimiento
Mutaciones: una vez → `docs/master/evidencias/SCRUM-1875/controles.mjs`

**El fallo.** Tras SCRUM-1851, quien pasa el texto de una hoja a `ejecutableDe` sin decir que es CSS sigue tratando `//` como
comentario: un `url(https://…)` se come el resto de la línea, con su llave. Es la otra mitad de SCRUM-1853 (equipo J).

## Qué cambia

| llamador | cura |
|---|---|
| `scrum1692`, `scrum1699`, `scrum1762b`, `scrum1762c`, `scrum1762d` | leen la hoja por su ruta: `leerFuente(ruta, { ancla })`, que decide por la extensión |
| `scrum1722c`, `scrum1725`, `scrum1752`, `scrum1768`, `scrum1768b` | filtran un trozo o un texto ya leído: `barraDobleEsComentario: false` |
| `scrum1681` | lo mismo, y además `almohadillaEsComentario: false`, que le faltaba |

Las anclas no cambian. No se toca `tests/_guard-texto.mjs`.

## Los controles

`controles.mjs` saca con AST la llamada de cada test, la de la base y la de este árbol, y ejecuta las dos.

| hoja | antes del cambio | después |
|---|---|---|
| (a) `styles.css` de hoy | — | idéntica en los 11 (sha256 `581639d92806…`, 244.352 caracteres) |
| (b) con una regla que lleva `url(https://x/y.png)` | los 11 se comen la llave | ninguno |
| (c) la misma con `url(x/y.png)` | — | idéntica en los 11: la diferencia de (b) la pone la `//` |

Corrido con los tests sin cambiar, el guion da 11 mal de 11; con el cambio, 0 de 11.

**`scrum1681` no era latente.** Le faltaba también la almohadilla, y `docs/master/SCRUM-1851.md:83` avisaba de lo que pasaría
si la hoja llegaba a tener un selector por id. Ya los tiene: hoy el filtro se comía o recortaba 62 líneas (3.935 caracteres),
entre ellas las de `#puerta-serie`. Ninguna es de los modales que mira ese test, así que no daba un verde falso, pero leía una
hoja incompleta. Por eso su fila (a) se compara con la almohadilla ya puesta; la barra doble sola no le cambia nada.

## Qué falta

- Nada en los 11. Si otro test nuevo filtra CSS sin decirlo, ningún guard lo caza: no estaba en el ticket.
