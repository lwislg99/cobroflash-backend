# SCRUM-1959 · Página de consultorías IA — v1 pública en yaqu.app/consultoria

**Medido contra:** `origin/main` = `50787fcf7021037d65ee295754040030b9661c70` · 2026-12-08T15:35:24Z
**Skill UI:** no cargada · página estática separada del producto, con diseño y copy firmados por el fundador el 4-dic; el segundo tramo (8-dic) solo saca CSS/JS a fichero, autoaloja la letra y sube un gris por contraste AA, sin rediseñar nada
A9: comprobación → `tests/scrum1866-trinquete-csp-1756g.test.mjs`

- **Versión:** Consultorías IA (SCRUM-1957)
- **Qué entra:** `public/consultoria/index.html` — la v1 de la página de consultorías (hero con escena 3D propia, el problema con maqueta 3D interactiva de la oficina, método en 5 fases con entregable, servicios en dos listas (ya construido / a medida), cifras con fuente, diagnóstico gratuito y contacto). Página estática separada de la landing del ERP.
- **Firma (regla 39):** FIRMA NOMINAL DEL FUNDADOR del copy v1 completo, orden literal en el chat del 4-dic-2026 (~19:35): «vale paramos al equipo por hoy publícame esta primera versión de la página en el dominio de yaqu […] para ya tener algo». Las enmiendas posteriores del fundador se aplican sobre esta v1. Construida sobre el material de SCRUM-1958 (catálogo honesto + copy, todo PROPUESTA hasta esta orden) y la auditoría de 7 webs pro (AUDITORIA-WEBS-PRO.md, local).
- **Candados respetados:** cero claims fiscales/VeriFactu/cobro (regla 17/24); cero datos de clientes; el formulario avisa honesto de que el envío se activa esta semana (sin backend aún); sin material de terceros.
- **Puesta en verde (8-dic, S2) — sin tocar una palabra visible** (comprobado por script: el texto visible del HTML antes y después es idéntico, 3261 caracteres):
  - `<style>` y `<script>` en línea y los dos `onclick=` salen a `public/consultoria/consultoria.css` y `consultoria.js` (los botones llevan `data-ir="contacto"`): la CSP que se va a aplicar es `style-src`/`script-src 'self'` y el trinquete SCRUM-1866 no admite ficheros nuevos con código en línea.
  - Google Fonts fuera (SCRUM-1234/1196: la IP del visitante no sale a terceros). Geist no está autoalojada: la página usa la Inter de `/fonts/inter.css` y, para la mono, la del sistema. Si el fundador quiere Geist, se autoaloja en otra pieza.
  - `--faint` pasa de `#6E7076` (4,0:1 sobre el fondo) a `#7E8086` (5,0:1): guard:contraste (WCAG AA).
  - «Migración desde tus Excel» declarada en la lista de SCRUM-985: el importador lee `.xlsx` (SCRUM-1022).
  - Segunda vuelta del CI: `addEventListener` suelto pasa a `window.addEventListener` (SCRUM-378 no admite globales sin definir), la clase del formulario pasa de `contacto` a `cf-contacto` (la landing usa `contacto` y SCRUM-378 vio la hoja nueva como su dueña) y la marca «firmado por el fundador» del JS lleva su SCRUM-1959 (trinquete SCRUM-921c).
  - Queda tal cual: three.js desde cdnjs. La CSP sigue en `-Report-Only` (no lo bloquea hoy); el día que pase a aplicarse, esta página necesita three.js autoalojado.
- **Fuera de esta v1 (decisiones del fundador pendientes, lista en SCRUM-1957):** alcance del diagnóstico, respuesta RGPD del FAQ, llms.txt, backend del formulario.
