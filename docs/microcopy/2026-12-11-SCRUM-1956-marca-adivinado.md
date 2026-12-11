# La marca de «columna adivinada» en la vista previa del importador · SCRUM-1956k

**Aprobado por el orquestador por delegación del fundador** el 2026-12-11 — SCRUM-1656 comentario 23432.

**Firmado por el orquestador** el 11-dic-2026 con la delegación general de firma del fundador
(**SCRUM-1656**, registrado en c.23432; la delegación, en c.21978). El literal lo propuso S1 en el registro de
SCRUM-1956i (apéndice de `docs/master/SCRUM-1956.md`, «PARADA, lo que NO está hecho») y el orquestador lo firmó
en el encargo a S2 del 11-dic. Lo escribe aquí S2, que lo aplica contando con que está firmado; esta ficha no es
la firma.

La decisión de fondo es del fundador (panel, 2026-12-11T06:52:44Z, literal): «peus dria que las muy clara las
adivine pero aun asi te deje modificarlo pro si se equivoca».

Se pinta en `public/dashboard/js/importadorVistaPrevia.js` (`TEXTO_DEDUCIDA`), en la celda de notas que va justo
debajo del desplegable de la columna que el motor adivinó por una abreviatura de su título (origen `abreviatura`,
SCRUM-1956i). Se quita en cuanto la persona cambia ese desplegable a mano.

## Texto aprobado, literal

> Lo hemos deducido del título «{cabecera}». Cámbialo si no es.

`{cabecera}` es el título de la columna tal como llega en el fichero, sin los espacios de los extremos.
