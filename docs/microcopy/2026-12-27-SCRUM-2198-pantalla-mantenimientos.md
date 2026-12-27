# La pantalla «Mantenimientos» del panel

**Aprobado por el orquestador por delegación del fundador** el 2026-12-27 — SCRUM-2198 comentario 25124.

Se pinta en `public/dashboard/js/mantenimientosView.js`. Solo la ve el administrador, y solo con el
interruptor de mantenimientos encendido en su empresa. Hoy está apagado.

## 1 · El menú, el título de la pantalla y las pestañas

> Mantenimientos

> Lo que vence

> Instalaciones

> Listas de revisión

> ← Volver

> Ver más

## 2 · «Lo que vence»

Cada fila lleva el nombre de la instalación, el cliente, el sitio, dónde está y el nombre de la revisión.

> Venció el {fecha}

> Vence hoy

> Vence el {fecha}

> El plazo máximo acabó el {fecha}

> Esta fecha pasa del plazo máximo, que es el {fecha}

> Aún no hay revisiones apuntadas

> Apunta una instalación y di cuándo le toca. Aquí verás lo que vence.

> Ir a Instalaciones

> No se ha podido cargar lo que vence.

## 3 · «Instalaciones» y su formulario

Marca, modelo, número de serie, fechas, «Guardar», «Cancelar» y «Editar» son los de «Equipos», ya firmados. Los del desplegable de clientes («Selecciona un cliente…», «+ Nuevo cliente», «Elige un cliente.», «No se han podido cargar tus clientes.») y su buscador son los de «Trabajo nuevo».

> + Nueva instalación

> Cliente

> Aún no hay instalaciones

> Apunta la primera: de qué cliente es y dónde está.

> No se han podido cargar las instalaciones.

> 1 aparato

> {n} aparatos

> Buscar cliente

> Sitio

> Sin sitio

> Tipo

> Nombre

> Dónde está

> Número de contrato

> Referencia

> Más datos

> Alarma

> Alarma de la tienda

> Cuarto de contadores

> Escribe el tipo y el nombre.

> Editar instalación

> No se ha podido abrir la instalación.

## 4 · Las revisiones de una instalación

> Revisiones

> Esta instalación aún no tiene revisiones. Añade una y saldrá en «Lo que vence».

> + Añadir revisión

> Qué revisión le toca

> Cuándo se hizo la última

> Cuándo toca la próxima

> Si la dejas en blanco, se cuenta desde la última.

> Pon la fecha de la última o la de la próxima.

> La última revisión no puede ser de un día que aún no ha llegado.

> Esta instalación ya tiene todas tus revisiones.

> Cada {n} meses

> Cada mes

> máximo {n} meses entre una y otra

> máximo 1 mes entre una y otra

> Última: {fecha}

> En pausa

> No sale en «Lo que vence».

> Cambiar fecha

> Pausar

> Reanudar

> Pon la fecha de la próxima.

## 5 · Los aparatos de una instalación

Los seis últimos son sugerencias del campo «Tipo»: se puede escribir otro.

> Detectores, sirenas y teclados

> Aún no hay ninguno apuntado.

> + Añadir aparato

> Guardar y añadir otro

> Detector del pasillo

> Planta baja, junto a la puerta

> Detector

> Sirena

> Teclado

> Central

> Contacto de puerta

> Pulsador de atraco

## 6 · «Listas de revisión»

> Tus listas

> Aún no tienes ninguna. Haz tu copia de una de serie y cámbiala a tu gusto.

> De serie

> No se pueden cambiar. Haz tu copia y edítala.

> Ver los {n} puntos

> Ver el punto

> Hacer mi copia

> Ya tienes tu copia.

> Norma de referencia: {norma}

> Se contesta en cada aparato

> No se han podido cargar las listas.

## 7 · Editar una lista

> Nombre de la lista

> Cada cuántos meses

> Máximo de meses entre una y otra

> Los cambios valen para lo que hagas desde ahora. Lo ya hecho y las fechas ya puestas no cambian.

> Punto {n}

> Quitar

> Quitar el punto {n}

> + Añadir punto

> Contestarlo en cada aparato

> Escribe el nombre de la lista.

> Los meses tienen que ir de 1 a 60.

> El máximo no puede ser menor que cada cuántos meses se hace.

> Hay un punto sin escribir. Escríbelo o quítalo.

> La lista necesita al menos un punto.

> Una lista puede tener 100 puntos como mucho.

> ¿Salir sin guardar los cambios de la lista?

> Guardado.

## 8 · Si otra persona guardó la lista antes

Lo escrito sigue en pantalla para poder copiarlo; el botón carga la lista tal como está guardada.

> Alguien ha cambiado esta lista mientras la editabas, y lo tuyo no se ha guardado. Copia lo que quieras conservar y carga la lista como está ahora.

> Cargar la de ahora

## Ya no salen

Se firmaron con los demás y la pantalla dejó de usarlos el mismo día, al cambiar los grupos por filtros. No se han llegado a publicar: «Vencidas», «Este mes», «Próximas», «No tienes ninguna revisión vencida.», «Pulsa una revisión para ver la instalación o cambiarle la fecha.», «Todos los clientes», «Este cliente no tiene instalaciones.».
