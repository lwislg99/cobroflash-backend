# SCRUM-1182 · se retira el «mensaje de WhatsApp con IA» del presupuesto

**Medido contra:** `origin/main` = `1223511b4719bef0e345ec744604ab5d352cf972` · 2026-12-24T01:45:09Z

A9: sin fallo que generalice — la retirada la vio la prueba nueva, y los dos trinquetes que bajan lo pidieron.
Mutaciones: catálogo → `tests/scrum1182-mensaje-whatsapp-ia-retirado.test.mjs`

**Skill UI:** no cargada · se leyó después de tocar `public/`; solo se borra un modal que ninguna pantalla abría; ni una clase, ni un texto, ni un token nuevos.

**Decisión del fundador:** retirar, no enchufar (SCRUM-1656 c.24552, 2026-12-24T01:05:10Z: «todo lo que recomiendes tu»).

**Nadie la llamaba.** `git grep` sobre `public` y `src`: `openAiSuggestModal(` (el control, «Sugerir con IA») sale en su
definición y en dos llamadores, `homeView.js` y `quotesView.js`; `openAiMessageModal(` solo salía en su definición. La
única petición a `/admin/ai/quote-message` estaba dentro de ese modal, escrita con `apiRequest`: `api.js` no tenía ninguna
función suya, así que ahí no se quita nada.

**Qué se va:** el modal (`aiQuoteAssistant.js`), la ruta `POST /admin/ai/quote-message` con su permiso
(`adminRouteDeclarations.ts`), y `generateQuoteMessage` con sus instrucciones (`ai.service.ts`). «Sugerir con IA» y los
dictados no cambian.

**Pruebas y censos que hablaban de lo retirado:**

| fichero | qué cambia y por qué |
|---|---|
| `scrum1582-el-tecnico-y-el-adjunto-ajeno` | se van su caso HTTP, su caso AST y su mutación de `quote-message`: vigilaban quién podía usar una ruta que ya no existe. Los del adjunto, intactos |
| `scrum1247e-ia-sin-segundo-proveedor` | la sonda llamaba a `generateQuoteMessage`; ahora a `suggestLineasDeParte`, que también llega al proveedor sin tocar la base. Las mismas aserciones, control positivo incluido |
| `scrum1247-rotulo-ia-no-nombra-proveedor` | el final del modal que mira se buscaba por el nombre del retirado; ahora por la función siguiente, `escHtml` |
| `scrum1919` y `scrum1925b` | solo un mensaje y un comentario que lo nombraban |
| `_sin-consumir-declarados.json` | fuera las 4 entradas declaradas a nombre de este ticket |
| `_censo-gemelo-crudo.mjs` | fuera la entrada de `generateQuoteMessage` |
| `scrum1773` y `_scrum1866-congelada.json` | `aiQuoteAssistant.js` baja de 19 a 11 `style=`: los 8 iban en el modal retirado. Los trinquetes se aprietan, no se aflojan |

**No hecho:** no se ha mirado en yaqu.app (no lo he intentado). Los registros antiguos que citan la ruta se quedan: son historia.
