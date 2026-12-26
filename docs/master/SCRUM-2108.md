# SCRUM-2108 · máster: un solo precio (se tachan los 29 €/14,50 que sobraban) y PRODUCT.md dice «España primero» (S0) · rama `scrum-2108-un-solo-precio`

**Medido contra:** `origin/main` = `603cde978d423f8e5a8a5c13221591e666b98fde` · 2026-12-21T01:03:35Z

**Firma:** el fundador, el 21-dic-2026 a las 00:59:40Z, en la tarjeta `bloqueos-piloto-21dic` del panel: «Sí a lo recomendado y firmo lo de los precios». Lo firmado es el diff preparado por S0 en SCRUM-2108 (documento local del panel, `negocio/scrum-2108-diff-master-precios.md`); este PR lo aplica tal cual.

A9: sin fallo que generalice — es un cambio de máster firmado, no la cura de un defecto de código.

**Qué pasaba.** En el máster convivían dos precios. El vigente, en el resumen, §1, H1 y W1: **19,90 €/mes (199 €/año), fundadores 9,90 €**, que es el que sirven `public/index.html` y `public/dashboard/js/plansView.js:173`. Y otro, que nadie tachó cuando W1 lo fijó: «plan único 29 €/founding 14,50» (A22, 7-jul) y «Pro 29/290 + founding 14,50» / «plansView 29/290 €» (V0-4, 12-jun). Quien leyera el máster entero encontraba dos precios.

**Qué cambia** (nada se borra; lo viejo queda tachado con su motivo):
1. `docs/YAQU_MASTER.md`, A22 (landing del 7-jul): se tacha «plan único 29 €/founding 14,50» y se remite a los de H1/W1.
2. `docs/YAQU_MASTER.md`, V0-4: se tachan «29/290» y «14,50» junto a los vigentes, y «plansView 29/290 €» con lo que pinta hoy (`plansView.js:173`).
3. `PRODUCT.md:11`: «Profesionales de servicios en LATAM y España» pasa a «en España (Latinoamérica, más adelante)», alineado con el resumen del máster (España primero). La línea 21 (tono «español de LATAM/ES») no se toca.

**Qué NO cambia:** ningún precio (los vigentes ya eran 19,90/199/9,90). Ningún texto que vea el usuario. La frase de V0-4 «Falta SOLO ejecutar `scripts/setup-stripe-prices.mjs`» la mide y corrige SCRUM-2101, no este ticket. El nombre del plan («YaQu Pro» en el máster, «Autónomo» en el producto) es otra decisión del fundador (regla 39). Que el piloto empiece por electricistas es campaña, no producto: no se escribe aquí.

**Comprobación** (control positivo antes del cambio: la misma búsqueda daba las líneas 444 y 1029 sin tachar):

```
git show HEAD:docs/YAQU_MASTER.md | grep -nE "29 ?€|29/290|14,50"
```

Después del cambio solo salen las líneas 444 y 1029, y en ellas cada importe viejo va dentro de `~~…~~`.
