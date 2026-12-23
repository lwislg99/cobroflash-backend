# SCRUM-2149 · Propuesta de cambio para `DESIGN.md` (sin aplicar)

`DESIGN.md` dice hoy «una sola familia: Inter» (l. 139-140) y no describe las webs públicas. Si el fundador da el sí
a publicar, se añade esta sección en el mismo PR:

> ## Webs públicas (`/` y `/consultoria/`)
>
> - **Titulares:** Archivo, peso 800, ancho 87,5 %, espaciado −0.01em (`public/webs-publicas.css`). Fuente propia en
>   `public/fonts/archivo-latin.woff2`, licencia OFL al lado. Solo en `h1`/`h2`, los `h3` de tarjeta y el nombre en grande.
>   El cuerpo sigue en Inter. **En el panel y en los documentos, Archivo no se usa.**
> - **Rótulos:** Inter, sin mayúsculas forzadas ni monoespaciada, salvo el recibo.
> - **Verde:** el de YaQu, `#22c55e`, y `#16a34a` para lo secundario. Sin turquesa y sin verde neón.
> - **Hologramas:** puntos en verde de YaQu, sin resplandor, sin destello y sin pulso. Lienzo al 78 %. Cada uno tiene su
>   sitio: al lado del titular en ordenador, encima en móvil. Nunca detrás de un texto que se está leyendo.
> - **Entrada de la consultoría:** negro, y el cerebro se completa en el centro en 5,2 s; al abrirse la página se desliza a
>   su sitio en 0,9 s. Mismo brillo que en la página. Se salta con el botón o con Escape. No sale con
>   `prefers-reduced-motion`, sin WebGL ni al llegar con un ancla. Tope de 9 s: la página nunca se queda tapada.

Y dos excepciones que hay que escribir, porque hoy lo contradicen:

- «Motion ≤ 200 ms»: vale para el panel. La entrada y los hologramas de las webs públicas quedan fuera.
- El logo pequeño conserva el turquesa en la «Q»: es el logo, no un color de la página.
