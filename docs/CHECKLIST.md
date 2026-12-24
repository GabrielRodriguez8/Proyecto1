# Checklist antes de publicar

Marcado: comprobado de forma automática en este prototipo. Sin marcar: pendiente.

## Lectura y seguridad

- [x] Misma marca con distinta concentración: nunca verde si caja y código no coinciden
- [x] Barrido de los 18 × 18 cruces de código y texto del catálogo de ejemplo
- [x] mg frente a microgramos
- [x] Envase dañado, poca luz, reflejo y desenfoque: nunca verde (con señales simuladas)
- [x] Voz mal transcrita: sugiere y no elige
- [x] Doble toque, toma ya anotada, muy pronto, muy tarde y tope al posponer
- [ ] Al menos 500 fotos reales de cajas y blísteres. Criterio de salida: **cero verdes equivocados**
- [ ] Grabaciones de personas mayores con televisión de fondo
- [ ] Umbrales de luz, nitidez y OCR calibrados con esas fotos
- [x] CIMA real: código inexistente, varios principios activos y dosis combinada (`test/fixtures/`, 7 fichas)
- [x] CIMA real: medicina suspendida (ranitidina), con aviso y confirmación
- [x] Prospecto: texto idéntico al original en 4 medicinas
- [ ] La misma comparación en al menos 200 prospectos
- [ ] Preguntas frecuentes sobre 50 medicinas, revisadas por un farmacéutico: que no falte el fragmento importante
- [ ] Aviso de medicinas no comercializadas o con problemas de suministro

## Validación clínica

- [ ] Un farmacéutico revisa cada resumen, con nombre, fecha y versión del prospecto
- [ ] Interacciones y duplicidades desde una base clínica mantenida, no la lista de ejemplo
- [ ] Alergias cruzadas (la lista de familias actual es mínima)
- [ ] Límites de posponer y de "muy tarde", por medicamento cuando haga falta
- [x] Pauta variable: día sin cantidad, día de descanso, huecos y fin del calendario
- [x] "Si hace falta": espera mínima, máximo en 24 horas y misma sustancia en otra caja
- [ ] Un servicio de hematología revisa la pantalla de cantidades con hojas reales
- [ ] Anticoagulante que combina cajas de 1 mg y 4 mg el mismo día (**ahora no se admite**)
- [ ] Varias tomas al día con cantidad distinta, como algunas insulinas (**ahora no se admite**)
- [ ] Máximo en mg al día, no solo en número de tomas
- [ ] Confirmar el teléfono de Toxicología y adaptarlo si se usa fuera de España
- [ ] Procedimiento para retirar un texto erróneo y avisar a quien lo vio

## Accesibilidad

- [x] Sin fallos de axe-core (WCAG A, AA y AAA automáticas), en claro y oscuro
- [x] Botones y campos de 64 px o más; sin desplazamiento lateral a 360 px con letra extra grande
- [ ] TalkBack y VoiceOver en móviles reales, y control por botón
- [ ] Prueba con 8 personas mayores de 70, al menos 2 con baja visión y 2 con temblor
- [ ] Criterio: anotar una toma sin ayuda, y **nadie** acepta una caja equivocada
- [ ] Lectura fácil revisada por personas usuarias

Las pruebas automáticas detectan solo una parte de los problemas: no bastan para declarar conformidad AAA.

## Avisos

- [ ] Suenan con la app cerrada, sin batería sobrante, en silencio y tras reiniciar, en 5 modelos de Android y 2 de iPhone
- [ ] Cambio de hora y viaje a otra zona horaria

## Privacidad y legal

- [x] Datos cifrados en el aparato y borrado completo desde Ajustes
- [ ] Evaluación de impacto (RGPD) y texto de consentimiento
- [ ] Dictamen sobre si es producto sanitario (Reglamento UE 2017/745)
- [ ] Condiciones de uso de los datos de CIMA
- [ ] Auditoría de seguridad externa antes de activar el modo familia
