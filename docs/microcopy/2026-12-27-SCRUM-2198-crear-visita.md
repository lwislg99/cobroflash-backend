# «Crear visita», en la pantalla «Mantenimientos»

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25190. No lo firmó Luis en persona.

Se pinta en `public/dashboard/js/mantenimientosView.js`, en «Lo que vence» y en la ficha de una instalación. Solo la ve el
administrador, y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado.

## 1 · La revisión sin visita

> Crear visita

> Quién va

Si en el equipo hay alguien más que el propietario:

> Si no marcas a nadie, va el propietario de la cuenta.

Si no hay nadie más:

> Vas tú: no hay nadie más en tu equipo.

Siempre, encima de los botones:

> No se avisa a nadie: ni al cliente ni a quien va.

## 2 · La revisión que ya la tiene

> Visita puesta

> El {fecha} a las {hora}

> Sin fecha

> Ver la visita

## 3 · Al terminar

> Visita creada.

Si otra persona la creó antes; al lado queda «Ver la visita»:

> Esta revisión ya tenía una visita. No se ha creado otra.

## 4 · Cuando no se puede

> Esta revisión está en pausa. Reanúdala para crear la visita.

> Una de las personas que has marcado ya no puede ir. Elige otra vez quién va.

> Esta revisión o su instalación ya no están. Vuelve a entrar en Mantenimientos.

> No se ha podido cargar tu equipo.

## De otras fichas, sin cambios

«Fecha y hora» y «Elige fecha y hora primero.» son los de «Agendar» en un trabajo. «Cancelar» y «Reintentar» son los de esta pantalla.
