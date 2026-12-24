# Arquitectura

## Decisión de stack

**Núcleo en JavaScript + interfaz web, empaquetada con Capacitor para iOS y Android.**

| Opción | Por qué sí / por qué no |
|---|---|
| **Web + Capacitor (elegida)** | HTML real: los lectores de pantalla y el tamaño de letra funcionan sin trabajo extra. Se prueba hoy en un navegador. Capacitor aporta alarmas nativas, ML Kit y Keychain/Keystore |
| Flutter | Buena opción móvil, pero su versión web dibuja en un lienzo y la accesibilidad exige más cuidado |
| React Native / Expo | Sólido en móvil; duplica trabajo si también se quiere una web para cuidadores |

El riesgo de esta elección son las alarmas: **un navegador no puede garantizar un recordatorio con la app cerrada**. Por eso la versión publicable es la nativa, no la web. Las reglas de `core/` no dependen de la interfaz, así que cambiar de opinión no obliga a reescribirlas.

## Escaneo y validación

```
 CÁMARA ─► calidad de imagen ─► ¿oscura, borrosa, reflejo? ─► guía en pantalla
   │
   ├─► código EAN-13 / DataMatrix ─► dígito de control, CN, caducidad, lote ─┐
   └─► OCR ─► nombre, principio activo, dosis normalizada ───────────────────┤
                                                                             ▼
                                   catálogo local ◄── si falta el CN ──► servidor ─► CIMA
                                                                             │
                                                                             ▼
                                                             SEMÁFORO (reglas, sin IA)
          ┌──────────────────────────────────┬───────────────────────────────┴─┐
        VERDE                              ÁMBAR                              ROJO
   código y texto coinciden        falta o duda un dato            se contradicen o ilegible
   "¿Es esta tu caja?"             la persona elige entre          no se sugiere ningún nombre
          │                        TODAS las concentraciones       foto, búsqueda o farmacia
          └──────────────┬───────────────────┘
                         ▼
     pauta copiada de la receta ─► alergia, repetida, mezcla, caducada ─► revisar ─► guardar
```

Reglas que no se negocian (cada una tiene prueba en `test/`):

1. Verde exige **dos fuentes independientes** de acuerdo: código válido y texto con marca y dosis.
2. Sin código, como mucho ámbar.
3. Si dos nombres se parecen y la caja no aclara el principio activo, rojo.
4. `1,000 mg` es ambiguo (uno o mil) y no se interpreta.
5. Si el resultado incumple el contrato, se convierte en rojo.
6. Ni el verde se guarda sin que la persona confirme.

## Tipos de pauta

| Tipo | De dónde sale la cantidad | Qué impide |
|---|---|---|
| Fija | Receta | Doble toma, muy pronto, muy tarde |
| Variable | Calendario copiado de la hoja, día a día | Marcar como tomado un día sin cantidad |
| Si hace falta | Receta, con espera mínima y máximo en 24 horas | Tomarla antes de tiempo sin avisar |

- **La app nunca calcula ni prolonga una cantidad variable.** Si se acaba el calendario, dice "No sé cuánto te toca" y no ofrece "Tomada". Avisa 2 días antes.
- "No toca" (0) y "sin anotar" (vacío) son cosas distintas. Un hueco entre dos días anotados no se puede guardar.
- Junto a la cantidad se muestran los mg que suma, para detectar que la hoja habla de otra caja (1 mg y 4 mg).
- Lo ya tomado guarda su cantidad: cambiar el calendario no reescribe el pasado.
- "Si hace falta" cuenta **cualquier toma con el mismo principio activo**, también de otra marca o con horario, y al revés. Son 24 horas seguidas, no "por día".
- Los límites se copian de la receta y son obligatorios: no hay valores por defecto.
- Si la persona ya tomó de más, se puede anotar: ocultarlo sería peor. Entonces se muestra Toxicología (91 562 04 20) y el 112, y el familiar lo vería.
- Al quitar una medicina, sus tomas de las últimas 24 horas siguen contando.

## Lo que enseñaron las fichas reales de CIMA

- `principiosActivos.cantidad` puede ser el peso de la sal: 573,96 mg en una caja de 500 mg. **No se usa como dosis**; se lee del nombre.
- El principio activo se toma de `vtm`, sin la sal, para que las repetidas se detecten entre marcas.
- Con varios principios activos o dosis combinada, el máximo es ámbar.
- Un código inexistente devuelve 204 sin contenido, no 404.
- Las alergias a penicilinas y antiinflamatorios se deducen del código ATC (J01C y M01A).

## Agenda

```
 pauta ──► tomas del día (calculadas, no guardadas) ──► próxima toma ──► aviso
                         ▲                                                 │
                 registros por id ◄── Tomada / Posponer / No tomada ◄──────┘
```

- El identificador es `pauta|fecha|hora`, así que una toma no puede registrarse dos veces.
- Se mira también el día anterior: la toma de las 23:30 sigue pendiente a las 00:05.
- Si cambias un horario y hoy ya hay algo anotado, el nuevo **empieza mañana** para evitar una dosis doble.
- Posponer: 15 minutos cada vez, 60 como máximo y nunca más allá de la siguiente toma.
- Los límites de `LIMITES` son organizativos. Debe validarlos un farmacéutico.

## Prospecto oficial (hecho)

```
 ficha ─► servidor ─► CIMA docSegmentado ─► texto literal por partes ─► copia cifrada en el aparato
                                                    │
              preguntas ◄── fragmentos literales ◄──┘
```

- **No se resume ni se reescribe.** Una prueba compara el resultado letra por letra con el HTML de CIMA en cuatro prospectos reales.
- Las tablas y los dibujos no se convierten: se señala que están ahí y se enlaza el original. Una tabla de dosis en texto corrido separa la cifra de su indicación.
- Los superíndices se conservan (10⁶, m²) y la cifra no se separa de su unidad.
- Al preguntar, un punto de una lista se muestra siempre con su encabezado: "si está embarazada" sin "No tome este medicamento" diría otra cosa.
- "No lo encuentro" va siempre con "eso no significa que no haya problema".
- Se renueva cada 7 días al abrir la ficha. Si hay versión nueva, avisa durante 30 días. Si no hay red, queda la copia guardada.
- El mismo paso actualiza si la medicina está suspendida o revocada.

## Resumen del prospecto con LLM (siguiente fase)

```
 prospecto oficial por secciones ─► LLM con salida estructurada ─► validar esquema
     ─► descartar cada bloque cuya cita no aparezca literal en su sección ─► revisión clínica ─► publicar
```

El LLM nunca identifica el medicamento, nunca escribe dosis de la persona y nunca responde en directo. Los resúmenes se generan una vez por versión del prospecto (`huella` SHA-256), los revisa un profesional y se sirven ya aprobados. La cita literal evita fuentes inventadas, pero no prueba que el resumen sea fiel: por eso la revisión humana es obligatoria.

## Sin conexión

Todo lo guardado (medicinas, resumen, agenda, hoja médica) está en el aparato. Solo necesita red consultar un código nuevo o renovar un prospecto. Si falla, lo dice; no aproxima.

## Privacidad

- Datos cifrados con AES-GCM; la clave no se puede exportar. En nativo irá al Keychain/Keystore.
- Al servidor solo llega el código nacional o el número de registro. Las preguntas se resuelven en el aparato. Las fotos no salen del aparato y se guardan sin metadatos.
- El modo familia necesitará cifrado de extremo a extremo, enlace revocable con caducidad y registro de accesos.
- La notificación del sistema no nombra la medicina.

## Encaje legal

Son datos de salud (artículo 9 del RGPD): hace falta consentimiento explícito y una evaluación de impacto. Además, detectar interacciones o duplicidades para una persona concreta **puede convertir la app en producto sanitario** (Reglamento UE 2017/745, regla 11). Hay que consultarlo con un especialista regulatorio antes de publicar, porque cambia plazos y coste.

## Orden de trabajo

1. Probar con 5 a 8 personas mayores este prototipo, antes de añadir nada.
2. Leer la hoja de control con la cámara, con la misma revisión día a día.
3. Empaquetar con Capacitor: alarmas nativas, ML Kit para código y OCR.
4. Calibrar umbrales con fotos reales.
5. Resúmenes de prospecto revisados.
6. Modo familia con servidor cifrado.
