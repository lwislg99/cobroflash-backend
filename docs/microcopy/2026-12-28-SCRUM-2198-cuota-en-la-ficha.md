# La cuota de mantenimiento, en la ficha de una instalación

**Estado:** APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25378).

Se pinta en `public/dashboard/js/mantenimientosView.js`, en la ficha de una instalación, debajo de «Revisiones». Solo la ve el
administrador, y solo con el interruptor de mantenimientos encendido en su empresa. Hoy está apagado. Guardar la cuota no hace ninguna factura.

«Guardar», «Cancelar», «Guardado.», «Cada mes», «Cada {n} meses» y «Cargar la de ahora» ya estaban firmados.
Si no llega la respuesta al guardar, se lee la frase de `avisarQueNoSeSabe`, también firmada.

## 1 · Sin cuota

> Cuota

> Esta instalación aún no tiene cuota. Apunta qué cobras por el mantenimiento y cada cuánto.

> + Añadir cuota

> No se ha podido cargar la cuota.

## 2 · La cuota puesta

> {cantidad} × {precio} · IVA {iva} %

> Sin IVA

> IVA {iva} %

> Total

> Total cada mes

> Total cada {n} meses

> Hasta cuándo

> Falta decir desde cuándo se cobra. Sin esa fecha no se sabe qué toca facturar.

> Cambiar cuota

> Quitar cuota

## 3 · Al ponerla o cambiarla

> Concepto

De ejemplo, en gris, dentro del campo:

> Mantenimiento

Se ofrecen al escribir, para no teclearlos:

> Conexión con la central

> Mantenimiento

> Ampliación por tarjeta de datos

Debajo de los conceptos:

> Escribe los conceptos sin fechas. YaQu las pondrá en cada factura.

> Cantidad

> Precio sin IVA

> IVA %

> Importe

> + Añadir concepto

Para quien usa un lector de pantalla:

> Concepto {n}

> Quitar el concepto {n}

Los datos de la cuota:

> Cada cuánto se cobra

> Cuándo se factura

> Al empezar el periodo

Debajo, solo si se elige esa:

> Aparece para facturar una semana antes.

> Al acabar el periodo

> Después de la revisión

> Desde cuándo hay que cobrar el siguiente periodo

Y al verla, ya guardada:

> Desde cuándo se cobra

> Hasta cuándo (si se da de baja)

> Batería

> Va incluida en la cuota

> Se cobra aparte

> Sin decir

> Elige

> Guardar la cuota no hace ninguna factura ni avisa a nadie.

## 4 · Lo que falta o no vale

> Escribe el concepto.

> La cantidad tiene que ser mayor que cero, con dos decimales como mucho.

> Escribe el precio sin IVA, con cuatro decimales como mucho. Si no cobras nada, pon 0.

> Elige el IVA.

> La cuota necesita al menos un concepto.

> Una cuota puede tener 50 conceptos como mucho.

> Elige cada cuánto se cobra.

> Elige cuándo se factura.

> Esa fecha no vale. Mírala otra vez.

> La fecha de «hasta cuándo» no puede ser anterior a la de «desde cuándo».

> El total es demasiado alto. Revisa las cantidades y los precios.

## 5 · Si la ha cambiado otra persona, o se sale sin guardar

> Alguien ha cambiado esta cuota mientras la editabas, y lo tuyo no se ha guardado. Copia lo que quieras conservar y carga la cuota como está ahora.

> Alguien ha cambiado esta cuota. Mírala como está ahora antes de quitarla.

> ¿Salir sin guardar los cambios de la cuota?

## 6 · Al quitarla

> ¿Quitar la cuota de esta instalación?

> Cuota quitada.

> Esta cuota ya tiene periodos facturados o cerrados y no se puede quitar. Si ya no se cobra, pon hasta cuándo.
