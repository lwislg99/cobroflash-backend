# Los dos avisos de Inicio cuando falla YaQu · SCRUM-2188

**Aprobado por el orquestador por delegación del fundador** el 23-dic-2026 — SCRUM-2188 comentario 24463.

Ese comentario firma el de los albaranes y confirma el de los números, que estaba en la descripción del ticket.

## Textos, literales

Los números de Inicio no cargan:

> No hemos podido cargar tus números. Vuelve a intentarlo en un minuto.

Los albaranes no se pueden preparar:

> No hemos podido preparar tus albaranes para usarlos sin cobertura. Vuelve a entrar en unos minutos.

## Dónde se pinta

- `public/dashboard/js/homeView.js`, `TEXTO_METRICAS.fallaYaqu`.
- `public/dashboard/js/estadoFirma.js`, `TEXTO_PRECARGA.noSePudoServidor`.

## Cuándo

Solo si el móvil tiene red y quien falla es YaQu. Sin red, y cuando lo que falla es guardar en el móvil, siguen los de antes.
