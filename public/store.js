// Almacén local cifrado: AES-GCM con clave NO exportable guardada en IndexedDB.
// Protege los datos en disco; no sustituye al bloqueo del móvil. En la app nativa, la clave va al Keychain/Keystore.
let db, clave;
const pedir = r => new Promise((ok, mal) => { r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
const tabla = modo => db.transaction('kv', modo).objectStore('kv');
const guardarKv = (k, v) => new Promise((ok, mal) => {
  const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = ok; tx.onerror = tx.onabort = () => mal(tx.error);
});

/** Devuelve {estado} o {estado:null} si es la primera vez. Lanza si hay datos pero no se pueden leer. */
export async function abrir() {
  const r = indexedDB.open('mis-medicinas', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  db = await pedir(r);
  clave = await pedir(tabla('readonly').get('clave'));
  if (!clave) {
    clave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await guardarKv('clave', clave);
  }
  const d = await pedir(tabla('readonly').get('datos'));
  if (!d) return { estado: null };
  return { estado: JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.iv }, clave, d.cifrado))) };
}

let cola = Promise.resolve();
/** Escrituras en orden: la última siempre gana. */
export function guardar(estado) {
  if (!db || !clave) return Promise.reject(new Error('sin almacén'));
  const texto = JSON.stringify(estado);
  return cola = cola.catch(() => {}).then(async () => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    await guardarKv('datos', { iv, cifrado: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, clave, new TextEncoder().encode(texto)) });
  });
}
