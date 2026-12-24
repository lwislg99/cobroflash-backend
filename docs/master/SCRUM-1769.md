# SCRUM-1769 · Crear trabajo escribiendo como se habla

## Pieza ① · ¿da error escribir mal en «Trabajo nuevo»? (S4, 24-dic-2026)

**Medido contra:** `origin/main` = `d3c56dfb62ab5310e35eb0f7b4cbb2cff1e0986b` · 2026-12-24T09:51:21Z
A9: comprobación → `docs/master/evidencias/SCRUM-1769/banco-erratas.mjs`

**No se ha cambiado código: en «Trabajo nuevo» no falla ningún texto.** El banco teclea en la pantalla real y contesta cada alta
con los validadores del servidor (`dist/`), sin guardar nada. Datos: `docs/master/evidencias/SCRUM-1769/medida-erratas.json`.

| campo | lo escrito | qué pasa |
|---|---|---|
| Qué hay que hacer | 6 textos: faltas, mayúsculas, fechas y teléfonos a su manera, símbolos, varias líneas | se crea; se guarda letra por letra |
| Dirección de la obra | 3 direcciones con faltas | se crea; se guarda letra por letra |
| Cliente | nada elegido | «Elige un cliente.» y no se manda (control) |
| Cliente, tecleando sobre la lista | «Jose», «jose peres» | encuentra a José Pérez |
| Cliente, tecleando sobre la lista | «Perez», «Naki» (por Ñaki) | no encuentra a nadie: solo busca por el principio y sin perdonar la ñ |

El modal no tiene campo de fecha ni de teléfono.

**Lo que sí rechaza o guarda mal está en «+ Nuevo cliente»**, el formulario de Clientes que se abre desde aquí (`customersView.js`, S2):

| campo | lo escrito | qué pasa |
|---|---|---|
| Teléfono y móvil | `600 12 34 56`, `+34 600…`, `0034…`, `600-12-34-56` | bien: `34600123456` |
| Teléfono y móvil | `600.12.34.56`, `600/12/34/56`, `600123456 (la mujer)` | **se guarda sin avisar como `34600.12.34.56`**, que `normalizePhone` da por inválido al enviar |
| Teléfono | `60012345` (falta una cifra) | se guarda sin avisar |
| Email | `jose@gmail,com`, `jose @gmail.com`, `josé@gmail.com` | no sale: lo para el aviso del navegador |
| Email | `jose@gmail` | «Revisa el email: no parece una dirección válida.» |
| NIF/CIF | `12345678z`, `12.345.678-Z` | bien |
| NIF/CIF | sin letra o con la letra mal | no se guarda, y el aviso de arriba no dice qué campo es |
| Nombre, descuento, código postal | con faltas, `10,5`, `28.801` | se guarda |

**Hipótesis, no medida:** los dos textos libres llevan el corrector del navegador (`spellcheck` activo), que subraya en rojo las
faltas. Eso se puede leer como «te da error», pero no impide crear el trabajo.
