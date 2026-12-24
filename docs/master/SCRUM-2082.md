# SCRUM-2082 · El guion del SQL al desplegar ya no se cree dentro de Railway en un PC que no es Linux

**Medido contra:** `origin/main` = `4a1e4ccd62f4d9b5ef47c9233ac5b234d8d6f151` · 2026-12-24T02:19:00Z (cabecera `Date:` de GitHub)

Puesto S5. Es la mitad que SCRUM-2077 dejó pendiente. **Entrega parcial: el ticket no se cierra con esto.**

A9: sin fallo que generalice — el hueco ya estaba medido en SCRUM-2077, y esto cierra la parte que no necesita medir el Pre-deploy.

## Qué pasaba

`scripts/aplicar-sql-despliegue.mjs` se creía dentro de Railway con `RAILWAY_PROJECT_ID` o `RAILWAY_ENVIRONMENT_ID`. `railway run` inyecta las dos en el PC (SCRUM-2077, medida B: 7 nombres), junto con las variables del servicio.

## Qué cambia

`dentroDeRailway(env, plataforma)`, en `scripts/_sql-despliegue.mjs`, pide además que el sistema sea Linux. El contenedor de Railway lo es. En Windows y en macOS el guion sale 2 antes de elegir destino, con el mismo texto de siempre.

En el Pre-deploy no cambia nada: es Linux y lleva las mismas variables que ya se pedían.

Cómo se sabe que es Linux: los registros de Railway que pegó el fundador en la ventana del orquestador, leídos por él y no por S5. Dos despliegues (17-dic-2026 22:13:21Z y 21-dic-2026 01:30:27Z) imprimen `1 · FICHEROS (docs/sql/despliegue)` tras «Starting Container». El guion escribe esa ruta con la barra del sistema donde corre, así que no es Windows. Que no sea macOS es deducción: corre en un contenedor.

## El tope de `scrum702`, de 25 a 26

`tests/scrum702-suelo-misma-poblacion.test.mjs` limita cuántos ficheros leen la plataforma o el entorno, y `scripts/_sql-despliegue.mjs` es el 26. Lo autorizó el fundador el 24-dic-2026 a las 03:04:21Z, en la ventana del orquestador (transcripción `ed676fd1-feb4-4658-bda2-01f4bf9fb3fc.jsonl`, uuid `d12fb58e-d4a7-4c09-bb0b-165d91d95dd1`): «sube el 2082 y cambia esa prueba a 26».

## Qué NO se cierra

`railway run` desde un Linux o un WSL sigue pasando. Lo cerraría exigir `RAILWAY_REPLICA_ID`, pero nadie ha medido si el Pre-deploy la lleva. Si no la llevara, el guion saldría 2 y Railway dejaría de desplegar. Sigue haciendo falta la medida que describe el ticket.

## Pruebas

`tests/scrum2005b-sql-al-desplegar.test.mjs`: 18 de 18. Con la condición de antes caía el caso nuevo (17 de 18). La plataforma se finge en el proceso hijo, así que da lo mismo en Windows y en el Linux del CI. La base de la prueba es `127.0.0.1:1`, que no existe: nada se ha lanzado contra producción ni contra staging.

| aceptación | dónde se ve |
|---|---|
| Con `railway run`, el guion no se cree dentro | `tests/scrum2005b-sql-al-desplegar.test.mjs`, «`railway run` en un PC que no es Linux». En Linux o WSL: NO HECHO, espera la medida |
| Los despliegues no se paran | mismo test, «control: el Pre-deploy (Linux) sigue pasando» |
| Medir los nombres `RAILWAY_*` en un Pre-deploy | NO HECHO: hay que hacerlo en Railway |

Mutaciones: catálogo → tests/scrum2005b-sql-al-desplegar.test.mjs

Base sin mutar en verde, y 3 mutaciones de 3 tumban el caso que declaran.
