// src/modules/system/app/routes/iaAdmin.routes.ts — SCRUM-1925 (S1, 1.2·P4)
//
// POR QUÉ EXISTE. Tras SCRUM-1919 (Gemini apagado) quedaron botones de IA pintados que no hacen
// nada (1919 c.23141). Para que una pantalla ofrezca un botón de IA SOLO si su tarea se sirve, el
// servidor tiene que decir qué tareas sirve el cerebro PARA ESE comercio.
//
// QUÉ HACE: `GET /admin/ia/disponible` → `{ adaptador, tareas: [{ tarea, tareaVersion }] }`. Sale
// del REGISTRO de tareas (SCRUM-1924) filtrado por lo que el adaptador del comercio contesta. En
// producción el adaptador es «ninguno» y la lista sale VACÍA: ésa es la respuesta honesta.
//
// LO QUE NO HACE: no llama a ningún modelo, no lee la base ni los flags del comercio (la
// disponibilidad es de tareas, no enciende pantallas) y no devuelve ningún texto para la pantalla.
// Detrás de `requireAuth` (montaje /admin); sin `requireRole`: lo necesita cualquier sesión que pinte
// un botón de IA, y no expone nada del comercio.
import { Router } from 'express';
import { cerebroDelComercio } from '../../../../core/cerebro/delComercio';

const router = Router();

router.get('/disponible', (req, res) => {
  try {
    const cerebro = cerebroDelComercio(req.merchantId);
    return res.json({ adaptador: cerebro.adaptador, tareas: cerebro.disponibles() });
  } catch (err) {
    console.error('[GET /admin/ia/disponible]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
