// Sube workflows (archivos JSON) a n8n usando su API.
//
// Uso (desde la raíz del proyecto):
//   node scripts/subir.mjs carpeta/workflow.json [otro.json ...]
//   node scripts/subir.mjs --actualizar carpeta/workflow.json
//
// - Lee N8N_URL, N8N_API_KEY y TELEGRAM_CHAT_ID del archivo .env
// - Reemplaza el texto PEGÁ_ACÁ_TU_CHAT_ID por tu chat ID
// - Si existe el workflow "Alertas de error (Telegram)", lo configura
//   como Error workflow de todo lo que se sube
// - Si ya existe un workflow con el mismo nombre:
//     sin --actualizar → no lo toca
//     con --actualizar → lo reemplaza, conservando las credenciales
//                        que ya tenían asignadas los nodos

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const archivoEnv = join(raiz, '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const URL_N8N = (process.env.N8N_URL || 'http://localhost:5678').replace(/\/$/, '');
const API_KEY = process.env.N8N_API_KEY;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const NOMBRE_ALERTAS = 'Alertas de error (Telegram)';
const MARCADOR_CHAT = 'PEGÁ_ACÁ_TU_CHAT_ID';

// Campos de "settings" que acepta la API pública de n8n
const SETTINGS_PERMITIDOS = [
  'executionOrder', 'timezone', 'errorWorkflow', 'saveManualExecutions',
  'saveExecutionProgress', 'saveDataErrorExecution', 'saveDataSuccessExecution',
  'executionTimeout', 'callerPolicy',
];

const args = process.argv.slice(2);
const actualizar = args.includes('--actualizar');
const archivos = args.filter((a) => !a.startsWith('--'));

if (!API_KEY) salir('Falta N8N_API_KEY en el archivo .env (n8n → Settings → n8n API).');
if (archivos.length === 0) salir('Indicá al menos un archivo JSON. Ej: node scripts/subir.mjs workflows/workflow-pedidos.json');

function salir(msg) {
  console.error('✖ ' + msg);
  process.exit(1);
}

async function api(metodo, ruta, cuerpo) {
  const res = await fetch(URL_N8N + '/api/v1' + ruta, {
    method: metodo,
    headers: { 'X-N8N-API-KEY': API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  }).catch((e) => salir(`No se pudo conectar con ${URL_N8N} (${e.cause?.code || e.message}). ¿Está levantado n8n?`));
  const texto = await res.text();
  if (!res.ok) {
    if (res.status === 401) salir('La API key no es válida (401). Revisá N8N_API_KEY en .env.');
    salir(`${metodo} ${ruta} → ${res.status}: ${texto.slice(0, 500)}`);
  }
  return texto ? JSON.parse(texto) : {};
}

async function listarWorkflows() {
  const todos = [];
  let cursor;
  do {
    const q = '/workflows?limit=250' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : '');
    const r = await api('GET', q);
    todos.push(...r.data);
    cursor = r.nextCursor;
  } while (cursor);
  return todos;
}

function prepararWorkflow(ruta) {
  let texto = readFileSync(resolve(ruta), 'utf8');
  if (texto.includes(MARCADOR_CHAT)) {
    if (!CHAT_ID) console.warn(`  ⚠ ${ruta} tiene ${MARCADOR_CHAT} pero no hay TELEGRAM_CHAT_ID en .env`);
    else texto = texto.split(MARCADOR_CHAT).join(CHAT_ID);
  }
  const wf = JSON.parse(texto);
  const settings = Object.fromEntries(
    Object.entries(wf.settings || {}).filter(([k]) => SETTINGS_PERMITIDOS.includes(k)),
  );
  return { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings };
}

// Copia las credenciales ya asignadas en n8n a los nodos nuevos (mismo nombre y tipo)
function conservarCredenciales(nuevo, existente) {
  const porNombre = new Map(existente.nodes.map((n) => [n.name, n]));
  let copiadas = 0;
  for (const nodo of nuevo.nodes) {
    const viejo = porNombre.get(nodo.name);
    if (viejo && viejo.type === nodo.type && viejo.credentials && !nodo.credentials) {
      nodo.credentials = viejo.credentials;
      copiadas++;
    }
  }
  return copiadas;
}

const existentes = await listarWorkflows();
const porNombre = new Map(existentes.map((w) => [w.name, w]));

// Subir primero el de alertas, así los demás pueden apuntar a él
const ordenados = archivos
  .map((ruta) => ({ ruta, wf: prepararWorkflow(ruta) }))
  .sort((a, b) => (b.wf.name === NOMBRE_ALERTAS) - (a.wf.name === NOMBRE_ALERTAS));

for (const { ruta, wf } of ordenados) {
  const alertas = porNombre.get(NOMBRE_ALERTAS);
  if (alertas && wf.name !== NOMBRE_ALERTAS) wf.settings.errorWorkflow = alertas.id;

  const previo = porNombre.get(wf.name);
  let resultado;
  if (previo && !actualizar) {
    console.log(`• "${wf.name}" ya existe: no lo toco (usá --actualizar para reemplazarlo).`);
    continue;
  } else if (previo) {
    const completo = await api('GET', `/workflows/${previo.id}`);
    const copiadas = conservarCredenciales(wf, completo);
    resultado = await api('PUT', `/workflows/${previo.id}`, wf);
    console.log(`✔ Actualizado "${wf.name}" (${copiadas} credenciales conservadas)`);
  } else {
    resultado = await api('POST', '/workflows', wf);
    console.log(`✔ Creado "${wf.name}"  ← ${ruta}`);
  }
  porNombre.set(resultado.name, resultado);
  if (wf.settings.errorWorkflow) console.log(`  ↳ Error workflow: ${NOMBRE_ALERTAS}`);
  console.log(`  ↳ ${URL_N8N}/workflow/${resultado.id}`);
}
