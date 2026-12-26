# Las listas de comprobación de alarmas, anual y trimestral

**Aprobado por el orquestador por delegación del fundador** el 27-dic-2026 — SCRUM-2198 comentario 25086.

Viven en `src/modules/jobs/domain/listasDeAlarmas.ts`. Hoy no se pintan en ningún sitio: los verán el técnico en el parte y
el cliente en el PDF cuando se construyan. Cada punto se contesta con bien, mal o no aplica; por eso están escritos
de forma que «bien» quiera decir que la frase es cierta. «Central» es el equipo de la pared; «central receptora», quien recibe los avisos.

## 1 · Los nombres

> Revisión anual de alarma

> Revisión trimestral de alarma

## 2 · Los títulos de cada bloque

> Antes de empezar

> Alimentación

> Central

> Teclados

> Detectores

> Uso diario

> Comunicaciones

> Al terminar

> Usuarios

> Solo si la haces a distancia

## 3 · La lista anual

«Probado y funciona» sale una vez por cada detector, sirena o teclado apuntado.

### Antes de empezar

> La central receptora ha puesto el sistema en pruebas

> Registro de incidencias sacado (últimos 15 días, si caben)

### Alimentación

> El registro no muestra fallos de alimentación

> Llega corriente de la red

> Toma de tierra correcta

> Salidas auxiliares con red: unos 13,8 V (±5 %)

> Salidas auxiliares solo con batería: unos 12 V (±5 %)

> Carga de la batería: unos 13,8 V (±5 %)

> La batería no pasa de 6 años (si pasa, cámbiala)

> Corte de red de 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora

> Batería quitada 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora

### Central

> El tamper funciona (grados 2 y 3)

> El antidespegue funciona, si lo lleva (grado 3)

> Tornillos, bisagras y cerradura de la caja, bien

> Cables y conexiones por dentro, bien

### Teclados

> Los usuarios no tienen problemas al usarla (pregúntales)

> Pantalla, teclas, luces y zumbador funcionan

> El tamper del teclado funciona (grados 2 y 3)

> El antidespegue del teclado funciona (grado 3)

### Detectores

> Probado y funciona

> Cubren su zona: no los tapan muebles, cajas ni carteles

> Pulsadores de atraco y otros avisos manuales funcionan

> Tamper de varios detectores, al azar: llega a la central receptora (grados 2 y 3)

> Al tapar los volumétricos antienmascaramiento, llega el aviso a la central receptora (grado 3)

> Las pruebas de los detectores salen en el registro

### Uso diario

> Un usuario la conecta con su código, partición a partición

> El tiempo de salida es correcto

> Con una alarma de robo suenan las sirenas

> El grabador de vídeo responde a robo y a atraco

### Comunicaciones

> La alarma llega a tiempo a la central receptora: unos 20 s por línea fija o GSM, casi al momento por IP o GPRS

> Responde a una llamada entrante, aunque comparta línea

> Con dos vías: al cortar la principal, avisa por la otra en 1 minuto más o menos

> Con dos vías: al quitar la antena GSM y perder cobertura, avisa por la línea fija

> Con dos vías: sin la principal, las alarmas llegan por la otra

> Con dos vías: la principal está conectada otra vez

> La central receptora entra a distancia por todas las vías y puede manejar el sistema

> Las señales de test automático salen enviadas en el registro

### Al terminar

> La central receptora confirma que le han llegado todas las señales

> Registro final sacado: están todas las pruebas

> La central receptora ha quitado el modo de pruebas

## 4 · La lista trimestral, solo lo que cambia

Comparte con la anual, con la misma frase: «La central receptora ha puesto el sistema en pruebas», «Llega corriente de la red», «Probado y funciona», «Pulsadores de atraco y otros avisos manuales funcionan», «Las señales de test automático salen enviadas en el registro», «Los usuarios no tienen problemas al usarla (pregúntales)», «La central receptora ha quitado el modo de pruebas».

### Alimentación

> La batería funciona

> Un fallo de red llega a la central receptora (puede tardar)

> Un fallo de batería llega a la central receptora

### Detectores

> Las sirenas suenan

### Comunicaciones

> Los avisos llegan a la central receptora por todas las vías

> Registro de incidencias sacado y revisado

### Solo si la haces a distancia

> La empresa que la instaló certificó las funciones de test

> La conexión a distancia se ha probado cada mes, por todas las vías

> El cliente, por teléfono, ha activado el atraco y los detectores

## 5 · Las tres respuestas

Aprobadas con la misma firma: «Bien», «Mal» y «No aplica». Van sin cita porque aún no están escritas en el código (allí son las claves `bien`,
`mal` y `no_aplica`): se aplican con la pantalla del parte, y entonces se citan.
