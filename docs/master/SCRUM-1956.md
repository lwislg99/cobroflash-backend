# SCRUM-1956 · registro

> ⚠️ En esta rama (`scrum-1956f-h6-ciego`, nacida de `origin/main`) el fichero lleva SOLO el apéndice
> de SCRUM-1956f. El cuerpo de SCRUM-1956 (1956, 1956b, 1956c, 1956d, 1956e) vive en las ramas de S3
> y S1, que el 10-dic-2026 a las 23:49Z aún no estaban en `main`. Al juntarlas, **se conservan las
> dos partes**: este apéndice va DETRÁS de lo que traigan ellas, sin quitar nada de ninguna.

## SCRUM-1956f (H6 ciego) · S5, 10-dic-2026 23:49Z (hora de GitHub)

**Medido contra:** `origin/main` = `b47621efcb772615fd55ac5e27d91c1cc408e602` · 2026-12-10T23:49:25Z
A9: comprobación → `tests/scrum1294-a9-leccion-en-a10.test.mjs`

> Lo que salió mal, contado por mí: la primera versión de este registro decía «Mutaciones: una vez»
> de cinco controles corridos A MANO en copias, sin guion en git. El pre-push lo tumbó (scrum1294:
> «el guion no está en git: la mutación no se puede repetir»), y con razón: es la regla de A3. El
> guard no se ha tocado; los cinco controles pasaron a `--autoprueba`, dentro del mismo script.

**Encargo (orquestador, una línea):** construir un examen CIEGO, H6, para la IA del importador de
contactos, con la forma del banco y formatos que H1–H5 no tienen; guardarlo fuera del repo; meter en
el repo solo un ejecutor que imprima cifras agregadas y la huella; pasarlo una vez contra `origin/main`
y una vez contra la punta local de S3 `5fb6651e7e5a5f347379d7839ed888d29cc8a508`. Para qué: que una
subida en H1–H5 no se lea como generalización cuando solo es ajuste a exámenes ya vistos.

### Qué hay y dónde

- **El examen, FUERA del repo:** `D:/MILLONARIO/cobroFlash/banco-ciego-h6/` (6 juegos, 41 clientes,
  328 puntos; `LEEME.md` dentro). Datos inventados del todo: nombres ficticios, `@ejemplo.test`,
  teléfonos ficticios, NIF/NIE/CIF con el control calculado (40/40 válidos para `nifEsValido`). Nada
  del PILOTO-1 ni de nadie real. No se ha enseñado a S1, S3 ni al orquestador, ni a ninguna IA externa.
- **Lo que tiene que H1–H5 no tienen** (dicho en general; el detalle es el examen): cabeceras en otros
  idiomas (inglés de agenda de correo, catalán, euskera, portugués), separadores que el banco no usa
  (coma con comillas, barra vertical), una cabecera partida en dos filas, un fichero sin cabecera en
  ningún sitio, celdas numéricas en un XLSX y filas basura de otros tipos.
- **El ejecutor, en el repo:** `scripts/banco-ciego-h6.mjs` (fila S5 en `docs/equipo/dos-equipos.md`
  §3.3). Usa el motor COMPILADO (`dist/`) y el corrector del banco (`tests/_banco-ia-importador.mjs`)
  del árbol que se le pase con `--arbol`. Imprime solo cifras por juego y la huella del conjunto.
  Corta la red antes de cargar el motor.
- **La huella congelada del conjunto:** `cf7e56247804a4b8bbebff442b357125daa7df209d627fceef97d4f4acfeba1f`.

### Controles del instrumento (corridos, no leídos)

Antes de medir, el ejecutor exige que la respuesta perfecta saque 328/328 y la vacía 0/328, que los
NIF sean 40/40 válidos, y que su réplica dé las mismas cifras que `medirJuego` del banco sobre los
juegos del propio banco (segunda sonda). En los dos árboles salió **6/6**. Y sale CIEGO (código 2,
«esto NO es un 0») en estos cinco casos, que el propio script provoca con `--autoprueba` (base sin
mutar primero; la copia de H6, en un temporal del sistema que se borra al acabar):

| caso | salida |
|---|---|
| base sin mutar | EXIT=0 |
| `--dir` que no existe | EXIT=2 · «no encuentro el directorio de H6» |
| `--arbol` sin `dist/` | EXIT=2 · «el árbol … no tiene motor» |
| un byte añadido a un juego (en la copia) | EXIT=2 · «la huella de H6 no coincide» |
| un juego quitado (en la copia) | EXIT=2 · «faltan 1 y sobran 0» |
| réplica mutada (puntos1 = puntos0) | EXIT=2 · «la réplica no coincide» |

`node scripts/banco-ciego-h6.mjs --autoprueba` → «6/6 casos como se esperaba» · EXIT=0, con el
`dist/` de `origin/main`.

Mutaciones: una vez → `scripts/banco-ciego-h6.mjs`

### La medida (una pasada en cada árbol)

`dist/` compilado en cada árbol con `tsc` (EXIT=0 y 0 `error TS` en los dos). La punta, en un árbol
APARTE (`C:/yaqu-wt/s5-11dic-h6-punta`, desligado en `5fb6651e7`), sin tocar el de S3.

| juego | clientes | `origin/main` b47621efc · puntos0 | puntos1 (1 edición) | punta 5fb6651e7 · puntos0 | puntos1 (1 edición) |
|---|---|---|---|---|---|
| H6a | 7 | 0/56 | 0/56 | 0/56 | 0/56 |
| H6b | 7 | 0/56 | 0/56 | 0/56 | 0/56 |
| H6c | 6 | 0/48 | 0/48 | 0/48 | 0/48 |
| H6d | 7 | 0/56 | 42/56 | 0/56 | 42/56 |
| H6e | 7 | 40/56 | 47/56 | 40/56 | 47/56 |
| H6f | 7 | 0/56 | 26/56 | 0/56 | 26/56 |
| **TOTAL** | **41** | **40/328 (12,2 %)** | **115/328 (35,1 %)** | **40/328 (12,2 %)** | **115/328 (35,1 %)** |

En los dos árboles: sobrantes 0 y 0, pérdidas en silencio 0, intentos de red 0, 41 de 41 clientes
medidos y 0 juegos con error. `motor.js` distinto en cada árbol (sha256 `961200aa…450d` en main,
`b307ef90…e7b3` en la punta) y el mismo resultado.

**Lectura (MI LECTURA, no un diagnóstico del motor, que no he leído):** el cambio de la punta no mueve
H6 ni un punto. Con 0 ediciones, el motor solo saca puntos en uno de los seis formatos nuevos. Los
ceros sin sobrantes y sin pérdidas en silencio dicen que en esos juegos no se importa ninguna fila y
que tampoco se enseña ninguna como perdida con datos de contacto. Por qué, no lo sé: para saberlo
habría que mirar el motor o enseñar el examen, y ninguna de las dos cosas le toca a este puesto.

### Cómo se vuelve a pasar

    node scripts/banco-ciego-h6.mjs --arbol <árbol con dist/ compilado>

Lo pasa quien NO toca el motor. Si una subida de H1–H5 no se ve aquí, es ajuste a lo visto.

### Aceptación → dónde se ve

| aceptación (del encargo) | dónde se ve |
|---|---|
| H6 con 4–6 ficheros, datos inventados y la forma del banco | `D:/MILLONARIO/cobroFlash/banco-ciego-h6/` (fuera del repo a propósito; `LEEME.md`) |
| en el repo, solo el ejecutor con cifras agregadas y la huella | `scripts/banco-ciego-h6.mjs` |
| falla CERRADO si no encuentra lo que necesita | la tabla de controles de arriba (cinco casos, EXIT=2) |
| una pasada contra `origin/main` y otra contra `5fb6651e7` | la tabla de la medida de arriba |
