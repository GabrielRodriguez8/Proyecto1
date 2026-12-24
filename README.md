# Proyecto1: Mis medicinas

Aplicación para leer cajas de medicamentos, entender qué son y no olvidar las tomas. Pensada para personas mayores, sus familias y cuidadores.

> **Es un prototipo. No la uses para medicarte.** El catálogo es ficticio y los textos no tienen revisión clínica.

## Ponerla en marcha

Hace falta Node 20 o superior. No hay dependencias que instalar.

```bash
npm start
```

Abre http://localhost:8080. Para pasar las pruebas:

```bash
npm test
```

En un móvil la cámara exige HTTPS: despliega `server.mjs` detrás de un proxy con certificado.

## Qué funciona y qué no

| Parte | Estado |
|---|---|
| Agenda, posponer con límite, deshacer, doble toma bloqueada | Funciona |
| Semáforo de lectura, códigos EAN-13 y DataMatrix, dosis | Funciona, con pruebas |
| Cantidad distinta cada día (hoja de anticoagulante) | Funciona. Sin dato para un día, no supone nada |
| Tomas "si hace falta" | Funciona: tiempo mínimo, máximo en 24 horas y misma sustancia en otras cajas |
| Botiquín: repetidas, alergias, caducidad, envase | Funciona |
| Interacciones | Funciona, con una lista de ejemplo de 5 parejas |
| Datos cifrados en el aparato y uso sin conexión | Funciona |
| Leer en voz alta y dictado | Depende del navegador |
| Cámara, linterna y código de barras | Escrito para navegadores con `BarcodeDetector`; **sin probar en un móvil real** |
| Consulta a CIMA por código nacional | Funciona. Probada con el servicio real el 24-12-2026 |
| Prospecto oficial | Funciona: texto literal por partes, voz, sin conexión y preguntas respondidas con citas. Tablas y dibujos solo en el original |
| Medicinas suspendidas o revocadas | Avisa, según CIMA |
| OCR del texto de la caja | **Simulado**. Se conecta en `lectorTexto` (`public/app.js`) |
| Resumen del prospecto con LLM | **No conectado**. En su lugar se muestra el prospecto literal. Existen el contrato y el filtro de citas |
| Avisos con la app cerrada | **No**. Requiere la app nativa |
| Envío a la familia | **No**. Solo se ve cómo quedaría |

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md)
- [Diseño de pantallas](docs/UX.md)
- [Datos y contrato JSON](docs/DATOS.md)
- [Checklist antes de publicar](docs/CHECKLIST.md)

## Código

- `public/core/`: reglas puras, sin pantalla ni red. Es lo que hay que revisar con más cuidado.
- `public/app.js`: pantallas y acciones. `public/store.js`: almacén cifrado.
- `public/data/demo.js`: catálogo ficticio y casos de escaneo. `muestra.js`: ficha y prospecto reales de Eutirox, copiados de CIMA el 24-12-2026.
- `server.mjs`: sirve la app y consulta CIMA. Solo recibe el código nacional o el número de registro.
- `public/fonts/`: Atkinson Hyperlegible, con su licencia.
