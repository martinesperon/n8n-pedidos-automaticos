// Manda pedidos de ejemplo realistas por el formulario, como si fueran clientes.
// Sirve para llenar la planilla antes de grabar el video.
//
// Uso (desde la raíz del proyecto):
//   node scripts/pedidos-de-ejemplo.mjs es        → 3 pedidos en español
//   node scripts/pedidos-de-ejemplo.mjs en 4      → 4 pedidos en inglés
//
// - Si el workflow no está activo, lo activa (el formulario solo funciona activo)
// - Los mails van a tu DEMO_EMAIL con +nombre (ej: tumail+lucia@gmail.com),
//   así llegan todos a tu bandeja y nunca a un desconocido
// - Al final revisa en n8n que cada pedido se haya procesado bien

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(raiz, '.env'))) process.loadEnvFile(join(raiz, '.env'));

const URL_N8N = (process.env.N8N_URL || 'http://localhost:5678').replace(/\/$/, '');
const API_KEY = process.env.N8N_API_KEY;
const DEMO_EMAIL = process.env.DEMO_EMAIL;

// Los campos van en el mismo orden que el formulario:
// nombre, email (se arma solo), teléfono, producto, cantidad, notas
const EJEMPLOS = {
  es: {
    archivo: 'workflows/es/workflow-pedidos.json',
    clientes: [
      ['Lucía Fernández', 'lucia', '+54 9 11 4567-8901', 'Box de brunch para 2', 1, 'Es para un cumpleaños 🎂 ¿Pueden entregarlo antes de las 10?'],
      ['Martín Gómez', 'martin', '+54 9 351 234-5678', 'Docena de alfajores de maicena', 3, 'Para la oficina'],
      ['Sofía Ramírez', 'sofia', '+54 9 341 876-5432', 'Torta de chocolate (1 kg)', 1, 'Que diga "¡Feliz cumple, Juli!"'],
      ['Diego Torres', 'diego', '+54 9 261 555-0142', 'Cheesecake de frutos rojos', 2, ''],
    ],
  },
  en: {
    archivo: 'workflows/en/order-workflow.json',
    clientes: [
      ['Emily Carter', 'emily', '+1 (212) 555-0147', 'Brunch box for 2', 1, "It's for a birthday 🎂 Could you deliver before 10am?"],
      ['James Miller', 'james', '+1 (415) 555-0193', 'Dozen cookies', 3, 'For the office'],
      ['Olivia Brown', 'olivia', '+1 (312) 555-0128', 'Chocolate cake (2 lb)', 1, 'Please write "Happy birthday, Sam!"'],
      ['Michael Davis', 'michael', '+1 (617) 555-0175', 'Berry cheesecake', 2, ''],
    ],
  },
};

const salir = (msg) => { console.error('✖ ' + msg); process.exit(1); };
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

const [lang = 'es', cantidadArg = '3'] = process.argv.slice(2);
const ejemplo = EJEMPLOS[lang] || salir(`Idioma desconocido: "${lang}". Usá "es" o "en".`);
const cantidad = Math.min(Math.max(parseInt(cantidadArg, 10) || 3, 1), ejemplo.clientes.length);
if (!API_KEY) salir('Falta N8N_API_KEY en .env');
if (!DEMO_EMAIL || !DEMO_EMAIL.includes('@')) salir('Falta DEMO_EMAIL en .env (tu mail de pruebas).');

async function api(metodo, ruta) {
  const res = await fetch(URL_N8N + '/api/v1' + ruta, { method: metodo, headers: { 'X-N8N-API-KEY': API_KEY } })
    .catch(() => salir(`No se pudo conectar con ${URL_N8N}. ¿Está abierto Docker Desktop?`));
  const texto = await res.text();
  if (!res.ok) salir(`${metodo} ${ruta} → ${res.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : {};
}

// 1) Buscar el workflow en n8n por su nombre
const local = JSON.parse(readFileSync(join(raiz, ejemplo.archivo), 'utf8'));
const { data } = await api('GET', '/workflows?limit=250');
const wf = data.find((w) => w.name === local.name)
  || salir(`No encontré "${local.name}" en n8n. Subilo con: node scripts/subir.mjs ${ejemplo.archivo}`);
const form = wf.nodes.find((n) => n.type === 'n8n-nodes-base.formTrigger');
const productosValidos = form.parameters.formFields.values.find((v) => v.fieldType === 'dropdown')
  .fieldOptions.values.map((o) => o.option);

const urlForm = `${URL_N8N}/form/${form.webhookId}`;
const NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

// 2) Activarlo si hace falta (n8n tarda unos segundos en habilitar el formulario)
if (!wf.active) {
  await api('POST', `/workflows/${wf.id}/activate`);
  console.log(`• Activé "${wf.name}" para que el formulario funcione.`);
  for (let i = 0; i < 15; i++) {
    const r = await fetch(urlForm, { headers: { 'User-Agent': NAVEGADOR } }).catch(() => null);
    if (r && r.status !== 404) break;
    await esperar(1000);
  }
  await esperar(3000);
}

// 3) Mandar los pedidos por el formulario
const [usuario, dominio] = DEMO_EMAIL.split('@');
const inicio = new Date();
console.log(`Formulario: ${urlForm}\n`);

for (const [nombre, alias, telefono, producto, cant, notas] of ejemplo.clientes.slice(0, cantidad)) {
  if (!productosValidos.includes(producto)) salir(`"${producto}" no está en el formulario. Opciones: ${productosValidos.join(', ')}`);
  const valores = [nombre, `${usuario}+${alias}@${dominio}`, telefono, producto, String(cant), notas];
  const cuerpo = new FormData();
  valores.forEach((v, i) => cuerpo.append(`field-${i}`, v));
  const res = await fetch(urlForm, {
    method: 'POST',
    body: cuerpo,
    // El formulario ignora bots; nos presentamos como un navegador común
    headers: { 'User-Agent': NAVEGADOR },
  });
  if (!res.ok) salir(`El formulario respondió ${res.status}: ${(await res.text()).slice(0, 300)}`);
  console.log(`✔ ${nombre}: ${cant} × ${producto}`);
  await esperar(4000); // separados, para que lleguen en orden y con horas distintas
}

// 4) Verificar en n8n que se procesaron bien
console.log('\nRevisando las ejecuciones en n8n…');
for (let intento = 0; intento < 10; intento++) {
  const { data: ejecuciones } = await api('GET', `/executions?workflowId=${wf.id}&limit=${cantidad + 5}`);
  const nuevas = ejecuciones.filter((e) => new Date(e.startedAt) >= new Date(inicio.getTime() - 1000));
  const terminadas = nuevas.filter((e) => e.stoppedAt);
  if (terminadas.length >= cantidad) {
    const conError = terminadas.filter((e) => e.status !== 'success');
    const resumen = cantidad === 1 ? 'El pedido se procesó bien' : `Los ${cantidad} pedidos se procesaron bien`;
    if (conError.length === 0) console.log(`✔ ${resumen}: revisá la planilla, el mail y Telegram.`);
    else console.log(`⚠ ${conError.length} ejecuciones con error. Miralas en ${URL_N8N}/workflow/${wf.id}/executions`);
    process.exit(conError.length ? 1 : 0);
  }
  await esperar(2000);
}
console.log(`⚠ No pude confirmar todas las ejecuciones. Revisalas en ${URL_N8N}/workflow/${wf.id}/executions`);
