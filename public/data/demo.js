// CATÁLOGO DE DEMOSTRACIÓN. Las marcas ("Demo...") y los códigos nacionales son FICTICIOS.
// Los principios activos existen; los textos son divulgativos y están SIN revisión clínica.
import { digitoControl } from '../core/codigos.js';

const info = {
  paracetamol: { para: 'Para el dolor leve o moderado y para bajar la fiebre.', como: 'Puede tomarse con o sin comida. Respeta siempre las horas entre tomas que te indicaron.', cuidado: 'Muchos antigripales también llevan paracetamol. Tomar de más puede dañar el hígado.', consultar: 'Si tienes problemas de hígado, bebes alcohol a diario o el dolor no mejora.', comida: 'Se puede tomar con o sin comida.' },
  ibuprofeno: { para: 'Para el dolor, la inflamación y la fiebre.', como: 'Mejor con comida o con leche, para cuidar el estómago.', cuidado: 'Puede dañar el estómago y los riñones. Ojo si tomas anticoagulantes o pastillas para la tensión.', consultar: 'Antes de tomarlo si has tenido úlcera, o problemas de riñón o de corazón. Si las heces son negras, busca atención urgente.', familias: ['antiinflamatorios'], comida: 'Mejor con comida.' },
  omeprazol: { para: 'Para reducir el ácido del estómago.', como: 'Se suele tomar por la mañana, antes de desayunar, con un poco de agua.', cuidado: 'La cápsula no se mastica ni se machaca.', consultar: 'Si llevas mucho tiempo tomándolo o tienes dolor al tragar.', comida: 'Se suele tomar antes de comer.', ayunas: true, partir: 'No la mastiques ni la machaques.' },
  acenocumarol: { para: 'Para evitar que se formen coágulos en la sangre.', como: 'Se toma una vez al día, a la misma hora. La cantidad puede cambiar cada día: sigue tu hoja de control.', cuidado: 'Puede causar sangrados. Muchas medicinas y algunos alimentos cambian su efecto.', consultar: 'Si sangras, te das un golpe fuerte en la cabeza o las heces son negras, busca atención urgente.', partir: 'Sigue tu hoja de control. Si te toca media pastilla, pregunta en la farmacia cómo partirla.' },
  enalapril: { para: 'Para bajar la tensión y ayudar al corazón.', como: 'A la misma hora cada día. Con o sin comida.', cuidado: 'Puede marearte al levantarte. Levántate despacio.', consultar: 'Si tienes tos seca que no se va. Si se te hincha la cara o la lengua, llama al 112.', comida: 'Se puede tomar con o sin comida.' },
  metformina: { para: 'Para controlar el azúcar en la sangre.', como: 'Con la comida o justo después, para que no siente mal al estómago.', cuidado: 'Puede dar diarrea o malestar al empezar.', consultar: 'Si vomitas, no puedes beber o te van a hacer una prueba con contraste.', comida: 'Con la comida o justo después.' },
  lorazepam: { para: 'Para la ansiedad y, a veces, para dormir.', como: 'Solo como te lo indicó tu médico y durante el tiempo que te dijo.', cuidado: 'Da sueño y aumenta el riesgo de caídas. No bebas alcohol. No conduzcas si te adormila.', consultar: 'No lo dejes de golpe. Habla antes con tu médico.', sueno: true },
  simvastatina: { para: 'Para bajar el colesterol.', como: 'Se suele tomar por la noche.', cuidado: 'Evita el zumo de pomelo. Algunos antibióticos no se pueden mezclar con ella.', consultar: 'Si tienes dolor o debilidad en los músculos sin motivo.', comida: 'Se puede tomar con o sin comida.' },
  levotiroxina: { para: 'Para cuando el tiroides no produce suficiente hormona.', como: 'Por la mañana, en ayunas y con agua, al menos media hora antes de desayunar.', cuidado: 'La dosis va en microgramos y hay cajas muy parecidas. Comprueba el número.', consultar: 'Si notas palpitaciones, temblor o nervios.', comida: 'En ayunas, al menos media hora antes de desayunar.', ayunas: true },
  doxiciclina: { para: 'Antibiótico para algunas infecciones.', como: 'Con un vaso grande de agua y sin tumbarte después.', cuidado: 'La piel se quema antes con el sol. Protégete.', consultar: 'Si te duele al tragar o te sale una erupción.', sol: true, comida: 'Pregunta en la farmacia: la leche puede reducir su efecto.' },
  amoxicilina: { para: 'Antibiótico para algunas infecciones.', como: 'A las horas indicadas y hasta terminar los días que te dijeron.', cuidado: 'No la tomes si eres alérgico a la penicilina.', consultar: 'Si te sale una erupción. Si te cuesta respirar, llama al 112.', familias: ['penicilinas'], comida: 'Se puede tomar con o sin comida.' },
  'insulina glargina': { para: 'Para controlar el azúcar en la sangre.', como: 'Se inyecta bajo la piel, a la misma hora cada día.', cuidado: 'Puede bajar demasiado el azúcar: sudor, temblor o confusión.', consultar: 'Si tienes bajadas de azúcar. Si la persona no responde, llama al 112.', nevera: 'Sin abrir, en la nevera y sin congelar. Una vez empezada, mira en el prospecto cómo guardarla.' },
};

const mg = n => ({ cantidad: n * 1000, base: 'mcg' });
const filas = [
  ['000101', 'Demofeb 650 mg', 'paracetamol', '650 mg', mg(650), 'comprimidos', 40],
  ['000102', 'Demofeb 1 g', 'paracetamol', '1 g', mg(1000), 'comprimidos', 40],
  ['000103', 'Paracetamol Ejemplo 1 g', 'paracetamol', '1 g', mg(1000), 'comprimidos', 20, true],
  ['000104', 'Demofen 400 mg', 'ibuprofeno', '400 mg', mg(400), 'comprimidos', 30],
  ['000105', 'Demofen 600 mg', 'ibuprofeno', '600 mg', mg(600), 'comprimidos', 40],
  ['000106', 'Demogast 20 mg', 'omeprazol', '20 mg', mg(20), 'cápsulas', 28],
  ['000107', 'Democoag 1 mg', 'acenocumarol', '1 mg', mg(1), 'comprimidos', 60],
  ['000108', 'Democoag 4 mg', 'acenocumarol', '4 mg', mg(4), 'comprimidos', 20],
  ['000109', 'Demoten 5 mg', 'enalapril', '5 mg', mg(5), 'comprimidos', 60],
  ['000110', 'Demoten 20 mg', 'enalapril', '20 mg', mg(20), 'comprimidos', 28],
  ['000111', 'Demoglu 850 mg', 'metformina', '850 mg', mg(850), 'comprimidos', 50],
  ['000112', 'Demosuen 1 mg', 'lorazepam', '1 mg', mg(1), 'comprimidos', 25],
  ['000113', 'Democol 20 mg', 'simvastatina', '20 mg', mg(20), 'comprimidos', 28],
  ['000114', 'Demotir 50 microgramos', 'levotiroxina', '50 microgramos', mg(0.05), 'comprimidos', 100],
  ['000115', 'Demotir 75 microgramos', 'levotiroxina', '75 microgramos', mg(0.075), 'comprimidos', 100],
  ['000116', 'Demodox 100 mg', 'doxiciclina', '100 mg', mg(100), 'cápsulas', 14],
  ['000117', 'Demoxil 500 mg', 'amoxicilina', '500 mg', mg(500), 'cápsulas', 20],
  ['000118', 'Demolin 100 U/ml', 'insulina glargina', '100 U/ml', { cantidad: 100, base: 'U/ml' }, 'pluma', null],
];
export const CATALOGO = filas.map(([cn, nombre, pa, dosisTexto, dosis, forma, envase, generico = false]) => ({
  id: 'demo-' + cn, cn, nombre, principios: [pa], dosisTexto, dosis, forma, envase, generico,
  familias: info[pa].familias ?? [], info: info[pa], fuente: { tipo: 'demo', consultado: '2026-12-24' },
}));

export const INTERACCIONES = [
  { a: 'acenocumarol', b: 'ibuprofeno', grave: true, texto: 'Juntos pueden aumentar el riesgo de sangrado.' },
  { a: 'enalapril', b: 'ibuprofeno', texto: 'Juntos pueden subir la tensión y afectar a los riñones.' },
  { a: 'acenocumarol', b: 'doxiciclina', grave: true, texto: 'El antibiótico puede aumentar el efecto del anticoagulante.' },
  { a: 'acenocumarol', b: 'amoxicilina', texto: 'El antibiótico puede cambiar el efecto del anticoagulante.' },
  { a: 'levotiroxina', b: 'omeprazol', texto: 'El protector de estómago puede hacer que la levotiroxina se absorba peor.' },
];

const ean = cn => { const c = '847000' + cn; return c + digitoControl(c); };
const dm = (cn, cad, lote) => `010${ean(cn)}17${cad}10${lote}\x1d21DEMO123`;
/** Situaciones de escaneo para probar sin cámara. Son las mismas que usan los tests. */
export const CASOS = [
  { id: 'clara', titulo: 'Caja bien enfocada', caja: 'Demofeb 1 g', pa: 'paracetamol', entrada: { codigo: { formato: 'data_matrix', valor: dm('000102', '280600', 'L42') }, ocr: { texto: 'DEMOFEB 1 g comprimidos Paracetamol 40 comprimidos', confianza: 0.97 }, calidad: {} } },
  { id: 'blister', titulo: 'Blíster sin código', caja: 'Democoag', pa: 'acenocumarol', entrada: { ocr: { texto: 'DEMOCOAG acenocumarol comprim', confianza: 0.88 }, calidad: {} } },
  { id: 'luz', titulo: 'Habitación con poca luz', caja: 'Demotir', pa: 'levotiroxina', entrada: { codigo: { formato: 'ean_13', valor: ean('000114') }, ocr: { texto: 'DEMOT1R levotiroxina', confianza: 0.61 }, calidad: { oscura: true } } },
  { id: 'cruzada', titulo: 'Pastillas en otra caja', caja: 'Demofen 600 mg', pa: 'ibuprofeno', entrada: { codigo: { formato: 'ean_13', valor: ean('000102') }, ocr: { texto: 'DEMOFEN 600 mg ibuprofeno', confianza: 0.95 }, calidad: {} } },
  { id: 'rota', titulo: 'Caja rota y borrosa', caja: 'Demofe…', pa: '', entrada: { codigo: { formato: 'ean_13', valor: '8470000001' }, ocr: { texto: 'DEMOFE  0 mg', confianza: 0.42 }, calidad: { borrosa: true } } },
  { id: 'caducada', titulo: 'Caja caducada', caja: 'Demofen 400 mg', pa: 'ibuprofeno', entrada: { codigo: { formato: 'data_matrix', valor: dm('000104', '250331', 'A7') }, ocr: { texto: 'DEMOFEN 400 mg ibuprofeno 30 comprimidos', confianza: 0.96 }, calidad: {} } },
];
