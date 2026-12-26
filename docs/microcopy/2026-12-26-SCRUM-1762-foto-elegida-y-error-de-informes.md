# Gastos e Informes · «Foto elegida» y «Error al cargar los datos.» (26-dic-2026)

**Aprobado por el fundador** el 2026-12-26 — SCRUM-1762 comentario 25003.

La frase, escrita en la ventana del orquestador a las 18:00:27Z: «sí, haz los cuatro retoques pequeños y cambia esas pruebas».
El detalle de los cuatro está en SCRUM-1762, comentarios 25002 y 25003.

## Los textos, literales

> Foto elegida

`public/dashboard/js/expensesView.js`, en el gasto, junto a la foto que se acaba de elegir. Antes decía «Foto guardada», y no lo estaba:
se guarda con el gasto. La que ya está guardada, en la lista, en la ficha y al editar, sigue diciendo «Foto guardada».

> Error al cargar los datos.

`public/dashboard/js/reportsView.js`, en la tarjeta del embudo de Informes. Antes decía «Error al cargar analytics.». Es el texto que ya
usaba la gráfica del año en la misma pantalla.
