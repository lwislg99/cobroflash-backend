# Segundo factor para entrar al panel (SCRUM-2021) · DISEÑO, sin construir

> Propuesta de S0 con S1, 25-dic-2026. Nada se construye sin el sí del fundador. Los textos de pantalla son **propuesta sin firmar** (regla 39).

## 1 · ¿Aporta algo aquí?

Hoy se entra sin contraseña: llega un correo con un enlace y un código, los dos de un solo uso. Quien abre ese buzón, entra.
El segundo factor pide además las 6 cifras de una app del móvil (Google Authenticator, la de Microsoft, 1Password…).

| Protege de | No protege de |
|---|---|
| Que alguien entre en el correo del cliente y, desde ahí, en YaQu | Un móvil o un ordenador ya abierto y sin bloquear |
| Un buzón **compartido** (`info@…`), que en un oficio suelen leer varias personas | Un engaño en directo, en el que el cliente dicta también las 6 cifras |
| Que se reenvíe por error el correo de acceso | Un fallo en nuestros servidores |

**La verdad:** aporta menos que en un producto con contraseña, donde tapa las robadas; aquí no hay ninguna. A quien ya protege su correo con doble verificación le añade poco. Aporta de verdad en dos casos: buzones
compartidos y nuestra cuenta de plataforma, que ve datos de todos. El coste seguro: habrá quien pierda el móvil y llame.

**Recomendación: hacerlo, solo para quien quiera, y obligatorio en nuestra cuenta de plataforma.** Cuándo: después de que
los primeros electricistas estén trabajando y sin frenar VeriFactu. Primero nuestra cuenta, luego la de pruebas y al final
los clientes. **Mientras tanto, sin programar nada:** comprobar que el buzón de esa cuenta tiene su propia doble verificación.

## 2 · Recorrido

**Activar** (Ajustes › Seguridad, cada persona la suya). ① Si la sesión tiene más de 15 minutos, se vuelve a confirmar por
correo. ② QR, clave para copiar y, en el móvil,
un botón que abre la app. ③ Escribe un código: hasta que no acierta, no se activa.
④ Se enseñan una sola vez 10 códigos de recuperación, y marca que los ha guardado. ⑤ Se cierran sus demás sesiones y se le
avisa por correo.

**Entrar.** Igual que hoy hasta gastar el enlace o el código del correo. Si la persona no tiene segundo factor, nada cambia. Si lo
tiene, no se abre la sesión: se abre una **entrada a medias** de 10 minutos que solo sirve para escribir las 6 cifras o un
código de recuperación. La pantalla tiene que distinguir «el código del correo» de «el código de la app»: ambos son de 6 cifras.

**Dispositivos de confianza.** No se construyen. La sesión ya dura 30 días por aparato, y eso es la confianza: el código se
pide al volver a entrar, más o menos una vez al mes. En su lugar, un botón «Cerrar mis otras sesiones».

**Quitarlo o cambiar de móvil.** Desde Ajustes, con un código válido de la app o de recuperación. Se avisa por correo.

**Pérdida del móvil**, por este orden:
1. **Código de recuperación.** Entra, se gasta ese código y se le propone activar el móvil nuevo.
2. **Es un operario o un administrador invitado.** Lo quita el dueño desde Equipo; un administrador invitado, solo a los
   técnicos. Si quien lo quita tiene segundo factor, escribe el suyo. Al afectado se le avisa y sus sesiones se cierran.
   Quitarlo no da acceso: sigue haciendo falta su correo.
3. **Es el dueño y no le quedan códigos.** Nunca se quita solo con el correo, porque eso anularía todo. Lo pide a soporte;
   se le llama al teléfono que **ya constaba** en su cuenta (nunca a uno que dé en ese momento) y se comprueban datos del
   negocio; se avisa a su correo y se esperan **48 horas**, en las que puede pararlo. Lo ejecuta una persona de
   YaQu con un guion que deja registro.
4. **Nuestra cuenta de plataforma.** Dos móviles con la misma clave y los códigos en papel, en dos sitios.

**Varios usuarios.** Es por persona, no por empresa. El dueño ve en Equipo quién lo tiene puesto.

## 3 · Datos (todo aditivo; el SQL se generará en su PR)

- **Tabla de segundos factores**, una fila por persona: empresa; miembro (vacío = dueño); **titular**, un texto único que
  identifica a la persona (hace falta porque Postgres no considera repetidos dos «vacíos»); secreto cifrado; estado
  (pendiente o activo); último intervalo gastado; fallos seguidos; bloqueado hasta; fechas.
- **Tabla de códigos de recuperación:** empresa, segundo factor, huella del código y fecha de uso.
- **La entrada a medias** no necesita tabla: es una fila de `auth_sessions` con otro tipo y su propia cookie. `getSession` solo
  acepta el tipo `session`, así que ninguna ruta del panel la dará por buena ni por descuido.

**Secreto.** Cifrado AES-256-GCM, reutilizando `src/core/conexiones/cifradoDeClaves.ts` con una atadura propia (empresa +
titular), para que una fila copiada en otra persona no se abra. **Clave maestra distinta** de la de Conexiones: perder
aquélla apaga la IA, perder ésta deja gente fuera. La pega el fundador en Railway y se guarda aparte de la copia de la base.
Si falta, nadie se salta el paso: la app no se puede comprobar, pero los códigos de recuperación sí, porque no dependen de ella.

**Códigos de recuperación.** De 80 bits al azar, guardados solo como huella SHA-256 (con ese azar no hace falta un hash lento). Se gastan con
una escritura condicional, como ya se hace con el enlace, para que uno no abra dos sesiones.

**Límites, guardados en la base** para que un despliegue no los ponga a cero: 5 fallos anulan la entrada a medias (hay que pedir
otro correo) y 10 seguidos bloquean la app 15 minutos. Los códigos de recuperación tienen su propia cuenta. Como se
llega aquí después del correo, un desconocido no puede bloquear a nadie.

**AuditLog.** Acciones nuevas: activado, desactivado, quitado a otro (quién y a quién), código de recuperación usado, bloqueado por
fallos y recuperado por soporte. Nunca el código, el secreto ni la clave. **Correos:** una
clase nueva de aviso de seguridad. **Supresión de la empresa:** las dos tablas entran en ella y en el borrado.

## 4 · Sin dependencia nueva (regla 36)

Basta `node:crypto`. El código es un HMAC-SHA1 del intervalo de 30 segundos (RFC 6238, lo que entienden todas las apps). Se escriben a mano la base32 y el cálculo, unas pocas decenas de líneas. Se admite un intervalo de margen por cada lado, por los relojes, y uno ya gastado no
vuelve a valer. El **QR** se pinta con `qrcode`, que ya está en `package.json`, en nuestro servidor y sin guardarlo en
caché. Nunca con una web externa: el QR **es** el secreto.

## 5 · Trozos

| PR | Qué | Pruebas | Vuelta atrás | STOP |
|---|---|---|---|---|
| 0 | Máster: flag `SEGUNDO_FACTOR_ENABLED` (por empresa, apagado), acciones de AuditLog, textos | guards de docs | revertir | **Máster y textos: firma** |
| 1 | Cálculo, base32, códigos y cifrado, sin conectar | ejemplos del RFC; intervalo repetido; fila copiada no se abre | revertir | ninguno |
| 2 | Las dos tablas, en las tres bases | los dos controles de A5 | se quedan vacías, sin efecto | **BD: sí antes de empujar** |
| 3 | Activar, quitar y códigos (servidor, con el flag apagado); supresión y borrado | con Postgres: dos usos a la vez, otra empresa no lo toca, sesión vieja no activa | apagar el flag | **Datos de clientes** (supresión) |
| 4 | La puerta: enlace, código, invitación y acceso de pruebas pasan por el mismo punto | sin segundo factor, respuestas idénticas a hoy; la entrada a medias da 401 en todo el panel | revertir (ver abajo) | **Es el login: sí expreso** |
| 5 | Pantallas: Ajustes › Seguridad y el paso nuevo de entrada | navegador a 390 y 1280 px; teclado | revertir | **Textos firmados** |
| 6 | Quitar desde Equipo, cerrar otras sesiones, guion de soporte y RUNBOOK | quién puede y quién no; las 48 h | revertir | **Textos y supresión de accesos** |
| 7 | Encender: nuestra cuenta → pruebas → quien lo pida | recorrido real, con pérdida de móvil incluida | apagar el flag | **Flag en producción** |

El 7 no empieza sin el 6: **la recuperación va antes que el primer usuario**. El flag decide quién puede *activarlo*, no quién
*pasa* por él: apagarlo no quita la protección a quien ya la tiene. Revertir el PR 4 sí la quita, y hay que avisar a esas personas.

**Textos propuestos, sin firmar.** Ajustes: «Pedir también un código del móvil al entrar». Entrada: «Escribe las 6 cifras de tu app
de códigos (no las del correo)». Error: «Ese código no vale. Espera al siguiente y prueba otra vez».
Recuperación: «Guarda estos códigos. Si pierdes el móvil, son la forma de entrar. No los volveremos a enseñar».

## 6 · Decisiones del fundador

1. **¿Lo hacemos, y para quién?** Recomendado: sí; quien quiera de los clientes y obligatorio en nuestra cuenta, después de
   que arranquen los primeros electricistas.
2. **Un dueño pierde el móvil y los códigos: ¿le llamamos al teléfono que ya teníamos y esperamos 48 horas?**
   Recomendado: sí. Estará dos días sin panel; si fuera inmediato, un ladrón también lo tendría inmediato.
3. **¿Cada cuánto se pide?** Recomendado: solo al volver a entrar, más o menos una vez al mes por aparato.
4. **¿Puede el jefe obligar a sus empleados?** Recomendado: de momento no; cada uno decide y el jefe ve quién lo tiene.
