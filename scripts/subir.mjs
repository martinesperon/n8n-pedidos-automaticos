// Sube workflows (archivos JSON) a n8n usando su API.
//
// Uso (desde la raíz del proyecto):
//   node scripts/subir.mjs workflows/es/*.json
//   node scripts/subir.mjs --actualizar workflows/es/workflow-pedidos.json
//
// - Lee N8N_URL, N8N_API_KEY, TELEGRAM_CHAT_ID y GOOGLE_SHEET_ID del archivo .env
// - Reemplaza el texto PEGÁ_ACÁ_TU_CHAT_ID por tu chat ID
// - Si el nodo de Google Sheets no tiene planilla elegida, usa GOOGLE_SHEET_ID
// - Configura el Error workflow que indica "meta.errorWorkflowName" en el JSON
// - A los nodos sin credencial les asigna la que ya usa otro nodo del mismo
//   tipo en tu n8n (así un workflow nuevo queda conectado sin tocar nada)
// - Si ya existe un workflow con el mismo nombre:
//     sin --actualizar → no lo toca
//     con --actualizar → lo reemplaza, conservando las credenciales y la
//                        planilla/hoja que ya tenía elegidas en n8n

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const archivoEnv = join(raiz, '.env');
if (existsSync(archivoEnv)) process.loadEnvFile(archivoEnv);

const URL_N8N = (process.env.N8N_URL || 'http://localhost:5678').replace(/\/$/, '');
const API_KEY = process.env.N8N_API_KEY;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const SHEET_ID = process.env.GOOGLE_SHEET_ID;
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

function salir(msg) {
  console.error('✖ ' + msg);
  process.exit(1);
}

if (!API_KEY) salir('Falta N8N_API_KEY en el archivo .env (n8n → Settings → n8n API).');
if (archivos.length === 0) salir('Indicá al menos un archivo JSON. Ej: node scripts/subir.mjs workflows/es/workflow-pedidos.json');

async function api(metodo, ruta, cuerpo) {
  const res = await fetch(URL_N8N + '/api/v1' + ruta, {
    method: metodo,
    headers: { 'X-N8N-API-KEY': API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  }).catch((e) => salir(`No se pudo conectar con ${URL_N8N} (${e.cause?.code || e.message}). ¿Está abierto Docker Desktop y levantado n8n?`));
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

function leerWorkflow(ruta) {
  let texto = readFileSync(resolve(ruta), 'utf8');
  if (texto.includes(MARCADOR_CHAT)) {
    if (!CHAT_ID) console.warn(`  ⚠ ${ruta} tiene ${MARCADOR_CHAT} pero no hay TELEGRAM_CHAT_ID en .env`);
    else texto = texto.split(MARCADOR_CHAT).join(CHAT_ID);
  }
  const wf = JSON.parse(texto);
  const settings = Object.fromEntries(
    Object.entries(wf.settings || {}).filter(([k]) => SETTINGS_PERMITIDOS.includes(k)),
  );
  return {
    cuerpo: { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings },
    nombreAlertas: wf.meta?.errorWorkflowName,
    esAlertas: wf.nodes.some((n) => n.type === 'n8n-nodes-base.errorTrigger'),
  };
}

const vacio = (rl) => !rl || rl.value === '' || rl.value == null;

// Al actualizar: conserva credenciales y selecciones (planilla, hoja…) hechas en n8n
function conservarDeLaVersionAnterior(nuevo, anterior) {
  const porNombre = new Map(anterior.nodes.map((n) => [n.name, n]));
  let credenciales = 0;
  for (const nodo of nuevo.nodes) {
    const viejo = porNombre.get(nodo.name);
    if (!viejo || viejo.type !== nodo.type) continue;
    if (viejo.credentials && !nodo.credentials) {
      nodo.credentials = viejo.credentials;
      credenciales++;
    }
    for (const [param, valor] of Object.entries(nodo.parameters || {})) {
      const previo = viejo.parameters?.[param];
      if (valor?.__rl && previo?.__rl && !vacio(previo)) nodo.parameters[param] = previo;
    }
  }
  return credenciales;
}

// A los nodos sin credencial les asigna la de otro nodo del mismo tipo
function asignarCredencialesConocidas(nuevo, existentes) {
  const porTipo = new Map();
  for (const w of existentes) for (const n of w.nodes || []) {
    if (n.credentials && !porTipo.has(n.type)) porTipo.set(n.type, n.credentials);
  }
  let asignadas = 0;
  for (const nodo of nuevo.nodes) {
    if (!nodo.credentials && porTipo.has(nodo.type)) {
      nodo.credentials = porTipo.get(nodo.type);
      asignadas++;
    }
  }
  return asignadas;
}

function completarPlanilla(nuevo) {
  if (!SHEET_ID) return;
  for (const nodo of nuevo.nodes) {
    if (nodo.type === 'n8n-nodes-base.googleSheets' && vacio(nodo.parameters.documentId)) {
      nodo.parameters.documentId = { __rl: true, mode: 'id', value: SHEET_ID };
    }
  }
}

const existentes = await listarWorkflows();
const porNombre = new Map(existentes.map((w) => [w.name, w]));

// Primero los workflows de alertas, así los demás pueden apuntar a ellos
const pendientes = archivos
  .map((ruta) => ({ ruta, ...leerWorkflow(ruta) }))
  .sort((a, b) => b.esAlertas - a.esAlertas);

for (const { ruta, cuerpo, nombreAlertas } of pendientes) {
  if (nombreAlertas) {
    const alertas = porNombre.get(nombreAlertas);
    if (alertas) cuerpo.settings.errorWorkflow = alertas.id;
    else console.warn(`  ⚠ No existe el workflow "${nombreAlertas}": subilo para tener alertas de error.`);
  }

  const previo = porNombre.get(cuerpo.name);
  if (previo && !actualizar) {
    console.log(`• "${cuerpo.name}" ya existe: no lo toco (usá --actualizar para reemplazarlo).`);
    continue;
  }

  const notasDeCambio = [];
  if (previo) {
    const completo = await api('GET', `/workflows/${previo.id}`);
    notasDeCambio.push(`${conservarDeLaVersionAnterior(cuerpo, completo)} credenciales conservadas`);
  }
  const asignadas = asignarCredencialesConocidas(cuerpo, existentes);
  if (asignadas) notasDeCambio.push(`${asignadas} credenciales asignadas automáticamente`);
  completarPlanilla(cuerpo);

  const resultado = previo
    ? await api('PUT', `/workflows/${previo.id}`, cuerpo)
    : await api('POST', '/workflows', cuerpo);
  console.log(`✔ ${previo ? 'Actualizado' : 'Creado'} "${cuerpo.name}"  ← ${ruta}`);
  if (notasDeCambio.length) console.log(`  ↳ ${notasDeCambio.join(', ')}`);
  if (cuerpo.settings.errorWorkflow) console.log(`  ↳ Error workflow: ${nombreAlertas}`);
  const sinCredencial = cuerpo.nodes.filter((n) => /telegram|gmail|googleSheets/i.test(n.type) && !n.credentials);
  if (sinCredencial.length) console.log(`  ⚠ Sin credencial: ${sinCredencial.map((n) => n.name).join(', ')}`);
  console.log(`  ↳ ${URL_N8N}/workflow/${resultado.id}`);

  porNombre.set(resultado.name, resultado);
  existentes.push(resultado);
}
