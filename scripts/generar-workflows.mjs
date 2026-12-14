// Genera los workflows de n8n en español y en inglés desde una sola fuente.
//
// Uso (desde la raíz del proyecto):
//   node scripts/generar-workflows.mjs
//
// Crea workflows/es/ y workflows/en/ con:
//   - el workflow de pedidos
//   - el workflow de alertas de error
//   - un CSV con los encabezados de la planilla
//
// Para cambiar textos, productos o el diseño del lienzo, editá este archivo
// y volvé a correrlo. No edites los JSON a mano.

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const MARCADOR_CHAT = 'PEGÁ_ACÁ_TU_CHAT_ID';

// IDs estables (no aleatorios): así regenerar no cambia los JSON sin motivo
const uuid = (semilla) => {
  const h = createHash('sha1').update(semilla).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

// ───────────────────────────── Código del nodo "Preparar pedido" ─────────────────────────────

const CODIGO_ES = `// ─────────────────────────────────────────────────────────────
// Lista de precios (ARS). Los nombres tienen que coincidir
// EXACTAMENTE con las opciones del desplegable del formulario.
// ─────────────────────────────────────────────────────────────
const PRECIOS = __PRECIOS__;

const f = $input.first().json;

// 1) Validar producto contra la lista de precios
const producto = f['Producto'];
const precioUnitario = PRECIOS[producto];
if (precioUnitario === undefined) {
  throw new Error('Producto desconocido: "' + producto + '". Revisá que coincida con la lista de precios.');
}

// 2) Validar cantidad (el campo numérico del formulario acepta negativos y decimales)
const cantidad = Number(f['Cantidad']);
if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 50) {
  throw new Error('Cantidad inválida: "' + f['Cantidad'] + '". Tiene que ser un número entero entre 1 y 50.');
}

// 3) Limpiar los datos que escribió el cliente
const texto = (v) => String(v ?? '').trim();
const nombre = texto(f['Nombre y apellido']);
const email = texto(f['Email']).toLowerCase();
const telefono = texto(f['Teléfono']);
const notas = texto(f['Notas']);

// 4) Generar ID de pedido y fecha en hora argentina
const ahora = DateTime.now().setZone('America/Argentina/Buenos_Aires');
const sufijo = Math.random().toString(36).slice(2, 5).toUpperCase();
const id = 'PED-' + ahora.toFormat('yyMMdd-HHmmss') + '-' + sufijo;

// 5) Calcular totales y formatearlos como pesos
const total = precioUnitario * cantidad;
const ars = (n) => new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
}).format(n);

// 6) Escapar lo que escribió el cliente antes de meterlo en un mail HTML,
//    para que nadie pueda inyectar HTML/links en el mail que manda el negocio
const escaparHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

return [{
  json: {
    id,
    fecha: ahora.toFormat('dd/MM/yyyy HH:mm'),
    nombre,
    email,
    telefono,
    producto,
    cantidad,
    precioUnitario,
    total,
    precioUnitarioTexto: ars(precioUnitario),
    totalTexto: ars(total),
    notas,
    estado: 'Nuevo',
    html: {
      nombre: escaparHtml(nombre),
      notas: notas ? escaparHtml(notas) : '—',
    },
  },
}];
`;

const CODIGO_EN = `// ─────────────────────────────────────────────────────────────
// Price list (USD). Names must match the form dropdown
// options EXACTLY.
// ─────────────────────────────────────────────────────────────
const PRICES = __PRECIOS__;

const f = $input.first().json;

// 1) Validate the product against the price list
const product = f['Product'];
const unitPrice = PRICES[product];
if (unitPrice === undefined) {
  throw new Error('Unknown product: "' + product + '". Check that it matches the price list.');
}

// 2) Validate quantity (the form's number field accepts negatives and decimals)
const quantity = Number(f['Quantity']);
if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
  throw new Error('Invalid quantity: "' + f['Quantity'] + '". It must be a whole number between 1 and 50.');
}

// 3) Clean up what the customer typed
const text = (v) => String(v ?? '').trim();
const name = text(f['Full name']);
const email = text(f['Email']).toLowerCase();
const phone = text(f['Phone']);
const notes = text(f['Notes']);

// 4) Generate the order ID and the date in the business time zone
const now = DateTime.now().setZone('America/New_York');
const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
const id = 'ORD-' + now.toFormat('yyMMdd-HHmmss') + '-' + suffix;

// 5) Calculate totals and format them as dollars
const total = unitPrice * quantity;
const usd = (n) => new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD',
}).format(n);

// 6) Escape what the customer typed before putting it in an HTML email,
//    so nobody can inject HTML/links into an email sent by the business
const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

return [{
  json: {
    id,
    date: now.toFormat('MM/dd/yyyy h:mm a'),
    name,
    email,
    phone,
    product,
    quantity,
    unitPrice,
    total,
    unitPriceText: usd(unitPrice),
    totalText: usd(total),
    notes,
    status: 'New',
    html: {
      name: escapeHtml(name),
      notes: notes ? escapeHtml(notes) : '—',
    },
  },
}];
`;

// ───────────────────────────── Textos por idioma ─────────────────────────────

const IDIOMAS = {
  es: {
    archivos: { pedidos: 'workflow-pedidos.json', alertas: 'workflow-alertas-error.json', csv: 'planilla-pedidos.csv' },
    nombreWorkflow: 'Pedidos: Formulario → Planilla → Mail → Telegram',
    nombreAlertas: 'Alertas de error (Telegram)',
    zona: 'America/Argentina/Buenos_Aires',
    negocio: 'Pastelería Demo',
    hojaPorDefecto: 'Pedidos',
    codigo: CODIGO_ES,
    productos: [
      ['Torta de chocolate (1 kg)', 18000],
      ['Docena de alfajores de maicena', 9500],
      ['Box de brunch para 2', 24000],
      ['Cheesecake de frutos rojos', 21000],
    ],
    // clave interna → nombre que devuelve el nodo Code
    k: {
      id: 'id', fecha: 'fecha', nombre: 'nombre', email: 'email', telefono: 'telefono', producto: 'producto',
      cantidad: 'cantidad', precioUnitario: 'precioUnitario', total: 'total', precioUnitarioTexto: 'precioUnitarioTexto',
      totalTexto: 'totalTexto', notas: 'notas', estado: 'estado',
    },
    columnas: [
      ['ID', 'id', 'string'], ['Fecha', 'fecha', 'string'], ['Nombre', 'nombre', 'string'],
      ['Email', 'email', 'string'], ['Teléfono', 'telefono', 'string'], ['Producto', 'producto', 'string'],
      ['Cantidad', 'cantidad', 'number'], ['Precio unitario', 'precioUnitario', 'number'],
      ['Total', 'total', 'number'], ['Notas', 'notas', 'string'], ['Estado', 'estado', 'string'],
    ],
    form: {
      titulo: 'Hacé tu pedido',
      descripcion: 'Completá el formulario y te confirmamos por mail. Coordinamos la entrega por WhatsApp.',
      campos: [
        { label: 'Nombre y apellido', placeholder: 'Ana Pérez' },
        { label: 'Email', placeholder: 'ana@ejemplo.com', tipo: 'email' },
        { label: 'Teléfono', placeholder: '+54 9 11 1234-5678' },
        { label: 'Producto', tipo: 'dropdown' },
        { label: 'Cantidad', placeholder: '1', tipo: 'number' },
        { label: 'Notas', placeholder: 'Dedicatoria, horario de entrega, alergias…', tipo: 'textarea', opcional: true },
      ],
      boton: 'Enviar pedido',
      enviado: '¡Listo! Recibimos tu pedido. Te mandamos la confirmación por mail.',
    },
    nodos: {
      form: 'Formulario de pedido', preparar: 'Preparar pedido', planilla: 'Guardar en planilla',
      mail: 'Mail de confirmación', ok: 'Avisar al dueño', fallo: 'Avisar: falló el mail',
      alertaTrigger: 'Cuando falla un workflow', alertaTelegram: 'Avisar del error',
    },
    mail: {
      asunto: 'Recibimos tu pedido',
      gracias: '¡Gracias por tu pedido,',
      intro: 'Ya lo recibimos y lo estamos preparando. Te escribimos por WhatsApp para coordinar la entrega.',
      nroPedido: 'N° de pedido', producto: 'Producto', precioUnitario: 'Precio unitario', total: 'Total',
      tusNotas: 'Tus notas:', pie: 'Pedido realizado el', pie2: 'Si algo no está bien, respondé este mail.',
    },
    telegram: {
      nuevo: '🛒 Nuevo pedido', total: 'Total',
      fallo: '— el pedido quedó guardado en la planilla, pero NO se pudo mandar el mail de confirmación. Contactá al cliente a mano.',
      motivo: 'Motivo', sinDetalle: 'sin detalle',
    },
    alerta: {
      titulo: '🚨 Falló un workflow', workflow: 'Workflow', paso: 'Paso que falló', error: 'Error', ver: 'Ver la ejecución',
    },
    notas: {
      resumen: ['Resumen', `## 🧁 Pedidos automáticos
El cliente completa el **formulario** → el pedido se **valida** y se **guarda en la planilla** → el cliente recibe un **mail de confirmación** → el dueño recibe un **aviso por Telegram**.

**Si algo falla:** el pedido ya quedó guardado, los pasos se reintentan solos y llega una alerta por Telegram.`],
      paso1: ['Paso 1', '## 1 · Recibir y validar\nFormulario público. Se validan los datos y se calcula el total.'],
      paso2: ['Paso 2', '## 2 · Guardar\nSe guarda primero: el pedido nunca se pierde.'],
      paso3: ['Paso 3', '## 3 · Avisar\nMail al cliente y aviso al dueño. Si el mail falla, el dueño se entera igual.'],
      alertas: ['Nota', '## 🚨 Alertas de error\nSe dispara cuando falla cualquier workflow que lo tenga configurado como *Error workflow* y avisa por Telegram.'],
    },
  },

  en: {
    archivos: { pedidos: 'order-workflow.json', alertas: 'error-alerts-workflow.json', csv: 'orders-sheet.csv' },
    nombreWorkflow: 'Orders: Form → Sheet → Email → Telegram',
    nombreAlertas: 'Error alerts (Telegram)',
    zona: 'America/New_York',
    negocio: 'Demo Bakery',
    hojaPorDefecto: 'Orders',
    codigo: CODIGO_EN,
    productos: [
      ['Chocolate cake (2 lb)', 35],
      ['Dozen cookies', 18],
      ['Brunch box for 2', 45],
      ['Berry cheesecake', 40],
    ],
    k: {
      id: 'id', fecha: 'date', nombre: 'name', email: 'email', telefono: 'phone', producto: 'product',
      cantidad: 'quantity', precioUnitario: 'unitPrice', total: 'total', precioUnitarioTexto: 'unitPriceText',
      totalTexto: 'totalText', notas: 'notes', estado: 'status',
    },
    columnas: [
      ['Order ID', 'id', 'string'], ['Date', 'date', 'string'], ['Name', 'name', 'string'],
      ['Email', 'email', 'string'], ['Phone', 'phone', 'string'], ['Product', 'product', 'string'],
      ['Quantity', 'quantity', 'number'], ['Unit price', 'unitPrice', 'number'],
      ['Total', 'total', 'number'], ['Notes', 'notes', 'string'], ['Status', 'status', 'string'],
    ],
    form: {
      titulo: 'Place your order',
      descripcion: "Fill out the form and we'll email you a confirmation. We'll text you to arrange delivery.",
      campos: [
        { label: 'Full name', placeholder: 'Jane Smith' },
        { label: 'Email', placeholder: 'jane@example.com', tipo: 'email' },
        { label: 'Phone', placeholder: '+1 555 123 4567' },
        { label: 'Product', tipo: 'dropdown' },
        { label: 'Quantity', placeholder: '1', tipo: 'number' },
        { label: 'Notes', placeholder: 'Cake message, delivery time, allergies…', tipo: 'textarea', opcional: true },
      ],
      boton: 'Send order',
      enviado: 'Done! We got your order. Check your inbox for the confirmation.',
    },
    nodos: {
      form: 'Order form', preparar: 'Prepare order', planilla: 'Save to sheet',
      mail: 'Confirmation email', ok: 'Notify owner', fallo: 'Notify: email failed',
      alertaTrigger: 'When a workflow fails', alertaTelegram: 'Send error alert',
    },
    mail: {
      asunto: 'We got your order',
      gracias: 'Thanks for your order,',
      intro: "We got it and we're already preparing it. We'll text you to arrange delivery.",
      nroPedido: 'Order #', producto: 'Product', precioUnitario: 'Unit price', total: 'Total',
      tusNotas: 'Your notes:', pie: 'Ordered on', pie2: "If something's not right, just reply to this email.",
    },
    telegram: {
      nuevo: '🛒 New order', total: 'Total',
      fallo: "— saved to the sheet, but the confirmation email could NOT be sent. Please contact the customer directly.",
      motivo: 'Reason', sinDetalle: 'no details',
    },
    alerta: {
      titulo: '🚨 A workflow failed', workflow: 'Workflow', paso: 'Failed step', error: 'Error', ver: 'Open the execution',
    },
    notas: {
      resumen: ['Overview', `## 🧁 Automated orders
The customer fills out the **form** → the order is **validated** and **saved to the sheet** → the customer gets a **confirmation email** → the owner gets a **Telegram alert**.

**If something fails:** the order is already saved, steps retry automatically and an alert arrives on Telegram.`],
      paso1: ['Step 1', '## 1 · Receive & validate\nPublic form. Data is validated and the total is calculated.'],
      paso2: ['Step 2', '## 2 · Save\nSaved first: an order is never lost.'],
      paso3: ['Step 3', "## 3 · Notify\nEmail to the customer and alert to the owner. If the email fails, the owner still finds out."],
      alertas: ['Note', '## 🚨 Error alerts\nRuns whenever a workflow that uses it as its *Error workflow* fails, and sends an alert on Telegram.'],
    },
  },
};

// ───────────────────────────── Armado de los workflows ─────────────────────────────

function generar(lang, t) {
  const N = t.nodos;
  const k = t.k;
  const P = `$('${N.preparar}').item.json`; // atajo para expresiones
  const id = (nombre) => uuid(`${lang}:${nombre}`);

  // Diseño del lienzo: los nodos van de izquierda a derecha, agrupados en 3 pasos
  const X = { form: 0, preparar: 240, planilla: 560, mail: 880, avisos: 1140 };
  const nota = (clave, [nombre, content], position, width, height, color) => ({
    parameters: { content, height, width, color },
    id: id('nota-' + clave), name: nombre, type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position,
  });

  const notas = [
    nota('resumen', t.notas.resumen, [-80, -600], 1440, 300, 7),
    nota('paso1', t.notas.paso1, [-80, -260], 460, 560, 5),
    nota('paso2', t.notas.paso2, [440, -260], 240, 560, 4),
    nota('paso3', t.notas.paso3, [740, -260], 620, 560, 6),
  ];

  const formulario = {
    parameters: {
      formTitle: t.form.titulo,
      formDescription: t.form.descripcion,
      formFields: {
        values: t.form.campos.map((c) => ({
          fieldLabel: c.label,
          ...(c.tipo ? { fieldType: c.tipo } : {}),
          ...(c.tipo === 'dropdown'
            ? { fieldOptions: { values: t.productos.map(([option]) => ({ option })) } }
            : { placeholder: c.placeholder }),
          ...(c.opcional ? {} : { requiredField: true }),
        })),
      },
      options: {
        buttonLabel: t.form.boton,
        appendAttribution: false,
        ignoreBots: true,
        respondWithOptions: { values: { respondWith: 'text', formSubmittedText: t.form.enviado } },
      },
    },
    id: id('form'), name: N.form, type: 'n8n-nodes-base.formTrigger', typeVersion: 2.2,
    position: [X.form, 0], webhookId: id('webhook'),
  };

  const preparar = {
    parameters: { jsCode: t.codigo.replace('__PRECIOS__', JSON.stringify(Object.fromEntries(t.productos), null, 2)) },
    id: id('preparar'), name: N.preparar, type: 'n8n-nodes-base.code', typeVersion: 2, position: [X.preparar, 0],
  };

  const planilla = {
    parameters: {
      operation: 'append',
      documentId: { __rl: true, value: '', mode: 'list', cachedResultName: '' },
      sheetName: { __rl: true, value: t.hojaPorDefecto, mode: 'name' },
      columns: {
        mappingMode: 'defineBelow',
        value: Object.fromEntries(t.columnas.map(([col, key]) => [col, `={{ $json.${key} }}`])),
        matchingColumns: [],
        schema: t.columnas.map(([col, , type]) => ({
          id: col, displayName: col, required: false, defaultMatch: false,
          display: true, type, canBeUsedToMatch: true, removed: false,
        })),
      },
      // RAW: lo que escribe el cliente se guarda como texto literal.
      // Evita que "+54 9 11..." o "=FORMULA()" se interpreten como fórmulas.
      options: { cellFormat: 'RAW' },
    },
    id: id('planilla'), name: N.planilla, type: 'n8n-nodes-base.googleSheets', typeVersion: 4.5,
    position: [X.planilla, 0], retryOnFail: true, maxTries: 3, waitBetweenTries: 2000,
  };

  const m = t.mail;
  const fila = (label, valor, ultima = false) => {
    const borde = ultima ? '' : ';border-bottom:1px solid #eee';
    return `    <tr><td style="padding:8px 0;color:#666${borde}">${label}</td><td style="padding:8px 0;text-align:right${borde}">${valor}</td></tr>`;
  };
  const mailHtml = `=<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#222;line-height:1.5">
  <h2 style="color:#7a4b2a;margin-bottom:4px">${m.gracias} {{ ${P}.html.${k.nombre} }}!</h2>
  <p style="margin-top:0">${m.intro}</p>
  <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:15px">
${fila(m.nroPedido, `<b>{{ ${P}.${k.id} }}</b>`)}
${fila(m.producto, `{{ ${P}.${k.cantidad} }} × {{ ${P}.${k.producto} }}`)}
${fila(m.precioUnitario, `{{ ${P}.${k.precioUnitarioTexto} }}`)}
    <tr><td style="padding:8px 0"><b>${m.total}</b></td><td style="padding:8px 0;text-align:right;font-size:18px"><b>{{ ${P}.${k.totalTexto} }}</b></td></tr>
  </table>
  <p style="color:#666;font-size:14px"><b>${m.tusNotas}</b> {{ ${P}.html.${k.notas} }}</p>
  <p style="color:#999;font-size:12px;margin-top:32px">${m.pie} {{ ${P}.${k.fecha} }}. ${m.pie2}</p>
</div>`;

  const mail = {
    parameters: {
      sendTo: `={{ ${P}.${k.email} }}`,
      subject: `=${m.asunto} {{ ${P}.${k.id} }}`,
      emailType: 'html',
      message: mailHtml,
      options: { appendAttribution: false, senderName: t.negocio },
    },
    id: id('mail'), name: N.mail, type: 'n8n-nodes-base.gmail', typeVersion: 2.1, position: [X.mail, 0],
    retryOnFail: true, maxTries: 2, waitBetweenTries: 3000, onError: 'continueErrorOutput',
  };

  const tg = t.telegram;
  const resumen = `📦 {{ ${P}.${k.cantidad} }} × {{ ${P}.${k.producto} }}
💰 ${tg.total}: {{ ${P}.${k.totalTexto} }}

👤 {{ ${P}.${k.nombre} }}
📞 {{ ${P}.${k.telefono} }}
✉️ {{ ${P}.${k.email} }}
📝 {{ ${P}.${k.notas} || '—' }}`;

  const telegram = (clave, nombre, text, position) => ({
    parameters: { chatId: MARCADOR_CHAT, text, additionalFields: { appendAttribution: false } },
    id: id(clave), name: nombre, type: 'n8n-nodes-base.telegram', typeVersion: 1.2, position,
    retryOnFail: true, maxTries: 3, waitBetweenTries: 2000,
  });

  const avisoOk = telegram('ok', N.ok, `=${tg.nuevo} {{ ${P}.${k.id} }}\n\n${resumen}`, [X.avisos, -120]);
  const avisoFallo = telegram('fallo', N.fallo,
    `=⚠️ ${tg.nuevo} {{ ${P}.${k.id} }} ${tg.fallo}\n\n${tg.motivo}: {{ ($json.error && ($json.error.message || $json.error)) || '${tg.sinDetalle}' }}\n\n${resumen}`,
    [X.avisos, 120]);

  const conectar = (destino) => ({ node: destino, type: 'main', index: 0 });

  const pedidos = {
    name: t.nombreWorkflow,
    nodes: [...notas, formulario, preparar, planilla, mail, avisoOk, avisoFallo],
    connections: {
      [N.form]: { main: [[conectar(N.preparar)]] },
      [N.preparar]: { main: [[conectar(N.planilla)]] },
      [N.planilla]: { main: [[conectar(N.mail)]] },
      // salida 0 = éxito, salida 1 = error (por onError: continueErrorOutput)
      [N.mail]: { main: [[conectar(N.ok)], [conectar(N.fallo)]] },
    },
    settings: { executionOrder: 'v1', timezone: t.zona, saveManualExecutions: true },
    // Lo usa scripts/subir.mjs para configurar el Error workflow
    meta: { errorWorkflowName: t.nombreAlertas },
    pinData: {},
  };

  const a = t.alerta;
  const alertas = {
    name: t.nombreAlertas,
    nodes: [
      nota('alertas', t.notas.alertas, [-80, -300], 560, 240, 3),
      {
        parameters: {}, id: id('alerta-trigger'), name: N.alertaTrigger,
        type: 'n8n-nodes-base.errorTrigger', typeVersion: 1, position: [0, 0],
      },
      {
        parameters: {
          chatId: MARCADOR_CHAT,
          text: `=${a.titulo}\n\n${a.workflow}: {{ $json.workflow.name }}\n${a.paso}: {{ $json.execution.lastNodeExecuted }}\n${a.error}: {{ $json.execution.error.message }}\n\n${a.ver}: {{ $json.execution.url }}`,
          additionalFields: { appendAttribution: false },
        },
        id: id('alerta-telegram'), name: N.alertaTelegram, type: 'n8n-nodes-base.telegram', typeVersion: 1.2,
        position: [280, 0], retryOnFail: true, maxTries: 3, waitBetweenTries: 2000,
      },
    ],
    connections: { [N.alertaTrigger]: { main: [[conectar(N.alertaTelegram)]] } },
    settings: { executionOrder: 'v1', timezone: t.zona },
    pinData: {},
  };

  const carpeta = join(raiz, 'workflows', lang);
  mkdirSync(carpeta, { recursive: true });
  const guardar = (archivo, obj) => writeFileSync(join(carpeta, archivo), JSON.stringify(obj, null, 2) + '\n');
  guardar(t.archivos.pedidos, pedidos);
  guardar(t.archivos.alertas, alertas);
  // BOM para que Excel/Sheets detecten UTF-8 y respeten los acentos
  writeFileSync(join(carpeta, t.archivos.csv), '﻿' + t.columnas.map(([c]) => c).join(',') + '\n');
  console.log(`✔ workflows/${lang}/: ${t.archivos.pedidos}, ${t.archivos.alertas}, ${t.archivos.csv}`);
}

for (const [lang, t] of Object.entries(IDIOMAS)) generar(lang, t);
