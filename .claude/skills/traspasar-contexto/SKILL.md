---
name: traspasar-contexto
description: Plantillas para pasar contexto a quien NO ha visto tu chat — lo que le falta al traspaso de relevo (A19.1), cómo se lee un traspaso al arrancar una sesión nueva sin creérselo a ciegas, y cómo se escribe el encargo de un subagente (Agent tool) y se recoge su resultado. Usar al escribir o leer un traspaso, al arrancar un puesto, y antes de lanzar cualquier subagente.
---

# Traspasar contexto: relevo, reanudación y encargo

> Quién, cuándo y dónde del relevo (fichero de memoria, 5 KB que se REEMPLAZAN, las seis partes
> obligatorias) es A19.1 de las normas comunes: `node scripts/equipo/norma.mjs A19 --entera`. Lo que
> lleva un encargo a una sesión es §4 de `docs/equipo/orquestador.md`. Mandan ellos; aquí va lo que
> les falta.

Principio: **quien recibe sabe solo lo que escribes.** Lo que no está en el papel lo adivina, y
adivinar es el fallo.

## A · El traspaso: dos bloques que A19.1 no pide y más se echan de menos
Tras las seis partes de A19.1, una línea por punto (caben en los 5 KB):
- **Lo que NO funcionó, y por qué**: el enfoque o el comando y el motivo EXACTO («`X` sale 2 porque
  `Y`»). «No funcionó» no vale. Es lo más valioso: sin esto, la sesión siguiente lo reintenta.
- **Decisiones, con su motivo**, para que no se vuelvan a discutir. Si la tomó un jefe, su localizador
  literal, no un resumen.

Y en «a medias», cada fichero con su estado y su PRUEBA: «hecho — `node --test <fichero>` 12/12»,
no «hecho». Lo que no tiene prueba va como «sin probar».

## B · Reanudar desde un traspaso (la sesión nueva)
1. Leerlo ENTERO sin tocar nada todavía. Leer un traspaso no lo edita.
2. **Contrastarlo con git antes de creerlo:** cada PR «en main» con
   `git merge-base --is-ancestor <sha> origin/main`; cada rama «empujada» con
   `git ls-remote origin refs/heads/<rama>`; cada fichero citado, que exista. El traspaso dice lo que
   alguien creyó; git dice lo que hay.
3. Avisos obligatorios: fichero citado que no existe · traspaso de otro día (`origin/main` se ha movido)
   · autorizaciones listadas (se vuelven a pedir: A19.1).
4. Presentarse por el canal y esperar el encargo:
```
<Sesión N> lista · origin/main <sha40> · <hora de GitHub>
EN MAIN (comprobado con git): <PR, SHA de merge>
A MEDIAS: <rama @ head> → siguiente paso: <el del traspaso>
NO REINTENTAR: <cada enfoque fallido, con su motivo>   ← siempre, aunque sea «nada»
TRASPASO vs GIT: sin discrepancias | <cuáles>
```

## C · El encargo a un subagente (Agent tool)
Un subagente arranca en blanco y devuelve un resumen: si el encargo es vago, el resumen es vago, y
desde fuera no se distingue de uno bueno.
- **¿Hace falta?** Unas pocas llamadas cuyo objetivo ya conoces: hazlas tú. Se delega lo ancho (muchos
  ficheros, quieres la conclusión) o lo paralelo de verdad.
- **El encargo lleva:** objetivo en una línea · lo que YA descartaste · dónde mirar (rutas, no el
  contenido pegado) · lo que NO toca, enumerado · la frontera («no cambies el test para que pase») ·
  qué hace si NO PUEDE MIRAR (lo dice, no rellena) · formato y tope de salida (A25) · la cifra que
  tiene que devolver, si es una medida.
- **Vocabulario:** si el primer barrido da cero, que pruebe con las palabras que usa el código antes de
  concluir (A10: cero con tu vocabulario no es silencio del documento).
- **Para revisar, dale el código y no tu conclusión:** un agente al que le das tu hipótesis tiende a
  devolvértela confirmada.
- **Solo lectura:** las fichas de `.claude/agents/` (como `medidor` o `regresor`) ya traen las normas
  de la casa y su lista blanca; úsalas antes que un agente genérico.
- **Contrato de cierre:** quien delega, recoge. Tu informe final no puede ser «esperando a los
  agentes»: se espera, se integra y se entrega. Y lo que devuelve es una MEDIDA, no un veredicto: su
  cifra se comprueba contra su cita antes de repetirla.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:commands/save-session.md (lo que no funcionó, decisiones, estado con prueba) · ECC:commands/resume-session.md (lectura sin tocar, avisos, resumen fijo) · ECC:skills/iterative-retrieval/SKILL.md (vocabulario) · ECC:rules/common/agents.md (contrato de cierre de la delegación)
