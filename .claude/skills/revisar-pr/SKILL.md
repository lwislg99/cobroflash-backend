---
name: revisar-pr
description: Cómo revisar un PR o un diff de YaQu sin ruido — el filtro de cuatro preguntas antes de cada hallazgo, la prueba que se exige a los graves, los falsos positivos típicos, lo propio de la casa y el formato del veredicto. Usar al revisar el PR de otro puesto, al revisarte a ti mismo antes de empujar, y al escribir el encargo de un subagente revisor.
---

# Revisar un PR

> Las reglas que se comprueban viven en el máster y en las normas; aquí solo se apunta a ellas. Una
> revisión no firma textos ni levanta un STOP: los SEÑALA.

## 0 · Contexto antes de opinar
- El diff contra la merge-base: `git diff origin/main...<rama>` (contra la punta, miente).
- El fichero entero alrededor del cambio, sus llamadores y su test: muchos «fallos» ya los para un
  marco más arriba.
- El registro `docs/master/SCRUM-<n>.md` y la aceptación del ticket: se revisa contra lo pedido.

## 1 · Filtro antes de escribir un hallazgo — las cuatro, o se baja o se tira
1. ¿Puedo citar fichero y línea?
2. ¿Puedo describir el fallo concreto: entrada, estado y resultado malo? Si no nombro el disparador,
   estoy casando patrones, no revisando.
3. ¿He leído el contexto: llamadores, imports, tests?
4. ¿La gravedad se sostiene?

**Un BLOQUEA o un IMPORTANTE exige:** el fragmento con su línea · el escenario (entrada → estado →
resultado) · por qué no lo para lo que ya hay (tipos, validación, middleware). Sin las tres, se baja o
se tira. **Cero hallazgos es una revisión válida:** no se fabrican para parecer riguroso.

## 2 · Falsos positivos que no se marcan sin prueba de ESTE código
«Falta manejo de errores» cuando lo maneja el llamador o el middleware de Express · «falta validar» en
una función interna cuyos llamadores validan (traza uno) · números conocidos (códigos HTTP, 1000 ms) ·
«función larga» en un `switch` exhaustivo o una tabla · «posible null» con la guarda en la línea
anterior · N+1 en un bucle de tamaño fijo · «falta await» en un envío suelto a propósito con `void` ·
pedir TypeScript o un framework en `public/` (el front es vanilla: regla dura 4).

## 3 · Lo de la casa — se señala; el detalle está en su regla
| se mira | dónde está la regla |
|---|---|
| cada consulta filtra por `req.merchantId` | CLAUDE.md, regla dura 2 · skill `prisma-trampas` |
| `prisma/schema.prisma` cambiado sin ALTER previo | A5 · regla 40 |
| camino de emisión fiscal MODIFICADO, no solo leído | reglas 29, 38 y 40 → STOP |
| texto que ve el usuario sin su ficha en `docs/microcopy/` | regla 39 · A7 |
| `style=` en línea, framework, bundler | A7 · regla dura 4 |
| un envío de WhatsApp que no pasa por `src/integrations/whatsapp.ts` | regla dura 1 · regla 28 (J6) |
| un guard o un test relajado para que pase | regla 41 |
| un error tragado: `catch {}` vacío, `.catch(() => [])`, un valor por defecto que tapa un fallo, un «no pude mirar» que sale como cero | A3 · A21 |
| un test que no caería si se quitara lo que prueba | A10 |
| registro con su ancla y su línea `A9:` | `npm run guards:entrada` |
| ficheros de otro carril | §11bis de `docs/equipo/orquestador.md` |
| un secreto en el diff | se cita fichero:línea, **nunca el valor** |

## 4 · Formato
Por hallazgo: `[BLOQUEA | IMPORTANTE | MENOR] fichero:línea — fallo concreto — arreglo propuesto`.

Al final:
```
BLOQUEA <n> · IMPORTANTE <n> · MENOR <n>
Veredicto: APROBAR | AVISO (solo importantes) | BLOQUEAR (algún bloqueante)
           | STOP (toca dinero, fiscal, esquema o texto sin firma: decide el fundador)
```
El veredicto de un subagente revisor es una SUGERENCIA: lo confirma quien encargó la revisión,
contra las líneas citadas.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:agents/code-reviewer.md (filtro previo, prueba de los graves, cero hallazgos, falsos positivos) · ECC:agents/silent-failure-hunter.md (errores tragados) · ECC:agents/pr-test-analyzer.md (el test que cae si se quita lo probado)
