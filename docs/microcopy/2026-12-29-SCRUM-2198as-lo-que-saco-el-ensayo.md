# Lo que sacó el ensayo de Mantenimientos

**SIN FIRMAR.** Propuestos el 2026-12-29 en SCRUM-2198as. Solo se ven con el interruptor de mantenimientos encendido en la empresa.

## 1 · Eliminar una instalación (`public/dashboard/js/customerDetailView.js`, pestaña «Equipos» de la ficha del cliente)

La pregunta firmada no cambia. Entre su primera y su segunda frase se dice qué más se va, y solo lo que haya.

| Clave | Texto sin firmar |
|---|---|
| `tambien` | También se borra: {que}. |
| `unDetector` | 1 detector |
| `variosDetectores` | {n} detectores |
| `unaRevision` | su revisión |
| `variasRevisiones` | sus revisiones |
| `cuota` | su cuota |
| `conVisita` | Esta instalación tiene una visita sin hacer. Termínala o archívala en Trabajos y vuelve a intentarlo. |

Entera se lee: «¿Borrar el equipo "Alarma almacén"? También se borra: 2 detectores, su revisión y su cuota. Los trabajos ligados a él lo
perderán de su historial. Esta acción no se puede deshacer.»

## 2 · Las alarmas sin revisión, en «Lo que vence» (`public/dashboard/js/mantenimientosView.js`)

| Clave | Texto sin firmar | Dónde |
|---|---|---|
| `sinFecha` | Sin fecha | opción de «Estado», y en la fila donde iría cuándo vence |
| `cuantasSinFecha` | {n} sin fecha | cifra de arriba, detrás de «{n} más adelante» |

## 3 · Propuesto y no puesto

La caja de buscar sigue diciendo «Alarma, cliente o contrato», que está firmado. Ahora también busca por número de abonado, número de serie y
dirección. Propuesta: «Alarma, cliente, abonado o dirección».
