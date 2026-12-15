---
name: leer-antes-de-tocar
description: Preguntas de HECHOS que se contestan buscando en el árbol antes del PRIMER cambio a cada fichero (código, test, instrucción, documento, configuración), antes de crear un fichero nuevo y antes de cualquier comando destructivo; más el perímetro de escritura de tu carril. Usar antes de la primera edición de un fichero en una tarea, antes de crear uno, y antes de borrar, resetear o forzar nada.
---

# Leer antes de tocar

Preguntarse «¿estoy seguro?» siempre da que sí. Lo que cambia el resultado es obligarse a reunir
HECHOS que solo salen buscando: la búsqueda misma trae el contexto que faltaba. Aquí no hay hook que
te pare: las preguntas las contestas tú, en el plan, con el comando que lo prueba.

## Primera edición de un fichero, según su clase
Siempre, la última pregunta: **¿cuál es el literal del encargo que pide este cambio?** (A16).

| clase | preguntas — con Grep/Glob, o con `git grep` sobre `origin/main` |
|---|---|
| código (`src/`, `scripts/`, `public/`) | ¿quién lo importa o lo llama? (la lista) · ¿qué exportaciones cambian? · si lee o escribe datos: campos, formato y fechas reales, sin datos de clientes · ¿filtra por `req.merchantId`? (regla 2) |
| código nuevo | ¿quién lo va a llamar, fichero y línea? · ¿hay ya otro que haga lo mismo? |
| test (`tests/`) | ¿qué comportamiento y qué función prueba? · ¿qué test cubre ya ese módulo? · ¿caería si quitaras lo que prueba? (A10: el handler fuera de su ruta no prueba la ruta) |
| instrucción (`CLAUDE.md`, `.claude/`, skills, fichas, normas) | ¿quién la carga y cuándo? · ¿qué conducta cambia? · ¿lo dice ya otra? (regla 35: dos copias divergen) · ¿de quién es el fichero? (§11bis) |
| documento (`docs/`) | ¿qué otros documentos o código citan esa sección? · ¿qué corrige o añade? · si es nuevo: ¿por qué no editar uno que ya existe, y desde dónde se enlaza? |
| configuración (`*.json`, `*.yml`, `.env*`) | ¿qué proceso lo lee y cuándo? · ¿qué efecto tiene el cambio? · ¿lleva un secreto en claro? (no: CLAUDE.md, punto 9) |

Un cambio de comentario o de espacios no necesita la tabla entera; uno que cambia conducta, sí.

## Antes de un comando destructivo
Borrar en recursivo, `git reset --hard`, forzar un push, `git clean`, descartar cambios con
`git checkout`, `git stash` (A15), quitar un worktree, o un DELETE o DROP en una base:
1. ¿Qué ficheros o filas toca, uno a uno? Un listado, no «los de la rama».
2. Una línea de vuelta atrás: cómo se deshace si sale mal.
3. ¿Quién lo pidió, con su literal? Si nadie lo pidió, no se ejecuta.

Si no hay vuelta atrás, no es la acción principal (A10).

## Perímetro de escritura
Antes de empezar, escribe en el plan **dónde vas a escribir**: los ficheros de tu carril
(`docs/equipo/orquestador.md` §11bis) que pide el encargo. Se lee todo; se escribe solo dentro. Si un
cambio pide salir del perímetro, no lo amplías tú: es un hallazgo de otro carril y se reporta (A7).
Lo mismo vale para un subagente: su encargo lleva su perímetro.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:skills/gateguard/SKILL.md (las preguntas por clase de fichero y la del comando destructivo; sin su hook) · ECC:skills/safety-guard/SKILL.md (solo la idea de congelar la escritura a un perímetro)
