# Abrir el parte de un trabajo agendado para otro día: el aviso A1 · SCRUM-1900c

**Aprobado por el orquestador por delegación del fundador** el 2026-12-03 — SCRUM-1656 comentario 23114.

**Firmado por el orquestador** el 3-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, uso **nº29**, c.23114; la delegación en c.21978), con una corrección de forma: la fecha
se escribe «5 de diciembre» (día sin cero, mes en letra, sin año). Lo propuso S2 en la obra de
SCRUM-1900c y lo escribe aquí la misma sesión, que es quien lo aplica: no es la firma; la firma es el
registro del uso nº29.

El comportamiento que dice lo decidió el fundador: variante B, «abrir el primer parte ES empezar»
(SCRUM-1900 c.23099). Por eso abrir el parte de un trabajo agendado para OTRO día lo empieza HOY, y se
avisa antes. «Otro día» se cuenta en la zona del negocio, la misma que decide qué borrador es de hoy.

Se pinta en `public/dashboard/js/jobDocsReparto.js` (`AVISO_AGENDADO_OTRO_DIA`), como confirmación en la
página (`.alert.info` + `.alb-confirmar-fila`), desde las dos puertas al parte: la lista y la ficha.

## Textos aprobados, literales

A1 · la frase del aviso (`AVISO_AGENDADO_OTRO_DIA.frase`); `{fecha}` es el día agendado, «5 de diciembre»:

> Este trabajo estaba agendado para el {fecha}. Si abres el parte ahora, el trabajo empieza hoy.

Los dos botones del aviso. El primero es N1, ya firmado por el fundador el 11-nov-2026 (SCRUM-1686
comentario 21471); el uso nº29 los fija aquí como pareja:

> Abrir parte

> Cancelar

## Rótulo que cambia de sitio, sin cambiar de letra

«Abrir parte» (N1) pasa también a la ficha del trabajo, donde decía «+ Nuevo parte» (N9). El traslado
lo autoriza SCRUM-1900 c.23098 («mismo criterio y mismo rótulo en lista y ficha»). N9 deja de pintarse.

## Lo que se retira

«▶ Empezar» desaparece de la lista, de su «⋯» y de la ficha (variante B). No se escribe ningún texto
en su lugar.
