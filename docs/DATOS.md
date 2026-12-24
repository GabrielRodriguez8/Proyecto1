# Datos y contrato JSON

Las formas del lector y de la explicación están en `public/core/contrato.js`, que es la fuente de verdad y las valida al ejecutarse.

## Modelos

```ts
type Medicamento = {
  id: string; cn: string | null;          // código nacional, 6 cifras
  nombre: string;                          // comercial, tal como está en la caja
  principios: string[];                    // con esto se detectan repetidas
  dosisTexto: string;
  dosis: { cantidad: number; base: 'mcg' | '%' | 'U/ml' | 'mg/ml' } | null;
  forma: string; envase: number | null; generico: boolean;
  familias: string[];                      // p. ej. "penicilinas", para alergias
  info: Resumen | null;                    // null = sin texto revisado
  fuente: { tipo: 'demo' | 'cima'; consultado: string; nregistro?: string;
            prospecto?: string; fechaProspecto?: number | null };
};
type Prospecto = { nregistro: string; estado: 'autorizada' | 'suspendida' | 'revocada';
  fecha: number | null; consultado: string;
  secciones: { seccion: string; titulo: string;
    bloques: ({ t: 'h' | 'p' | 'li'; x: string; n?: number } | { t: 'tabla' | 'imagen' })[] }[] };
type Envase = { id: string; med: Medicamento; prospecto?: Prospecto; cambiado?: string; foto: string | null;
  unidades: number | null; caducidad: string | null; lote: string | null };
type Pauta = { id: string; itemId: string;
  tipo?: 'fija' | 'variable' | 'sihacefalta';     // sin tipo = fija
  horas: string[]; dias: number[];                // 0 = domingo
  cantidad: number | null;                         // null si es variable
  calendario?: Record<string, number>;             // variable: 'AAAA-MM-DD' -> cantidad; 0 = no toca
  control?: string | null;                         // variable: próximo control
  minHoras?: number; max24?: number; motivo?: string; // si hace falta
  critica: boolean; activa: boolean;
  desde: string; hasta: string | null; creada?: string };
// Clave: `${pautaId}|${fecha}|${hora}`
type Toma = { estado: 'tomada'; cuando: string; cantidad: number; descontado?: number }
          | { estado: 'no_tomada'; motivo: string; cuando: string }
          | { pospuestaA: string };
type Ocasional = { id: string; pautaId: string | null; nombre: string; principios: string[];
  cantidad: number | null; cuando: string; descontado?: number; exceso?: true }; // se guardan 90 días
type Alerta = { tipo: 'critica_sin_confirmar' | 'envase_bajo' | 'exceso'; itemId: string }; // calculada, no se guarda
type Perfil = { nombre: string; alergias: string[] }; // principios activos o familias
type Familia = { consentimiento: boolean; desde: string | null; contacto: string;
  critica: boolean; minutos: number; envase: boolean };
```

## Respuesta del lector

```json
{
  "version": "1.0",
  "nivel": "ambar",
  "motivos": ["sin_codigo", "falta_dosis"],
  "extraccion": {
    "codigoNacional": null,
    "gtin": null,
    "caducidad": null,
    "lote": null,
    "textoLeido": "DEMOCOAG acenocumarol comprim",
    "confianzaOcr": 0.88
  },
  "medicamentoId": null,
  "candidatos": ["demo-000107", "demo-000108"],
  "requiereConfirmacion": true
}
```

| Nivel | `medicamentoId` | `candidatos` |
|---|---|---|
| verde | obligatorio | el mismo |
| ámbar | siempre `null` | uno o más |
| rojo | siempre `null` | siempre vacío |

No se admiten campos de más.

## Explicación (salida del LLM)

```json
{
  "version": "1.0",
  "medicamentoId": "cima-000000",
  "documento": {
    "tipo": "prospecto",
    "url": "https://cima.aemps.es/…",
    "fechaDocumento": "2026-01-01",
    "consultado": "2026-12-24",
    "huella": "sha256 en 64 cifras hexadecimales"
  },
  "bloques": [
    {
      "tipo": "cuidado_con",
      "texto": "Máximo 280 caracteres, en lenguaje sencillo.",
      "seccion": "2",
      "cita": "Fragmento literal del documento oficial"
    }
  ]
}
```

`filtrarExplicacion` descarta los bloques cuya cita no esté literalmente en la sección indicada.
