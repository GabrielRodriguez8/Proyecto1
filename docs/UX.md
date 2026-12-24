# Diseño de pantallas

## Medidas comunes

| Elemento | Valor |
|---|---|
| Texto | 20 px; 24 y 28 px en Ajustes |
| Títulos | 34 px (crecen con el texto) |
| Botones | 64 px de alto mínimo; "Tomada", 96 px |
| Separación entre botones | 16 px |
| Navegación | 4 apartados con icono y palabra, 72 px de alto |
| Contraste | 7:1 o más, en claro y oscuro |
| Letra | Atkinson Hyperlegible (distingue 1, l, I y 0, O) |

El color nunca va solo: el semáforo combina **color, forma y palabra** (visto, triángulo, octógono). La cifra y su unidad no se separan en dos líneas. "Volver" está siempre arriba a la izquierda.

## 1. Hoy

Orden: fecha y Ajustes · tarjeta de próxima toma · día por franjas.

| Situación | Texto exacto |
|---|---|
| Tarjeta | "Próxima toma. **Ahora**" · "18:00" · nombre · principio activo · "1 comprimido" |
| Botones | "Tomada" · "Posponer 15 min" · "No la he tomado" |
| Tras anotar | "Anotado" con "Seguir" y "Deshacer" (sin límite de tiempo) |
| Más de una hora antes | "Todavía es pronto. ¿Seguro que ya la has tomado?" |
| Muy tarde | "Si aún no la has tomado, llama antes a tu farmacia o a tu médico. No tomes dos dosis juntas." |
| No tomada | "¿Por qué no la has tomado?" con 4 motivos |
| Tope al posponer | "No se puede retrasar más" |

Contra el temblor: tras "Tomada" aparece una pantalla intermedia y se ignoran toques durante 0,9 segundos. Un doble toque no puede marcar dos medicinas.

**Solo si te hace falta**, bajo la tarjeta: "Ya podrías tomarla" o "Todavía no: hoy a las 18:00". Al tocar:

| Situación | Texto exacto |
|---|---|
| Se puede | "¿La vas a tomar ahora?" · última vez · "En 24 horas: 1 de 3" · "Sí, anotar que la tomo" |
| Aún no | "Todavía no" · "Podrás desde hoy a las 18:00" · "Entendido, espero" · "Ya la he tomado" |
| Tomó de más | "Has tomado más de lo que dice tu receta. Llama ahora a Toxicología…" |

**Cantidad que cambia cada día**

| Situación | Texto exacto |
|---|---|
| Tarjeta | "Tres cuartos de comprimido (0,75 mg)" |
| Sin dato | "No sé cuánto te toca hoy. Mira tu hoja de control." · "Anotar cantidades" |
| Descanso | "Hoy no toca" |
| Al copiar | Un desplegable por día: "Sin anotar", "No toca", "Un cuarto"… y debajo "Son 0,25 mg" |
| Antes de guardar | Lista de todos los días y casilla "He comparado cada día con mi hoja" |

## 2. Leer

Orden: instrucción · cámara 4:3 con marco amarillo de 5 px · guía en una línea · linterna · "Escribir o decir el nombre".

| Situación | Texto exacto |
|---|---|
| Poca luz | "Hay poca luz. Acércate a una ventana." |
| Reflejo | "Hay un reflejo. Inclina un poco la caja." |
| Borroso | "Se ve borroso. No muevas la caja." |
| Verde | "Lectura clara" · "¿Es esta tu caja?" · "Sí, es mi caja" |
| Ámbar | "Revisa la caja" · "Mira tu caja. ¿Qué pone?" · "Ninguno, o no lo sé" |
| Rojo | "No es fiable" · "No te diré un nombre que no sé seguro." |

En ámbar **no hay opción preseleccionada** y el botón destacado es "Ninguno, o no lo sé": dudar tiene que ser lo más fácil.

## 3. Ficha

Orden: caducada (si procede) · foto · nombre de la caja · principio activo · dosis · resumen de 10 segundos con "Leer en voz alta" · avisos · cuatro bloques · pregunta · tu caja · fuente y fecha.

- Bloques: "Para qué sirve", "Cómo se suele tomar", "Cuidado con…", "Cuándo consultar".
- Medicina de CIMA: el prospecto oficial en seis partes plegables, cada una con "Leer en voz alta". "Para qué sirve" aparece abierta.
- En "Cómo se toma": "Las cantidades de este texto son generales. La tuya es la que te dio tu médico."
- Suspendida o revocada: "Habla con tu médico o farmacéutico antes de tomarla. No la dejes por tu cuenta."
- Pregunta sin respuesta comprobada: "No tengo ese dato comprobado. Pregunta a tu farmacéutico."

## 4. Familia

- Sin permiso: "**Tú decides** y puedes quitarlo cuando quieras." · "Dar permiso", con confirmación.
- Con permiso: enseña a la persona mayor **exactamente lo que ve su familiar**, los avisos que recibe y "Quitar el permiso".
- "Hoja para el médico": alergias primero, luego medicación activa. Si no hay alergias anotadas, dice "Sin anotar. Hay que preguntar a la persona", nunca "ninguna".
