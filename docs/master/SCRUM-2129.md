# SCRUM-2129 · el plazo de `guards:entrada` y `pre-push` corta lo colgado, no lo lento (S3, 23-dic-2026)

**Medido contra:** `origin/main` = `141ab98a38b53c43d1866da24e914359ff610268` · 2026-12-23T01:47:35Z
A9: comprobación → `tests/scrum2129-plazo-por-avance.test.mjs`

*Error propio:* la primera forma del mensaje de corte decía «algo está colgado». Con la máquina al límite salió CIEGO
nombrando tres ficheros que sólo iban lentos. Ahora dice que lo colgado, si lo hay, está entre los que nombra.

**El fallo.** Los dos comandos daban al runner 90 s de reloj para TODOS los ficheros. Con otras sesiones trabajando se
agotaban sobre un árbol sano (el 23-dic: S1, 89,2 s; S2, cortado). Además, el runner escribe en el orden de la lista: con el primero
colgado, stdout queda vacío y se pierde también lo que los demás ya habían dicho.

**Dónde se iba el tiempo.** Con la máquina en uso normal (CPU al 80 %), `guards:entrada` tardó 81 s, y `scrum811c` ocupaba
71 él solo. Importa `scrum267` (y corre otra vez sus pruebas), y `entradasTroceadas()` releía y troceaba todo el registro
en cada llamada.

**Arreglo.**

1. `scripts/_runner-con-avance.mjs`: el número sigue siendo 90 s, pero cuenta el tiempo SIN QUE ACABE NINGÚN TEST. Al
   cortar dice qué ficheros habían acabado, cuáles seguían corriendo y cuáles no habían empezado; lo que ya había caído
   detrás del colgado sale como hallazgo. En Windows mata también a los hijos, que antes se quedaban vivos.
2. `entradasTroceadas()` lee una vez por proceso y devuelve entradas congeladas. No cambia lo que juzga ningún guard.

**Medido** (Windows, 8 núcleos; «quemadores» = hilos ocupando CPU a propósito; 17 guards, 187 tests):

| `guards:entrada` | antes | después |
|---|---|---|
| sin quemadores (con otras sesiones abiertas) | 81 s (un proceso por fichero) | 32,4 s, verde |
| 6 quemadores, CPU al 100 % | cortado a los 90 s | 59,9 s, verde |
| 10 quemadores | sin medir | 111,4 s, verde: con el plazo de antes habría salido cortado |
| 20 quemadores | sin medir | CIEGO a los 353,6 s, con 14 de 17 acabados y los otros 3 por su nombre |

| fichero (uso normal) | antes | después |
|---|---|---|
| `scrum811c` | 71,2 s | 21,0 s |
| `scrum267` | 36,3 s | 9,4 s |
| paso 2 de `pre-push`, entero | 59,1 s | 40,2 s |

La carga de fondo (las demás sesiones) no se pudo fijar: las filas sin quemadores orientan, no comparan al segundo. No se
midió con la máquina vacía, porque había sesiones trabajando.

**Pruebas.** Rojo primero: ② y ④ de `tests/scrum2129-plazo-por-avance.test.mjs` caían con el código de antes. Las 3
mutaciones declaradas caen donde dicen.

**Lo que NO cambia.** El presupuesto en CI: `tests/scrum976-guards-entrada-con-techo.test.mjs` ④ sigue cayendo si el
comando entero pasa de 90 s. No se ha tocado.

**Límites.**

- El tiempo total ya no tiene tope en local: con la máquina al límite el comando puede tardar minutos antes de salir CIEGO.
- `scripts/guards-entrada.mjs` sale de `scripts/_entorno-prestado-declarados.json` porque el trinquete de SCRUM-1349 lo exige: su
  censo busca un `--test` literal y ahora está en el vigilante. El entorno se sigue heredando igual que antes; el
  censo ya no lo ve.
- `SUELO_GUARD_QUE_DECLARAN` sube de 52 a 53 (`scrum812`), que es lo que pide su propio mensaje.
