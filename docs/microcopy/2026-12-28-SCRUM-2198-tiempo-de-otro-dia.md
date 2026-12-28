# Apuntar tiempo de otro día en el parte · SCRUM-2198ad

**Aprobado por el orquestador por delegación del fundador** el 2026-12-28 — SCRUM-2198 comentario 25287.

En `public/dashboard/js/parteDetailView.js`, dentro de «Añadir tiempo a mano», y solo en las empresas
con los mantenimientos encendidos. Las alternativas no se eligieron.

## 1 · El rótulo del desplegable del día

Dentro van «Hoy» (firmado, SCRUM-1939), «Ayer · dom, 27 dic» y los seis días de antes, que los escribe el idioma del navegador.

> Día

Alternativa: «¿Qué día fue?».

## 2 · El día no vale

Con la ficha abierta desde el día anterior, el último de la lista ya se ha pasado de los siete.

> Solo puedes apuntar tiempo de hoy o de los siete días de antes.

Alternativa: «Ese día ya no se puede apuntar. Elige uno de la última semana.».

## 3 · La hora no existe

La noche del cambio a verano no hay hora de 02:00 a 03:00.

> Esa hora no existe ese día, por el cambio de hora. Pon otra.

Alternativa: «Revisa las horas: esa noche se adelantó el reloj.».

## Sin texto nuevo

- «Parar», junto a «Para el tiempo antes de firmar»: los dos ya estaban firmados (SCRUM-1939).
- Sin cobertura, con YaQu ocupado o con cualquier otro fallo sale «No se ha podido guardar el cambio — vuelve a intentarlo».
- Con el parte ya firmado sale la frase que manda el servidor, como en 2198aa.
