# SCRUM-1814 · El aviso diario de acreditación avisa solo de los nuevos

**Medido contra:** `origin/main` = `4f0d375ee30c52c20ce2b961b2be753292c75a9c` · 2026-12-26T22:25:02Z
A9: sin fallo que generalice — el rojo diario era correcto; lo que cambió fue la regla 24, no el guard.

**Rama:** `scrum-1814-aviso-solo-de-los-nuevos` · ayudante del orquestador · cedido por el equipo de Javier

**Autorizado por el fundador** (regla 41), escrito el 26-dic-2026 a las 22:43:12Z
(8d3b5608-c72b-4b5d-8fd7-5f2f4f216f6b): «sí, que el aviso diario salga en rojo solo con negocios que empiecen a
facturar después del 23 de diciembre o que aún no hayan facturado, y súbelo».

## Qué exigía y qué exige

- **Antes:** cero comercios españoles (sin contar el demo) con el interruptor de facturar o con una factura fiscal.
- **Ahora:** cero comercios que no estuvieran ya. «Ya estaba» = su primera factura fiscal es anterior al
  23-dic-2026 a las 07:00 UTC, la pasada que contó 3 (SCRUM-2076 c.24644).

Lo demás no cambia: a quién se mira, el recuento y los números en el correo, y «no pude mirar» = 2. Un «sin nuevos»
cuyo correo no se entrega también es 2.

## Por qué una fecha y no una lista de números

| | Fecha de corte (elegida) | Lista de números con motivo |
|---|---|---|
| Dato que falta | ninguno | los tres números; solo consta el 2 |
| Repositorio público | no nombra a nadie | publica los números |
| Dar por bueno a otro | mover la fecha, con firma; entran todos los anteriores | añadir su número, con firma; entra solo ese |
| Solo con el interruptor, sin factura | sale como nuevo | puede estar en la lista |

La fecha ya vive en la base (`Invoice.createdAt`), `src/` no la escribe a mano y una factura emitida no se borra.

## Lo que no se sabe y los huecos

- **Sin medir en producción:** si los tres tienen una factura anterior al corte. El que solo tenga el interruptor
  seguirá en rojo, y el correo dirá cuál es. Falla hacia avisar de más.
- Un comercio de otro país con facturas anteriores que pase a ser español saldría como conocido.
- El guard sigue sin ver la variable general de Railway (límite ya declarado en SCRUM-1097 §1.2).

## Pruebas

`tests/scrum1814-aviso-solo-de-los-nuevos.test.mjs`: 8 casos, por el guard a mano y por la pasada programada.
Cuarto comercio → 1 · solo conocidos → 0 · sin corte válido (la «lista vacía») → 1 · no puede mirar → 2.
15 mutaciones, caen las 15. Ninguna prueba de `main` se ha tocado.

---

# SCRUM-1814b · El registro de la tarea dice qué comercio es

**Medido contra:** `origin/main` = `98b1186255ee4c3f941159d23f3306d2ef14094d` · 2026-12-29T11:46:54Z
A9: sin fallo que generalice — el dato ya iba en el correo; faltaba donde lo lee quien no recibe ese correo.

**Rama:** `scrum-1814b-dice-cual` · ayudante del orquestador · cedido por el equipo de Javier

La línea final de la pasada programada añade «· nuevos: <números>» cuando sale en rojo. Solo el número interno del
comercio, nada más. No cambia a quién se mira, ni el veredicto, ni el código de salida, ni el correo.

**Pruebas:** un caso nuevo en `tests/scrum1814-aviso-solo-de-los-nuevos.test.mjs`; los ocho que había siguen igual
(solo su ayudante devuelve también la línea). **Sin medir:** la pasada real, que es la del día siguiente.
