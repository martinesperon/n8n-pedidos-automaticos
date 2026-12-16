// Edita el video de la demo a partir de las tomas crudas, con ffmpeg.
//
// Uso (desde la carpeta video/):
//   node editar.mjs es        → salida/demo-pedidos-es.mp4 (+ versión para plataformas)
//   node editar.mjs en        → salida/demo-orders-en.mp4
//
// Toda la edición está en las tablas de abajo: tiempos de corte (en segundos
// de la toma cruda), recortes de pantalla y textos. Para ajustar algo, cambiá
// el número y volvé a correr el script.
//
// Necesita: ffmpeg, las tomas en crudo/<es|en>/Toma 1-3.mp4 y, opcionalmente,
// un tema en musica/fondo.mp3 (si no está, usa la música de musica.mjs).
// Las fuentes Segoe UI se copian solas desde Windows a trabajo/fonts/.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

// Fuentes: se copian de Windows (no se versionan, son de Microsoft)
mkdirSync(join('trabajo', 'fonts'), { recursive: true });
for (const f of ['segoeui.ttf', 'segoeuib.ttf']) {
  const destino = join('trabajo', 'fonts', f);
  if (!existsSync(destino)) copyFileSync(join(process.env.WINDIR || 'C:\\Windows', 'Fonts', f), destino);
}

const lang = process.argv[2] || 'es';
const CONTACTO = { nombre: 'Martín Esperon', email: 'martin.esperon133@gmail.com' };
const W = 1920, H = 1080, FPS = 30;
const FONDO = '0x111827';
const ACENTO = '0xff6b5a';
const GRIS = '0x9ca3af';

// ─────────── Recortes (coordenadas en la grabación de 1280×720) ───────────
const RECORTE = {
  form:   { x: 75, y: 102, w: 323, h: 571 },
  sheet:  { x: 645, y: 152, w: 635, h: 104 },
  mail:   { x: 820, y: 135, w: 420, h: 345 },
  editor: { x: 270, y: 140, w: 820, h: 480 },
  ejec:   { x: 140, y: 110, w: 1020, h: 520 },
  // celular 720×1600
  phone:  { x: 0, y: 0, w: 720, h: 1520 },
  mensaje:{ x: 0, y: 1040, w: 720, h: 380 },
};

// ─────────── Zonas a difuminar en la versión para plataformas ───────────
// (mails de prueba: tienen tu nombre y Fiverr/Workana/Upwork podrían tomarlos
// como datos de contacto). Coordenadas en la toma cruda.
const DIFUMINAR = {
  form:  [{ x: 112, y: 278, w: 248, h: 24 }],                    // campo Email
  sheet: [{ x: 874, y: 182, w: 66, h: 76 }],                     // columna Email
  mail:  {                                                     // remitente y destinatario
    es: [{ x: 934, y: 196, w: 98, h: 14 }, { x: 856, y: 208, w: 136, h: 16 }],
    en: [{ x: 918, y: 196, w: 114, h: 14 }, { x: 856, y: 208, w: 136, h: 16 }],
  },
  phone: [{ x: 70, y: 1336, w: 496, h: 38 }],                    // línea del mail en Telegram
};

// ─────────── Guion por idioma ───────────
const GUION = {
  es: {
    salida: 'demo-pedidos-es.mp4',
    salidaPlataformas: 'demo-pedidos-es-workana-fiverr.mp4',
    cierrePlataformas: 'Escribime por acá y lo vemos',
    hook: ['¿Todavía anotás los pedidos a mano?', 'Mirá cómo se hace solo.'],
    form:   { toma: 1, desde: 9.5, hasta: 37.5, velocidad: 3.5, titulo: 'El cliente pide desde un formulario simple', sub: 'Funciona en el celular, sin descargar nada' },
    sheet:  { toma: 1, desde: 38.5, hasta: 44.5, fila: 5, apareceEn: 1.6, titulo: 'El pedido se guarda solo en la planilla', sub: 'Con número de pedido, fecha y total calculado' },
    mail:   { toma: 1, desde: 54.5, hasta: 61.5, titulo: 'El cliente recibe la confirmación al instante', sub: 'Un mail prolijo, con todos los datos' },
    phone:  { toma: 2, desde: 10, hasta: 16.5, titulo: 'Y vos te enterás en el celular', sub: 'Un aviso por Telegram con todo el pedido' },
    editor: { toma: 3, desde: 2, hasta: 14, velocidad: 2, titulo: 'Todo corre solo, sin copiar y pegar', sub: 'Automatización hecha con n8n' },
    ejec:   { toma: 3, desde: 18.5, hasta: 24.5, titulo: 'Y si algo falla, no se pierde nada', sub: 'Se guarda primero  ·  Se reintenta solo  ·  Te llega una alerta' },
    apps: ['Funciona con las apps que ya usás', 'WhatsApp  ·  Excel  ·  Google Calendar  ·  Mercado Pago', 'Tiendanube  ·  Shopify  ·  tu CRM  ·  y cientos más'],
    cierre: ['Lo adapto a tu negocio', 'Turnos  ·  Presupuestos  ·  Inscripciones  ·  Reclamos', 'Escribime y lo vemos', 'Automatizaciones a medida con n8n'],
  },
  en: {
    salida: 'demo-orders-en.mp4',
    salidaPlataformas: 'demo-orders-en-upwork-fiverr.mp4',
    cierrePlataformas: "Message me here and let's talk",
    hook: ['Still taking orders by hand?', 'Watch it run itself.'],
    form:   { toma: 1, desde: 8, hasta: 38, velocidad: 3.75, titulo: 'Customers order through a simple form', sub: 'Works on any phone, nothing to install' },
    sheet:  { toma: 1, desde: 47.5, hasta: 54, fila: 6, apareceEn: 2.6, titulo: 'The order lands in your spreadsheet automatically', sub: 'With order number, date and calculated total' },
    mail:   { toma: 1, desde: 69.5, hasta: 77, titulo: 'The customer gets an instant confirmation', sub: 'A clean email with every detail' },
    phone:  { toma: 2, desde: 10, hasta: 15.5, titulo: 'And you get notified on your phone', sub: 'A Telegram alert with the full order' },
    editor: { toma: 3, desde: 2, hasta: 14, velocidad: 2, titulo: 'It all runs on its own, no copy-paste', sub: 'Automation built with n8n' },
    ejec:   { toma: 3, desde: 19.5, hasta: 25.5, titulo: 'And if something fails, nothing is lost', sub: 'Saved first  ·  Retries automatically  ·  Sends you an alert' },
    apps: ['Works with the apps you already use', 'WhatsApp  ·  Excel  ·  Google Calendar  ·  Stripe', 'Shopify  ·  QuickBooks  ·  your CRM  ·  and hundreds more'],
    cierre: ["I'll tailor it to your business", 'Bookings  ·  Quotes  ·  Sign-ups  ·  Support requests', "Message me and let's talk", 'Custom automations with n8n'],
  },
};

const g = GUION[lang] || (console.error('Idioma: es | en'), process.exit(1));

// Las grabaciones de pantalla van más rápido; las placas de texto no se tocan
// para que se sigan leyendo.
const ACELERAR = 1.5;
for (const k of ['form', 'sheet', 'mail', 'phone', 'editor', 'ejec']) g[k].velocidad = (g[k].velocidad || 1) * ACELERAR;
g.sheet.apareceEn /= ACELERAR;
const toma = (n) => join('crudo', lang, `Toma ${n}.mp4`);
const tmp = join('trabajo', 'tmp-' + lang);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
mkdirSync('salida', { recursive: true });

let nTexto = 0;
// drawtext con el texto en un archivo (evita problemas con acentos y comillas)
function texto(t, { size, y, color = 'white', bold = true, enable }) {
  const archivo = join(tmp, `t${nTexto++}.txt`).replace(/\\/g, '/');
  writeFileSync(archivo, t, 'utf8');
  const font = bold ? 'trabajo/fonts/segoeuib.ttf' : 'trabajo/fonts/segoeui.ttf';
  return `drawtext=fontfile=${font}:textfile=${archivo}:fontsize=${size}:fontcolor=${color}:x=(w-text_w)/2:y=${y}` + (enable ? `:enable='${enable}'` : '');
}

function encabezado(titulo, sub) {
  return [
    texto(titulo, { size: 58, y: 48 }),
    texto(sub, { size: 34, y: 128, color: ACENTO, bold: false }),
  ];
}

// Escala un recorte para que entre en una caja manteniendo proporción
function encajar(r, maxW, maxH) {
  const s = Math.min(maxW / r.w, maxH / r.h);
  const w = Math.round(r.w * s / 2) * 2, h = Math.round(r.h * s / 2) * 2;
  return { w, h, s };
}

const segmentos = [];
function render(nombre, args, dur) {
  const salida = join(tmp, `${String(segmentos.length).padStart(2, '0')}-${nombre}.mp4`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-t', String(dur), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-an', salida], { stdio: 'inherit' });
  segmentos.push(salida);
  console.log(`✔ ${nombre} (${dur.toFixed(1)} s)`);
}

const fades = (dur) => `fade=t=in:st=0:d=0.3:c=${FONDO},fade=t=out:st=${(dur - 0.3).toFixed(2)}:d=0.3:c=${FONDO}`;
const fondo = (dur) => ['-f', 'lavfi', '-t', String(dur), '-i', `color=c=${FONDO}:s=${W}x${H}:r=${FPS}`];

// Placa de texto sola
function placa(nombre, lineas, dur) {
  const filtros = lineas.map((l) => texto(l.t, l)).join(',');
  render(nombre, [...fondo(dur), '-vf', `${filtros},${fades(dur)}`], dur);
}

// Devuelve [filtros previos, etiqueta] para usar la toma con zonas difuminadas
function fuente(zonas = []) {
  if (!zonas.length) return ['', '[0:v]'];
  const partes = [`[0:v]format=yuv444p,split=${zonas.length + 1}[base]${zonas.map((_, i) => `[z${i}]`).join('')}`];
  zonas.forEach((z, i) => partes.push(`[z${i}]crop=${z.w}:${z.h}:${z.x}:${z.y},gblur=sigma=6:steps=3[b${i}]`));
  let actual = '[base]';
  zonas.forEach((z, i) => { partes.push(`${actual}[b${i}]overlay=${z.x}:${z.y}[o${i}]`); actual = `[o${i}]`; });
  partes.push(`${actual}format=yuv420p[limpio]`);
  return [partes.join(';') + ';', '[limpio]'];
}

// Escena con un recorte de una toma
function escena(nombre, e, recorte, { cajaW = 1720, cajaH = 840, extra = () => [], zonas = [] } = {}) {
  const vel = e.velocidad || 1;
  const dur = (e.hasta - e.desde) / vel;
  const { w, h, s } = encajar(recorte, cajaW, cajaH);
  const x = Math.round((W - w) / 2), y = 200 + Math.round((cajaH - h) / 2);
  const marco = `drawbox=x=${x - 3}:y=${y - 3}:w=${w + 6}:h=${h + 6}:color=white@0.25:t=3`;
  const [previo, src] = fuente(zonas);
  const filtro = previo + [
    `${src}crop=${recorte.w}:${recorte.h}:${recorte.x}:${recorte.y},setpts=(PTS-STARTPTS)/${vel},fps=${FPS},scale=${w}:${h}:flags=lanczos[c]`,
    `[1:v][c]overlay=${x}:${y}:eof_action=repeat,${marco},${[...encabezado(e.titulo, e.sub), ...extra({ x, y, w, h, s })].join(',')},${fades(dur)}[out]`,
  ].join(';');
  render(nombre, ['-ss', String(e.desde), '-t', String(e.hasta - e.desde + 0.5), '-i', toma(e.toma), ...fondo(dur),
    '-filter_complex', filtro, '-map', '[out]'], dur);
}

// ─────────── Armado ───────────
// Cada escena con datos de prueba se renderiza dos veces: tal cual (para
// LinkedIn/YouTube) y con los mails difuminados (para las plataformas).
// Devuelve { normal, plataformas } con la ruta de cada segmento.
function doble(fn) {
  fn([]);
  const normal = segmentos.pop();
  fn(null);
  const plataformas = segmentos.pop();
  return { normal, plataformas };
}
const unica = (fn) => { fn(); const s = segmentos.pop(); return { normal: s, plataformas: s }; };

const partes = [];

partes.push(unica(() => placa('hook', [
  { t: g.hook[0], size: 84, y: 400 },
  { t: g.hook[1], size: 46, y: 530, color: ACENTO, bold: false },
], 3.5)));

partes.push(doble((z) => escena(z ? 'formulario' : 'formulario-difuminado', g.form, RECORTE.form,
  { zonas: z ?? DIFUMINAR.form })));

// Planilla: resalta la fila nueva cuando aparece
const resaltarFila = ({ x, y, w, s }) => {
  const altoFila = 14, yFila = 175 - RECORTE.sheet.y + (g.sheet.fila - 1) * altoFila;
  const by = Math.round(y + (yFila - 7) * s), bh = Math.round(altoFila * s) + 6;
  return [`drawbox=x=${x - 6}:y=${by}:w=${w + 12}:h=${bh}:color=${ACENTO}:t=5:enable='gte(t,${g.sheet.apareceEn})'`];
};
partes.push(doble((z) => escena(z ? 'planilla' : 'planilla-difuminado', g.sheet, RECORTE.sheet,
  { extra: resaltarFila, zonas: z ?? DIFUMINAR.sheet })));

partes.push(doble((z) => escena(z ? 'mail' : 'mail-difuminado', g.mail, RECORTE.mail,
  { zonas: z ?? DIFUMINAR.mail[lang] })));

// Celular: la pantalla completa a la izquierda y el mensaje ampliado a la derecha
function telegram(nombre, zonas) {
  const e = g.phone, vel = e.velocidad || 1, dur = (e.hasta - e.desde) / vel;
  const p = encajar(RECORTE.phone, 1000, 840), m = encajar(RECORTE.mensaje, 1100, 840);
  const total = p.w + 60 + m.w, x0 = Math.round((W - total) / 2);
  const py = 200, my = 200 + Math.round((840 - m.h) / 2), mx = x0 + p.w + 60;
  const r1 = RECORTE.phone, r2 = RECORTE.mensaje;
  const [previo, src] = fuente(zonas);
  const filtro = previo + [
    `${src}setpts=(PTS-STARTPTS)/${vel},fps=${FPS},split[a][b]`,
    `[a]crop=${r1.w}:${r1.h}:${r1.x}:${r1.y},scale=${p.w}:${p.h}:flags=lanczos[p]`,
    `[b]crop=${r2.w}:${r2.h}:${r2.x}:${r2.y},scale=${m.w}:${m.h}:flags=lanczos[m]`,
    `[1:v][p]overlay=${x0}:${py}:eof_action=repeat[t1]`,
    `[t1][m]overlay=${mx}:${my}:eof_action=repeat,drawbox=x=${x0 - 3}:y=${py - 3}:w=${p.w + 6}:h=${p.h + 6}:color=white@0.25:t=3,drawbox=x=${mx - 3}:y=${my - 3}:w=${m.w + 6}:h=${m.h + 6}:color=white@0.25:t=3,${encabezado(e.titulo, e.sub).join(',')},${fades(dur)}[out]`,
  ].join(';');
  render(nombre, ['-ss', String(e.desde), '-t', String(e.hasta - e.desde + 0.5), '-i', toma(e.toma), ...fondo(dur),
    '-filter_complex', filtro, '-map', '[out]'], dur);
}
partes.push(doble((z) => telegram(z ? 'telegram' : 'telegram-difuminado', z ?? DIFUMINAR.phone)));

partes.push(unica(() => escena('n8n-editor', g.editor, RECORTE.editor)));
partes.push(unica(() => escena('n8n-ejecuciones', g.ejec, RECORTE.ejec)));

partes.push(unica(() => placa('apps', [
  { t: g.apps[0], size: 76, y: 330 },
  { t: g.apps[1], size: 44, y: 500, color: ACENTO, bold: false },
  { t: g.apps[2], size: 44, y: 575, color: ACENTO, bold: false },
], 4.5)));

// Dos cierres:
//  - con mail: para LinkedIn, YouTube y GitHub
//  - sin datos de contacto: Workana, Fiverr y Upwork prohíben compartir
//    contacto fuera de la plataforma (pueden suspender la cuenta)
placa('cierre-contacto', [
  { t: g.cierre[0], size: 84, y: 230 },
  { t: g.cierre[1], size: 42, y: 370, color: GRIS, bold: false },
  { t: g.cierre[2], size: 52, y: 500, color: ACENTO },
  { t: CONTACTO.nombre, size: 60, y: 660 },
  { t: CONTACTO.email, size: 42, y: 750, color: GRIS, bold: false },
  { t: g.cierre[3], size: 30, y: 950, color: GRIS, bold: false },
], 5.5);
const cierreContacto = segmentos.pop();

placa('cierre-plataformas', [
  { t: g.cierre[0], size: 84, y: 260 },
  { t: g.cierre[1], size: 42, y: 400, color: GRIS, bold: false },
  { t: g.cierrePlataformas, size: 52, y: 540, color: ACENTO },
  { t: CONTACTO.nombre, size: 60, y: 700 },
  { t: g.cierre[3], size: 30, y: 950, color: GRIS, bold: false },
], 5.5);
partes.push({ normal: cierreContacto, plataformas: segmentos.pop() });

// ─────────── Unir ───────────
function unir(lista, archivo) {
  const archivoLista = join(tmp, `lista-${archivo}.txt`);
  writeFileSync(archivoLista, lista.map((s) => `file '${s.replace(/\\/g, '/').replace(/^trabajo\/tmp-[a-z]+\//, '')}'`).join('\n'));
  const soloVideo = join(tmp, `sin-audio-${archivo}`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', archivoLista, '-c', 'copy', soloVideo], { stdio: 'inherit' });
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', soloVideo]).toString().trim());

  // Música de fondo: arranca desde el principio del tema y se apaga al final
  const final = join('salida', archivo);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', soloVideo, '-i', MUSICA,
    '-filter_complex', `[1:a]atrim=0:${dur.toFixed(2)},afade=t=in:d=${FUNDIDO_ENTRADA},afade=t=out:st=${(dur - 3).toFixed(2)}:d=3[a]`,
    '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', final], { stdio: 'inherit' });
  console.log(`🎬 ${final} (${dur.toFixed(1)} s)`);
}

// Música: si hay un tema en musica/fondo.mp3 se usa ese (nivelado a -18 LUFS);
// si no, se usa la música sintetizada por musica.mjs.
const TEMA = join('musica', 'fondo.mp3');
let MUSICA, FUNDIDO_ENTRADA;
if (existsSync(TEMA)) {
  MUSICA = join('trabajo', 'musica-fondo.wav');
  FUNDIDO_ENTRADA = 0.3; // el tema ya tiene su propia entrada
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-t', '60', '-i', TEMA, '-af', 'loudnorm=I=-18:TP=-2:LRA=11', '-ar', '44100', MUSICA], { stdio: 'inherit' });
} else {
  MUSICA = join('trabajo', 'musica.wav');
  FUNDIDO_ENTRADA = 1.5;
  if (!existsSync(MUSICA)) execFileSync('node', ['musica.mjs'], { stdio: 'inherit' });
}

console.log('');
unir(partes.map((p) => p.normal), g.salida);
unir(partes.map((p) => p.plataformas), g.salidaPlataformas);
