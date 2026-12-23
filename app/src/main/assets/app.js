'use strict';
/* Finance Mobile: cuentas para negocios pequeños de comida, ventas ambulantes y finanzas personales.
   Todo depende de la carta: cada plato tiene precio y receta; al vender se descuentan los insumos. */
const NB = window.FinanceNative || null;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const money = n => (n < 0 ? '-$' : '$') + fmt.format(Math.abs(Math.round(n || 0)));
const num = v => parseInt(String(v || '').replace(/\D/g, ''), 10) || 0;
const dec = v => parseFloat(String(v || '').replace(',', '.')) || 0;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const p2 = n => String(n).padStart(2, '0');
const dkey = t => { const d = t ? new Date(t) : new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
const ddiff = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / 864e5);
const fdate = k => { const [y, m, d] = k.split('-'); return d + '/' + m + '/' + y; };
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const CAT_NEG = ['Insumos', 'Transporte', 'Empaques', 'Arreglos', 'Otro'];
const CAT_OUT = ['Comida', 'Transporte', 'Casa', 'Servicios', 'Salud', 'Deudas', 'Gustos', 'Otro'];
const CAT_IN = ['Sueldo', 'Venta', 'Me pagaron', 'Otro'];
const FIJOS_PRE = ['Arriendo', 'Luz', 'Agua', 'Gas', 'Internet'];
const TIPOS = ['Comida', 'Cafetería o panadería', 'Emprendimiento', 'Tienda', 'Licorería', 'Otro'];
const CADA = { dia: 'día trabajado', semana: 'semana', quincena: 'quincena', mes: 'mes' };
const SUG = { 'Comida': ['Arroz|kilos', 'Carne|kilos', 'Pollo|kilos', 'Papa|kilos', 'Pan de hamburguesa|unidades', 'Pan de perro|unidades', 'Salchicha|unidades', 'Queso|kilos', 'Verduras|kilos', 'Plátano|unidades', 'Aceite|litros', 'Salsas|litros', 'Gaseosa|unidades', 'Servilletas|paquetes', 'Empaques para llevar|unidades'],
  'Cafetería o panadería': ['Café|kilos', 'Leche|litros', 'Azúcar|kilos', 'Harina|kilos', 'Huevos|unidades', 'Mantequilla|kilos', 'Vasos desechables|unidades', 'Servilletas|paquetes'],
  'Emprendimiento': ['Empaques para llevar|unidades', 'Bolsas|paquetes', 'Servilletas|paquetes'] };
const PLANS = { TRIAL_7D: 'Prueba 7 días', MONTH_1: '1 mes', MONTH_6: '6 meses', YEAR_1: '1 año' };

const DEF = { v: 1, setup: false, nombre: '', negocio: '', modos: { venta: true, mesas: false, personal: false }, fs: 0, tema: 'noche', fondo: 'oficina', diasAviso: 3,
  productos: [], insumos: [], mesas: [], cart: [], ventas: [], gastos: [], clientes: [], cierres: [], base: 0,
  promos: [], fijos: [], lista: [], doms: [], dclientes: [], turno: { d: '', n: 0 },
  msgs: { recibido: 'Hola {nombre}, recibimos tu pedido en {negocio}:\n{pedido}\nTotal: {total}. Ya lo estamos preparando.', listo: 'Hola {nombre}, tu pedido de {negocio} ya está listo ✅\nTotal: {total}.', camino: 'Hola {nombre}, tu pedido de {negocio} ya va en camino 🛵\nTotal: {total}.', pago: 'Hola {nombre}, el total de tu pedido es {total}. Puedes pagar a: {pago}', gracias: '¡Gracias por tu compra, {nombre}! Te esperamos pronto en {negocio}.', carta: 'Hola, esta es la carta de {negocio}:\n{carta}\nEscríbenos tu pedido por aquí.' }, empleados: [], neg: { tipo: '', diasSem: 6, solo: false }, nfac: 0, doc: { titulo: 'Recibo de venta', nit: '', tel: '', dir: '', pie: '¡Gracias por su compra!' }, pers: [], presu: 0, clients: [], impLast: null, prest: [], pcli: {}, pcaja: [], pcfg: {}, simple: false, deudas: [], metas: [], envases: [], bkTs: 0 };
let S, LIC, V = { tab: 'hoy', stack: [] }, locked = false, period = 'dia', toastT, ocrModo = '', ocrTmp = null, pagoF = '', propTmp = 0, pedF = 'pend', descTmp = 0, catF = '', qF = '';
let genOut = null, genRen = null, GUIDE = null;

function load() {
  let raw = ''; try { raw = NB ? NB.load() : localStorage.getItem('finance') || ''; } catch (e) { }
  let o = {}; try { o = JSON.parse(raw || '{}'); } catch (e) { }
  S = Object.assign(JSON.parse(JSON.stringify(DEF)), o);
  try { LIC = NB ? JSON.parse(NB.lic()) : { active: true, tech: true, id: 'navegador', detail: 'Vista de prueba' }; } catch (e) { LIC = { active: false, id: '', detail: '' }; }
}
function save() {
  const j = JSON.stringify(S);
  if (NB) { NB.save(j); if (NB.setAlerts) NB.setAlerts(JSON.stringify(agenda())); } else localStorage.setItem('finance', j);
  if (typeof lanOnSave === 'function') lanOnSave();
}
function toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 2400); }
function sheet(h) { $('#sheetbox').innerHTML = h; $('#sheet').hidden = false; const i = $('#sheetbox input'); if (i && !i.readOnly) setTimeout(() => i.focus(), 80); }
function closeSheet() { $('#sheet').hidden = true; $('#sheetbox').innerHTML = ''; }
const cur = () => V.stack[V.stack.length - 1] || { v: V.area === 'P' ? 'prest' : V.area === 'F' ? 'personal' : V.area ? V.tab : 'inicio' };
function go(v, o) { V.stack.push(Object.assign({ v }, o)); render(); window.scrollTo(0, 0); }
function back() { V.stack.pop(); render(); }
const biz = () => S.modos.venta || S.modos.mesas || S.modos.dom;
/* Pedido abierto de la pantalla: una mesa o un domicilio (los dos tienen nombre, items y quién lo atiende). */
const pedido = c => c.mesa ? byId(S.mesas, c.mesa) : c.dom ? byId(S.doms, c.dom) : null;
const DEST = { prep: ['🍳', 'Preparando'], camino: ['🛵', 'En camino'] };
const byId = (a, id) => a.find(x => x.id === id);
const fld = (l, id, v, a) => `<label for="${id}">${l}</label><input id="${id}" value="${esc(v == null ? '' : v)}" ${a || ''}>`;
const opts = (a, sel) => a.map(x => `<option${x === sel ? ' selected' : ''}>${esc(x)}</option>`).join('');
/* WhatsApp del dueño de DREAMHELL para pedir o renovar la licencia (solo números, con 57). */
/* Cada uso de la app (Negocio o Préstamos) lleva su propia licencia. */
const MODS = { N: 'Negocio', P: 'Préstamos', NP: 'Negocio y Préstamos' }, L_FREE = ['mas', 'ajustes', 'setsec', 'licencia', 'acerca', 'cat', 'guia', 'datos', 'link'];
let licM = 'N';
const LICM = m => LIC.tech ? { active: true, detail: LIC.detail } : (LIC.mods || {})[m] || { active: false, detail: '' };
const licOk = m => !!LICM(m).active;
const sMod = () => S.mod === 'P' ? 'P' : 'N';
const pHome = () => false;
function licFix() { if (LIC.tech || !LIC.mods) return; const p = LICM(sMod()), q = p.active ? p : LICM(sMod() === 'P' ? 'N' : 'P'); if (q.active) { LIC.until = q.until; LIC.days = q.days; LIC.trial = q.trial; } }
function setupMod() { if (!LIC.tech && (licOk('N') ? !licOk('P') : licOk('P'))) return ''; /* Cliente con licencia de un solo uso: no preguntar «¿para qué?», ya lo define su licencia. */
  const t = (k, e, n, x) => `<button class="tile${sMod() === k ? ' sel' : ''}" data-a="setMod" data-k="${k}"><span class="e">${e}</span>${n}<small>${x}</small></button>`;
  return `<div class="card"><h2>¿Para qué vas a usar Finance?</h2><div class="grid">${t('N', '🏪', 'Mi negocio', 'Ventas, pedidos, gastos, cuentas')}${t('P', '💸', 'Presto plata', 'Clientes, cobros, caja, socios')}</div><p class="sm mut">Cada uso lleva su propia licencia. Más adelante puedes añadir el otro.</p></div>`; }
const OWNER_WA = '', OWNER_USER = '@isaak_182';
const waNum = p => { let d = (p || '').replace(/\D/g, ''); if (d.length === 10) d = '57' + d; return d; };
const ownerSend = t => { if (!NB) return toast(t); if (OWNER_WA) return NB.open('https://wa.me/' + OWNER_WA + '?text=' + encodeURIComponent(t)); NB.copy(OWNER_USER); toast('Usuario ' + OWNER_USER + ' copiado: búscalo en WhatsApp'); NB.share(t); };
const licMsg = () => `Hola, quiero ${LIC.kind === 'active' ? (LIC.trial ? 'mi licencia' : 'renovar mi licencia') : 'probar o activar'} de Finance Mobile.\nLicencia para: ${MODS[licM]}\nNegocio: ${S.negocio || '(sin nombre)'}\nCódigo de mi teléfono: ${LIC.id}`;
const licDias = () => LIC.tech || !LIC.active || LIC.days == null ? 99 : LIC.days;
/* ---------- Imágenes del negocio: carta y banner/logo (se guardan dentro de la app) ---------- */
const IMG = {};
const imgSrc = k => { if (!S.img || !S.img[k]) return ''; if (!(k in IMG)) IMG[k] = NB && NB.imgData ? NB.imgData(k) : ''; return IMG[k]; };
const banner = () => { const u = imgSrc('logo'); return u ? `<img src="${u}" alt="${esc(S.negocio || '')}" data-a="go" data-v="datos" style="display:block;width:100%;max-height:11rem;object-fit:contain;border-radius:1rem;margin-bottom:.8rem;background:#fff">` : ''; };
const imgCard = (k, t, sub, extra = '') => { const u = imgSrc(k); return `<div class="card"><h2>${t}</h2>${u ? `<img src="${u}" style="display:block;width:100%;max-height:${k === 'logo' ? 9 : 16}rem;object-fit:contain;border-radius:.8rem;background:#fff;margin-bottom:.6rem">${extra}<div class="grid2"><button class="btn" data-a="imgPick" data-k="${k}">Cambiar imagen</button><button class="btn d" data-a="imgDel" data-k="${k}">Quitar</button></div>` : `<p class="sm mut">${sub}</p><button class="btn w" data-a="imgPick" data-k="${k}">🖼️ Elegir imagen de la galería</button>`}</div>`; };
window.financeImg = (k, ok) => { if (!ok) return toast('No se pudo guardar la imagen'); S.img = S.img || {}; S.img[k] = Date.now(); delete IMG[k]; done('Imagen guardada'); };
function perfilCard() {
  const d = licDias(), que = LIC.trial ? 'prueba gratis' : 'licencia';
  return `${banner()}<div class="card"><div class="li" data-a="go" data-v="datos"><span style="font-size:1.6rem">🏪</span><div class="g"><b>${esc(S.negocio || 'Mi negocio')}</b><span class="sm mut">${esc(S.neg.tipo || 'Toca para completar el perfil del negocio')}</span></div><span>›</span></div>${d <= 3 ? `<div class="li"><div class="g"><b class="bad">Tu ${que} vence ${d <= 1 ? 'hoy' : d === 2 ? 'mañana' : 'en 2 días'}</b><span class="sm mut">Escríbeme para renovarla y no quedarte sin la app.</span></div><button class="btn s p" data-a="licWa">📲 Renovar</button></div>` : LIC.trial ? `<div class="li" data-a="go" data-v="licencia"><div class="g"><span class="sm mut">Prueba gratis: te quedan ${d} días · toca para poner tu licencia</span></div></div>` : ''}</div>`;
}
function avLic(k) { if (LIC.tech || !LIC.until) return []; const d = ddiff(LIC.until, k) + 1; return d >= 1 && d <= 3 ? [{ e: '🔑', t: `Tu ${LIC.trial ? 'prueba gratis' : 'licencia'} de Finance Mobile vence ${d === 1 ? 'hoy' : d === 2 ? 'mañana' : 'en 2 días'}. Escríbeme para renovarla.`, go: 'licencia' }] : []; }
const head = (t, sub, bk) => `<header>${bk ? '<button class="back" data-a="back" aria-label="Volver">‹</button>' : ''}<h1>${esc(t)}${sub ? `<small>${esc(sub)}</small>` : ''}</h1>${S.setup && !locked ? '<button class="back" data-a="explorar" aria-label="Buscar una función" style="font-size:1.1rem">🔍</button>' : ''}${S.setup && !locked && AYUDA[cur().v] ? '<button class="back" data-a="ayuda" aria-label="Ayuda">?</button>' : ''}</header>`;

/* ---------- Cuentas ---------- */
const total = items => items.reduce((s, i) => s + i.p * i.c, 0);
const costoPlato = p => costoBase(p) + (p.combo || []).reduce((a, k) => { const q = byId(S.productos, k.pid); return a + (q && q !== p && !(q.combo || []).length ? costoBase(q) * k.c : 0); }, 0);
const costoBase = p => (p.receta || []).length ? p.receta.reduce((s, r) => { const i = byId(S.insumos, r.i); return s + (i ? (i.cu || 0) / (1 - Math.min(90, i.merma || 0) / 100) * r.q : 0); }, 0) : (p.costo || 0);
const conCosto = p => (p.receta || []).length > 0 || p.costo > 0 || (p.combo || []).some(k => { const q = byId(S.productos, k.pid); return q && conCosto(q); });
const fijosDia = () => S.fijos.reduce((s, f) => s + f.m, 0) / 30;
const nominaDia = () => S.empleados.reduce((s, e) => s + e.pago / ({ dia: 7 / (S.neg.diasSem || 6), semana: 7, quincena: 15, mes: 30 }[e.cada] || 30), 0);
const saldoCli = c => c.movs.reduce((s, m) => s + (m.t === 'fiado' ? m.m : -m.m), 0);
function rango(p) {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  if (p === 'semana') d.setDate(d.getDate() - 6);
  if (p === 'mes') d.setDate(1);
  return d.getTime();
}
function cuentas(desde) {
  const v = S.ventas.filter(x => x.ts >= desde), g = S.gastos.filter(x => x.ts >= desde);
  const r = { n: v.length, ventas: 0, gastos: 0, efectivo: 0, transfer: 0, fiado: 0, gEf: 0, gTr: 0, prop: 0, propEf: 0, top: {} };
  v.forEach(x => { r.ventas += x.total; r[x.pago] += x.total; if (x.prop) { r.prop += x.prop; if (x.pago === 'efectivo') r.propEf += x.prop; } x.items.forEach(i => r.top[i.n] = (r.top[i.n] || 0) + i.c); });
  g.forEach(x => { if (!['Retiro', 'Propinas', 'Deuda', 'Ahorro'].includes(x.cat)) r.gastos += x.m; r[x.medio === 'transfer' ? 'gTr' : 'gEf'] += x.m; });
  r.ganancia = r.ventas - r.gastos;
  /* Ganancia real: lo vendido menos lo que costó prepararlo, los gastos del periodo y la parte que le toca de fijos y empleados.
     Si la carta tiene costos, las compras de insumos no se restan otra vez (ya van dentro del costo de cada plato). */
  const usaCosto = S.productos.some(conCosto), dias = Math.max(1, Math.ceil((Date.now() - desde) / 864e5));
  r.costo = v.reduce((s, x) => s + (x.costo || 0), 0);
  r.otros = g.filter(x => !['Fijo', 'Empleados', 'Retiro', 'Propinas', 'Deuda', 'Ahorro'].includes(x.cat) && !(usaCosto && x.cat === 'Insumos')).reduce((s, x) => s + x.m, 0);
  r.fijos = fijosDia() * dias; r.nomina = nominaDia() * dias;
  r.real = r.ventas - r.costo - r.otros - r.fijos - r.nomina;
  return r;
}
function usar(ins, q) {
  ins.stock = Math.max(0, +(ins.stock - q).toFixed(3));
  recortar(ins);
}
/* Lo que no tiene fecha se gasta primero; los lotes con fecha solo bajan cuando ya no cabe en lo que queda. */
function recortar(ins) {
  const l = (ins.lotes || []).filter(x => x.q > 0).sort((a, b) => (a.v || '9') < (b.v || '9') ? -1 : 1);
  let q = +(l.reduce((s, x) => s + x.q, 0) - ins.stock).toFixed(3);
  while (q > 0 && l.length) { const t = Math.min(l[0].q, q); l[0].q = +(l[0].q - t).toFixed(3); q -= t; if (l[0].q <= 0) l.shift(); }
  ins.lotes = l;
}
const mesKey = () => dkey().slice(0, 7);
const fijoPago = f => S.gastos.some(g => g.fid === f.id && dkey(g.ts).slice(0, 7) === mesKey());
const promoEs = (p, k) => p.fecha ? p.fecha === k : p.dia === new Date(k + 'T12:00').getDay();

/* Avisos de un día: vencimientos, reposición, promociones y gastos fijos. */
function avisos(k) {
  const hoy = k === dkey(), out = avLic(k).concat(avPrest(k), avMes(k));
  if (!biz()) return out;
  S.insumos.forEach(i => {
    (i.lotes || []).forEach(l => {
      if (!l.v || l.q <= 0) return; const d = ddiff(l.v, k);
      if (hoy ? d <= S.diasAviso : d === S.diasAviso || d === 0)
        out.push({ e: '⏳', t: d < 0 ? `${i.n}: venció el ${fdate(l.v)} (${fmt.format(l.q)} ${i.u})` : d === 0 ? `${i.n} vence hoy (${fmt.format(l.q)} ${i.u})` : `${i.n} vence en ${d} día${d > 1 ? 's' : ''} (${fmt.format(l.q)} ${i.u})`, go: 'insumos' });
    });
    if (hoy && i.min > 0 && i.stock <= i.min) out.push({ e: '🛒', t: `Reponer ${i.n}: quedan ${fmt.format(i.stock)} ${i.u}`, go: 'insumos' });
  });
  const man = dkey(Date.parse(k + 'T12:00') + 864e5);
  S.promos.forEach(p => {
    const txt = `${p.que} más barato en ${p.lugar}${p.precio ? ' (' + money(p.precio) + ')' : ''}`;
    if (promoEs(p, k)) out.push({ e: '🏷️', t: 'Hoy: ' + txt, go: 'promos' });
    else if (promoEs(p, man)) out.push({ e: '🏷️', t: 'Mañana: ' + txt, go: 'promos' });
  });
  if (k.slice(0, 7) === mesKey()) S.fijos.forEach(f => {
    if (fijoPago(f)) return; const d = f.dia - +k.slice(8);
    if (hoy ? d <= 3 : d === 3 || d === 0) out.push({ e: '📅', t: d < 0 ? `${f.n} sin pagar (era el día ${f.dia})` : d === 0 ? `Hoy toca pagar ${f.n}: ${money(f.m)}` : `${f.n} se paga en ${d} día${d > 1 ? 's' : ''}: ${money(f.m)}`, go: 'fijos', g: 'pagos' });
  });
  return out;
}
/* Cada grupo de avisos (negocio, préstamos, pagos) suena a su propia hora, elegida por la persona; nunca dos a la misma hora. */
const G_AV = { negocio: ['🏪', 'Negocio', 'Insumos, vencimientos y promociones'], prest: ['💸', 'Préstamos', 'A quién le cobro hoy'], pagos: ['🔔', 'Pagos y deudas', 'Gastos fijos y recordatorios del mes'] };
const horas = () => { const d = { negocio: { on: true, h: '08:00' }, prest: { on: true, h: '07:00' }, pagos: { on: true, h: '09:00' } }, o = S.horas || {}; Object.keys(d).forEach(g => { if (o[g]) d[g] = { on: o[g].on !== false, h: /^\d\d:\d\d$/.test(o[g].h) ? o[g].h : d[g].h }; }); return d; };
function agenda() { const a = [], hs = horas(); for (let i = 0; i < 14; i++) { const k = dkey(Date.now() + i * 864e5); avisos(k).forEach(x => { const g = x.g || 'negocio'; if (hs[g].on) a.push({ d: k, t: x.t, g, h: hs[g].h, n: G_AV[g][1] }); }); } return a; }

/* ---------- Vistas ---------- */
const lin = (t, m) => `<div class="row sm"><div class="g">${t}</div><b>${money(m)}</b></div>`;
const desglose = c => lin('Vendido', c.ventas) + (c.costo ? lin('− Lo que costó preparar', -c.costo) : '') + (c.otros ? lin('− Gastos', -c.otros) : '') + (c.fijos ? lin('− Parte de arriendo y servicios', -c.fijos) : '') + (c.nomina ? lin('− Parte de empleados', -c.nomina) : '');
function metaHoy(c) {
  const cd = fijosDia() + nominaDia(); if (!cd) return '';
  const libre = c.ventas - c.costo - c.otros, pc = Math.max(0, Math.min(100, Math.round(libre / cd * 100)));
  return `<div class="bar"><i style="width:${pc}%"></i></div><p class="sm ${libre >= cd ? 'ok' : 'mut'}" style="margin:.3rem 0 0">${libre >= cd ? 'Costos de hoy cubiertos ✓ Desde aquí todo es ganancia.' : 'Te faltan ' + money(cd - libre) + ' para cubrir los costos de hoy.'}</p>`;
}
/* Pantalla principal: limpia, solo para elegir a qué negocio entrar. Cada uno tiene sus propios menús. */
function vInicio() {
  const lk = m => LIC.tech || licOk(m), t = (k, e, n, x, m) => !LIC.tech && !licOk(m) && licOk(m === 'N' ? 'P' : 'N') ? '' : `<button class="tile" data-a="area" data-k="${k}"><span class="e">${e}</span>${esc(n)}<small>${lk(m) ? x : '🔒 Necesita licencia'}</small></button>`;
  const nv = S.ventas.filter(v => dkey(v.ts) === dkey()).length, g = pCobrar().filter(x => !pProm(x.l)).length, it = [];
  const N = biz() ? t('N', '🏪', S.negocio || 'Mi negocio', nv ? pPl(nv, 'venta') + ' hoy' : 'Ventas, pedidos, caja y deudas', 'N') : t('N', '👛', 'Mis finanzas', 'Mi plata personal', 'N');
  const P = t('P', '💸', 'Préstamos', g ? pPl(g, 'cobro') + ' para hoy' : 'Cobrar, clientes, caja y socios', 'P');
  it.push(...(sMod() === 'P' ? [P, N] : [N, P])); if (biz() && S.modos.personal) it.push(t('F', '👛', 'Mis finanzas', 'Mi plata personal', 'N'));
  /* Técnico: el menú principal son los tipos de negocio. Al tocar uno la app queda solo con ese negocio. */
  if (LIC.tech) return head('Finance', 'Tipos de negocio') + `<main>${banner()}<button class="btn w p" data-a="go" data-v="ger" style="margin-bottom:.9rem">🧰 Generar licencias</button><p class="sm mut">O toca un negocio para explorarlo: la app queda solo con ese negocio y sus datos de muestra. Para ver otro, usa «‹ Tipos de negocio».</p><div class="grid">${Object.entries(GIROS).map(g => '<button class="tile' + (S.neg.tipo === g[1] ? ' on' : '') + '" data-a="giroSet" data-k="' + g[0] + '"><span class="e">' + GIRO_E[g[0]] + '</span>' + g[1] + '</button>').join('')}${P}${biz() && S.modos.personal ? t('F', '👛', 'Mis finanzas', 'Mi plata personal', 'N') : ''}</div>
  <div class="grid2"><button class="btn" data-a="go" data-v="ajustes">⚙️ Ajustes</button><button class="btn" data-a="go" data-v="acerca">ℹ️ Acerca de</button></div></main>`;
  return head('Finance', 'Elige a dónde quieres entrar') + `<main>${banner()}${avLic(dkey()).map(a => `<div class="warn" data-a="go" data-v="${a.go}">${esc(a.t)}</div>`).join('')}<div class="grid">${it.join('')}</div>${giroTech()}
  <div class="grid2"><button class="btn" data-a="go" data-v="ajustes">⚙️ Ajustes</button><button class="btn" data-a="go" data-v="acerca">ℹ️ Acerca de</button></div></main>`;
}
/* Inicio del negocio: limpio. Solo lo del día en una línea y los accesos rápidos; el detalle vive en Negocio, Informes y el Menú. */
let avTmp = [];
const avPill = av => { avTmp = av; return av.length ? `<button class="btn w" data-a="avisosVer" style="text-align:left;margin-bottom:.8rem">🔔 ${av.length === 1 ? esc(av[0].t) : av.length + ' avisos · toca para verlos'}</button>` : ''; };
/* Accesos rápidos: el usuario marca, de todas las opciones del programa, cuáles quiere a la mano en el inicio. */
const RAP_MAX = 8, rapKey = t => t[3] + '|' + (t[4] || '') + '|' + (t[5] || '');
const rapFix = () => [S.modos.venta && ['💵', 'Vender', 'Tocar la carta y cobrar', 'tab', 'vender'], (S.modos.mesas || S.modos.dom) && ['🍽️', S.modos.dom ? 'Pedidos' : 'Mesas', 'Tomar, ver y cobrar', 'tab', 'mesas'],
  ['💵', 'Vendí', 'Anotar una venta sin usar la carta', 'vendi'], ['🧾', 'Anotar gasto', 'Lo que sale de la caja', 'gastoNew']].filter(Boolean);
const rapGrps = () => [{ n: 'Lo de todos los días', it: rapFix() }].concat(cats().filter(x => x.it).map(x => ({ n: x.n, it: x.it.filter(Boolean) })));
const rapDef = () => { if (S.simple) return ['vendi||', 'gastoNew||', 'go|fiados|', 'go|deudas|']; const all = rapGrps().flatMap(g => g.it).map(rapKey), m = S.modos;
  const pref = rev() ? ['tab|vender|', 'go|insumos|', 'go|lista|', 'gastoNew||', 'caja||', 'go|vend|'] : m.mesas ? ['tab|vender|', 'tab|mesas|', 'go|cocina|', 'gastoNew||', 'caja||', 'go|ventas|'] : m.dom ? ['tab|mesas|', 'domNew||', 'go|domis|', 'tab|vender|', 'gastoNew||', 'caja||'] : ['tab|vender|', 'gastoNew||', 'caja||', 'go|fiados|', 'go|lista|', 'go|ventas|'];
  return pref.filter(k => all.includes(k)).slice(0, 6); };
const rapPFix = () => [['📅', 'Cobrar hoy', 'Atrasados, hoy y mañana', 'pgo', 'cobrar'], ['➕', 'Nuevo préstamo', 'Prestarle a un cliente', 'prestNew'], ['👥', 'Clientes', 'Fichas y calificación', 'pgo', 'pclis'], ['💸', 'Préstamos', 'Activos y pagados', 'pgo', 'plist']];
const rapPGrps = () => [{ n: 'Lo de todos los días', it: rapPFix() }].concat(pGrps().filter(x => x.it).map(x => ({ n: x.n, it: x.it.filter(Boolean) })));
const rapPDef = () => { const all = rapPGrps().flatMap(g => g.it).map(rapKey); return ['pgo|cobrar|', 'prestNew||', 'go|pruta|', 'go|pmora|', 'pgo|pclis|', 'go|pcaja|'].filter(k => all.includes(k)); };
const rapOf = P => ({ grps: P ? rapPGrps() : rapGrps(), on: P ? (S.rapP || rapPDef()) : (S.rap || rapDef()), key: P ? 'rapP' : 'rap', v: P ? 'prap' : 'rapidos' });
const rapAdd = v => `<button class="tile add" data-a="go" data-v="${v}"><span class="e">＋</span>Agregar o quitar</button>`;
const rapTiles = (P, dato) => { const r = rapOf(P), all = r.grps.flatMap(g => g.it); return r.on.map(k => all.find(t => rapKey(t) === k)).filter(Boolean).map(t => `<button class="tile" data-a="${t[3]}" data-v="${t[4] || ''}" data-m="${t[5] || ''}"><span class="e">${t[0]}</span>${t[1]}${dato && dato[rapKey(t)] ? `<small>${dato[rapKey(t)]}</small>` : ''}</button>`).join('') + rapAdd(r.v); };
const rapSel = () => { const all = rapGrps().flatMap(g => g.it); return (S.rap || rapDef()).map(k => all.find(t => rapKey(t) === k)).filter(Boolean); };
function vHoy() {
  if (!biz()) return vPersonal(true);
  const c = cuentas(rango('dia')), av = avisos(dkey()).concat(avExtra()).filter(a => a.g !== 'prest');
  const ab = S.mesas.filter(x => x.items.length).length, pen = S.mesas.concat(S.doms).filter(x => x.items.length && !x.listo).length;
  const dato = { 'tab|mesas|': S.modos.mesas ? pPl(ab, 'mesa abierta', 'mesas abiertas') : pPl(S.doms.length, 'pedido'), 'go|cocina|': pen ? pPl(pen, 'pendiente') : 'Nada pendiente', 'go|ventas|': pPl(c.n, 'venta') + ' hoy',
    'go|fiados|': money(S.clientes.reduce((s, x) => s + saldoCli(x), 0)), 'go|deudas|': money(S.deudas.reduce((s, d) => s + Math.max(0, saldoDeuda(d)), 0)), 'go|lista|': S.lista.filter(x => !x.ok).length + ' por comprar' };
  const sel = rapSel();
  return head(S.negocio || 'Mi negocio', 'Hoy, ' + fdate(dkey())) + `<main>${banner()}${avPill(av)}
  ${S.productos.length || S.simple ? '' : `<div class="warn">Empieza por tu carta: lo que vendes y a cómo.<button class="btn w p" data-a="go" data-v="carta">Armar mi carta</button></div>`}
  <div class="card hero" data-a="go" data-v="informes"><h2>Ganancia real de hoy</h2><div class="big ${c.real < 0 ? 'bad' : 'ok'}">${money(c.real)}</div><p class="sm" style="margin:.3rem 0 0">Vendido ${money(c.ventas)} en ${pPl(c.n, 'venta')} · toca para ver el detalle</p></div>
  ${S.simple ? (() => { const w = cuentas(rango('semana')); return `<div class="card" data-a="go" data-v="informes"><h2>Esta semana</h2><div class="row sm"><div class="g">Vendido</div><b>${money(w.ventas)}</b></div><div class="row sm"><div class="g">Ganancia</div><b class="${w.real < 0 ? 'bad' : 'ok'}">${money(w.real)}</b></div><p class="sm mut" style="margin:.3rem 0 0">${pPl(w.n, 'venta')} en 7 días · toca para ver más</p></div>`; })() : ''}
  <div class="grid">${sel.map(t => `<button class="tile" data-a="${t[3]}" data-v="${t[4] || ''}" data-m="${t[5] || ''}"><span class="e">${t[0]}</span>${t[1]}${dato[rapKey(t)] ? `<small>${dato[rapKey(t)]}</small>` : ''}</button>`).join('')}${rapAdd('rapidos')}</div></main>`;
}
function vRap(o) {
  const P = o && o.v === 'prap', r = rapOf(P);
  return head('Accesos rápidos', 'Marca lo que quieres tener a la mano', true) + `<main><p class="sm mut">Lo que marques aparece en el inicio. Van ${r.on.length} de ${RAP_MAX}. Todo lo demás sigue en el Menú.</p>
  ${P ? '' : `<div class="row" style="gap:.5rem;margin-bottom:.8rem"><button class="btn g${S.simple ? ' p' : ''}" data-a="rapPre" data-k="s">Lo básico</button><button class="btn g${S.simple ? '' : ' p'}" data-a="rapPre" data-k="c">Según mi negocio</button></div>`}
  ${r.grps.map(g => `<div class="card"><h2>${g.n}</h2>${g.it.map(t => { const k = rapKey(t), si = r.on.includes(k); return `<div class="li" data-a="rapTog" data-k="${k}" data-m="${P ? 'P' : ''}"><span>${t[0]}</span><div class="g"><b>${t[1]}</b><span class="sm mut">${t[2]}</span></div><b class="${si ? 'ok' : 'mut'}">${si ? '✓ A la mano' : '＋'}</b></div>`; }).join('')}</div>`).join('')}</main>`;
}
/* Buscar una opción: el programa es extenso; aquí está todo en una sola lista que se filtra al escribir. */
function vBuscar(o) {
  const P = o && o.v === 'pbuscar', g = rapOf(P).grps;
  return head('Buscar una opción', 'Escribe y toca la que necesitas', true) + `<main><input class="qb" placeholder="¿Qué quieres hacer? Ej.: gasto, carta, socios…" autofocus><div class="card">${g.map(x => x.it.map(t => `<div class="li bli" data-n="${esc(norm(t[1] + ' ' + t[2] + ' ' + x.n))}" data-a="${t[3]}" data-v="${t[4] || ''}" data-m="${t[5] || ''}"><span>${t[0]}</span><div class="g"><b>${t[1]}</b><span class="sm mut">${x.n} · ${t[2]}</span></div><span class="mut">›</span></div>`).join('')).join('')}<div class="li bli" data-n="ajustes apariencia fondo letra copia pin licencia impresora guia" data-a="go" data-v="ajustes"><span>⚙️</span><div class="g"><b>Ajustes</b><span class="sm mut">Apariencia, copia, PIN, licencia, impresora, guía</span></div><span class="mut">›</span></div></div></main>`;
}
document.addEventListener('input', e => { if (!e.target.classList.contains('qb')) return; const q = norm(e.target.value); document.querySelectorAll('#app .bli').forEach(x => { x.style.display = !q || x.dataset.n.includes(q) ? '' : 'none'; }); });
const A_RAP = {
  rapTog: d => { const P = d.m === 'P', o = rapOf(P), r = o.on.slice(), i = r.indexOf(d.k); if (i >= 0) r.splice(i, 1); else { if (r.length >= RAP_MAX) return toast('Máximo ' + RAP_MAX + ': quita uno para poner otro'); r.push(d.k); } S[o.key] = r; const y = window.scrollY; save(); render(); window.scrollTo(0, y); },
  rapPre: d => { S.simple = d.k === 's'; if (S.simple) S.modos.venta = true; S.rap = null; save(); render(); toast(S.simple ? 'Quedó lo básico' : 'Quedó según tu negocio'); }
};

function vVender(o) {
  const mesa = pedido(o), items = mesa ? mesa.items : S.cart, t = total(items);
  return head(mesa ? mesa.n : 'Venta rápida', mesa ? 'Comanda' : 'Toca lo que vendiste', !!mesa) + `<main class="padfoot">${mesa ? pedidoCard(mesa) : ''}
  ${S.productos.length ? '' : `<div class="warn">Aún no tienes carta. Añade tus platos o productos con su precio para vender con un toque. <button class="btn w p" data-a="go" data-v="carta">Armar mi carta</button></div>`}
  ${filtroCarta()}<div class="grid">${rev() ? '<button class="tile" data-a="codScan" data-m="sell"><span class="e">🏷️</span>Leer código de barras</button>' : ''}${cartaOrd().map(p => `<button class="tile" data-n="${norm(p.n)}" data-c="${esc(p.cat || '')}"${qF ? oculto(p.n) : catF && p.cat !== catF ? ' style="display:none"' : ''} data-a="add" data-id="${p.id}">${esc(p.n)}<small>${money(p.p)}${revQ(p)}</small></button>`).join('')}
   <button class="tile" data-a="libre"><span class="e">＋</span>Otro valor</button><button class="tile" data-a="ocrSrc" data-m="comanda"><span class="e">📷</span>Leer o pegar pedido</button></div>
  ${items.length ? `<div class="card" style="margin-top:.8rem"><h2>${mesa ? 'Pedido' : 'Cuenta'}</h2>${items.map((i, k) => `<div class="li"><div class="g" data-a="nota" data-k="${k}"><b>${esc(i.n)}</b><span class="sm mut">${money(i.p * i.c)}${i.nota ? ' · ' + esc(i.nota) : mesa ? ' · tocar para nota' : ''}</span></div>
   <div class="qty"><button data-a="qty" data-k="${k}" data-d="-1">−</button><button class="qn" data-a="qtySet" data-k="${k}">${i.c}</button><button data-a="qty" data-k="${k}" data-d="1">+</button></div></div>`).join('')}</div>` : ''}
  ${mesa && !mesa.dom && !items.length ? `<button class="btn w d" data-a="mesaDel" data-id="${mesa.id}">Quitar esta mesa</button>` : ''}
  </main><div class="foot"><div class="g"><span class="sm mut">Total</span><div class="big">${money(t)}</div></div>
  ${mesa && items.length ? '<button class="btn s" data-a="mesaMas">⋯ Más</button><button class="btn s" data-a="recibo">🖨️ Cuenta</button>' : ''}
  <button class="btn p" data-a="cobrar"${items.length ? '' : ' disabled style="opacity:.4"'}>Cobrar</button></div>`;
}

const hace = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : 'hace ' + Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; };
/* Cola: todos los pedidos abiertos (mesas con pedido, domicilios y para recoger) en orden de llegada. */
const cola = () => [...S.mesas.filter(m => m.items.length), ...S.doms].sort((a, b) => (a.t0 || a.ts || 0) - (b.t0 || b.ts || 0));
function nextTurno() { if (S.turno.d !== dkey()) S.turno = { d: dkey(), n: 0 }; return ++S.turno.n; }
/* Al añadir algo a un pedido: recibe su número de turno y vuelve a quedar pendiente. */
function marcar() { const c = cur(), p = c.v === 'vender' ? pedido(c) : null; if (!p) return; if (!p.turno) { p.turno = nextTurno(); p.t0 = Date.now(); } p.listo = false; }
const MSG_N = { recibido: 'Recibimos tu pedido', listo: 'Tu pedido está listo', camino: 'Va en camino', pago: 'Cómo pagar', gracias: 'Gracias por tu compra', carta: 'Enviar la carta' };
function llenar(t, p) {
  const it = p ? p.items : [];
  return String(t || '').replace(/\{nombre\}/g, p ? p.cli || '' : '').replace(/\{negocio\}/g, S.negocio || 'nuestro negocio').replace(/\{pedido\}/g, it.map(i => i.c + ' x ' + i.n + (i.nota ? ' (' + i.nota + ')' : '')).join('\n'))
    .replace(/\{total\}/g, money(total(it))).replace(/\{pago\}/g, S.neg.pagoInfo || '').replace(/\{carta\}/g, S.productos.map(x => '• ' + x.n + ': ' + money(x.p)).join('\n'));
}
function pedidoCard(p) {
  const sel = S.empleados.length ? `<label for="pmes">${p.dom && p.tipo !== 'rec' ? '¿Quién lo lleva?' : '¿Quién atiende?'}</label><select id="pmes" data-ch="mesero"><option value="">— Sin asignar —</option>${S.empleados.map(e => `<option value="${e.id}"${p.mes === e.id ? ' selected' : ''}>${esc(e.n)}</option>`).join('')}</select>` : '';
  const info = p.dom ? `<b>${esc(p.cli)}</b><div class="sm mut">${p.tipo === 'rec' ? '🏃 Lo recoge' : '📍 ' + esc(p.dir)}${p.tel ? ' · 📞 ' + esc(p.tel) : ''}</div>` : '';
  return `<div class="card">${info}<div class="sm"><b>${p.turno ? 'Pedido #' + p.turno + ' · ' : ''}${p.listo ? '✅ Listo' : p.estado === 'camino' ? '🛵 En camino' : '🍳 Pendiente'}</b></div>${sel}
  <div class="grid" style="margin-top:.6rem"><button class="btn ${p.listo ? '' : 'p'}" data-a="listo" data-id="${p.id}">${p.listo ? 'Volver a pendiente' : '✓ Ya está listo'}</button>${p.dom && p.tipo !== 'rec' ? `<button class="btn" data-a="domSale">${p.estado === 'prep' ? '🛵 Ya salió' : 'Aún no sale'}</button>` : ''}${p.dom ? '<button class="btn" data-a="waMenu">💬 WhatsApp</button><button class="btn d" data-a="domDel">Cancelar</button>' : ''}</div></div>`;
}
function vMesas() {
  const q = cola(), pend = q.filter(p => !p.listo), lis = q.filter(p => p.listo), show = pedF === 'listo' ? lis : pend;
  return head(S.modos.dom ? 'Pedidos' : 'Mesas', 'Toca para tomar o ver el pedido') + `<main><div class="grid2"><button class="btn" data-a="go" data-v="cocina">🍳 Cocina${pend.length ? ' (' + pend.length + ')' : ''}</button>${S.modos.dom ? `<button class="btn" data-a="go" data-v="domis">🛵 Domiciliarios</button>` : `<button class="btn" data-a="go" data-v="mesascfg">⚙️ Mesas y zonas</button>`}</div>
  ${q.length ? `<h2 class="sec">En orden de llegada</h2><div class="tabs"><button class="${pedF !== 'listo' ? 'on' : ''}" data-a="pedF" data-p="pend">Pendientes (${pend.length})</button><button class="${pedF === 'listo' ? 'on' : ''}" data-a="pedF" data-p="listo">Listos (${lis.length})</button></div>
  <div class="card">${show.map(p => `<div class="li"><div class="g" data-a="go" data-v="vender" data-${p.dom ? 'dom' : 'mesa'}="${p.id}"><b>${p.turno ? '#' + p.turno + ' · ' : ''}${esc(p.dom ? p.cli : p.n)}${p.dom ? (p.tipo === 'rec' ? ' 🏃' : ' 🛵') : ''}</b><span class="sm mut">${hace(p.t0 || p.ts)} · ${esc(p.items.filter(i => i.n !== 'Domicilio').map(i => i.c + ' ' + i.n + (i.nota ? ' (' + i.nota + ')' : '')).join(', ') || 'sin productos aún')}</span></div><button class="btn s ${p.listo ? '' : 'p'}" data-a="listo" data-id="${p.id}">${p.listo ? 'Deshacer' : 'Listo ✓'}</button></div>`).join('') || `<div class="empty">${pedF === 'listo' ? 'Ninguno listo todavía.' : 'Nada pendiente 🎉'}</div>`}</div>` : ''}
  ${S.modos.mesas ? `${mesasGrid()}
  <div class="grid" style="margin-top:.6rem"><button class="btn" data-a="mesaNew">＋ Mesa</button><button class="btn" data-a="mesaNew" data-llevar="1">＋ Para llevar</button></div>` : ''}
  ${S.modos.dom ? `<h2 class="sec">Pedidos de clientes (WhatsApp, domicilio, recoger)</h2>${S.doms.length ? `<div class="card">${S.doms.map(d => `<div class="li" data-a="go" data-v="vender" data-dom="${d.id}"><span style="font-size:1.5rem">${d.listo ? '✅' : d.tipo === 'rec' ? '🏃' : DEST[d.estado][0]}</span><div class="g"><b>${esc(d.cli)}</b><span class="sm mut">${d.tipo === 'rec' ? 'Lo recoge' : esc(d.dir)} · ${d.listo ? 'Listo' : DEST[d.estado][1]}</span></div><b>${money(total(d.items))}</b></div>`).join('')}</div>` : '<div class="empty">Sin pedidos de clientes pendientes.</div>'}<button class="btn w p" data-a="domNew">＋ Nuevo pedido de cliente</button>` : ''}</main>`;
}
function vMensajes() {
  return head('Mensajes de WhatsApp', 'Se llenan solos con el pedido', true) + `<main><button class="btn w p" data-a="cartaShare" style="margin-bottom:.8rem">📋 Compartir mi carta con precios</button><div class="card"><p class="sm mut">Escribe los mensajes a tu manera. Estas palabras se cambian solas: {nombre} {negocio} {pedido} {total} {pago} {carta}</p>
  ${fld('Datos para que te paguen (Nequi, cuenta…)', 'mpi', S.neg.pagoInfo || '', 'placeholder="Ej. Nequi 300 123 4567 a nombre de Julio"')}${Object.keys(MSG_N).map(k => `<label for="m_${k}">${MSG_N[k]}</label><textarea id="m_${k}" rows="3">${esc(S.msgs[k])}</textarea>`).join('')}<button class="btn w p" data-a="msgSave">Guardar</button></div></main>`;
}

/* Menú en dos pasos: pocas categorías grandes; al tocar una se abre la cuadrícula con todo lo suyo. */
function cats() {
  /* Regla: cada opción vive en un solo grupo. Lo que ya está en la barra de abajo (Vender, Pedidos) no se repite aquí. */
  const c = [], sal = S.modos.mesas || S.modos.dom;
  if (S.vlock && biz()) { c.push(...lockCats()); return c; }
  if (biz() && rev()) c.push(...revCats()); else if (biz()) c.push(
    { k: 'ventas', e: '🍽️', n: sal ? 'Pedidos y salón' : 'Ventas', s: sal ? 'Cocina, domicilios, mesas, historial' : 'Historial de ventas', it: [
      sal && !rev() && ['🍳', 'Cocina', 'Lo pendiente, en orden', 'go', 'cocina'],
      S.modos.dom && ['➕', 'Nuevo pedido de cliente', 'Domicilio o para recoger', 'domNew'],
      S.modos.dom && ['🛵', 'Domiciliarios', 'Quién lleva qué y sus cuentas', 'go', 'domis'],
      S.modos.mesas && ['🍽️', 'Mesas y zonas', 'Cuántas hay y dónde', 'go', 'mesascfg'],
      ['📜', 'Historial de ventas', 'Ver, imprimir o anular', 'go', 'ventas']] },
    { k: 'carta', e: '📋', n: rev() ? 'Productos y precios' : 'Carta y precios', s: rev() ? 'Productos, categorías, lista de precios' : 'Productos, categorías, adiciones', it: [
      rev() ? ['📋', 'Productos', 'Precio, costo y cuánto queda', 'go', 'carta'] : ['📋', 'La carta', 'Productos, precios, recetas, combos', 'go', 'carta'],
      ['🗂️', 'Mis categorías', 'Agrupa lo que vendes a tu manera', 'go', 'cartacats'],
      !rev() && ['➕', 'Adiciones y notas', 'Queso extra, sin cebolla…', 'go', 'adic'],
      [  '📤', rev() ? 'Enviar lista de precios' : 'Enviar la carta', 'En imagen o con precios, por WhatsApp', 'cartaShare']] },
    { k: 'compras', e: '🛒', n: rev() ? 'Inventario y compras' : 'Compras e insumos', s: rev() ? 'Existencias, proveedores, lista' : 'Lista, insumos, proveedores, guía', it: [
      ['🛒', 'Lista de compras', 'Lo que hay que comprar', 'go', 'lista'],
      rev() ? ['📦', 'Inventario', 'Cuánto queda de cada producto', 'go', 'insumos'] : ['🥫', 'Insumos', 'Lo que tengo y lo que vence', 'go', 'insumos'],
      rev() && ['📋', 'Contar inventario', 'Revisar lo que hay y hallar faltantes', 'go', 'conteo'],
      ['🚚', 'Proveedores', 'A quién le compro y cuánto', 'go', 'provs'],
      ['🏷️', 'Promociones', 'Dónde sale más barato', 'go', 'promos'],
      ['🧾', 'Leer factura', 'Foto de una compra', 'ocrSrc', '', 'factura'],
      !rev() && ['🧼', 'Cocina segura', 'Higiene, limpieza, conservar insumos', 'go', 'guia']] },
    { k: 'plata', e: '💰', n: 'Caja y gastos', s: 'Cierre, gastos, informes', it: [
      ['🔐', 'Cierre de turno', 'Cuadrar la caja y contar lo vendido', 'go', 'cierre'],
      ['📊', 'Informes', 'Ganancia, ventas por categoría, PDF', 'go', 'informes'],
      ['📆', 'Ventas por mes', 'Mes a mes, con la ganancia', 'go', 'vmes'],
      ['💰', 'Pagos recibidos', 'Efectivo y transferencias', 'go', 'pagos'],
      ['🧾', 'Gastos', 'Ver y anotar lo que sale', 'go', 'gastos'],
      ['📅', 'Gastos fijos', 'Arriendo, luz, agua, gas', 'go', 'fijos'],
      ['👛', 'Saqué para mí', 'Sin contarlo como gasto', 'retiro'],
      ['📝', 'Leer apunte', 'Sumar cuentas de un papel', 'ocrSrc', '', 'apunte']] },
    { k: 'clientes', e: '🤝', n: 'Clientes y deudas', s: 'Quién me debe y a quién le debo', it: [
      ['🤝', 'Me deben', 'Fiados: quién y cuánto', 'go', 'fiados'],
      ['🏦', 'Yo debo', 'Proveedores, préstamos, cuotas', 'go', 'deudas'],
      ['⚖️', 'Resumen y recordatorios', 'Todo lo que debo y me deben', 'go', 'deucob'],
      ['➕', 'Nuevo cliente', 'Para fiarle o cobrarle', 'cliNew'],
      ['💬', 'Mensajes a clientes', 'Textos de WhatsApp', 'go', 'mensajes']] },
    { k: 'negocio', e: '🧑‍🍳', n: 'Datos y equipo', s: 'Datos, empleados, metas', it: [
      ['📝', 'Datos del negocio', 'Nombre, NIT, logo, recibo', 'go', 'datos'],
      ['🧑‍🍳', 'Empleados', 'Pagos y propinas', 'go', 'empleados'],
      ['🧑‍💼', 'Vendedor y reporte', 'Reporte del día para el jefe', 'go', 'vend'],
      ['👥', 'Vendedores', 'Perfil de cada uno y recibir sus reportes', 'go', 'vendedores'],
      ['🫱🏽‍🫲🏽', 'Socios del negocio', 'La parte de cada uno en la ganancia', 'go', 'nsocios'],
      ['🎯', 'Metas y ahorro', 'Apartar plata para algo', 'go', 'metas'],
      ['✅', 'Qué me falta', 'Lista de avance', 'go', 'negchk'],
      ['📥', 'Importar de Excel', 'Carta, inventario, ventas, deudas', 'go', 'excel']] });
  c.push({ k: 'link', e: '🔗', n: 'Conectar con el PC', s: 'Sincronizar en vivo por WiFi o Tailscale', dir: 'link' });
  c.push({ k: 'ajustes', e: '⚙️', n: 'Ajustes', s: 'Apariencia, impresora, copia, PIN, licencia', dir: 'ajustes' });
  if (LIC.tech) c.push({ k: 'inicio', e: '🧭', n: 'Tipos de negocio', s: 'Ver otro negocio', act: 'area' });
  return c;
}

function vMas() {
  return head('Menú', 'Toca un grupo para ver sus opciones') + `<main><button class="btn w" data-a="go" data-v="buscar" style="margin-bottom:.8rem">🔎 Buscar una opción</button><div class="grid">${cats().map(c => `<button class="tile" data-a="${c.act || 'go'}" data-k="" data-v="${c.dir || 'cat'}" data-id="${c.dir ? '' : c.k}"><span class="e">${c.e}</span>${c.n}<small>${c.s}</small></button>`).join('')}</div></main>`;
}
function vCat(o) {
  const c = cats().find(x => x.k === o.id); if (!c || !c.it) return vMas();
  return head(c.n, c.s, true) + `<main><div class="grid">${c.it.filter(Boolean).map(t => `<button class="tile" data-a="${t[3]}" data-v="${t[4] || ''}" data-m="${t[5] || ''}"><span class="e">${t[0]}</span>${t[1]}<small>${t[2]}</small></button>`).join('')}</div></main>`;
}

/* ---------- Mi negocio: todo lo que se llena una sola vez ---------- */
function vNegocio() {
  const cc = S.productos.filter(conCosto).length, row = (v, e, n, ok, sub) => `<div class="li" data-a="go" data-v="${v}"><span style="font-size:1.5rem">${e}</span><div class="g"><b>${n}</b><span class="sm ${ok ? 'mut' : 'bad'}">${sub}</span></div><span>${ok ? '✅' : '›'}</span></div>`;
  const it = [['datos', '📝', 'Datos del negocio', !!(S.negocio && S.neg.tipo), S.negocio && S.neg.tipo ? esc(S.negocio) + ' · ' + esc(S.neg.tipo) : 'Falta el nombre o el tipo de negocio'],
    ['carta', '📋', 'La carta', S.productos.length > 0 && cc === S.productos.length, S.productos.length ? `${S.productos.length} en la carta${cc < S.productos.length ? ' · a ' + (S.productos.length - cc) + ' les falta el costo' : ' · todos con costo'}` : 'Falta: lo que vendes y a cómo'],
    ['insumos', '🥫', 'Insumos y costos', S.insumos.length > 0 && S.insumos.every(i => i.cu > 0), S.insumos.length ? `${S.insumos.length} insumos${S.insumos.some(i => !i.cu) ? ' · a ' + S.insumos.filter(i => !i.cu).length + ' les falta el precio (regístrales una compra)' : ''}` : 'Falta: lo que compras para preparar']];
  if (S.modos.mesas) it.push(['mesascfg', '🍽️', 'Mesas', S.mesas.length > 0, S.mesas.length ? S.mesas.length + ' mesas' : 'Falta decir cuántas mesas hay']);
  it.push(['empleados', '🧑‍🍳', 'Empleados', S.empleados.length > 0 || S.neg.solo, S.empleados.length ? `${S.empleados.length} · ${money(nominaDia() * 30)} al mes` : S.neg.solo ? 'Trabajo solo' : 'Falta: quién trabaja y cuánto se le paga'],
    ['fijos', '📅', 'Gastos fijos', S.fijos.length > 0, S.fijos.length ? money(fijosDia() * 30) + ' al mes' : 'Falta: arriendo, luz, agua, gas…']);
  const ok = it.filter(x => x[3]).length, cd = fijosDia() + nominaDia(), ps = S.productos.filter(p => conCosto(p) && p.p > 0), mg = ps.length ? ps.reduce((a, p) => a + (p.p - costoPlato(p)) / p.p, 0) / ps.length : 0;
  return head('Mi negocio', 'Se llena una vez; lo demás lo calcula la app', !!V.stack.length) + `<main><div class="card"><h2>${ok === it.length ? 'Todo completo ✓' : `Vas ${ok} de ${it.length}`}</h2><div class="bar"><i style="width:${Math.round(ok / it.length * 100)}%"></i></div>${it.map(x => row(...x)).join('')}</div>
  ${cd ? `<div class="card"><h2>Lo que cuesta abrir cada día</h2><div class="big">${money(cd)}</div><p class="sm mut">Arriendo, servicios y empleados repartidos por día.${mg > 0 ? ` Con tus precios, necesitas vender unos <b>${money(cd / mg)}</b> al día para no perder.` : ''}</p></div>` : ''}</main>`;
}
function vDatos() {
  return head('Datos del negocio', '', true) + `<main><div class="card">${fld('Nombre del negocio', 'neg', S.negocio, 'placeholder="Ej. Perros Don Julio"')}<label for="nti">¿Qué tipo de negocio es?</label><select id="nti"><option value="">— Elige —</option>${opts(TIPOS, S.neg.tipo)}</select>
  <label for="nds">¿Cuántos días abre a la semana?</label><select id="nds">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option${S.neg.diasSem === n ? ' selected' : ''}>${n}</option>`).join('')}</select>
  ${fld('NIT o cédula (opcional, sale en el recibo)', 'dni', S.doc.nit)}${fld('Teléfono', 'dte', S.doc.tel, 'inputmode="tel"')}${fld('Dirección', 'ddi', S.doc.dir)}${fld('Otros datos para el recibo (opcional)', 'dex', S.doc.extra || '', 'placeholder="Ej. No responsable de IVA, horario, redes"')}<button class="btn w p" data-a="datosSave">Guardar</button></div>
  ${imgCard('logo', 'Banner o logo', 'Se muestra arriba en la app y en el recibo. Puede ser tu logo o un banner con el nombre del negocio.')}
  ${SUG[S.neg.tipo] ? `<div class="card"><h2>Para no empezar de cero</h2><p class="sm mut">Te dejo anotados los insumos típicos de «${esc(S.neg.tipo)}». Después borras los que no uses.</p><button class="btn w" data-a="sugerir">Añadir insumos típicos</button></div>` : ''}</main>`;
}
const propPend = () => S.ventas.reduce((s, v) => s + (v.prop || 0), 0) - S.gastos.filter(g => g.cat === 'Propinas').reduce((s, g) => s + g.m, 0);
function porMesero(desde) { const o = {}; S.ventas.filter(v => v.ts >= desde && v.mes).forEach(v => { const e = byId(S.empleados, v.mes), k = e ? e.n : 'Ya no está'; o[k] = o[k] || { n: 0, t: 0, p: 0 }; o[k].n++; o[k].t += v.total; o[k].p += v.prop || 0; }); return Object.entries(o).sort((a, b) => b[1].t - a[1].t); }
function vEmpleados() {
  const pp = propPend(); return head('Empleados', 'Lo que se paga entra solo en la ganancia', true) + `<main>${pp > 0 ? `<div class="card"><h2>Propinas por entregar</h2><div class="big">${money(pp)}</div><p class="sm mut">Son de los meseros; no cuentan como ganancia.</p><button class="btn w p" data-a="propEnt">Ya las entregué</button></div>` : ''}${S.empleados.length ? `<div class="card">${S.empleados.map(e => { const u = S.gastos.filter(g => g.eid === e.id).pop(); return `<div class="li"><div class="g" data-a="emp" data-id="${e.id}"><b>${esc(e.n)}</b><span class="sm mut">${esc(e.cargo || 'Empleado')} · ${money(e.pago)} por ${CADA[e.cada]}${u ? ' · último pago ' + fdate(dkey(u.ts)) : ''}</span></div><button class="btn s p" data-a="empPagar" data-id="${e.id}">Pagar</button></div>`; }).join('')}</div>` : `<div class="empty">Anota quién trabaja contigo y cuánto le pagas. Así la ganancia ya sale con eso descontado.</div>${S.neg.solo ? '<p class="center ok">Marcaste que trabajas solo ✓</p>' : '<button class="btn w" data-a="solo">Trabajo solo, no tengo empleados</button>'}`}
  <button class="btn w p" data-a="emp">＋ Añadir empleado</button></main>`;
}
function vMesasCfg() {
  return head('Mesas', 'Cuántas mesas tiene el negocio', true) + `<main><div class="card">${S.mesas.map(m => `<div class="li"><div class="g" data-a="mesaEdit" data-id="${m.id}"><b>${esc(m.n)}</b><span class="sm mut">${m.zona ? esc(m.zona) + ' · ' : ''}${m.items.length ? 'Ocupada' : 'Libre'} · tocar para cambiar nombre o zona</span></div>${m.items.length ? '' : `<button class="btn s d" data-a="mesaQuit" data-id="${m.id}">Quitar</button>`}</div>`).join('') || '<div class="empty">Sin mesas todavía.</div>'}</div><div class="grid2"><button class="btn p" data-a="mesaNew">＋ Una mesa</button><button class="btn" data-a="mesaVarias">＋ Varias</button></div></main>`;
}

/* ---------- Categorías de lo que se vende: las crea y nombra el cliente ---------- */
function prodCats() { const c = (S.pcats || []).slice(); S.productos.forEach(p => { if (p.cat && !c.includes(p.cat)) c.push(p.cat); }); return c; }
const catUse = n => { n = String(n || '').trim(); if (!n) return ''; const e = prodCats().find(c => norm(c) === norm(n)); if (e) n = e; S.pcats = prodCats(); if (!S.pcats.includes(n)) S.pcats.push(n); return n; };
const cartaOrd = () => { const c = prodCats(), o = p => { const i = c.indexOf(p.cat); return i < 0 ? 999 : i; }; const base = S.productos.slice().sort((a, b) => o(a) - o(b));
  if (catF || qF) return base;                                   /* dentro de una categoría o buscando: orden normal */
  const f = window.FinanceEngine.ventasCount(S.ventas || [], 30, Date.now());
  return base.slice().sort((a, b) => (f[b.id] || 0) - (f[a.id] || 0)); /* estable: lo más vendido primero, empates mantienen el orden por categoría */
};
function vCartaCats() { const c = prodCats(), n = k => S.productos.filter(p => (p.cat || '') === k).length, sin = n('');
  return head('Mis categorías', 'Agrupa lo que vendes con los nombres que tú quieras', true) + `<main><div class="card"><h2>Nueva categoría</h2>${fld('Nombre', 'cn', '', 'placeholder="Ej. Almuerzos, Bebidas frías, Para llevar…"')}<button class="btn w p" data-a="catNew">＋ Crear</button></div>
  ${c.length ? `<div class="card"><h2>En este orden aparecen al vender</h2>${c.map((k, i) => `<div class="li"><div style="display:flex;flex-direction:column;gap:.2rem"><button class="btn" style="padding:.1rem .6rem" data-a="catMove" data-i="${i}" data-m="-1">▲</button><button class="btn" style="padding:.1rem .6rem" data-a="catMove" data-i="${i}" data-m="1">▼</button></div><div class="g" data-a="catProds" data-i="${i}"><b>${esc(k)}</b><span class="sm mut">${pPl(n(k), 'producto')} · toca para elegirlos</span></div><button class="btn" data-a="catRen" data-i="${i}">✏️</button><button class="btn d" data-a="catDelAsk" data-i="${i}">✕</button></div>`).join('')}</div>` : '<div class="empty">Aún no tienes categorías. Crea la primera arriba: puedes llamarlas como quieras.</div>'}
  ${sin && c.length ? `<p class="sm mut">${pPl(sin, 'producto')} sin categoría. Toca una categoría para meterlos en ella.</p>` : ''}</main>`; }
const A_CATS = {
  catNew: () => { const n = val('cn').trim(); if (!n) return toast('Escribe el nombre'); if (prodCats().some(c => norm(c) === norm(n))) return toast('Esa categoría ya existe'); catUse(n); done('Categoría creada'); },
  catMove: d => { const c = prodCats(), i = +d.i, j = i + +d.m; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; S.pcats = c; done(); },
  catRen: d => { const k = prodCats()[+d.i]; sheet(`<h3>Cambiar el nombre</h3>${fld('Nombre de la categoría', 'cr', k)}<button class="btn w p" data-a="catRenOk" data-i="${d.i}">Guardar</button>`); },
  catRenOk: d => { const c = prodCats(), k = c[+d.i], n = val('cr').trim(); if (!n) return toast('Escribe el nombre'); if (c.some((x, i) => i !== +d.i && norm(x) === norm(n))) return toast('Ya hay una categoría con ese nombre');
    S.productos.forEach(p => { if (p.cat === k) p.cat = n; }); c[+d.i] = n; S.pcats = c; if (catF === k) catF = n; closeSheet(); done('Nombre cambiado'); },
  catDelAsk: d => { const k = prodCats()[+d.i]; sheet(`<h3>¿Quitar «${esc(k)}»?</h3><p class="sm mut">Los productos no se borran: quedan sin categoría.</p><button class="btn w d" data-a="catDel" data-i="${d.i}">Sí, quitar</button><button class="btn w" data-a="closeSheet">No</button>`); },
  catDel: d => { const c = prodCats(), k = c[+d.i]; S.productos.forEach(p => { if (p.cat === k) p.cat = ''; }); c.splice(+d.i, 1); S.pcats = c; closeSheet(); done('Categoría quitada'); },
  catProds: d => { const k = prodCats()[+d.i]; if (!S.productos.length) return toast('Primero añade productos a la carta');
    sheet(`<h3>${esc(k)}</h3><p class="sm mut">Marca lo que va en esta categoría.</p>${cartaOrd().map(p => `<label class="row" style="margin:.35rem 0;gap:.6rem"><input type="checkbox" id="cc_${p.id}"${p.cat === k ? ' checked' : ''} style="width:1.4rem;height:1.4rem"><span class="g">${esc(p.n)}${p.cat && p.cat !== k ? ` <span class="sm mut">(${esc(p.cat)})</span>` : ''}</span></label>`).join('')}<button class="btn w p" data-a="catProdsOk" data-i="${d.i}">Guardar</button>`); },
  catProdsOk: d => { const k = prodCats()[+d.i]; S.productos.forEach(p => { const e = document.getElementById('cc_' + p.id); if (!e) return; if (e.checked) p.cat = k; else if (p.cat === k) p.cat = ''; }); S.pcats = prodCats(); closeSheet(); done('Guardado'); }
};
function vCarta() {
  return head('La carta', 'De aquí salen las cuentas y el gasto de insumos', true) + `<main>${imgCard('carta', 'Mi carta en imagen', 'Guarda aquí la foto o el diseño de tu carta y envíala por WhatsApp con un toque, sin buscarla en la galería.', '<button class="btn w p" data-a="cartaShare" style="margin-bottom:.5rem">📤 Enviar carta por WhatsApp</button>')}${S.productos.length > 8 ? `<input class="q" value="${esc(qF)}" placeholder="🔎 Buscar…" style="margin-bottom:.6rem">` : ''}${S.productos.length ? `<div class="card">${cartaOrd().map((p, i, a) => { const c = costoPlato(p); return `${prodCats().length && (!i || (a[i - 1].cat || '') !== (p.cat || '')) ? `<h2 style="margin:${i ? '1rem' : '0'} 0 .2rem">${esc(p.cat || 'Sin categoría')}</h2>` : ''}<div class="li" data-n="${norm(p.n)}"${oculto(p.n)} data-a="prod" data-id="${p.id}"><div class="g"><b>${esc(p.n)}</b><span class="sm mut">${(p.combo || []).length ? 'Combo · ' : ''}${conCosto(p) ? `Me cuesta ${money(c)} · gano ${money(p.p - c)}` : 'Falta el costo o la receta'}</span></div><b>${money(p.p)}</b></div>`; }).join('')}</div>` : `<div class="empty">Toma una foto de tu carta y la app arma sola la lista. Luego solo revisas o agregas lo que falte.</div><button class="btn w p" data-a="ocrSrc" data-m="carta" style="margin-bottom:.5rem">📷 Importar mi carta de una foto</button>`}
  <button class="btn w p" data-a="prod">＋ Añadir a la carta</button><button class="btn w" data-a="ocrSrc" data-m="carta">📷 Importar de una foto</button><button class="btn w" data-a="go" data-v="cartacats">🗂️ Mis categorías</button></main>`;
}
function prodSheet(id) {
  const p = byId(S.productos, id) || { n: '', p: '', receta: [] };
  sheet(`<h3>${id ? 'Editar' : 'Nuevo en la carta'}</h3>${fld('Nombre', 'pn', p.n, 'placeholder="Ej. Hamburguesa sencilla"')}${fld('Precio de venta', 'pp', p.p, 'inputmode="numeric"')}<label for="pg2">Categoría</label><select id="pg2"><option value="">Sin categoría</option>${prodCats().map(c => `<option value="${esc(c)}"${p.cat === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>${fld('O crea una categoría nueva', 'pg3', '', 'placeholder="El nombre que tú quieras"')}${fld(rev() ? 'Cuánto me cuesta cada unidad' : 'Cuánto me cuesta hacerlo (si no le pones receta)', 'pc', rev() && revIns(p) ? Math.round(revIns(p).cu || 0) || '' : p.costo || '', 'inputmode="numeric"')}
  ${rev() ? revFields(p) : S.insumos.length ? `<label>Receta: ¿cuánto gasta de cada insumo?</label>${S.insumos.map(i => { const r = (p.receta || []).find(x => x.i === i.id); return `<div class="row" style="margin-bottom:.3rem"><div class="g">${esc(i.n)} <span class="mut sm">(${esc(i.u)})</span></div><input style="width:6rem" id="r_${i.id}" inputmode="decimal" value="${r ? r.q : ''}" placeholder="0"></div>`; }).join('')}` : '<p class="sm mut">Cuando registres insumos podrás ponerle receta para que se descuenten solos.</p>'}
  ${(l => l.length ? `<label>¿Es un combo? Cuántos trae de cada uno</label>${l.map(q => { const k = (p.combo || []).find(x => x.pid === q.id); return `<div class="row" style="margin-bottom:.3rem"><div class="g">${esc(q.n)} <span class="mut sm">(${money(q.p)})</span></div><input style="width:6rem" id="k_${q.id}" inputmode="numeric" value="${k ? k.c : ''}" placeholder="0"></div>`; }).join('')}` : '')(S.productos.filter(q => q.id !== id && !(q.combo || []).length))}
  <button class="btn w p" data-a="prodSave" data-id="${id || ''}">Guardar</button>${id ? `<button class="btn w d" data-a="prodDel" data-id="${id}">Quitar de la carta</button>` : ''}`);
}

function vInsumos() {
  return head('Insumos', 'Lo que tengo para preparar', true) + `<main>${S.insumos.length ? `<div class="card">${S.insumos.map(i => { const l = (i.lotes || []).filter(x => x.v && x.q > 0).sort((a, b) => a.v < b.v ? -1 : 1)[0], low = i.min > 0 && i.stock <= i.min, d = l ? ddiff(l.v, dkey()) : 99;
    return `<div class="li" data-a="ins" data-id="${i.id}"><div class="g"><b>${esc(i.n)}</b><span class="sm ${low || d <= S.diasAviso ? 'bad' : 'mut'}">${low ? 'Toca reponer' : 'Bien'}${l ? ' · vence ' + fdate(l.v) : ''}</span></div><b>${fmt.format(i.stock)} ${esc(i.u)}</b></div>`; }).join('')}</div>` : '<div class="empty">Anota aquí lo que compras para cocinar: pan, carne, salsas, gaseosas…</div>'}
  <button class="btn w p" data-a="insNew">＋ Nuevo insumo</button></main>`;
}
function insSheet(id) {
  const i = byId(S.insumos, id);
  sheet(`<h3>${esc(i.n)}</h3><p class="mut">Tengo ${fmt.format(i.stock)} ${esc(i.u)}${i.cu ? ' · cuesta ' + money(i.cu) + ' cada ' + esc(i.u) : ''}</p>
  ${(i.lotes || []).filter(l => l.v && l.q > 0).map(l => `<div class="sm">⏳ ${fmt.format(l.q)} ${esc(i.u)} vence el ${fdate(l.v)}</div>`).join('')}
  <button class="btn w p" data-a="compra" data-id="${id}">🛒 Compré más</button><button class="btn w" data-a="insEdit" data-id="${id}">Corregir cantidad o datos</button><button class="btn w d" data-a="insDel" data-id="${id}">Eliminar</button>`);
}
function insForm(id) {
  const i = byId(S.insumos, id) || { n: '', u: 'unidades', stock: '', min: '' };
  sheet(`<h3>${id ? 'Corregir' : 'Nuevo insumo'}</h3>${fld('Nombre', 'in', i.n, 'placeholder="Ej. Pan de hamburguesa"')}<label for="iu">Se mide en</label><select id="iu">${opts(['unidades', 'kilos', 'gramos', 'libras', 'litros', 'paquetes'], i.u)}</select>
  ${fld('Cuánto tengo ahora', 'is', i.stock, 'inputmode="decimal"')}${fld('Avisarme cuando queden', 'im', i.min, 'inputmode="decimal" placeholder="Ej. 10"')}${fld('De cada 100, ¿cuántos se dañan o se botan? (opcional)', 'ime', i.merma || '', 'inputmode="numeric" placeholder="0"')}<button class="btn w p" data-a="insSave" data-id="${id || ''}">Guardar</button>`);
}

function vPromos() {
  return head('Promociones', 'Dónde y cuándo sale más barato', true) + `<main>${S.promos.length ? `<div class="card">${S.promos.map(p => `<div class="li"><div class="g"><b>${esc(p.que)}</b><span class="sm mut">${esc(p.lugar)} · ${p.fecha ? fdate(p.fecha) : 'todos los ' + DIAS[p.dia]}${p.precio ? ' · ' + money(p.precio) : ''}</span></div><button class="btn s d" data-a="promoDel" data-id="${p.id}">Quitar</button></div>`).join('')}</div>` : '<div class="empty">Ej.: «Los martes en la plaza la carne sale más barata». Te aviso el día antes y ese día.</div>'}
  <button class="btn w p" data-a="promoNew">＋ Nueva promoción</button></main>`;
}

function vFijos() {
  const t = S.fijos.reduce((s, f) => s + f.m, 0);
  return head('Gastos fijos', 'Lo que se paga cada mes', true) + `<main><div class="card"><h2>Total al mes</h2><div class="big">${money(t)}</div><span class="sm mut">Para cubrirlos necesitas ganar ${money(t / 30)} libres al día.</span></div>
  ${S.fijos.length ? `<div class="card">${S.fijos.map(f => `<div class="li"><div class="g" data-a="fijo" data-id="${f.id}"><b>${esc(f.n)}</b><span class="sm mut">${money(f.m)} · día ${f.dia}</span></div>${fijoPago(f) ? '<span class="ok">✓ Pagado</span>' : `<button class="btn s p" data-a="fijoPagar" data-id="${f.id}">Pagar</button>`}</div>`).join('')}</div>` : ''}
  <div class="grid grid3">${FIJOS_PRE.filter(n => !S.fijos.some(f => f.n === n)).map(n => `<button class="btn s" data-a="fijo" data-n="${n}">＋ ${n}</button>`).join('')}<button class="btn s" data-a="fijo">＋ Otro</button></div></main>`;
}

function vGastos() {
  const g = S.gastos.filter(x => x.ts >= rango('mes')).reverse();
  return head('Gastos', 'Este mes: ' + money(g.reduce((s, x) => s + x.m, 0)), true) + `<main><button class="btn w p" data-a="gastoNew">＋ Anotar gasto</button>
  ${g.length ? `<div class="card" style="margin-top:.8rem">${g.map(x => `<div class="li"><div class="g"><b>${esc(x.c)}</b><span class="sm mut">${fdate(dkey(x.ts))} · ${esc(x.cat)}</span></div><b>${money(x.m)}</b><button class="btn s d" data-a="gastoDel" data-id="${x.id}">✕</button></div>`).join('')}</div>` : '<div class="empty">Sin gastos este mes.</div>'}</main>`;
}

function vFiados() {
  return head('Fiados', 'Quién me debe', true) + `<main>${S.clientes.length ? `<div class="card">${S.clientes.map(c => `<div class="li" data-a="go" data-v="cliente" data-id="${c.id}"><div class="g"><b>${esc(c.n)}</b></div><b class="${saldoCli(c) > 0 ? 'bad' : 'ok'}">${money(saldoCli(c))}</b></div>`).join('')}</div>` : '<div class="empty">Cuando cobres una venta como «Fiado», el cliente aparece aquí.</div>'}
  <button class="btn w" data-a="cliNew">＋ Nuevo cliente</button></main>`;
}
function vCliente(o) {
  const c = byId(S.clientes, o.id); if (!c) return vFiados();
  const s = saldoCli(c);
  return head(c.n, 'Debe ' + money(s), true) + `<main><div class="grid"><button class="btn p" data-a="abono" data-id="${c.id}">Abonó</button><button class="btn" data-a="cobroWa" data-id="${c.id}">Recordar por WhatsApp</button></div>
  <div class="card" style="margin-top:.8rem">${c.movs.slice().reverse().map(m => `<div class="li"><div class="g"><b>${m.t === 'fiado' ? 'Fiado' : 'Abono'}</b><span class="sm mut">${fdate(dkey(m.ts))}</span></div><b class="${m.t === 'fiado' ? 'bad' : 'ok'}">${money(m.m)}</b></div>`).join('') || '<div class="empty">Sin movimientos.</div>'}</div>
  ${fld('Teléfono (para WhatsApp)', 'ctel', c.tel, 'inputmode="tel"')}<button class="btn w" data-a="cliTel" data-id="${c.id}">Guardar teléfono</button>${s === 0 ? `<button class="btn w d" data-a="cliDel" data-id="${c.id}">Eliminar cliente</button>` : ''}</main>`;
}

/* Ventas separadas por categoría (pizzas, hamburguesas…): cuántas unidades y cuánta plata, con el detalle por producto. */
function ventasCat(desde) { const m = {};
  S.ventas.filter(v => v.ts >= desde).forEach(v => (v.items || []).forEach(i => { if (i.n === 'Domicilio' && !i.pid) return; const p = i.pid && byId(S.productos, i.pid), k = p ? p.cat || 'Sin categoría' : 'Otros valores', c = m[k] || (m[k] = { k, u: 0, t: 0, it: {} }), n = p ? p.n : i.n, e = c.it[n] || (c.it[n] = { u: 0, t: 0 }); c.u += i.c; c.t += i.p * i.c; e.u += i.c; e.t += i.p * i.c; }));
  const o = prodCats(); return Object.values(m).sort((a, b) => (o.indexOf(a.k) < 0 ? 999 : o.indexOf(a.k)) - (o.indexOf(b.k) < 0 ? 999 : o.indexOf(b.k)) || b.t - a.t); }
const PER_N = { dia: 'hoy', semana: 'los últimos 7 días', mes: 'este mes' };
const catTxt = c => `${S.negocio || 'Mi negocio'} · ${c.k} · ${PER_N[period]}\n` + Object.entries(c.it).sort((a, b) => b[1].u - a[1].u).map(x => `${fmt.format(x[1].u)} × ${x[0]}: ${money(x[1].t)}`).join('\n') + `\nTotal: ${fmt.format(c.u)} unidades · ${money(c.t)}`;
const A_VCAT = {
  catVer: d => { const c = ventasCat(rango(period)).find(x => x.k === d.k); if (!c) return; sheet(`<h3>${esc(c.k)}</h3><p class="sm mut">Vendido ${PER_N[period]}: <b>${fmt.format(c.u)} unidades · ${money(c.t)}</b></p>${Object.entries(c.it).sort((a, b) => b[1].u - a[1].u).map(x => `<div class="li"><div class="g"><b>${esc(x[0])}</b><span class="sm mut">${fmt.format(x[1].u)} unidades</span></div><b>${money(x[1].t)}</b></div>`).join('')}<button class="btn w p" data-a="catEnviar" data-k="${esc(c.k)}">📤 Enviar esta cuenta</button>`); },
  catEnviar: d => { const c = ventasCat(rango(period)).find(x => x.k === d.k); if (!c) return; const t = catTxt(c); NB ? NB.share(t) : toast(t); }
};
function vInformes() {
  const c = cuentas(rango(period)), top = Object.entries(c.top).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const dias = []; for (let i = 6; i >= 0; i--) { const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() - i); const k = dkey(a); dias.push([DIAS[a.getDay()].slice(0, 2), S.ventas.filter(v => dkey(v.ts) === k).reduce((s, v) => s + v.total, 0)]); }
  const mx = Math.max(1, ...dias.map(d => d[1])), pend = S.fijos.filter(f => !fijoPago(f)).reduce((s, f) => s + f.m, 0);
  return head('Informes', '', true) + `<main><div class="tabs">${[['dia', 'Hoy'], ['semana', '7 días'], ['mes', 'Mes']].map(p => `<button class="${period === p[0] ? 'on' : ''}" data-a="period" data-p="${p[0]}">${p[1]}</button>`).join('')}</div>
  <div class="card"><h2>Ganancia real</h2><div class="big ${c.real < 0 ? 'bad' : 'ok'}">${money(c.real)}</div>${desglose(c)}<div class="stats" style="margin-top:.7rem"><div class="stat">Vendido<b>${money(c.ventas)}</b></div><div class="stat">Gastado<b>${money(c.gastos)}</b></div><div class="stat">Efectivo<b>${money(c.efectivo)}</b></div><div class="stat">Transferencia<b>${money(c.transfer)}</b></div><div class="stat">Fiado<b>${money(c.fiado)}</b></div><div class="stat">Ventas<b>${c.n}</b></div></div>
  ${period === 'mes' && pend ? `<p class="sm mut">Aún faltan por pagar ${money(pend)} de gastos fijos este mes.</p>` : ''}</div>
  <button class="btn w" data-a="pdf" data-k="neg">📄 Guardar este informe en PDF</button>
  <div class="card"><h2>Ventas de los últimos 7 días</h2><div class="bars">${dias.map(d => `<div><i style="height:${Math.round(d[1] / mx * 100)}%"></i>${d[0]}</div>`).join('')}</div></div>
  ${(vc => vc.length ? `<div class="card"><h2>Ventas por categoría</h2><p class="sm mut" style="margin:0 0 .3rem">Toca una para ver su cuenta aparte.</p>${vc.map(x => `<div class="li" data-a="catVer" data-k="${esc(x.k)}"><div class="g"><b>${esc(x.k)}</b><span class="sm mut">${fmt.format(x.u)} unidades</span></div><b>${money(x.t)}</b><span class="mut">›</span></div>`).join('')}${prodCats().length ? '' : '<p class="sm mut">Crea tus categorías en Carta y precios › Mis categorías para separar las ventas.</p>'}</div>` : '')(ventasCat(rango(period)))}
  ${top.length ? `<div class="card"><h2>Lo que más se vende</h2>${top.map(t => `<div class="li"><div class="g">${esc(t[0])}</div><b>${fmt.format(t[1])}</b></div>`).join('')}</div>` : ''}
  ${(pm => pm.length ? `<div class="card"><h2>Por mesero o repartidor</h2>${pm.map(x => `<div class="li"><div class="g"><b>${esc(x[0])}</b><span class="sm mut">${x[1].n} pedido${x[1].n === 1 ? '' : 's'}${x[1].p ? ' · propinas ' + money(x[1].p) : ''}</span></div><b>${money(x[1].t)}</b></div>`).join('')}</div>` : '')(porMesero(rango(period)))}
  ${(dv => dv.length ? `<div class="card"><h2>Domicilios</h2><div class="row"><div class="g">${dv.length} entregado${dv.length === 1 ? '' : 's'}</div><b>${money(dv.reduce((a, v) => a + v.total, 0))}</b></div></div>` : '')(S.ventas.filter(v => v.ts >= rango(period) && v.dom))}
  ${S.cierres.length ? `<div class="card"><h2>Últimos cierres de caja</h2>${S.cierres.slice(-5).reverse().map(x => { const df = x.esp == null ? null : x.contado - x.esp; return `<div class="li"><div class="g">${fdate(x.d)}<span class="sm mut"> · contado ${money(x.contado)}</span></div><b class="${df < 0 ? 'bad' : 'ok'}">${df == null ? '' : df === 0 ? 'Cuadró ✓' : df > 0 ? 'Sobró ' + money(df) : 'Faltó ' + money(-df)}</b></div>`; }).join('')}</div>` : ''}
  <button class="btn w p" data-a="informeShare">Enviar resumen por WhatsApp</button><button class="btn w" data-a="informePdf">Guardar o imprimir en PDF</button></main>`;
}

function vPersonal(root) {
  const d = rango('mes'), m = S.pers.filter(x => x.ts >= d), ing = m.filter(x => x.t === 'in').reduce((s, x) => s + x.m, 0), gas = m.filter(x => x.t === 'out').reduce((s, x) => s + x.m, 0);
  const cats = {}; m.filter(x => x.t === 'out').forEach(x => cats[x.cat] = (cats[x.cat] || 0) + x.m);
  const pc = S.presu ? Math.min(100, Math.round(gas / S.presu * 100)) : 0;
  return head('Mis finanzas', 'Este mes', !root) + `<main><div class="card hero"><h2>Me queda</h2><div class="big ${ing - gas < 0 ? 'bad' : 'ok'}">${money(ing - gas)}</div><div class="stats" style="margin-top:.7rem"><div class="stat">Entró<b>${money(ing)}</b></div><div class="stat">Gasté<b>${money(gas)}</b></div></div>
  ${S.presu ? `<p class="sm mut" style="margin:.7rem 0 0">Llevas ${money(gas)} de ${money(S.presu)} que te propusiste gastar</p><div class="bar"><i class="${gas > S.presu ? 'over' : ''}" style="width:${pc}%"></i></div>` : ''}<button class="btn w s" data-a="presu">${S.presu ? 'Cambiar' : 'Ponerme'} un tope de gasto</button></div>
  <div class="grid"><button class="btn p" data-a="persNew" data-t="in">＋ Entró plata</button><button class="btn d" data-a="persNew" data-t="out">− Gasté</button></div>
  ${Object.keys(cats).length ? `<div class="card" style="margin-top:.8rem"><h2>En qué se me fue</h2>${Object.entries(cats).sort((a, b) => b[1] - a[1]).map(c => `<div class="li"><div class="g">${esc(c[0])}</div><b>${money(c[1])}</b></div>`).join('')}</div>` : ''}
  <div class="card" style="margin-top:.8rem"><h2>Movimientos</h2>${m.slice().reverse().map(x => `<div class="li"><div class="g"><b>${esc(x.nota || x.cat)}</b><span class="sm mut">${fdate(dkey(x.ts))} · ${esc(x.cat)}</span></div><b class="${x.t === 'in' ? 'ok' : 'bad'}">${money(x.t === 'in' ? x.m : -x.m)}</b><button class="btn s d" data-a="persDel" data-id="${x.id}">✕</button></div>`).join('') || '<div class="empty">Anota lo que entra y lo que gastas. Con eso basta.</div>'}</div></main>`;
}

const FONDOS = [['', 'Sin foto'], ['billetes', 'Billetes'], ['comida', 'Comida'], ['especias', 'Especias'], ['ciudad', 'Ciudad'], ['playa', 'Playa'], ['oficina', 'Oficina']];
const SET_META = () => [
  ['uso', '🧩', '¿Qué uso?', 'Cómo trabajas: venta, mesas, pedidos, personal'],
  ['apariencia', '🎨', 'Apariencia y letra', 'Tema, tamaño de letra y días de aviso'],
  ['avisos', '⏰', 'Horas de los avisos', 'A qué hora te avisa cada cosa'],
  ['recibo', '🧾', 'Recibo para imprimir', 'Título y mensaje del recibo'],
  ['impresora', '🖨️', 'Impresora de tirilla', 'Imprimir recibos por Bluetooth'],
  ['excel', '📥', 'Mis datos en Excel', 'Importar de Excel o CSV'],
  ['copia', '💾', 'Copia de seguridad', 'Guardar y recuperar (Drive u OneDrive)'],
  ['seguridad', '🔒', 'PIN', 'Proteger la app para abrir'],
  ['licencia', '🔑', 'Licencia', 'Ver o cambiar tu licencia'],
  ['guia', '🧭', 'Guía y ayuda', 'Repasar la app paso a paso'],
].concat(NB && NB.canUpdate && NB.canUpdate() ? [['updates', '⬆️', 'Actualizaciones', 'Buscar una versión nueva de la app']] : []).concat(LIC.tech ? [['tecnico', '🧰', 'Técnico', 'Demostración y generar licencias']] : []);

function setHtml(id) {
  const pin = NB ? NB.hasPin() : false, chk = (k, t, s) => `<div class="li" data-a="modo" data-k="${k}"><div class="g"><b>${t}</b><span class="sm mut">${s}</span></div><b class="${S.modos[k] ? 'ok' : 'mut'}">${S.modos[k] ? 'Sí ✓' : 'No'}</b></div>`;
  switch (id) {
    case 'uso': return `<div class="card"><h2>¿Qué uso?</h2>${chk('venta', 'Venta rápida', 'Carretilla, puesto, mostrador')}${chk('mesas', 'Mesas y comandas', 'Negocio con mesas')}${chk('dom', 'Pedidos de clientes', 'WhatsApp, domicilios y para recoger')}${chk('personal', 'Mis finanzas', 'Mi plata personal')}</div>${biz() ? '<button class="btn w" data-a="tab" data-v="negocio">🏪 Ir a Mi negocio (datos, carta, empleados…)</button>' : ''}`;
    case 'apariencia': return `<div class="card"><h2>Fondo</h2><p class="sm mut">Una imagen a toda la pantalla; la app queda en cristal encima. ¿Te distrae? Elige <b>Sin foto</b> para un fondo limpio. Toca para probar.</p><div class="fgrid">${FONDOS.map(f => `<button class="fthumb${(S.fondo == null ? 'oficina' : S.fondo) === f[0] ? ' on' : ''}" data-a="fondo" data-k="${f[0]}" style="${f[0] ? `background-image:url('fondos/${f[0]}.webp')` : 'background:linear-gradient(150deg,var(--b2),var(--base))'}"><span>${f[1]}</span></button>`).join('')}</div></div>
      <div class="card"><h2>Tamaño de letra</h2><div class="tabs">${['Normal', 'Grande', 'Muy grande'].map((t, i) => `<button class="${S.fs === i ? 'on' : ''}" data-a="fs" data-i="${i}">${t}</button>`).join('')}</div><label for="da">Avisar vencimientos con cuántos días de anticipación</label><select id="da" data-ch="dias">${[1, 2, 3, 5, 7].map(n => `<option${S.diasAviso === n ? ' selected' : ''}>${n}</option>`).join('')}</select></div>`;
    case 'avisos': return `<div class="card"><h2>Horas de los avisos</h2><p class="sm mut">Cada grupo te avisa a la hora que tú elijas. No pueden sonar dos a la misma hora.</p>${Object.keys(G_AV).map(g => { const c = horas()[g]; return `<div class="li"><span style="font-size:1.4rem">${G_AV[g][0]}</span><div class="g"><b>${G_AV[g][1]}</b><span class="sm mut">${G_AV[g][2]}</span><label class="sm"><input type="checkbox" id="ho_${g}"${c.on ? ' checked' : ''}> Avisarme</label></div><input type="time" id="hh_${g}" value="${c.h}" style="width:8.2rem"></div>`; }).join('')}<button class="btn w p" data-a="horasOk">Guardar horas</button></div>`;
    case 'recibo': return `<div class="card"><h2>Recibo para imprimir</h2>${fld('Título', 'dti', S.doc.titulo)}${fld('Mensaje al final', 'dpi', S.doc.pie)}<button class="btn w s" data-a="docSave">Guardar</button><button class="btn w s" data-a="recibo" data-demo="1">Ver un recibo de ejemplo</button></div>`;
    case 'impresora': return `<div class="card"><h2>Impresora de tirilla</h2><p class="sm mut">${S.imp && S.imp.a ? 'Conectada: <b>' + esc(S.imp.n) + '</b> · papel de ' + (S.imp.w === 48 ? '80' : '58') + ' mm. Recibos, cuentas y comandas salen directo por ella.' : 'La impresora pequeña de recibos, por Bluetooth. Sin impresora, se usa la impresión normal del teléfono.'}</p><button class="btn w" data-a="impPick">${S.imp && S.imp.a ? 'Cambiar impresora' : '🖨️ Conectar impresora'}</button>${S.imp && S.imp.a ? `<div class="tabs">${[[32, 'Papel 58 mm'], [48, 'Papel 80 mm']].map(t => `<button class="${(S.imp.w || 32) === t[0] ? 'on' : ''}" data-a="impW" data-w="${t[0]}">${t[1]}</button>`).join('')}</div><div class="grid2"><button class="btn p" data-a="impTest">Imprimir prueba</button><button class="btn d" data-a="impOff">Quitar</button></div>` : ''}</div>`;
    case 'excel': return `<div class="card"><h2>Mis datos en Excel</h2><button class="btn w" data-a="go" data-v="excel">📥 Importar de Excel o CSV</button></div>`;
    case 'copia': return `<div class="card"><h2>Copia de seguridad</h2><p class="sm"><b>${S.bkTs ? 'Última copia: ' + fdate(dkey(S.bkTs)) : 'Aún no has guardado ninguna copia'}</b></p><p class="sm mut">${S.bkPass ? 'Copia automática activada: cada día, al abrir la app, se actualiza sola en el mismo archivo. ' : 'Guarda la primera copia y desde ahí se actualiza sola cada día. '}Se guarda un archivo protegido con contraseña. En la pantalla que se abre, elige <b>Drive</b> o <b>OneDrive</b> para tenerla en la nube.</p><button class="btn w p" data-a="bk" data-k="export">Guardar copia (Drive u OneDrive)</button><button class="btn w" data-a="bk" data-k="import">Recuperar una copia</button></div>`;
    case 'seguridad': return `<div class="card"><h2>PIN</h2><p class="sm mut">Pide un PIN cada vez que abres la app.</p><button class="btn w" data-a="pin">${pin ? 'Quitar PIN' : 'Poner PIN para abrir'}</button></div>`;
    case 'licencia': return `<div class="card"><h2>Licencia</h2><p>${esc(LIC.detail || '')}${LIC.until ? ' Hasta ' + fdate(LIC.until) + '.' : ''}</p>${LIC.tech ? '<p class="sm mut">Versión Técnico: acceso completo.</p>' : '<button class="btn w" data-a="go" data-v="licencia">Ver o cambiar licencia</button>'}</div>`;
    case 'guia': return `<div class="card"><h2>Guía de la app</h2><p class="sm mut">Un recorrido corto que te muestra, paso a paso, cómo usar Finance: vender, pedidos, cuentas y más.</p><button class="btn w p" data-a="tour">🧭 Repasar la guía de la app</button></div>`;
    case 'updates': { const u = window.__fUpd; return `<div class="card"><h2>Actualizaciones</h2><p class="sm mut">Finance revisa por internet si hay una versión nueva. Tus datos <b>no se envían</b>: solo se descarga la app y se verifica su firma antes de instalar.</p><p class="sm"><b>Versión instalada: ${NB && NB.verName ? esc(NB.verName()) : '—'}</b></p><div class="card" style="background:rgba(255,255,255,.04)"><h2 style="font-size:1rem">¿Me toca reinstalar?</h2><p class="sm mut">No. La app <b>se actualiza sola</b>: ella descarga la versión nueva por dentro. Tú no bajas nada ni borras la app. Solo aparece el aviso de Android «¿Actualizar?» y tocas <b>Instalar</b> una vez. Se pone encima de la que ya tienes y <b>tus datos quedan intactos</b>. La primera vez Android pide permiso de «instalar apps»: lo activas una sola vez y listo.</p></div>${u ? `<div class="card"><h2>⬆️ Nueva versión ${esc(u.versionName || '')}</h2><p class="sm">${esc(u.notas || '')}</p><button class="btn w p" data-a="doupd">Actualizar ahora</button><button class="btn w" data-a="updlater">Ahora no</button></div>` : '<button class="btn w p" data-a="chkupd">Buscar actualización</button>'}</div>`; }
    case 'tecnico': return `<div class="card"><h2>Demostración (Técnico)</h2><p class="sm mut">Para mostrar la app con un negocio de ejemplo ya lleno.</p><button class="btn w" data-a="demoAsk">Cargar datos de demostración</button></div><div class="card"><h2>Gerencia</h2><p class="sm mut">Generar licencias de Finance Mobile y ver las entregadas.</p><button class="btn w p" data-a="go" data-v="ger">🧰 Abrir Gerencia</button></div><div class="card"><h2>Descargas del APK</h2><p class="sm mut">Cuántas veces se ha descargado el APK desde GitHub, por versión.</p><button class="btn w" data-a="updstats">📊 Ver descargas</button></div>`;
  }
  return '';
}
function vSetSec(c) { const m = SET_META().find(x => x[0] === c.sec); return head(m ? m[2] : 'Ajustes', '', true) + `<main>${setHtml(c.sec)}</main>`; }
function vAjustes() {
  return head('Ajustes', '', true) + `<main><div class="card"><div class="li" data-a="go" data-v="rapidos"><span style="font-size:1.4rem">✏️</span><div class="g"><b>Accesos rápidos</b><span class="sm mut">Qué opciones tener a la mano en el inicio</span></div><span class="mut">›</span></div></div>
  <div class="card">${SET_META().map(r => `<div class="li" data-a="setsec" data-k="${r[0]}"><span style="font-size:1.4rem">${r[1]}</span><div class="g"><b>${r[2]}</b><span class="sm mut">${r[3]}</span></div><span class="mut">›</span></div>`).join('')}</div>
  <button class="btn w" data-a="go" data-v="acerca">ℹ️ Acerca de Finance y DREAMHELL</button>
  <p class="center sm mut">Finance Mobile 1.1 · DREAMHELL<br>Desarrollador: Abraham Nader</p></main>`;
}

function vLicencia(o) {
  const m = licM = typeof o === 'string' ? o : o && MODS[o.id] ? o.id : sMod(), ot = m === 'P' ? 'N' : 'P', x = LICM(m), y = LICM(ot), st = z => z.active ? 'vigente' + (z.until ? ' hasta el ' + fdate(z.until) : '') : z.kind === 'expired' ? 'vencida' : 'sin licencia';
  return head('Licencia', MODS[m], LIC.active && !!V.stack.length) + `<main><div class="card"><h2>Licencia de ${MODS[m]}</h2><p>${esc(x.detail || 'Este uso necesita su propia licencia.')}${x.active && x.until ? ' Hasta el ' + fdate(x.until) + '.' : ''}</p><p class="sm mut">Cada uso lleva su propia licencia, atada a este teléfono. ${MODS[ot]}: ${st(y)}.</p><p class="sm mut">Prueba de 7 días, o planes de 1 mes, 6 meses o 1 año. Tus datos no se borran al vencer: vuelven cuando actives la licencia.</p><button class="btn w p" data-a="licWa">📲 Pedir licencia por WhatsApp</button><p class="center sm mut">WhatsApp: <b>${OWNER_USER}</b></p><h2 style="margin-top:1rem">Código de este teléfono</h2><div class="code">${esc(LIC.id)}</div><button class="btn w" data-a="copyId">Copiar código</button><p class="sm mut">Envía este código a quien te entregó la app y pega aquí la licencia que te devuelva.</p>
  <label for="lt">Licencia</label><textarea id="lt" rows="4"></textarea><button class="btn w p" data-a="activar">Activar</button></div>
  <button class="btn w" data-a="bk" data-k="export">Guardar copia de mis datos</button></main>`;
}
function vSetup() {
  if (S.mod === 'P') return head('Finance Mobile', 'Tus préstamos claros, sin cuaderno') + `<main>${setupMod()}<div class="card"><p>Vas a llevar tus préstamos: clientes, cobros del día, ruta, caja, socios e informes.</p>${fld('Nombre de tu negocio (opcional)', 'neg', S.negocio)}<button class="btn w p" data-a="setupOk">Empezar</button></div></main>`;
  const c = (k, e, t, x) => `<button class="tile${S.modos[k] ? ' sel' : ''}" data-a="modo" data-k="${k}"><span class="e">${e}</span>${t}<small>${x}</small></button>`;
  return head('Finance Mobile', 'Tus cuentas claras, sin cuaderno') + `<main>${setupMod()}<div class="card"><h2>¿Cómo quieres empezar?</h2><div class="grid"><button class="tile${S.simple ? ' sel' : ''}" data-a="simple" data-s="1"><span class="e">✍️</span>Sencillo<small>Solo anoto lo que vendo y lo que gasto</small></button><button class="tile${S.simple ? '' : ' sel'}" data-a="simple" data-s="0"><span class="e">🏪</span>Completo<small>Carta, pedidos, insumos, empleados</small></button></div>
  ${S.simple ? '' : `<h2 style="margin-top:1rem">¿Cómo vendes?</h2><p class="sm mut">Puedes marcar varias y cambiarlas después.</p><div class="grid">${c('venta', '🛒', 'Vendo al paso', 'Mostrador, puesto, tienda')}${c('mesas', '🍽️', 'Tengo mesas', 'Restaurante o comida')}${c('dom', '🛵', 'Me piden por WhatsApp', 'Domicilios y para recoger')}${c('personal', '👛', 'Mi plata', 'Finanzas personales')}</div>
  <label for="stipo">¿Qué tipo de negocio es?</label><select id="stipo" data-ch="stipo"><option value="">— Elegir —</option>${opts(TIPOS, S.neg.tipo)}</select>${PLANT[S.neg.tipo] ? '<label style="display:flex;gap:.6rem;align-items:center"><input type="checkbox" id="sej" checked style="width:1.4rem;height:1.4rem"><span>Cargar una carta de ejemplo (después le cambio nombres y precios)</span></label>' : ''}`}
  ${fld('Nombre de tu negocio (opcional)', 'neg', S.negocio, 'placeholder="Ej. Perros Don Julio"')}<button class="btn w p" data-a="setupOk">Empezar</button></div></main>`;
}
function vLock() {
  return head('Finance Mobile', 'Escribe tu PIN') + `<main><div class="card"><input id="pinin" class="pin" type="password" inputmode="numeric" maxlength="8"><button class="btn w p" data-a="unlock">Entrar</button><button class="btn w s" data-a="pinOlvido">Olvidé mi PIN</button></div></main>`;
}

const msel = id => `<label for="${id}">¿Cómo se pagó?</label><select id="${id}"><option value="efectivo">Efectivo (plata física)</option><option value="transfer">Transferencia</option></select>`;
function movimientos(desde) {
  const a = [];
  S.ventas.filter(v => v.ts >= desde && v.pago !== 'fiado').forEach(v => a.push({ ts: v.ts, m: v.total, medio: v.pago, d: 'Venta' + (v.mesa ? ' · ' + v.mesa : '') + (v.ref ? ' · ' + v.ref : '') }));
  S.ventas.filter(v => v.ts >= desde && v.prop && v.pago !== 'fiado').forEach(v => a.push({ ts: v.ts + 1, m: v.prop, medio: v.pago, d: 'Propina' + (v.mesa ? ' · ' + v.mesa : '') }));
  S.clientes.forEach(c => c.movs.filter(m => m.t === 'abono' && m.ts >= desde).forEach(m => a.push({ ts: m.ts, m: m.m, medio: m.medio || 'efectivo', d: 'Abono de ' + c.n })));
  S.gastos.filter(g => g.ts >= desde).forEach(g => a.push({ ts: g.ts, m: -g.m, medio: g.medio || 'efectivo', d: g.c }));
  return a.sort((x, y) => y.ts - x.ts);
}
function vPagos() {
  const mv = movimientos(rango(period)), box = (k, t, e) => { const x = mv.filter(m => m.medio === k), i = x.filter(m => m.m > 0).reduce((s, m) => s + m.m, 0), o = x.filter(m => m.m < 0).reduce((s, m) => s - m.m, 0);
    return `<div class="card"><h2>${e} ${t}</h2><div class="big ${i - o < 0 ? 'bad' : 'ok'}">${money(i - o)}</div><div class="stats" style="margin-top:.6rem"><div class="stat">Entró<b>${money(i)}</b></div><div class="stat">Salió<b>${money(o)}</b></div></div></div>`; };
  const l = mv.filter(m => !pagoF || m.medio === pagoF);
  return head('Pagos', 'Plata física y transferencias', true) + `<main><div class="tabs">${[['dia', 'Hoy'], ['semana', '7 días'], ['mes', 'Mes']].map(p => `<button class="${period === p[0] ? 'on' : ''}" data-a="period" data-p="${p[0]}">${p[1]}</button>`).join('')}</div>
  ${box('efectivo', 'Efectivo', '💵')}${box('transfer', 'Transferencias', '📲')}
  <div class="grid"><button class="btn p" data-a="pagoIn">＋ Me pagaron</button><button class="btn d" data-a="gastoNew">− Pagué</button></div><button class="btn w" data-a="retiro">👛 Saqué plata para mí</button>
  <div class="tabs" style="margin-top:.8rem">${[['', 'Todos'], ['efectivo', 'Efectivo'], ['transfer', 'Transf.']].map(p => `<button class="${pagoF === p[0] ? 'on' : ''}" data-a="pagoF" data-p="${p[0]}">${p[1]}</button>`).join('')}</div>
  <div class="card">${l.map(m => `<div class="li"><span>${m.medio === 'transfer' ? '📲' : '💵'}</span><div class="g"><b>${esc(m.d)}</b><span class="sm mut">${fdate(dkey(m.ts))} ${new Date(m.ts).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</span></div><b class="${m.m < 0 ? 'bad' : 'ok'}">${money(m.m)}</b></div>`).join('') || '<div class="empty">Sin pagos en este periodo.</div>'}</div></main>`;
}
function vLista() {
  const faltan = S.insumos.filter(i => i.min > 0 && i.stock <= i.min && !S.lista.some(x => x.ins === i.id && !x.ok));
  const promo = n => { const k = norm(n), p = S.promos.find(p => k && (norm(p.que).includes(k) || k.includes(norm(p.que)))); return p ? ` · 🏷️ ${esc(p.lugar)}, ${p.fecha ? fdate(p.fecha) : 'los ' + DIAS[p.dia]}` : ''; };
  return head('Lista de compras', S.lista.filter(x => !x.ok).length + ' por comprar', true) + `<main>
  ${faltan.length ? `<div class="warn">Se están acabando: ${esc(faltan.map(i => i.n).join(', '))}.<button class="btn w p" data-a="listaAuto">Añadirlos a la lista</button></div>` : ''}
  ${S.lista.length ? `<div class="card">${S.lista.map(x => `<div class="li" data-a="listaOk" data-id="${x.id}"><span style="font-size:1.5rem">${x.ok ? '✅' : '⬜'}</span><div class="g"><b style="${x.ok ? 'text-decoration:line-through;opacity:.5' : ''}">${esc(x.n)}</b><span class="sm mut">${esc(x.q || '')}${x.ok ? '' : promo(x.n)}</span></div></div>`).join('')}</div>` : '<div class="empty">Anota aquí lo que hay que comprar. Lo que se esté acabando en insumos te lo propongo yo.</div>'}
  <button class="btn w p" data-a="listaNew">＋ Añadir a la lista</button>${S.lista.length ? '<div class="grid" style="margin-top:.6rem"><button class="btn" data-a="listaShare">Compartir lista</button><button class="btn d" data-a="listaClean">Quitar lo comprado</button></div>' : ''}
  <p class="sm mut center">Al marcar un insumo como comprado te pido cantidad, precio y vencimiento.</p></main>`;
}

/* ---------- Lector de papeles (OCR) ---------- */
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
const sing = w => w.length > 3 ? w.replace(/(es|s)$/, '') : w;
const NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
function lev(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; for (let j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1])) : j; } return d[a.length][b.length]; }
/* Busca en una lista (carta o insumos) el nombre que mejor calza con el renglón; tolera una letra mal leída. */
function calza(linea, lista) { return window.FinanceEngine.calza(linea, lista); }
const montos = l => (l.match(/\d{1,3}(?:[.,]\d{3})+|\d+/g) || []).map(x => +x.replace(/[.,]/g, '')).filter(n => n >= 100 && n < 1e8);
function cant(l) { return window.FinanceEngine.cant(l); }
function leerComanda(t) { return window.FinanceEngine.leerComanda(t, S.productos); }
function leerFactura(t) {
  const ls = t.split('\n').map(l => l.trim()).filter(Boolean), tl = ls.filter(l => /total/i.test(l) && !/sub/i.test(l)).flatMap(montos);
  const ins = []; ls.forEach(l => { const i = calza(l, S.insumos), a = montos(l); if (i && !ins.some(x => x.id === i.id)) { const q = (l.replace(',', '.').match(/^\s*(\d{1,3}(?:\.\d{1,2})?)\b(?!\.?\d{3})/) || [])[1]; ins.push({ id: i.id, n: i.n, u: i.u, q: q ? +q : '', m: a.length ? a[a.length - 1] : '' }); } });
  return { total: tl.length ? Math.max(...tl) : Math.max(0, ...ls.flatMap(montos)), lugar: (ls.find(l => /[a-zA-Z]{3}/.test(l)) || '').slice(0, 40), ins };
}
function leerApunte(t) { return t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const a = montos(l); return a.length && !/total/i.test(l) ? { t: l.replace(/[$\s]*[\d.,]+\s*$/, '').trim() || 'Valor', m: a[a.length - 1] } : null; }).filter(Boolean); }
function ocrLeido(t) {
  if (ocrModo === 'comanda') {
    const r = leerComanda(t); if (!r.items.length) return sheet(`<h3>No encontré platos</h3><p class="mut">Leí esto:</p><div class="code">${esc(t)}</div><button class="btn w" data-a="closeSheet">Cerrar</button>`);
    ocrTmp = r.items;
    sheet(`<h3>Esto leí. Revísalo</h3>${r.items.map((i, k) => `<div class="row" style="margin-bottom:.4rem"><input id="oq${k}" style="width:4rem" inputmode="numeric" value="${i.c}"><div class="g"><b>${esc(i.n)}</b></div><b>${money(i.p)}</b></div>`).join('')}<p class="sm mut">Pon 0 en lo que no va.${r.no.length ? ' No entendí: ' + esc(r.no.join(' / ')) : ''}</p><p class="big center">${money(total(r.items))}</p><button class="btn w p" data-a="ocrComanda">Pasar al pedido</button>`);
  } else if (ocrModo === 'factura') {
    const r = leerFactura(t); ocrTmp = r.ins;
    sheet(`<h3>Factura de compra</h3>${fld('Total que pagué', 'ft', r.total || '', 'inputmode="numeric"')}${fld('Dónde / qué fue', 'fl', r.lugar)}${msel('fmed')}${r.ins.length ? '<label>Insumos que reconocí (cantidad que entra)</label>' + r.ins.map((i, k) => `<div class="row" style="margin-bottom:.4rem"><div class="g">${esc(i.n)} <span class="sm mut">(${esc(i.u)})${i.m ? ' · ' + money(i.m) : ''}</span></div><input id="fq${k}" style="width:5rem" inputmode="decimal" value="${i.q}" placeholder="0"></div>`).join('') : '<p class="sm mut">No reconocí insumos tuyos en la factura; se anota solo el gasto.</p>'}<button class="btn w p" data-a="ocrFactura">Guardar compra</button>`);
  } else if (ocrModo === 'carta') {
    const r = window.FinanceEngine.parseCarta(t); if (!r.items.length) return sheet(`<h3>No encontré productos</h3><p class="mut">Necesito una línea por plato con su precio. Esto leí:</p><div class="code">${esc(t)}</div><button class="btn w" data-a="closeSheet">Cerrar</button>`);
    ocrTmp = r.items;
    sheet(`<h3>Tu carta</h3><p class="sm mut">Encontré ${r.items.length}. Revisa nombre, precio y grupo; borra el precio de lo que no es un plato. Después agregas lo que falte con «＋».</p>${r.items.map((i, k) => `<div class="row" style="gap:.3rem;margin-bottom:.4rem"><input id="cn${k}" value="${esc(i.n)}" style="flex:1" placeholder="Nombre"><input id="cp${k}" inputmode="numeric" value="${i.p}" style="width:5rem" placeholder="$"><input id="cg${k}" value="${esc(i.cat || '')}" style="width:5.5rem" placeholder="Grupo"></div>`).join('')}<button class="btn w p" data-a="ocrCarta">Crear en la carta</button>`);
  } else {
    const r = leerApunte(t); if (!r.length) return sheet(`<h3>No encontré valores</h3><div class="code">${esc(t)}</div><button class="btn w" data-a="closeSheet">Cerrar</button>`);
    ocrTmp = r;
    sheet(`<h3>Cuentas del apunte</h3>${r.map((x, k) => `<div class="row" style="margin-bottom:.4rem"><div class="g">${esc(x.t)}</div><input class="am" id="am${k}" style="width:7rem" inputmode="numeric" value="${x.m}"></div>`).join('')}<p class="big center" id="apt">${money(r.reduce((s, x) => s + x.m, 0))}</p>${msel('amed')}<div class="grid"><button class="btn p" data-a="ocrApunte" data-t="venta">Es lo que vendí</button><button class="btn d" data-a="ocrApunte" data-t="gasto">Es lo que gasté</button></div>`);
  }
}

/* Modelo de recibo: angosto (sirve en impresora térmica de 58/80 mm y en hoja carta). */
function reciboHtml(v) {
  const d = S.doc, f = new Date(v.ts), pago = { efectivo: 'Efectivo', transfer: 'Transferencia', fiado: 'Fiado (pendiente de pago)' }[v.pago] || '';
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
@page{margin:6mm}body{font-family:Arial,Helvetica,sans-serif;color:#000;margin:0}
.r{max-width:72mm;margin:0 auto;font-size:11pt}
h1{font-size:15pt;margin:0;text-align:center}h2{font-size:11pt;margin:2mm 0;text-align:center;letter-spacing:.5px}
.c{text-align:center;font-size:9.5pt}.l{border-top:1px dashed #000;margin:2.5mm 0}
table{width:100%;border-collapse:collapse}td{padding:.8mm 0;vertical-align:top}td.n{text-align:right;white-space:nowrap;padding-left:2mm}
th{font-size:9pt;text-align:left;border-bottom:1px solid #000;padding-bottom:1mm}th.n{text-align:right}
.t td{font-size:14pt;font-weight:bold;padding-top:1.5mm}.s{font-size:9pt}
</style></head><body><div class="r">
${imgSrc('logo') ? `<img src="${imgSrc('logo')}" style="display:block;max-width:60mm;max-height:24mm;margin:0 auto 2mm">` : ''}<h1>${esc(S.negocio || 'Mi negocio')}</h1>
<div class="c">${[d.nit && 'NIT/CC ' + esc(d.nit), esc(d.dir), d.tel && 'Tel. ' + esc(d.tel), esc(d.extra || '')].filter(Boolean).join('<br>')}</div>
<div class="l"></div><h2>${esc(d.titulo || 'Recibo de venta').toUpperCase()}${v.num ? ' N.º ' + String(v.num).padStart(4, '0') : ''}</h2>${v.vend ? '<div class="s" style="text-align:center">Atendió: ' + esc(v.vend) + '</div>' : ''}
<div class="s">Fecha: ${fdate(dkey(v.ts))} ${p2(f.getHours())}:${p2(f.getMinutes())}${v.mesa ? '<br>' + esc(v.mesa) : ''}${v.dir ? '<br>Dirección: ' + esc(v.dir) : ''}${v.mesN ? '<br>Atendió: ' + esc(v.mesN) : ''}${v.cliN ? '<br>Cliente: ' + esc(v.cliN) : ''}</div>
<div class="l"></div><table><tr><th>Cant.</th><th>Descripción</th><th class="n">Valor</th></tr>
${v.items.map(i => `<tr><td>${fmt.format(i.c)}</td><td>${esc(i.n)}${i.c > 1 ? '<br><span class="s">' + money(i.p) + ' c/u</span>' : ''}</td><td class="n">${money(i.p * i.c)}</td></tr>`).join('')}
</table><div class="l"></div><table>${v.desc ? `<tr><td class="s">Descuento</td><td class="n s">-${money(v.desc)}</td></tr>` : ''}<tr class="t"><td>TOTAL</td><td class="n">${money(v.total)}</td></tr>${v.prop ? `<tr><td class="s">Propina voluntaria</td><td class="n s">${money(v.prop)}</td></tr><tr><td class="s"><b>Total con propina</b></td><td class="n s"><b>${money(v.total + v.prop)}</b></td></tr>` : ''}${pago ? `<tr><td class="s">Forma de pago</td><td class="n s">${pago}</td></tr>` : ''}</table>
<div class="l"></div><div class="c">${esc(d.pie)}</div>${v.pre ? '<div class="c s">Cuenta para revisar: aún no pagada</div>' : ''}
</div></body></html>`;
}

const VIEWS = { ventas: vVentas, deudas: vDeudas, metas: vMetas, cat: vCat, mensajes: vMensajes, negocio: vNegocio, datos: vDatos, empleados: vEmpleados, mesascfg: vMesasCfg, pagos: vPagos, lista: vLista, hoy: vHoy, vender: vVender, mesas: vMesas, mas: vMas, carta: vCarta, insumos: vInsumos, promos: vPromos, fijos: vFijos, gastos: vGastos, fiados: vFiados, cliente: vCliente, informes: vInformes, personal: vPersonal, ajustes: vAjustes, licencia: vLicencia };
function tabs() {
  const t = [['hoy', '🏠', 'Hoy']];
  if (S.simple) return t.concat([['mas', '☰', 'Menú']]);
  if (S.modos.venta) t.push(['vender', '💵', 'Vender']);
  if (S.modos.mesas || S.modos.dom) t.push(['mesas', S.modos.mesas ? '🍽️' : '🛵', S.modos.dom ? 'Pedidos' : 'Mesas']);
  if (biz()) t.push(['negocio', '🏪', 'Negocio']);
  t.push(['mas', '☰', 'Menú']);
  return t;
}
function render() {
  document.documentElement.style.setProperty('--fs', [17, 20, 23][S.fs] + 'px');
  giroFix(); document.documentElement.dataset.tema = S.tema || 'noche';
  document.documentElement.dataset.fondo = S.fondo == null ? 'oficina' : S.fondo; document.body.classList.toggle('gon', !!GUIDE);
  if (NB && NB.bar && barT !== 'foto') { barT = 'foto'; NB.bar('#0c0a12', false); }
  const nav = $('#nav'), app = $('#app');
  if (locked) { nav.hidden = true; app.innerHTML = vLock(); return; }
  licFix();
  if (!LIC.tech && S.setup && !licOk('N') && !licOk('P')) { nav.hidden = true; app.innerHTML = vLicencia(); return; }
  if (!S.setup) { if (!LIC.tech) { if (licOk('P') && !licOk('N')) S.mod = 'P'; else if (licOk('N') && !licOk('P')) S.mod = 'N'; } /* La licencia del cliente ya fija el uso: el setup entra directo al suyo. */
    nav.hidden = true; app.innerHTML = vSetup(); return; }
  if (V.area === undefined) V.area = LIC.tech ? '' : S.area || '';
  if (!LIC.tech && !V.area) { V.area = cliArea(); V.stack = []; }  /* Cliente: queda fijo en el negocio que eligió */  /* abre directo donde se trabajó la última vez */
  const c = cur();
  if (c.v === 'inicio') { nav.hidden = true; app.innerHTML = vInicio(); return; }
  if (!tabs().some(t => t[0] === V.tab)) V.tab = 'hoy';
  const ph = false, need = LIC.tech ? '' : P_VIEWS.includes(c.v) || (V.area === 'P' && c.v === 'excel') ? 'P' : L_FREE.includes(c.v) ? '' : 'N';
  app.innerHTML = need && !licOk(need) ? vLicencia(need) + '<main><button class="btn w" data-a="area" data-k="">‹ Volver a la pantalla principal</button></main>' : (VIEWS[c.v] || vHoy)(c.v === 'personal' ? !V.stack.length : c);
  if (LIC.tech && V.area && !V.stack.length && (V.area !== 'N' || V.tab === 'hoy')) { const m0 = app.querySelector('main'); if (m0) m0.insertAdjacentHTML('afterbegin', '<button class="btn w" data-a="area" data-k="" style="margin-bottom:.8rem;text-align:left">‹ Tipos de negocio</button>'); }
  if (!LIC.tech && !V.stack.length && window.__fUpd && NB && NB.canUpdate && NB.canUpdate()) { const mu = app.querySelector('main'); if (mu) mu.insertAdjacentHTML('afterbegin', `<button class="btn w p" data-a="setsec" data-k="updates" style="margin-bottom:.8rem;text-align:left">⬆️ Nueva versión ${esc(window.__fUpd.versionName || '')} lista · toca para actualizar</button>`); }
  nav.hidden = !V.area;
  nav.innerHTML = V.area === 'P' ? pNav(c.v) : V.area === 'F' ? '<button class="on" data-a="area" data-k="F"><span class="e">👛</span>Mis finanzas</button><button data-a="area" data-k=""><span class="e">🏠</span>Principal</button>' : tabs().map(t => `<button class="${!V.stack.length && V.tab === t[0] ? 'on' : ''}" data-a="tab" data-v="${t[0]}"><span class="e">${t[1]}</span>${t[2]}</button>`).join('');
  giroDom();
  if (GUIDE) { const mm = app.querySelector('main'); if (mm) mm.insertAdjacentHTML('afterbegin', '<div class="gdim"></div>' + guideBar()); guideHighlight(); }
}

/* ---------- Acciones ---------- */
const orden = () => { const c = cur(), m = c.v === 'vender' ? pedido(c) : null; return m ? m.items : S.cart; };
const done = t => { save(); closeSheet(); render(); if (t) toast(t); };
let pagoSel = null;
const A = {
  back, closeSheet,
  tab: d => { V.stack = []; V.tab = d.v; render(); window.scrollTo(0, 0); },
  avisosVer: () => sheet(`<h3>Avisos</h3>${avTmp.map(a => `<div class="li" data-a="avGo" data-v="${a.go}"><span>${a.e}</span><div class="g">${esc(a.t)}</div><span class="mut">›</span></div>`).join('')}`),
  avGo: d => { closeSheet(); go(d.v); },
  area: d => { V.area = d.k || ''; V.stack = []; V.tab = 'hoy'; S.area = V.area; save(); closeSheet(); render(); window.scrollTo(0, 0); },
  setsec: d => go('setsec', { sec: d.k }),
  go: d => go(d.v, d.mesa ? { mesa: d.mesa } : d.dom ? { dom: d.dom } : d.id ? { id: d.id } : {}),
  modo: d => { if (document.getElementById('neg')) S.negocio = val('neg'); S.modos[d.k] = !S.modos[d.k]; if (!S.modos.venta && !S.modos.mesas && !S.modos.personal && !S.modos.dom) S.modos[d.k] = true; if (S.modos.mesas && !S.mesas.length) for (let i = 1; i <= 4; i++) S.mesas.push({ id: uid(), n: 'Mesa ' + i, items: [] }); save(); render(); },
  setMod: d => { if (document.getElementById('neg')) S.negocio = val('neg'); S.mod = d.k; save(); render(); },
  setupOk: () => { S.negocio = val('neg'); if (S.mod === 'P') { S.simple = true; S.modos.venta = true; S.setup = true; V.tab = 'hoy'; done('¡Listo! Anota tu primer préstamo.'); return firstGuide(); } const ej = document.getElementById('sej'), k = !S.simple && ej && ej.checked ? cargarEj() : 0; S.setup = true; V.tab = 'hoy'; done(S.simple ? '¡Listo! Toca Vendí o Gasté y la app suma sola.' : k ? '¡Listo! Ya puedes vender. Cambia la carta de ejemplo por la tuya.' : '¡Listo! Llena Mi negocio y la app hace las cuentas.'); firstGuide(); },
  negSave: () => { S.negocio = val('neg'); done('Guardado'); },
  fs: d => { S.fs = +d.i; done(); },
  tema: d => { S.tema = d.t; done(); },
  fondo: d => { S.fondo = d.k; done(); },
  period: d => { period = d.p; render(); },

  add: d => { const bus = !!qF; if (bus) setTimeout(() => { const q = document.querySelector('#app input.q'); if (q) q.focus(); }, 0); qF = ''; marcar(); const p = byId(S.productos, d.id), o = orden(), e = o.find(i => i.pid === p.id && !i.nota); if (e) e.c++; else o.push({ pid: p.id, n: p.n, p: p.p, c: 1 }); save(); render(); },
  libre: () => sheet(`<h3>Otro valor</h3>${fld('¿Cuánto?', 'lv', '', 'inputmode="numeric"')}${fld('¿Qué fue? (opcional)', 'ln', '')}<button class="btn w p" data-a="libreOk">Añadir</button>`),
  libreOk: () => { const m = num(val('lv')); if (!m) return toast('Escribe el valor'); marcar(); orden().push({ n: val('ln') || 'Venta', p: m, c: 1 }); done(); },
  qty: d => { const o = orden(), i = o[+d.k]; i.c += +d.d; if (i.c <= 0) o.splice(+d.k, 1); save(); render(); },
  qtySet: d => { const i = orden()[+d.k]; if (!i) return; sheet(`<h3>${esc(i.n)}</h3><label for="qn">¿Cuántos?</label><input id="qn" inputmode="decimal" value="${i.c}" style="font-size:1.6rem;text-align:center"><div class="grid" style="grid-template-columns:repeat(5,1fr);gap:.4rem;margin:.6rem 0">${[1, 2, 3, 4, 5, 6, 10, 12, 24, 30].map(n => `<button class="btn s" data-a="qtyQuick" data-n="${n}">${n}</button>`).join('')}</div><button class="btn w p" data-a="qtySetOk" data-k="${d.k}">Guardar</button>`); },
  qtyQuick: d => { const e = document.getElementById('qn'); if (e) e.value = d.n; },
  qtySetOk: d => { const o = orden(), i = o[+d.k]; if (!i) return; const n = dec(val('qn')); if (n <= 0) o.splice(+d.k, 1); else i.c = n; save(); closeSheet(); render(); },
  nota: d => { const i = orden()[+d.k]; sheet(`<h3>${esc(i.n)}</h3>${fld('Nota para la cocina', 'nt', i.nota, 'placeholder="Ej. sin cebolla"')}<button class="btn w p" data-a="notaOk" data-k="${d.k}">Guardar</button>`); },
  notaOk: d => { orden()[+d.k].nota = val('nt'); done(); },
  comanda: () => { const m = pedido(cur()); const t = `${m.n}\n` + (m.dom ? `📍 ${m.dir}${m.tel ? '\n📞 ' + m.tel : ''}\n` : '') + m.items.map(i => `${i.c} x ${i.n}${i.nota ? ' (' + i.nota + ')' : ''}`).join('\n'); NB ? NB.share(t) : toast(t); },
  mesaNew: d => { const n = d.llevar ? 'Llevar ' + (S.mesas.filter(m => m.n.startsWith('Llevar')).length + 1) : 'Mesa ' + (S.mesas.filter(m => m.n.startsWith('Mesa')).length + 1); S.mesas.push({ id: uid(), n, items: [] }); done(); },
  mesaDel: d => { S.mesas = S.mesas.filter(m => m.id !== d.id); S.doms = S.doms.filter(m => m.id !== d.id); V.stack.pop(); done('Mesa quitada'); },

  cobrar: () => { const t = total(orden()); if (!t) return; propTmp = 0; const pd = cur().v === 'vender' && pedido(cur()); descTmp = 0; sheet(`<h3>Cobrar ${money(t)}</h3><label for="desc">Descuento en pesos (opcional)</label><div class="row"><input id="desc" inputmode="numeric" placeholder="0"><button class="btn s" data-a="desc10" data-t="${t}">10%</button></div>${pd ? `<label for="prop">Propina voluntaria (si el cliente quiere)</label><div class="row"><input id="prop" inputmode="numeric" placeholder="0"><button class="btn s" data-a="prop10" data-t="${t}">10%</button></div>` : ''}<button class="btn w p" data-a="pay" data-p="efectivo">💵 Efectivo</button><button class="btn w" data-a="pay" data-p="transfer">📲 Transferencia</button><button class="btn w" data-a="pay" data-p="fiado">🤝 Fiado</button>`); },
  pay: d => {
    if (document.getElementById('prop')) propTmp = d.p === 'fiado' ? 0 : num(val('prop'));
    if (document.getElementById('desc')) descTmp = Math.min(num(val('desc')), total(orden()));
    const t0 = total(orden()) - descTmp, t = d.p === 'fiado' ? t0 : t0 + propTmp;
    if (d.p === 'efectivo') sheet(`<h3>Efectivo: ${money(t)}</h3>${fld('¿Con cuánto paga?', 'pagacon', '', 'inputmode="numeric" data-total="' + t + '"')}<p class="big center" id="vuelto">&nbsp;</p><button class="btn w p" data-a="paid" data-p="efectivo">Listo, cobrado</button>`);
    else if (d.p === 'transfer') sheet(`<h3>Transferencia: ${money(t)}</h3>${fld('Quién pagó o referencia (opcional)', 'tref', '', 'placeholder="Ej. Nequi de Marta"')}<button class="btn w p" data-a="paid" data-p="transfer">Ya me llegó</button>`);
    else sheet(`<h3>Fiar ${money(t)}</h3>${S.clientes.length ? `<label for="fc">¿A quién?</label><select id="fc"><option value="">— Cliente nuevo —</option>${S.clientes.map(c => `<option value="${c.id}">${esc(c.n)} (debe ${money(saldoCli(c))})</option>`).join('')}</select>` : ''}${fld('Nombre del cliente nuevo', 'fn', '')}<button class="btn w p" data-a="paid" data-p="fiado">Anotar fiado</button>`);
  },
  paid: d => {
    const c = cur(), mesa = c.v === 'vender' ? pedido(c) : null, o = orden(), t = total(o) - descTmp;
    let cli = null;
    if (d.p === 'fiado') { cli = byId(S.clientes, val('fc')); if (!cli) { const n = val('fn'); if (!n) return toast('Escribe el nombre del cliente'); cli = { id: uid(), n, tel: '', movs: [] }; S.clientes.push(cli); } cli.movs.push({ ts: Date.now(), m: t, t: 'fiado' }); }
    S.ventas.push({ id: uid(), num: ++S.nfac, ts: Date.now(), vend: (S.vend && S.vend.n) || '', prop: d.p === 'fiado' || !mesa ? 0 : propTmp, mes: mesa ? mesa.mes || '' : '', dom: !!(mesa && mesa.dom), dir: mesa && mesa.dom ? mesa.dir : '', costo: o.reduce((s, i) => { const p = byId(S.productos, i.pid); return s + (p ? costoPlato(p) * i.c : 0); }, 0), items: o.map(i => ({ pid: i.pid, n: i.n, p: i.p, c: i.c })), total: t, desc: descTmp, pago: d.p, mesa: mesa ? mesa.n : '', cli: cli ? cli.id : '', ref: val('tref') });
    o.forEach(i => { const p = byId(S.productos, i.pid); if (p) consumo(p, i.c, (id, q) => { const ins = byId(S.insumos, id); if (ins) usar(ins, q); }); });
    if (mesa) { if (mesa.dom) S.doms = S.doms.filter(x => x.id !== mesa.id); else if (mesa.tmp) S.mesas = S.mesas.filter(x => x.id !== mesa.id); else { mesa.items = []; mesa.mes = ''; mesa.turno = 0; mesa.listo = false; } V.stack.pop(); } else S.cart = [];
    propTmp = 0; descTmp = 0;
    done('Venta guardada: ' + money(t));
  },
  ventaDel: d => {
    const v = byId(S.ventas, d.id); if (!v) return;
    v.items.forEach(i => { const p = byId(S.productos, i.pid); if (p) consumo(p, i.c, (id, q) => { const ins = byId(S.insumos, id); if (ins) ins.stock = +(ins.stock + q).toFixed(3); }); });
    if (v.cli) { const c = byId(S.clientes, v.cli); if (c) { const k = c.movs.findIndex(m => m.t === 'fiado' && m.m === v.total); if (k >= 0) c.movs.splice(k, 1); } }
    S.ventas = S.ventas.filter(x => x.id !== d.id); done('Venta anulada');
  },
  prod: d => prodSheet(d.id),
  prodSave: d => {
    const n = val('pn'), p = num(val('pp')); if (!n || !p) return toast('Pon nombre y precio');
    const receta = S.insumos.map(i => ({ i: i.id, q: dec(val('r_' + i.id)) })).filter(r => r.q > 0);
    const e = byId(S.productos, d.id); const costo = num(val('pc')), cat = catUse(val('pg3') || val('pg2')), combo = S.productos.filter(q => q.id !== d.id).map(q => ({ pid: q.id, c: num(val('k_' + q.id)) })).filter(k => k.c > 0); if (e) Object.assign(e, { n, p, receta, costo, cat, combo }); else S.productos.push({ id: uid(), n, p, receta, costo, cat, combo });
    done('Guardado');
  },
  prodDel: d => { S.productos = S.productos.filter(p => p.id !== d.id); done('Quitado de la carta'); },

  ins: d => insSheet(d.id), insNew: () => insForm(), insEdit: d => insForm(d.id),
  insSave: d => {
    const n = val('in'); if (!n) return toast('Pon el nombre');
    const o = { n, u: val('iu'), stock: dec(val('is')), min: dec(val('im')), merma: Math.min(90, num(val('ime'))) }, e = byId(S.insumos, d.id);
    if (e) { Object.assign(e, o); recortar(e); } else S.insumos.push(Object.assign({ id: uid(), lotes: [], cu: 0 }, o));
    done('Guardado');
  },
  insDel: d => { S.insumos = S.insumos.filter(i => i.id !== d.id); S.productos.forEach(p => p.receta = (p.receta || []).filter(r => r.i !== d.id)); done('Eliminado'); },
  compra: d => { const i = byId(S.insumos, d.id); sheet(`<h3>Compré ${esc(i.n)}</h3>${fld('Cuánto compré (' + esc(i.u) + ')', 'cq', '', 'inputmode="decimal"')}${fld('Cuánto pagué en total', 'cm', '', 'inputmode="numeric"')}${fld('Fecha de vencimiento (si tiene)', 'cv', '', 'type="date" min="' + dkey() + '"')}${msel('cmed')}<button class="btn w p" data-a="compraOk" data-id="${d.id}">Guardar compra</button>`); },
  compraOk: d => {
    const i = byId(S.insumos, d.id), q = dec(val('cq')), m = num(val('cm')), v = val('cv'); if (!q) return toast('Escribe cuánto compraste');
    i.stock = +(i.stock + q).toFixed(3); (i.lotes = i.lotes || []).push({ q, v });
    if (m) { i.cu = m / q; S.gastos.push({ id: uid(), ts: Date.now(), c: 'Compra de ' + i.n, m, cat: 'Insumos', medio: val('cmed') }); }
    S.lista.forEach(x => { if (x.ins === i.id) x.ok = true; });
    done('Compra guardada');
  },

  promoNew: () => sheet(`<h3>Nueva promoción</h3>${fld('¿Qué venden más barato?', 'pq', '', 'placeholder="Ej. Carne molida"')}${fld('¿Dónde?', 'pl', '', 'placeholder="Ej. Plaza de mercado"')}<label for="pd">¿Cuándo?</label><select id="pd">${DIAS.map((x, k) => `<option value="${k}">Todos los ${x}</option>`).join('')}<option value="f">Un día específico</option></select>${fld('Fecha (solo si es un día específico)', 'pf', '', 'type="date"')}${fld('Precio (opcional)', 'pr', '', 'inputmode="numeric"')}<button class="btn w p" data-a="promoOk">Guardar</button>`),
  promoOk: () => { const que = val('pq'), lugar = val('pl'), d = val('pd'), f = val('pf'); if (!que || !lugar) return toast('Pon qué y dónde'); if (d === 'f' && !f) return toast('Elige la fecha'); S.promos.push({ id: uid(), que, lugar, precio: num(val('pr')), dia: d === 'f' ? null : +d, fecha: d === 'f' ? f : '' }); done('Te avisaré'); },
  promoDel: d => { S.promos = S.promos.filter(p => p.id !== d.id); done(); },

  fijo: d => { const f = byId(S.fijos, d.id) || { n: d.n || '', m: '', dia: 1 }; sheet(`<h3>Gasto fijo</h3>${fld('Nombre', 'fn', f.n, 'placeholder="Ej. Arriendo"')}${fld('Cuánto al mes', 'fm', f.m, 'inputmode="numeric"')}${fld('Día del mes en que se paga', 'fd', f.dia, 'inputmode="numeric"')}<button class="btn w p" data-a="fijoOk" data-id="${d.id || ''}">Guardar</button>${d.id ? `<button class="btn w d" data-a="fijoDel" data-id="${d.id}">Eliminar</button>` : ''}`); },
  fijoOk: d => { const o = { n: val('fn'), m: num(val('fm')), dia: Math.min(31, Math.max(1, num(val('fd')) || 1)) }; if (!o.n || !o.m) return toast('Pon nombre y valor'); const e = byId(S.fijos, d.id); if (e) Object.assign(e, o); else S.fijos.push(Object.assign({ id: uid() }, o)); done('Guardado'); },
  fijoDel: d => { S.fijos = S.fijos.filter(f => f.id !== d.id); done(); },
  fijoPagar: d => { const f = byId(S.fijos, d.id); if (!d.m) return sheet(`<h3>Pagar ${esc(f.n)}: ${money(f.m)}</h3><button class="btn w p" data-a="fijoPagar" data-id="${f.id}" data-m="efectivo">💵 Con efectivo</button><button class="btn w" data-a="fijoPagar" data-id="${f.id}" data-m="transfer">📲 Por transferencia</button>`); S.gastos.push({ id: uid(), ts: Date.now(), c: f.n, m: f.m, cat: 'Fijo', fid: f.id, medio: d.m }); done(f.n + ' pagado'); },

  gastoNew: () => sheet(`<h3>Anotar gasto</h3>${fld('¿Cuánto?', 'gm', '', 'inputmode="numeric"')}${fld('¿En qué?', 'gc', '', 'placeholder="Ej. Bolsas, pasaje"')}<label for="gk">Tipo</label><select id="gk">${opts(CAT_NEG)}</select>${msel('gmed')}<button class="btn w p" data-a="gastoOk">Guardar</button>`),
  gastoOk: () => { const m = num(val('gm')); if (!m) return toast('Escribe el valor'); S.gastos.push({ id: uid(), ts: Date.now(), c: val('gc') || val('gk'), m, cat: val('gk'), medio: val('gmed') }); done('Gasto anotado'); },
  gastoDel: d => { S.gastos = S.gastos.filter(g => g.id !== d.id); done(); },

  cliNew: () => sheet(`<h3>Nuevo cliente</h3>${fld('Nombre', 'cn', '')}${fld('Teléfono (opcional)', 'ct', '', 'inputmode="tel"')}<button class="btn w p" data-a="cliOk">Guardar</button>`),
  cliOk: () => { const n = val('cn'); if (!n) return toast('Pon el nombre'); S.clientes.push({ id: uid(), n, tel: val('ct'), movs: [] }); done(); },
  cliTel: d => { byId(S.clientes, d.id).tel = val('ctel'); done('Guardado'); },
  cliDel: d => { S.clientes = S.clientes.filter(c => c.id !== d.id); V.stack.pop(); done(); },
  abono: d => sheet(`<h3>Abono</h3>${fld('¿Cuánto abonó?', 'abm', '', 'inputmode="numeric"')}${msel('abmed')}<button class="btn w p" data-a="abonoOk" data-id="${d.id}">Guardar</button>`),
  abonoOk: d => { const m = num(val('abm')); if (!m) return toast('Escribe el valor'); byId(S.clientes, d.id).movs.push({ ts: Date.now(), m, t: 'abono', medio: val('abmed') }); done('Abono anotado'); },
  cobroWa: d => { const c = byId(S.clientes, d.id); let t = (c.tel || '').replace(/\D/g, ''); if (t.length === 10) t = '57' + t; if (!t) return toast('Guarda primero el teléfono'); const u = 'https://wa.me/' + t + '?text=' + encodeURIComponent(`Hola ${c.n}, te recuerdo el saldo pendiente de ${money(saldoCli(c))}${S.negocio ? ' en ' + S.negocio : ''}. ¡Gracias!`); NB ? NB.open(u) : toast(u); },

  imgPick: d => { if (!NB || !NB.pickImage) return toast('Solo en el teléfono'); NB.pickImage(d.k); },
  imgDel: d => { if (NB && NB.imgDel) NB.imgDel(d.k); if (S.img) delete S.img[d.k]; delete IMG[d.k]; done('Imagen quitada'); },
  docSave: () => { S.doc.titulo = val('dti') || 'Recibo de venta'; S.doc.pie = val('dpi'); done('Guardado'); },
  datosSave: () => {
    const n = val('neg'), t = val('nti'); if (!n) return toast('Pon el nombre del negocio');
    S.negocio = n; S.neg.diasSem = +val('nds') || 6; Object.assign(S.doc, { nit: val('dni'), tel: val('dte'), dir: val('ddi'), extra: val('dex') });
    if (t && t !== S.neg.tipo) { if (/Comida|Cafeter/.test(t) && !S.modos.mesas) A.modo({ k: 'mesas' }); if (/Emprendimiento|Tienda/.test(t)) S.modos.venta = true; }
    S.neg.tipo = t; done('Guardado');
  },
  sugerir: () => { let k = 0; (SUG[S.neg.tipo] || []).forEach(x => { const [n, u] = x.split('|'); if (!S.insumos.some(i => norm(i.n) === norm(n))) { S.insumos.push({ id: uid(), n, u, stock: 0, min: 0, lotes: [], cu: 0 }); k++; } }); done(k ? k + ' insumos añadidos. Regístrales la compra para tener el precio.' : 'Ya los tenías'); },
  solo: () => { S.neg.solo = true; done(); },
  emp: d => { const e = byId(S.empleados, d.id) || { n: '', cargo: '', pago: '', cada: 'dia' }; sheet(`<h3>${d.id ? 'Editar empleado' : 'Nuevo empleado'}</h3>${fld('Nombre', 'en', e.n)}${fld('Qué hace', 'ec', e.cargo, 'placeholder="Ej. Mesero, cocina"')}${fld('Cuánto se le paga', 'ep', e.pago, 'inputmode="numeric"')}<label for="ek">¿Cada cuánto?</label><select id="ek">${Object.entries(CADA).map(c => `<option value="${c[0]}"${e.cada === c[0] ? ' selected' : ''}>Por ${c[1]}</option>`).join('')}</select><button class="btn w p" data-a="empOk" data-id="${d.id || ''}">Guardar</button>${d.id ? `<button class="btn w d" data-a="empDel" data-id="${d.id}">Eliminar</button>` : ''}`); },
  empOk: d => { const o = { n: val('en'), cargo: val('ec'), pago: num(val('ep')), cada: val('ek') }; if (!o.n || !o.pago) return toast('Pon nombre y pago'); const e = byId(S.empleados, d.id); if (e) Object.assign(e, o); else S.empleados.push(Object.assign({ id: uid() }, o)); S.neg.solo = false; done('Guardado'); },
  empDel: d => { S.empleados = S.empleados.filter(e => e.id !== d.id); done(); },
  empPagar: d => { const e = byId(S.empleados, d.id); sheet(`<h3>Pagarle a ${esc(e.n)}</h3>${fld('¿Cuánto?', 'epm', e.pago, 'inputmode="numeric"')}${msel('epmed')}<button class="btn w p" data-a="empPagarOk" data-id="${e.id}">Guardar pago</button>`); },
  empPagarOk: d => { const e = byId(S.empleados, d.id), m = num(val('epm')); if (!m) return toast('Escribe el valor'); S.gastos.push({ id: uid(), ts: Date.now(), c: 'Pago a ' + e.n, m, cat: 'Empleados', medio: val('epmed'), eid: e.id }); done('Pago anotado'); },
  prop10: d => { document.getElementById('prop').value = Math.round(+d.t * 0.1 / 100) * 100; },
  propEnt: () => sheet(`<h3>Entregar propinas: ${money(propPend())}</h3>${msel('prmed')}<button class="btn w p" data-a="propEntOk">Listo, entregadas</button>`),
  propEntOk: () => { const m = propPend(); if (m > 0) S.gastos.push({ id: uid(), ts: Date.now(), c: 'Propinas entregadas', m, cat: 'Propinas', medio: val('prmed') }); done('Anotado'); },
  domNew: () => sheet(`<h3>Nuevo pedido de cliente</h3>${S.dclientes.length ? '<div class="sm mut">Clientes de antes:</div><div style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.3rem 0">' + S.dclientes.slice(-6).reverse().map(c => `<button class="btn s" data-a="domFill" data-id="${c.id}">${esc(c.n)}</button>`).join('') + '</div>' : ''}${fld('Nombre del cliente', 'dn', '')}${fld('Teléfono (WhatsApp)', 'dt', '', 'inputmode="tel"')}<label for="dtp">¿Cómo se entrega?</label><select id="dtp"><option value="dom">A domicilio</option><option value="rec">Lo recoge en el negocio</option></select>${fld('Dirección', 'dd', '', 'placeholder="Ej. Cra 5 # 10-20, apto 301"')}${fld('Valor del domicilio', 'de', S.neg.envio || '', 'inputmode="numeric" placeholder="0 si es gratis"')}<button class="btn w p" data-a="domOk">Tomar el pedido</button>`),
  domFill: d => { const c = byId(S.dclientes, d.id); if (!c) return; document.getElementById('dn').value = c.n; document.getElementById('dt').value = c.tel; document.getElementById('dd').value = c.dir; },
  domOk: () => {
    const cli = val('dn'), tel = val('dt'), dir = val('dd'), tipo = val('dtp'), envio = tipo === 'rec' ? 0 : num(val('de')); if (!cli || (tipo !== 'rec' && !dir)) return toast(tipo === 'rec' ? 'Pon el nombre' : 'Pon el nombre y la dirección');
    const k = S.dclientes.find(c => (tel && c.tel === tel) || norm(c.n) === norm(cli)); if (k) Object.assign(k, { n: cli, tel, dir: dir || k.dir }); else S.dclientes.push({ id: uid(), n: cli, tel, dir });
    if (tipo !== 'rec') S.neg.envio = envio; const o = { id: uid(), dom: true, tipo, n: (tipo === 'rec' ? '🏃 ' : '🛵 ') + cli, cli, tel, dir, estado: 'prep', mes: '', ts: Date.now(), items: envio ? [{ n: 'Domicilio', p: envio, c: 1 }] : [] };
    S.doms.push(o); V.stack.push({ v: 'vender', dom: o.id }); done();
  },
  domSale: () => { const p = pedido(cur()); p.estado = p.estado === 'prep' ? 'camino' : 'prep'; p.tSale = p.estado === 'camino' ? Date.now() : 0; done(p.estado === 'camino' ? 'En camino' : ''); },
  domDel: () => { const p = pedido(cur()); S.doms = S.doms.filter(x => x.id !== p.id); V.stack.pop(); done('Domicilio cancelado'); },
  domWa: () => { const p = pedido(cur()); let t = (p.tel || '').replace(/\D/g, ''); if (t.length === 10) t = '57' + t; if (!t) return toast('Este pedido no tiene teléfono');
    const u = 'https://wa.me/' + t + '?text=' + encodeURIComponent(`Hola ${p.cli}, ${p.estado === 'camino' ? 'tu pedido ya va en camino 🛵' : 'recibimos tu pedido y lo estamos preparando'}${S.negocio ? ' (' + S.negocio + ')' : ''}:\n` + p.items.map(i => i.c + ' x ' + i.n).join('\n') + `\nTotal: ${money(total(p.items))}`); NB ? NB.open(u) : toast(u); },
  pedF: d => { pedF = d.p; render(); },
  listo: d => { const p = byId(S.mesas, d.id) || byId(S.doms, d.id); if (!p) return; p.listo = !p.listo; save(); closeSheet(); render();
    if (p.listo && p.dom && p.tel) sheet(`<h3>¿Avisarle a ${esc(p.cli)}?</h3><button class="btn w p" data-a="waSend" data-k="listo" data-id="${p.id}">💬 Sí, avisar que está listo</button><button class="btn w" data-a="closeSheet">No hace falta</button>`); else toast(p.listo ? 'Marcado como listo' : 'Vuelve a pendientes'); },
  waMenu: () => { const p = pedido(cur()); if (!p) return; sheet(`<h3>Mensaje para ${esc(p.cli)}</h3>${Object.keys(MSG_N).filter(k => k !== 'camino' || p.tipo !== 'rec').map(k => `<button class="btn w" data-a="waSend" data-k="${k}" data-id="${p.id}">${MSG_N[k]}</button>`).join('')}<p class="sm mut">Se abre WhatsApp con el mensaje escrito; tú decides si lo envías. Los textos se cambian en Menú › Mensajes.</p>`); },
  waSend: d => { const p = byId(S.doms, d.id); if (!p) return; let t = (p.tel || '').replace(/\D/g, ''); if (t.length === 10) t = '57' + t; if (!t) return toast('Este pedido no tiene teléfono');
    if (d.k === 'pago' && !S.neg.pagoInfo) return toast('Escribe primero tus datos de pago en Menú › Mensajes');
    const u = 'https://wa.me/' + t + '?text=' + encodeURIComponent(llenar(S.msgs[d.k], p)); closeSheet(); NB ? NB.open(u) : toast(u); },
  msgSave: () => { S.neg.pagoInfo = val('mpi'); Object.keys(MSG_N).forEach(k => { const e = document.getElementById('m_' + k); if (e && e.value.trim()) S.msgs[k] = e.value; }); done('Mensajes guardados'); },
  cartaShare: () => { if (imgSrc('carta') && NB && NB.shareImage) return NB.shareImage('carta', 'Carta de ' + (S.negocio || 'nuestro negocio')); if (!S.productos.length) return toast('Primero arma tu carta o añade su imagen'); const t = llenar(S.msgs.carta, null); NB ? NB.share(t) : toast(t); },
  mesaQuit: d => { S.mesas = S.mesas.filter(m => m.id !== d.id); done(); },
  retiro: () => sheet(`<h3>Saqué plata para mí</h3><p class="sm mut">No cuenta como gasto del negocio; solo sale de la caja${S.modos.personal ? ' y entra a Mis finanzas' : ''}.</p>${fld('¿Cuánto?', 'rm', '', 'inputmode="numeric"')}${msel('rmed')}<button class="btn w p" data-a="retiroOk">Guardar</button>`),
  retiroOk: () => { const m = num(val('rm')); if (!m) return toast('Escribe el valor'); S.gastos.push({ id: uid(), ts: Date.now(), c: 'Retiro del dueño', m, cat: 'Retiro', medio: val('rmed') }); if (S.modos.personal) S.pers.push({ id: uid(), ts: Date.now(), t: 'in', m, cat: 'Venta', nota: 'Saqué del negocio' }); done('Anotado'); },
  recibo: d => {
    let v;
    if (d.demo) v = { num: 1, ts: Date.now(), items: [{ n: 'Hamburguesa sencilla', p: 12000, c: 2 }, { n: 'Gaseosa', p: 3000, c: 1 }], total: 27000, pago: 'efectivo', mesa: 'Mesa 1' };
    else if (d.id) { v = byId(S.ventas, d.id); if (!v) return; const c = v.cli && byId(S.clientes, v.cli), e = v.mes && byId(S.empleados, v.mes); v = Object.assign({ cliN: c ? c.n : '', mesN: e ? e.n : '' }, v); }
    else { const m = pedido(cur()), o = orden(); v = { ts: Date.now(), items: o, total: total(o), mesa: m ? m.n : '', dir: m && m.dom ? m.dir : '', pre: true }; }
    const h = reciboHtml(v), t = (S.doc.titulo || 'Recibo') + (v.num ? ' ' + v.num : '');
    tirSend(tirRecibo(v), () => pPrint(h, t));
  },
  pagoF: d => { pagoF = d.p; render(); },
  pagoIn: () => sheet(`<h3>Me pagaron</h3>${fld('¿Cuánto?', 'pim', '', 'inputmode="numeric"')}${fld('¿Quién o por qué?', 'pic', '')}${msel('pimed')}<button class="btn w p" data-a="pagoInOk">Guardar</button>`),
  pagoInOk: () => { const m = num(val('pim')); if (!m) return toast('Escribe el valor'); const n = val('pic') || 'Pago recibido'; S.ventas.push({ id: uid(), ts: Date.now(), items: [{ n, p: m, c: 1 }], total: m, pago: val('pimed'), mesa: '', cli: '', ref: n }); done('Pago anotado'); },

  listaNew: () => sheet(`<h3>Añadir a la lista</h3>${fld('¿Qué hay que comprar?', 'ln2', '')}${fld('Cuánto (opcional)', 'lq2', '', 'placeholder="Ej. 2 kilos"')}<button class="btn w p" data-a="listaAdd">Añadir</button>`),
  listaAdd: () => { const n = val('ln2'); if (!n) return toast('Escribe qué comprar'); const i = calza(n, S.insumos); S.lista.push({ id: uid(), n, q: val('lq2'), ok: false, ins: i ? i.id : '' }); done(); },
  listaAuto: () => { S.insumos.filter(i => i.min > 0 && i.stock <= i.min && !S.lista.some(x => x.ins === i.id && !x.ok)).forEach(i => S.lista.push({ id: uid(), n: i.n, q: 'quedan ' + fmt.format(i.stock) + ' ' + i.u, ok: false, ins: i.id })); done('Añadidos'); },
  listaOk: d => { const x = byId(S.lista, d.id); x.ok = !x.ok; save(); render(); if (x.ok && x.ins && byId(S.insumos, x.ins)) A.compra({ id: x.ins }); },
  listaClean: () => { S.lista = S.lista.filter(x => !x.ok); done(); },
  listaShare: () => { const t = 'Lista de compras' + (S.negocio ? ' · ' + S.negocio : '') + '\n' + S.lista.filter(x => !x.ok).map(x => '▫️ ' + x.n + (x.q ? ' (' + x.q + ')' : '')).join('\n'); NB ? NB.share(t) : toast(t); },

  ocr: () => sheet(`<h3>¿Qué vas a leer?</h3><button class="btn w p" data-a="ocrSrc" data-m="comanda">🍽️ Comanda o pedido</button><button class="btn w" data-a="ocrSrc" data-m="factura">🧾 Factura de una compra</button><button class="btn w" data-a="ocrSrc" data-m="apunte">📝 Apunte con cuentas</button>`),
  ocrSrc: d => { ocrModo = d.m; sheet(`<h3>${{ comanda: 'Comanda o pedido', factura: 'Factura de compra', apunte: 'Apunte con cuentas', carta: 'Importar la carta' }[d.m]}</h3><p class="sm mut">Buena luz, el papel derecho y letra clara. La foto no se guarda ni sale del teléfono.</p><button class="btn w p" data-a="ocrGo" data-s="camera">📷 Tomar foto</button><button class="btn w" data-a="ocrGo" data-s="gallery">🖼️ Elegir una imagen</button><label for="otx">O pega aquí el texto (por ejemplo un pedido de WhatsApp)</label><textarea id="otx" rows="4"></textarea><button class="btn w" data-a="ocrTxt">Leer el texto</button>`); },
  ocrGo: d => { closeSheet(); if (!NB || !NB.scan) return toast('La cámara solo funciona en el teléfono'); toast('Leyendo…'); NB.scan(d.s); },
  ocrTxt: () => { const t = val('otx'); if (!t) return toast('Pega el texto primero'); ocrLeido(t); },
  ocrComanda: () => {
    const its = ocrTmp.map((i, k) => Object.assign({}, i, { c: num(val('oq' + k)) })).filter(i => i.c > 0); if (!its.length) return closeSheet();
    if (cur().v !== 'vender') V.stack.push({ v: 'vender' });
    marcar(); const o = orden(); its.forEach(i => { const e = i.pid && o.find(x => x.pid === i.pid && !x.nota); if (e) e.c += i.c; else o.push(i); }); done('Pasado al pedido');
  },
  ocrFactura: () => {
    const m = num(val('ft')); if (!m) return toast('Escribe el total'); const medio = val('fmed');
    S.gastos.push({ id: uid(), ts: Date.now(), c: 'Compra: ' + (val('fl') || 'factura'), m, cat: 'Insumos', medio });
    ocrTmp.forEach((x, k) => { const q = dec(val('fq' + k)), i = byId(S.insumos, x.id); if (!q || !i) return; i.stock = +(i.stock + q).toFixed(3); (i.lotes = i.lotes || []).push({ q, v: '' }); if (x.m) i.cu = x.m / q; S.lista.forEach(l => { if (l.ins === i.id) l.ok = true; }); });
    done('Compra guardada: ' + money(m));
  },
  ocrApunte: d => {
    const rows = ocrTmp.map((x, k) => ({ t: x.t, m: num(val('am' + k)) })).filter(x => x.m > 0), m = rows.reduce((s, x) => s + x.m, 0), medio = val('amed'); if (!m) return toast('No hay valores');
    if (d.t === 'venta') S.ventas.push({ id: uid(), ts: Date.now(), items: rows.map(x => ({ n: x.t, p: x.m, c: 1 })), total: m, pago: medio, mesa: '', cli: '', ref: 'Apunte' });
    else S.gastos.push({ id: uid(), ts: Date.now(), c: 'Apunte: ' + rows.map(x => x.t).join(', ').slice(0, 60), m, cat: 'Otro', medio });
    done((d.t === 'venta' ? 'Venta' : 'Gasto') + ' guardado: ' + money(m));
  },
  ocrCarta: () => {
    let add = 0, upd = 0;
    ocrTmp.forEach((x, k) => { const n = (val('cn' + k) || '').trim(), p = num(val('cp' + k)), cat = (val('cg' + k) || '').trim(); if (!n || !p) return; const e = S.productos.find(q => norm(q.n) === norm(n)); if (e) { e.p = p; if (cat && !e.cat) e.cat = cat; upd++; } else { S.productos.push({ id: uid(), n, p, receta: [], costo: 0, cat, combo: [] }); add++; } });
    if (!add && !upd) return toast('Ponle nombre y precio al menos a uno');
    save(); closeSheet(); if (cur().v !== 'carta') go('carta'); else render();
    toast(add ? add + ' productos en la carta' + (upd ? ' · ' + upd + ' actualizados' : '') : upd + ' precios actualizados');
  },

  informeShare: () => { const c = cuentas(rango(period)); const t = `${S.negocio || 'Mi negocio'} · ${{ dia: 'Hoy', semana: 'Últimos 7 días', mes: 'Este mes' }[period]}\nVendido: ${money(c.ventas)} (${c.n} ventas)${c.costo ? '\nCosto de preparar: ' + money(c.costo) : ''}${c.otros ? '\nGastos: ' + money(c.otros) : ''}${c.fijos ? '\nArriendo y servicios: ' + money(c.fijos) : ''}${c.nomina ? '\nEmpleados: ' + money(c.nomina) : ''}\nGanancia real: ${money(c.real)}\nEfectivo ${money(c.efectivo)} · Transferencia ${money(c.transfer)} · Fiado ${money(c.fiado)}`; NB ? NB.share(t) : toast(t); },

  persNew: d => sheet(`<h3>${d.t === 'in' ? 'Entró plata' : 'Gasté'}</h3>${fld('¿Cuánto?', 'xm', '', 'inputmode="numeric"')}<label for="xc">Tipo</label><select id="xc">${opts(d.t === 'in' ? CAT_IN : CAT_OUT)}</select>${fld('Nota (opcional)', 'xn', '')}<button class="btn w p" data-a="persOk" data-t="${d.t}">Guardar</button>`),
  persOk: d => { const m = num(val('xm')); if (!m) return toast('Escribe el valor'); S.pers.push({ id: uid(), ts: Date.now(), t: d.t, m, cat: val('xc'), nota: val('xn') }); done('Anotado'); },
  persDel: d => { S.pers = S.pers.filter(x => x.id !== d.id); done(); },
  presu: () => sheet(`<h3>Tope de gasto del mes</h3>${fld('No quiero gastar más de', 'pt', S.presu || '', 'inputmode="numeric"')}<button class="btn w p" data-a="presuOk">Guardar</button>`),
  presuOk: () => { S.presu = num(val('pt')); done(); },

  bk: d => sheet(`<h3>${d.k === 'export' ? 'Guardar copia' : 'Recuperar copia'}</h3><p class="sm mut">${d.k === 'export' ? 'Inventa una contraseña (mínimo 6). Sin ella nadie puede abrir la copia; no la olvides.' : 'Escribe la contraseña de esa copia. Reemplaza lo que hay ahora en el teléfono.'}</p>${fld('Contraseña', 'bp', '', 'type="password"')}<button class="btn w p" data-a="bkOk" data-k="${d.k}">Continuar</button>`),
  bkOk: d => { const p = val('bp'); if (p.length < 6) return toast('Mínimo 6 caracteres'); bkPass = d.k === 'export' ? p : ''; closeSheet(); if (!NB) return toast('Solo en el teléfono'); d.k === 'export' ? NB.exportBackup(p) : NB.importBackup(p); },
  pin: () => { if (!NB) return toast('Solo en el teléfono'); if (NB.hasPin()) { NB.clearPin(); render(); return toast('PIN quitado'); } sheet(`<h3>Nuevo PIN</h3>${fld('4 números o más', 'np', '', 'type="password" inputmode="numeric" maxlength="8"')}<button class="btn w p" data-a="pinOk">Guardar</button>`); },
  pinOk: () => { const p = val('np'); if (!/^\d{4,8}$/.test(p)) return toast('Solo números, mínimo 4'); NB.setPin(p); render(); sheet(`<h3>PIN guardado</h3><p>Elige cómo quieres recuperar la entrada si olvidas el PIN:</p><button class="btn w p" data-a="pinRecQ">❓ Con una pregunta secreta</button><button class="btn w" data-a="pinRecCode">📝 Con un código para anotar en papel</button><p class="sm mut">Puedes usar los dos. Sin ninguno, si olvidas el PIN no hay forma de entrar.</p>`); },
  pinRecCode: () => { const r = NB.newRecovery(); sheet(`<h3>Código de recuperación</h3><p>Anótalo en un papel y guárdalo fuera del teléfono:</p><div class="code center">${r}</div><button class="btn w p" data-a="closeSheet">Ya lo anoté</button>${NB.recoveryQuestion && !NB.recoveryQuestion() ? '<button class="btn w" data-a="pinRecQ">Añadir también una pregunta secreta</button>' : ''}`); },
  pinRecQ: () => sheet(`<h3>Pregunta secreta</h3><label for="rq">Elige una pregunta</label><select id="rq">${['¿Cómo se llamaba tu primera mascota?', '¿En qué barrio creciste?', '¿Cuál es el segundo nombre de tu mamá?', '¿Cómo se llamaba tu primer colegio?', '¿Cuál fue tu primer trabajo?'].map(q => `<option>${q}</option>`).join('')}<option value="">Escribir mi propia pregunta</option></select>${fld('O escribe tu propia pregunta', 'rqo', '')}${fld('Tu respuesta (mínimo 3 letras)', 'ra', '')}<p class="sm mut">No importan mayúsculas ni tildes. Que solo tú la sepas.</p><button class="btn w p" data-a="pinRecQOk">Guardar</button>`),
  pinRecQOk: () => { const q = val('rqo') || val('rq'); if (!q) return toast('Elige o escribe la pregunta'); if (!NB.setRecoveryAnswer(q, val('ra'))) return toast('La respuesta debe tener al menos 3 letras'); sheet(`<h3>Listo</h3><p>Si olvidas el PIN, la app te hará esa pregunta.</p><button class="btn w p" data-a="closeSheet">Entendido</button><button class="btn w" data-a="pinRecCode">Añadir también un código en papel</button>`); },
  unlock: () => { if (NB.checkPin(val('pinin'))) { locked = false; render(); } else toast('PIN incorrecto'); },
  pinOlvido: () => { const q = NB.recoveryQuestion ? NB.recoveryQuestion() : ''; sheet(`<h3>Recuperar acceso</h3>${q ? `<p><b>${esc(q)}</b></p>${fld('Tu respuesta', 'rr', '')}<p class="sm mut">O usa tu código en papel, si lo anotaste:</p>` : ''}${fld('Código de recuperación', 'rc', '')}${fld('PIN nuevo', 'rp', '', 'type="password" inputmode="numeric" maxlength="8"')}<button class="btn w p" data-a="pinReset">Cambiar PIN</button>`); },
  pinReset: () => { const w = NB.recoveryWait ? NB.recoveryWait() : 0; if (w > 0) return toast('Demasiados intentos. Espera ' + w + ' minutos'); if ((val('rr') && NB.resetPinAnswer(val('rr'), val('rp'))) || NB.resetPin(val('rc'), val('rp'))) { locked = false; closeSheet(); render(); toast('PIN cambiado'); } else toast('Código o PIN no válidos'); },

  licWa: () => ownerSend(licMsg()),
  copyId: () => { if (NB) NB.copy(LIC.id); toast('Código copiado'); },
  activar: () => { const r = JSON.parse(NB.activate(val('lt'))); toast(r.msg); if (r.ok) { LIC = JSON.parse(NB.lic()); V.stack = []; render(); } },
  gen: () => {
    if (!NB) return toast('Solo en el teléfono');
    const r = JSON.parse(NB.issue(val('gc'), val('gp'), val('gm'), val('gm').includes('N') ? val('gg') : '')); if (r.error) return toast(r.error);
    NB.copy(r.token); const id = (val('gc').toLowerCase().match(/[0-9a-f]{32}/) || [''])[0], o = { ts: Date.now(), name: val('gn'), phone: val('gt'), id, plan: r.plan + ' · ' + r.mods + (val('gm').includes('N') && val('gg') ? ' · ' + GIROS[val('gg')] : ''), until: r.until }, k = S.clients.findIndex(c => c.id === id);
    if (k >= 0) S.clients[k] = o; else S.clients.push(o); genOut = { token: r.token, phone: val('gt') }; genRen = null; done('Licencia generada y copiada');
  },
  genRenStart: d => { const c = S.clients[+d.k]; genRen = { name: c.name, phone: c.phone, id: c.id }; genOut = null; render(); window.scrollTo(0, 0); },
  genRenCancel: () => { genRen = null; render(); },
  genCopy: () => { if (NB && genOut) { NB.copy(genOut.token); NB.share ? NB.share(genOut.token) : 0; } toast('Licencia copiada'); },
  genShare: () => { if (!genOut) return; const p = waNum(genOut.phone); if (NB && p) NB.open('https://wa.me/' + p + '?text=' + encodeURIComponent(genOut.token)); else if (NB) NB.share(genOut.token); },
  genDel: d => { S.clients.splice(+d.k, 1); done(); }
};

/* ---------- Arranque rápido, modo sencillo, combos, deudas, metas, historial, ayuda ---------- */
const PLANT = {
  'Comida': ['Almuerzo corriente|14000|Platos', 'Bandeja|18000|Platos', 'Sopa|6000|Platos', 'Hamburguesa|12000|Comidas rápidas', 'Perro|9000|Comidas rápidas', 'Salchipapa|11000|Comidas rápidas', 'Jugo natural|4000|Bebidas', 'Gaseosa|3000|Bebidas'],
  'Cafetería o panadería': ['Tinto|1500|Bebidas', 'Café con leche|2500|Bebidas', 'Pan|500|Panadería', 'Empanada|2500|Fritos', 'Buñuelo|1500|Fritos', 'Jugo|4000|Bebidas'],
  'Emprendimiento': ['Almuerzo del día|13000|Comida', 'Desayuno|8000|Comida', 'Jugo natural|4000|Bebidas', 'Galletas|2000|Mecato'],
  'Tienda': ['Gaseosa|3000|Bebidas', 'Agua|2000|Bebidas', 'Pan|500|Panadería', 'Huevo|600|Abarrotes', 'Arroz libra|2500|Abarrotes'],
  'Licorería': ['Cerveza lata|3500|Cervezas', 'Cerveza botella|4000|Cervezas', 'Six pack cerveza|19000|Cervezas', 'Aguardiente media|28000|Licores', 'Ron media|32000|Licores', 'Coctel en lata|9000|Cocteles en lata', 'Gaseosa 400|3000|Gaseosas', 'Gaseosa 1.5 L|6500|Gaseosas', 'Energizante|6000|Energizantes', 'Agua|2000|Gaseosas', 'Papas de paquete|2500|Mecato', 'Maní|2000|Mecato', 'Chicle|500|Dulces', 'Chocolatina|1500|Dulces', 'Hielo bolsa|3000|Otros', 'Cigarrillos caja|9000|Otros']
};
function cargarEj() { if (S.productos.length) return 0; const l = PLANT[S.neg.tipo] || []; l.forEach(x => { const [n, p, cat] = x.split('|'); S.productos.push({ id: uid(), n, p: +p, receta: [], costo: 0, cat: cat || '' }); }); return l.length; }
/* Lo que gasta un plato: su receta y, si es combo, la receta de cada cosa que trae. */
function consumo(p, mult, fn) {
  (p.receta || []).forEach(r => fn(r.i, r.q * mult));
  (p.combo || []).forEach(k => { const q = byId(S.productos, k.pid); if (q && q !== p && !(q.combo || []).length) consumo(q, k.c * mult, fn); });
}
const oculto = n => qF && !norm(n).includes(norm(qF)) ? ' style="display:none"' : '';
function filtroCarta() {
  const cs = prodCats(); if (!cs.includes(catF)) catF = '';
  return (S.productos.length > 3 ? `<input class="q" value="${esc(qF)}" placeholder="🔎 Escribe las primeras letras…" enterkeyhint="done" autocomplete="off" style="margin-bottom:.6rem">` : '') +
    (cs.length ? `<div class="tabs" style="overflow-x:auto">${[''].concat(cs).map(c => `<button class="${catF === c ? 'on' : ''}" style="white-space:nowrap" data-a="catF" data-c="${esc(c)}">${esc(c || 'Todo')}</button>`).join('')}</div>` : '');
}
const saldoDeuda = d => d.total - S.gastos.filter(g => g.did === d.id).reduce((s, g) => s + g.m, 0);
const ahorrado = m => S.gastos.filter(g => g.mid === m.id).reduce((s, g) => s + g.m, 0);
function avExtra() {
  const out = [], h = rango('dia');
  S.deudas.filter(d => d.cada === 'dia' && d.cuota && saldoDeuda(d) > 0 && !S.gastos.some(g => g.did === d.id && g.ts >= h)).forEach(d => out.push({ e: '🏦', t: `Cuota de hoy a ${d.n}: ${money(Math.min(d.cuota, saldoDeuda(d)))}`, go: 'deudas' }));
  const dias = Math.floor((Date.now() - (S.bkTs || 0)) / 864e5);
  if (S.ventas.length > 5 && dias >= 7) out.push({ e: '💾', t: S.bkTs ? `Hace ${dias} días no guardas copia de seguridad` : 'Aún no has guardado una copia de seguridad', go: 'ajustes' });
  return out;
}
const avisosCard = av => av.length ? `<div class="card"><h2>Avisos (${av.length})</h2>${av.map(a => `<div class="li" data-a="go" data-v="${a.go}"><span>${a.e}</span><div class="g">${esc(a.t)}</div><span class="mut">›</span></div>`).join('')}</div>` : '';
const ventaLi = (v, fecha) => `<div class="li"><div class="g"><b>${money(v.total)} · ${v.pago}</b><span class="sm mut">${fecha ? fdate(dkey(v.ts)) + ' ' : ''}${new Date(v.ts).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}${v.mesa ? ' · ' + esc(v.mesa) : ''} · ${esc(v.items.map(i => i.c + ' ' + i.n).join(', '))}${v.desc ? ' · descuento ' + money(v.desc) : ''}</span></div><button class="btn s" data-a="recibo" data-id="${v.id}">🖨️</button><button class="btn s d" data-a="ventaAsk" data-id="${v.id}">Anular</button></div>`;

function vSimple() {
  const c = cuentas(rango('dia')), m = cuentas(rango('mes')), hoy = S.ventas.filter(x => x.ts >= rango('dia')).reverse();
  const fiado = S.clientes.reduce((s, x) => s + saldoCli(x), 0), debo = S.deudas.reduce((s, d) => s + Math.max(0, saldoDeuda(d)), 0);
  return head(S.negocio || 'Mis cuentas', 'Hoy, ' + fdate(dkey())) + `<main>${banner()}${avPill(avisos(dkey()).concat(avExtra()).filter(a => a.g !== 'prest'))}
  <div class="card hero"><h2>Hoy me quedó</h2><div class="big ${c.real < 0 ? 'bad' : 'ok'}">${money(c.real)}</div><div class="stats" style="margin-top:.7rem"><div class="stat">Vendí<b>${money(c.ventas)}</b></div><div class="stat">Gasté<b>${money(c.otros)}</b></div></div></div>
  <div class="grid"><button class="tile on" data-a="vendi"><span class="e">💵</span>Vendí</button><button class="tile" data-a="gastoNew"><span class="e">🧾</span>Gasté</button>
   <button class="tile" data-a="go" data-v="fiados"><span class="e">🤝</span>Me deben<small>${money(fiado)}</small></button><button class="tile" data-a="go" data-v="deudas"><span class="e">🏦</span>Debo<small>${money(debo)}</small></button></div>
  <div class="card" style="margin-top:.8rem"><h2>Este mes</h2><div class="row"><div class="g">Vendí</div><b>${money(m.ventas)}</b></div><div class="row"><div class="g">Me quedó</div><b class="${m.real < 0 ? 'bad' : 'ok'}">${money(m.real)}</b></div><button class="btn w" data-a="go" data-v="informes">Ver informe</button></div>
  ${hoy.length ? `<div class="card"><h2>Ventas de hoy</h2>${hoy.map(v => ventaLi(v)).join('')}</div>` : '<div class="empty">Toca <b>Vendí</b> cada vez que vendas y <b>Gasté</b> cada vez que salga plata. La app suma sola.</div>'}
  </main>`;
}
function vVentas() {
  const l = S.ventas.slice(-150).reverse();
  return head('Historial de ventas', 'Imprime o anula una venta', true) + `<main>${l.length ? `<div class="card">${l.map(v => ventaLi(v, true)).join('')}</div>` : '<div class="empty">Aún no hay ventas.</div>'}</main>`;
}
function vDeudas() {
  const tot = S.deudas.reduce((s, d) => s + Math.max(0, saldoDeuda(d)), 0);
  return head('Lo que debo', 'Préstamos, proveedores y cuotas', true) + `<main><div class="card hero"><h2>Debo en total</h2><div class="big">${money(tot)}</div></div>
  ${S.deudas.length ? `<div class="card">${S.deudas.map(d => { const s = saldoDeuda(d), pc = d.total ? Math.min(100, Math.round((d.total - s) / d.total * 100)) : 0; return `<div class="li"><div class="g"><b>${esc(d.n)}</b><span class="sm mut">${s > 0 ? 'Me falta ' + money(s) + ' de ' + money(d.total) : 'Pagada ✓'}${d.cuota ? ' · cuota ' + money(d.cuota) + ' cada ' + CADA_D[d.cada] : ''}${d.prestado && d.total > d.prestado ? ' · intereses ' + money(d.total - d.prestado) : ''}</span><div class="bar"><i style="width:${pc}%"></i></div></div>${s > 0 ? `<button class="btn s p" data-a="deudaPay" data-id="${d.id}">Abonar</button>` : ''}<button class="btn s d" data-a="deudaDel" data-id="${d.id}">✕</button></div>`; }).join('')}</div>` : '<div class="empty">Anota aquí lo que debes: un préstamo, un proveedor que te fió, una cuota diaria. La app te recuerda la cuota y te dice cuánto falta.</div>'}
  <button class="btn w p" data-a="deudaNew">＋ Anotar una deuda</button></main>`;
}
const CADA_D = { dia: 'día', semana: 'semana', quincena: 'quincena', mes: 'mes' };
function vMetas() {
  const pend = S.fijos.filter(f => !fijoPago(f));
  return head('Metas y ahorro', 'Apartar plata para algo', true) + `<main>
  ${pend.length ? `<div class="card"><h2>Gastos fijos de este mes sin pagar</h2>${pend.map(f => lin(esc(f.n), f.m)).join('')}<div class="row" style="margin-top:.4rem"><div class="g"><b>Me faltan por pagar</b></div><b class="bad">${money(pend.reduce((s, f) => s + f.m, 0))}</b></div><button class="btn w s" data-a="go" data-v="fijos">Ir a gastos fijos</button></div>` : ''}
  ${S.metas.length ? `<div class="card">${S.metas.map(m => { const a = ahorrado(m), pc = m.m ? Math.min(100, Math.round(a / m.m * 100)) : 0; return `<div class="li"><div class="g"><b>${esc(m.n)}</b><span class="sm mut">${a >= m.m ? '¡Meta cumplida! ✓ ' + money(a) : 'Llevo ' + money(a) + ' de ' + money(m.m) + ' · faltan ' + money(m.m - a)}</span><div class="bar"><i style="width:${pc}%"></i></div></div><button class="btn s p" data-a="metaAdd" data-id="${m.id}">Guardar</button><button class="btn s d" data-a="metaDel" data-id="${m.id}">✕</button></div>`; }).join('')}</div>` : '<div class="empty">Ponte una meta (el arriendo, un surtido, una nevera) y ve apartando plata. Lo que apartas no cuenta como gasto.</div>'}
  <button class="btn w p" data-a="metaNew">＋ Nueva meta</button></main>`;
}
const AYUDA = {
  hoy: 'Aquí ves cuánto te quedó hoy de verdad: lo vendido menos lo que costó. No tienes que sumar nada.',
  vender: 'Toca cada cosa que vendiste y luego Cobrar. Si te equivocas, usa − para quitar. Al cobrar puedes poner un descuento.',
  mesas: 'Cada pedido recibe un número en orden de llegada. Toca «Listo ✓» cuando esté preparado y cóbralo al entregar.',
  mas: 'Cada botón abre un grupo de opciones. Si no encuentras algo, está dentro del grupo que más se le parece.',
  cat: 'Toca la opción que necesitas. La flecha de arriba te devuelve al Menú.',
  negocio: 'Llena esto una sola vez. Con la carta y los costos, la app saca la ganancia sola.',
  carta: 'Escribe lo que vendes y a cómo. El grupo sirve para encontrarlo rápido. Un combo es un producto que trae otros.',
  insumos: 'Lo que compras para preparar. Si los platos tienen receta, cada venta descuenta los insumos sola.',
  fiados: 'Quién te debe y cuánto. Cada abono baja la deuda. Puedes cobrar por WhatsApp.',
  deudas: 'Lo que debes tú. Escribe el total que vas a terminar pagando; cada abono lo baja. Los abonos salen de la caja pero no cuentan como gasto del negocio.',
  metas: 'Aparta plata para algo. Lo apartado sale de la caja pero no es un gasto: sigue siendo tuyo.',
  gastos: 'Todo lo que sale: transporte, empaques, arreglos. No anotes aquí lo que sacas para ti; para eso está «Saqué para mí».',
  fijos: 'Arriendo, luz, agua, gas. La app reparte su valor entre los días del mes para decirte la ganancia real.',
  informes: 'La ganancia real por día, semana o mes. Puedes enviarla por WhatsApp o guardarla en PDF.',
  ventas: 'Todas las ventas. Si cobraste mal, anúlala: devuelve los insumos y borra el fiado.',
  pagos: 'Todo lo que entró y salió, separado en efectivo y transferencias.',
  lista: 'Lo que hay que comprar. «Añadir lo que falta» la llena sola con los insumos que están por acabarse.',
  promos: 'Anota dónde y qué día algo sale más barato y la app te lo recuerda ese día.',
  empleados: 'Cuánto le pagas a cada uno y cada cuánto. La app lo reparte por día y lleva las propinas.',
  mensajes: 'Textos listos para WhatsApp. La app pone sola el nombre del cliente, el pedido y el total.',
  ajustes: 'Colores, tamaño de letra, copia de seguridad y PIN. Guarda una copia cada semana: si se daña el teléfono, no pierdes nada.',
  personal: 'Tu plata personal, aparte de la del negocio. Anota lo que entra y lo que gastas.'
};
function resumenHtml() {
  const c = cuentas(rango(period)), per = { dia: 'Hoy ' + fdate(dkey()), semana: 'Últimos 7 días', mes: 'Este mes' }[period], top = Object.entries(c.top).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const f = (t, m, b) => `<tr${b ? ' class="t"' : ''}><td>${t}</td><td class="n">${money(m)}</td></tr>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>@page{margin:12mm}body{font-family:Arial,Helvetica,sans-serif;color:#000}h1{font-size:18pt;margin:0}h2{font-size:12pt;margin:6mm 0 2mm;border-bottom:1px solid #000}table{width:100%;border-collapse:collapse}td{padding:1.2mm 0}td.n{text-align:right}.t td{font-weight:bold;font-size:13pt;border-top:1px solid #000}</style></head><body>
<h1>${esc(S.negocio || 'Mi negocio')}</h1><div>Resumen · ${per}</div>
<h2>Ganancia</h2><table>${f('Vendido (' + c.n + ' ventas)', c.ventas)}${c.costo ? f('Costo de preparar', -c.costo) : ''}${c.otros ? f('Gastos', -c.otros) : ''}${c.fijos ? f('Parte de arriendo y servicios', -c.fijos) : ''}${c.nomina ? f('Parte de empleados', -c.nomina) : ''}${f('Ganancia real', c.real, 1)}</table>
<h2>Cómo entró la plata</h2><table>${f('Efectivo', c.efectivo)}${f('Transferencia', c.transfer)}${f('Fiado', c.fiado)}</table>
${top.length ? `<h2>Lo que más se vendió</h2><table>${top.map(t => `<tr><td>${esc(t[0])}</td><td class="n">${fmt.format(t[1])}</td></tr>`).join('')}</table>` : ''}
</body></html>`;
}
Object.assign(A, {
  ayuda: () => sheet(`<h3>¿Cómo funciona?</h3><p>${AYUDA[cur().v] || ''}</p><button class="btn w p" data-a="closeSheet">Entendido</button>`),
  simple: d => { if (document.getElementById('neg')) S.negocio = val('neg'); S.simple = d.s != null ? d.s === '1' : !S.simple; if (S.simple) S.modos.venta = true; save(); render(); },
  catF: d => { catF = d.c; render(); },
  desc10: d => { document.getElementById('desc').value = Math.round(+d.t * 0.1 / 100) * 100; },
  vendi: () => sheet(`<h3>Vendí</h3>${fld('¿Cuánto?', 'vm', '', 'inputmode="numeric"')}${fld('¿Qué fue? (opcional)', 'vq', '')}<button class="btn w p" data-a="vendiOk" data-p="efectivo">💵 Me pagaron en efectivo</button><button class="btn w" data-a="vendiOk" data-p="transfer">📲 Me transfirieron</button><button class="btn w" data-a="vendiOk" data-p="fiado">🤝 Lo fié</button>`),
  vendiOk: d => { const m = num(val('vm')); if (!m) return toast('Escribe el valor'); S.cart = [{ n: val('vq') || 'Venta', p: m, c: 1 }]; descTmp = 0; propTmp = 0; d.p === 'fiado' ? A.pay({ p: 'fiado' }) : A.paid({ p: d.p }); },
  ventaAsk: d => { const v = byId(S.ventas, d.id); if (!v) return; sheet(`<h3>¿Anular esta venta?</h3><p>${money(v.total)} · ${esc(v.items.map(i => i.c + ' ' + i.n).join(', '))}</p><p class="sm mut">Se borra de las cuentas, vuelven los insumos y, si fue fiada, se le quita al cliente.</p><button class="btn w d" data-a="ventaDel" data-id="${v.id}">Sí, anular</button><button class="btn w" data-a="closeSheet">No</button>`); },
  deudaNew: d => sheet(`<h3>Anotar una deuda</h3><label for="dti">¿Qué clase de deuda es?</label><select id="dti">${Object.entries(D_TIPO).map(t => `<option value="${t[0]}"${d && d.m === t[0] ? ' selected' : ''}>${t[1][0]} ${t[1][1]}</option>`).join('')}</select>${fld('¿A quién le debo?', 'dn', '', 'placeholder="Ej. Proveedor de pan"')}${fld('Cuánto me prestaron o me fiaron (opcional)', 'dpr', '', 'inputmode="numeric"')}${fld('Cuánto voy a terminar pagando en total', 'dt', '', 'inputmode="numeric"')}${fld('Cuota (opcional)', 'dc', '', 'inputmode="numeric"')}<label for="dca">La cuota es cada</label><select id="dca">${Object.entries(CADA_D).map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select>${fld('Recordarme cada mes el día (vacío = no)', 'ddi', new Date().getDate(), 'inputmode="numeric"')}<button class="btn w p" data-a="deudaOk">Guardar</button>`),
  deudaOk: () => { const n = val('dn'), pr = num(val('dpr')), t = num(val('dt')) || pr; if (!n || !t) return toast('Pon a quién y cuánto'); S.deudas.push({ id: uid(), ts: Date.now(), n, prestado: pr, total: t, cuota: num(val('dc')), cada: val('dca'), tipo: val('dti') || 'otro', dia: Math.min(31, num(val('ddi'))) }); done('Deuda anotada'); },
  deudaPay: d => { const x = byId(S.deudas, d.id), s = saldoDeuda(x); sheet(`<h3>Abonar a ${esc(x.n)}</h3><p class="sm mut">Me falta ${money(s)}</p>${fld('¿Cuánto abono?', 'dm', Math.min(x.cuota || s, s), 'inputmode="numeric"')}${msel('dme')}<button class="btn w p" data-a="deudaPayOk" data-id="${x.id}">Guardar abono</button>`); },
  deudaPayOk: d => { const x = byId(S.deudas, d.id), m = Math.min(num(val('dm')), saldoDeuda(x)); if (!m) return toast('Escribe el valor'); S.gastos.push({ id: uid(), ts: Date.now(), c: 'Abono a ' + x.n, m, cat: 'Deuda', medio: val('dme'), did: x.id }); done(saldoDeuda(x) <= 0 ? '¡Deuda pagada! 🎉' : 'Abono guardado'); },
  deudaDel: d => { const x = byId(S.deudas, d.id); if (saldoDeuda(x) > 0 && d.ok !== '1') return sheet(`<h3>¿Borrar esta deuda?</h3><p>Aún debes ${money(saldoDeuda(x))} a ${esc(x.n)}.</p><button class="btn w d" data-a="deudaDel" data-id="${x.id}" data-ok="1">Sí, borrar</button><button class="btn w" data-a="closeSheet">No</button>`); S.deudas = S.deudas.filter(y => y.id !== d.id); done('Borrada'); },
  metaNew: () => sheet(`<h3>Nueva meta</h3>${fld('¿Para qué?', 'mn', '', 'placeholder="Ej. Arriendo, surtido, nevera"')}${fld('¿Cuánto necesito?', 'mm', '', 'inputmode="numeric"')}<button class="btn w p" data-a="metaOk">Guardar</button>`),
  metaOk: () => { const n = val('mn'), m = num(val('mm')); if (!n || !m) return toast('Pon para qué y cuánto'); S.metas.push({ id: uid(), n, m }); done('Meta creada'); },
  metaAdd: d => { const m = byId(S.metas, d.id); sheet(`<h3>Guardar para ${esc(m.n)}</h3>${fld('¿Cuánto aparto?', 'ma', '', 'inputmode="numeric"')}${msel('mme')}<button class="btn w p" data-a="metaAddOk" data-id="${m.id}">Apartar</button>`); },
  metaAddOk: d => { const x = byId(S.metas, d.id), m = num(val('ma')); if (!m) return toast('Escribe el valor'); S.gastos.push({ id: uid(), ts: Date.now(), c: 'Ahorro: ' + x.n, m, cat: 'Ahorro', medio: val('mme'), mid: x.id }); done(ahorrado(x) >= x.m ? '¡Meta cumplida! 🎉' : 'Apartado'); },
  metaDel: d => { const x = byId(S.metas, d.id); if (ahorrado(x) > 0 && d.ok !== '1') return sheet(`<h3>¿Quitar esta meta?</h3><p>Los ${money(ahorrado(x))} apartados vuelven a contar en tu caja.</p><button class="btn w d" data-a="metaDel" data-id="${x.id}" data-ok="1">Sí, quitar</button><button class="btn w" data-a="closeSheet">No</button>`); S.gastos = S.gastos.filter(g => g.mid !== d.id); S.metas = S.metas.filter(y => y.id !== d.id); done('Meta quitada'); },
  informePdf: () => { if (!NB || !NB.print) return toast('Solo en el teléfono'); NB.print(resumenHtml(), 'Resumen ' + dkey()); }
});
document.addEventListener('input', e => { if (e.target.classList.contains('q')) { qF = e.target.value; const q = norm(qF); document.querySelectorAll('#app [data-n]').forEach(x => { x.style.display = q ? (x.dataset.n.includes(q) ? '' : 'none') : x.dataset.c !== undefined && catF && x.dataset.c !== catF ? 'none' : ''; x.style.order = q && x.dataset.n.split(' ').some(w => w.startsWith(q)) ? -1 : ''; }); } });
/* Buscador de la venta: Enter añade el primero que coincide, y el cursor queda listo para el siguiente. */
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.classList.contains('q') || !qF) return; const t = [...document.querySelectorAll('#app .tile[data-a="add"]')].filter(x => x.style.display !== 'none').sort((a, b) => (a.style.order ? -1 : 0) - (b.style.order ? -1 : 0))[0]; if (t) { e.preventDefault(); A.add({ id: t.dataset.id }); } });
document.addEventListener('change', e => { if (e.target.dataset.ch === 'stipo') { if (document.getElementById('neg')) S.negocio = val('neg'); S.neg.tipo = e.target.value; save(); render(); } });

/* ---------- Cocina segura: guía sin internet de higiene, limpieza y conservación ---------- */
const GUIA = [
  { k: 'manos', f: "OMS, «Cinco claves para la inocuidad de los alimentos»; USDA y FoodSafety.gov (temperaturas de cocción); Resolución 2674 de 2013, Colombia.", e: '🧤', n: 'Manipulación de alimentos', s: 'Manos, temperaturas, crudo y cocido', it: [
    ["Lavarse las manos (lo más importante)", ["Con agua y jabón, mínimo 20 segundos, hasta la muñeca y entre los dedos. Secar con toalla de papel, no con el delantal.", "Siempre: al llegar, después del baño, después de tocar plata, celular, basura, carne cruda, la cara o el pelo, y al cambiar de tarea.", "El gel antibacterial no reemplaza el lavado si las manos tienen grasa o mugre.", "Los guantes no son magia: se cambian igual de seguido que uno se lavaría las manos. Un guante sucio contamina más que una mano limpia."]],
    ["La plata y la comida no se tocan con la misma mano", ["La norma colombiana lo dice así: quien prepara o sirve los alimentos no debe manipular dinero al mismo tiempo.", "Lo ideal es que una persona cobre y otra prepare.", "Si estás solo: usa pinza, papel o bolsa para entregar la comida, o lávate las manos después de cobrar.", "Ten el gel y las servilletas a la mano, pero lejos de la comida."]],
    ["Zona de peligro: entre 5 °C y 60 °C", ["En ese rango los microbios se multiplican rápido. Lo frío se mantiene a 4 °C o menos; lo caliente, a 60 °C o más.", "Regla de las 2 horas: lo que pase más de 2 horas a temperatura ambiente se bota. Si hace mucho calor (más de 32 °C), el límite es 1 hora.", "Un termómetro de cocina es barato y quita las dudas."]],
    ["Cocción segura", ["Pollo y todo lo recalentado: 74 °C en el centro. Carne molida y hamburguesas: 71 °C, sin rosado en el centro. Cerdo y cortes enteros de res: 63 °C y 3 minutos de reposo.", "Las salchichas y embutidos se calientan bien aunque vengan precocidos.", "Sin termómetro: las sopas y guisos deben hervir, y en carnes y pollo los jugos deben salir claros, no rosados. La OMS pide llegar al menos a 70 °C.", "Recalentar una sola vez. Lo que sobró de lo recalentado se bota."]],
    ["Crudo y cocido nunca se juntan", ["Tabla y cuchillo aparte para carnes crudas y para lo que se come sin cocinar (verduras, pan, queso). Si solo tienes una, lava y desinfecta entre usos.", "En la nevera: lo cocido y listo arriba, lo crudo abajo, para que no gotee encima.", "No laves el pollo crudo: salpica microbios por todo el lavaplatos. La cocción los mata."]],
    ["Descongelar bien", ["En la nevera, de un día para otro (lo más seguro). O en bolsa cerrada bajo agua fría, cambiándola cada 30 minutos. O en microondas si se cocina de inmediato.", "Nunca sobre el mesón ni al sol.", "Lo que se descongeló crudo no se vuelve a congelar crudo: primero se cocina."]],
    ["Enfriar lo cocinado", ["Repartir en recipientes bajitos (máximo 5 cm de alto) para que enfríe rápido.", "Debe bajar a temperatura de nevera en menos de 2 horas. Ayuda poner el recipiente en un baño de agua con hielo.", "No meter una olla grande hirviendo a la nevera: calienta todo lo demás y el centro tarda horas en enfriar."]],
    ["Si estás enfermo", ["Con diarrea, vómito, fiebre o gripa fuerte no se prepara comida.", "Heridas en las manos: curita y guante encima.", "Así se evita enfermar a los clientes y perder el negocio por un brote."]]
  ] },
  { k: 'bio', f: "Resolución 2674 de 2013 del Ministerio de Salud de Colombia (artículos 11 a 14); CDC (agua segura).", e: '😷', n: 'Bioseguridad e higiene', s: 'Presentación personal, puesto, plagas, agua', it: [
    ["Presentación personal", ["Pelo recogido y cubierto con gorro o cofia. Uñas cortas, limpias y sin esmalte. Sin anillos, pulseras ni reloj.", "Delantal limpio cada día; no se usa para secarse las manos ni se lleva al baño.", "No fumar, comer ni mascar chicle mientras se prepara. Tapabocas si hay tos o se atiende muy cerca de la comida.", "Para probar la comida: una cuchara limpia cada vez."]],
    ["El puesto o la cocina", ["Nada de comida ni cajas directamente en el piso: mínimo a 15 cm de altura.", "Basura en caneca con tapa y bolsa, lejos de la comida; se saca cada día.", "Trapos distintos para mesas, para superficies de preparación y para manos. Mejor toallas de papel para las manos.", "Productos de aseo guardados aparte y marcados, nunca en envases de gaseosa o de comida."]],
    ["Agua y hielo", ["Solo agua potable para preparar, lavar verduras y hacer hielo.", "Si no hay acueducto confiable: hervir el agua 1 minuto a borbotones (3 minutos en ciudades altas, a más de 2.000 metros, como Bogotá, Tunja o Pasto), o 2 gotas de cloro sin aroma por litro y esperar 30 minutos.", "El hielo se sirve con pala o pinza, nunca con la mano ni con el vaso. El hielo donde se enfrían botellas no se sirve en bebidas."]],
    ["Plagas", ["Cucarachas, moscas y ratones llegan por comida destapada, basura y agua quieta.", "Todo en recipientes con tapa, pisos y rincones limpios al cerrar, rejillas y huecos tapados.", "No echar veneno cerca de los alimentos. Si la plaga ya está, se llama a un fumigador autorizado."]],
    ["En carretilla o puesto de calle", ["Comida siempre tapada o en vitrina. Salsas en dispensadores con tapa, no en tazas abiertas.", "Lleva un bidón de agua limpia con llave para lavarte las manos, jabón, toallas de papel y un balde para el agua usada.", "Nevera de icopor con hielo o geles para carnes, quesos y salsas; mantenla a la sombra y ábrela poco.", "Lo que sobró al final del día y estuvo sin frío no se guarda para mañana."]],
    ["Requisitos en Colombia", ["La Resolución 2674 de 2013 del Ministerio de Salud exige que quien manipula alimentos tenga certificación médica de aptitud, con reconocimiento médico al menos una vez al año (artículo 11), y formación en educación sanitaria y prácticas higiénicas (artículo 12). Los negocios deben dar al menos 10 horas de capacitación al año.", "La Secretaría de Salud de tu municipio informa dónde hacer el curso y qué exigen en las visitas. Tener el certificado a la mano evita problemas.", "La misma norma fija: refrigeración a no más de 4 °C (±2), alimentos calientes a más de 60 °C y congelación a -18 °C o menos.", "Esta guía es orientación general y no reemplaza ese curso."]]
  ] },
  { k: 'aseo', f: "Medidas de cloro: CDC, «Cómo limpiar y desinfectar con blanqueador». Lavado de frutas y verduras: FDA. Las recetas caseras de limpieza son consejos prácticos, no una norma oficial.", e: '🧽', n: 'Limpieza y desinfección', s: 'Pasos, cloro, recetas caseras, utensilios', it: [
    ["Limpiar no es desinfectar", ["Limpiar quita la mugre y la grasa (agua y jabón). Desinfectar mata los microbios (cloro, agua hirviendo).", "El orden siempre es: 1) quitar restos, 2) lavar con jabón, 3) enjuagar, 4) desinfectar, 5) dejar secar al aire.", "Desinfectar sobre mugre no sirve: la grasa protege a los microbios."]],
    ["Cómo preparar el cloro (hipoclorito al 5 %)", ["Usa blanqueador sin aroma y sin color, de los que dicen hipoclorito de sodio entre 5 % y 9 %.", "Mesones, tablas y utensilios ya lavados y enjuagados: 1 cucharada (15 ml) en 4 litros de agua. Mojar bien y dejar secar al aire.", "Pisos, baños y canecas: 1 taza (240 ml) en 19 litros de agua, que es más o menos 1 cucharada por litro. Esta mezcla fuerte no se usa en lo que toca la comida.", "Frutas y verduras: no van con estas mezclas. Se lavan bajo el chorro de agua potable, frotando con la mano o con un cepillo limpio, sin jabón. En Colombia la norma pide además desinfectar las que se comen crudas con una sustancia autorizada: usa un desinfectante para alimentos, sigue la dosis de su etiqueta y enjuaga.", "Se prepara cada día: el cloro diluido pierde fuerza con las horas y con la luz. Guárdalo tapado y marcado."]],
    ["⚠️ Mezclas que nunca se hacen", ["Cloro con vinagre o con limón: suelta gas tóxico.", "Cloro con amoníaco o con limpiavidrios: suelta gas tóxico.", "Cloro con agua caliente: se evapora y pierde efecto; siempre con agua fría.", "Cada producto se usa solo, y se enjuaga antes de aplicar otro."]],
    ["Receta: desengrasante casero", ["En un atomizador: 1 taza de agua caliente, 1 cucharada de jabón lavaloza y 1 cucharada de bicarbonato. Agitar.", "Rociar sobre estufa, campana o plancha tibia (no caliente), dejar 5 minutos y retirar con esponja.", "Enjuagar con trapo húmedo."]],
    ["Receta: ollas y sartenes quemados", ["Cubrir el fondo con agua, añadir 2 cucharadas de bicarbonato y hervir 10 minutos. Dejar enfriar y raspar con cuchara de palo.", "Para lo muy pegado: pasta de bicarbonato con poquita agua, dejar toda la noche y lavar.", "No usar esponja metálica en teflón: lo raya y la comida se pega más."]],
    ["Receta: quitar olores y sarro", ["Vinagre blanco mitad y mitad con agua: quita el sarro de ollas y hervidores, y el olor de neveras, termos y tablas. Enjuagar bien.", "Ojo: el vinagre limpia y quita olores, pero no desinfecta como el cloro.", "Olor en la nevera: un vaso con bicarbonato o con café molido, destapado, se cambia cada mes."]],
    ["Tablas de picar", ["Después de cada uso: lavar con jabón y agua caliente, desinfectar con la mezcla de cloro y secar parada, al aire.", "Para manchas y olor a cebolla o ajo: frotar con sal gruesa y medio limón, y luego lavar.", "Tabla con grietas profundas se cambia: ahí viven los microbios."]],
    ["Trapos y esponjas", ["Son lo más contaminado de la cocina. Al final del día: lavar y dejar 10 minutos en agua con cloro, o hervir 5 minutos. Secar al sol.", "La esponja se cambia cada 1 o 2 semanas, o antes si huele mal.", "Un trapo que huele agrio ya está lleno de bacterias."]],
    ["Plancha, freidora y parrilla", ["Plancha: raspar tibia con espátula, limpiar con el desengrasante, enjuagar y pasar una capa finita de aceite para que no se oxide.", "Freidora: colar el aceite todos los días. Se cambia cuando está oscuro, hace espuma, humea a temperatura normal o huele rancio.", "El aceite usado no va por el desagüe: se guarda en botella y se entrega en un punto de recolección.", "Parrilla: quemar los restos 5 minutos y cepillar en caliente."]],
    ["Nevera y congelador", ["Limpieza a fondo cada semana: vaciar, lavar con agua y jabón, pasar la mezcla de cloro, secar.", "Derrames se limpian de inmediato, sobre todo de carne cruda.", "No llenarla a reventar: el aire frío necesita circular. Revisar que el caucho de la puerta cierre bien."]],
    ["Licuadora, dispensadores y exprimidor", ["Licuadora: desarmar el vaso (la cuchilla y el empaque guardan restos). Truco rápido entre usos: agua tibia con una gota de jabón, licuar 20 segundos y enjuagar.", "Dispensadores de salsa: vaciar, lavar y desinfectar por dentro y la boquilla antes de volver a llenar. Nunca rellenar sobre salsa vieja.", "Exprimidor y rallador: lavar apenas se usan; seco es mucho más difícil."]]
  ] },
  { k: 'conserva', f: "Tiempos de carnes, pollo, embutidos y huevos: FoodSafety.gov (gobierno de EE. UU.). Temperaturas: Resolución 2674 de 2013. Los tiempos de salsas caseras son orientativos, no oficiales.", e: '🧊', n: 'Conservar los insumos', s: 'Salsas, carnes, lácteos, cuánto duran', it: [
    ["Primero lo primero (PEPS)", ["Lo primero que entra es lo primero que sale. Lo nuevo va atrás, lo viejo adelante.", "Marca todo con cinta y marcador: qué es y la fecha en que se abrió o se preparó.", "En la app, al registrar la compra de un insumo puedes poner la fecha de vencimiento y te avisa antes."]],
    ["Orden dentro de la nevera", ["Arriba: comida lista y cocida, lácteos.", "En el medio: salsas, huevos, sobras tapadas.", "Abajo: carnes, pollo y pescado crudos, en recipiente o bandeja para que no goteen.", "Cajones: frutas y verduras. Puerta: solo lo que aguanta cambios de temperatura (bebidas, salsas de fábrica).", "Temperatura: nevera a 4 °C o menos, congelador a -18 °C."]],
    ["Que las salsas duren y no se avinagren", ["Se avinagran por tres cosas: calor, utensilios sucios y rellenar sobre lo viejo.", "Saca al puesto solo lo que vas a gastar en el turno; el resto queda en la nevera en recipiente tapado.", "Cuchara limpia y seca cada vez. Una gota de agua o una cuchara usada basta para dañar todo el tarro.", "Nunca mezcles salsa nueva con la que sobró. Lava y desinfecta el dispensador antes de llenarlo.", "Envases pequeños y bien tapados: menos aire, menos daño. Mejor vidrio o plástico de alimentos.", "Señales para botar: burbujas, tapa inflada, olor agrio, cambio de color, moho. Ante la duda, se bota."]],
    ["Cuánto duran las salsas caseras (en nevera)", ["Mayonesa o salsas con huevo crudo: máximo 24 horas. Más seguro: usar huevo pasteurizado o mayonesa de fábrica como base.", "Salsa de ajo, tártara, rosada (con base de mayonesa de fábrica): 3 a 4 días.", "Guacamole y salsas de aguacate: el mismo día. Dura más con limón y con plástico pegado a la superficie para que no le dé aire.", "Salsa de piña o de frutas cocidas con azúcar: 5 a 7 días.", "Ají o pique con vinagre y limón: 5 a 7 días. Hogao o guiso cocido: 3 a 4 días.", "Ajo o hierbas en aceite: siempre en nevera y máximo 4 días; a temperatura ambiente es peligroso (botulismo).", "Son tiempos de orientación con buena higiene y frío constante. En carretilla sin nevera, lo que salió se gasta ese día."]],
    ["Trucos para alargar las salsas", ["Un poco de ácido ayuda: limón o vinagre frenan los microbios.", "Las salsas cocidas (piña, hogao, BBQ) se envasan calientes en frasco limpio, se tapan y se enfrían rápido antes de la nevera.", "Prepara tandas pequeñas y seguidas en vez de una grande para toda la semana.", "Congela en porciones lo que sí aguanta congelación: hogao, salsas de tomate, BBQ, chimichurri. No congeles salsas con mayonesa o crema: se cortan."]],
    ["Carnes, pollo y pescado", ["Del proveedor a la nevera de una vez; es lo último que se compra y lo primero que se guarda.", "En nevera crudos: pollo, carne molida y pescado, 1 a 2 días. Res y cerdo en trozo, 3 a 5 días.", "Congelados a -18 °C: carne molida 3 a 4 meses, pollo en presas 9 meses, res y cerdo en trozo 4 a 12 meses.", "Porciona antes de congelar (lo de un turno por bolsa), saca el aire, aplasta la bolsa para que congele y descongele rápido, y márcala con fecha.", "Señales de mal estado: olor agrio o a amoníaco, superficie babosa, color gris o verdoso."]],
    ["Salchichas, jamón, tocineta y quesos", ["Paquete cerrado: hasta la fecha del empaque. Una vez abierto: salchichas y tocineta, 1 semana; jamón y mortadela tajados, 3 a 5 días. En recipiente hermético.", "Si el paquete está inflado o el líquido se ve lechoso o baboso, se bota.", "Queso fresco y costeño: 5 a 7 días, en recipiente con tapa; cambiar el suero si lo trae. Quesos duros duran más envueltos en papel y luego en bolsa.", "Queso rallado: se daña más rápido; ralla lo del día."]],
    ["Huevos, leche y crema", ["Huevos en la nevera, en su cubeta, con la punta hacia abajo. No se lavan antes de guardar; se lavan justo antes de usar.", "Huevo rajado o sucio no se usa en preparaciones crudas.", "Leche y crema abiertas: 3 a 4 días bien tapadas. No dejarlas en el mesón durante el turno."]],
    ["Pan, arepas y fritos", ["Pan: en bolsa cerrada a temperatura ambiente 2 a 3 días; en nevera se pone duro. Para más tiempo, congelar y calentar directo.", "Arepas: en nevera hasta una semana, congeladas un mes.", "Papa pelada y picada: en agua fría en la nevera, máximo 24 horas, para que no se negree. Secar muy bien antes de freír.", "Papas a la francesa: dos frituras (una suave antes, una fuerte al servir) quedan más crocantes y rinde el turno."]],
    ["Granos, harinas, aceite y enlatados", ["En recipientes herméticos, lugar fresco, seco y oscuro, lejos de la estufa y del piso.", "Una hoja de laurel dentro del arroz o la harina ayuda a alejar el gorgojo.", "Aceite: tapado y lejos del calor y la luz; se pone rancio.", "Enlatados: no comprar ni usar latas infladas, oxidadas o golpeadas en las uniones. Una vez abiertos, pasar a un recipiente con tapa y a la nevera."]]
  ] },
  { k: 'verdes', f: "Consejos prácticos de cocina para que duren más; no provienen de una norma oficial.", e: '🌿', n: 'Hierbas, verduras y frutas', s: 'Que no se quemen, negreen ni marchiten', it: [
    ["Por qué se dañan", ["Tres enemigos: humedad pegada a las hojas (las pudre), frío directo (las quema) y aire (las marchita y oscurece).", "La regla general: lavar, secar MUY bien, envolver en papel y guardar en recipiente tapado.", "Y no guardarlas pegadas a la pared del fondo ni debajo de la salida de aire de la nevera: ahí se congelan y se queman."]],
    ["Cilantro y perejil", ["Quita las hojas amarillas o babosas y las ligas que los aprietan.", "Opción 1 (dura 2 a 3 semanas): lavar, escurrir y secar con toalla hasta que no quede agua. Envolver flojo en papel de cocina y guardar en recipiente o bolsa cerrada. Cambiar el papel si se moja.", "Opción 2: como un ramo de flores. Cortar la punta de los tallos, ponerlos en un vaso con dos dedos de agua, cubrir las hojas con una bolsa floja y a la nevera. Cambiar el agua cada 2 días.", "Para tener siempre: picar, poner en cubetas de hielo con un poco de agua o aceite y congelar. Sirve para guisos y salsas, no para decorar."]],
    ["Hierbabuena y menta", ["Son delicadas: se negrean con el frío fuerte y con los golpes.", "Sin lavar, envueltas en papel de cocina apenas húmedo, dentro de un recipiente tapado, en la parte menos fría de la nevera (la puerta o el cajón). Duran 1 a 2 semanas.", "Lavar solo lo que se va a usar, justo antes.", "No las piques ni las machaques por adelantado: se oxidan y se ponen negras en minutos. Para limonadas, se licúan al momento."]],
    ["Albahaca", ["No va a la nevera: el frío la pone negra en un día.", "Tallos en un vaso con agua, a temperatura ambiente, lejos del sol directo. Cambiar el agua a diario.", "Para guardar más tiempo: licuar con aceite y congelar en cubetas."]],
    ["Cebolla larga, apio y puerro", ["Cortar las raíces y las puntas secas, envolver en papel y guardar en bolsa en el cajón.", "El apio dura semanas envuelto en papel aluminio: deja salir el gas que lo ablanda.", "Si el apio o la zanahoria se ablandan, reviven en agua con hielo 30 minutos."]],
    ["Lechuga y repollo", ["Lechuga: separar hojas, lavar, desinfectar, secar muy bien (centrifugadora o toallas) y guardar en recipiente con papel de cocina abajo y arriba. Dura una semana crocante.", "Cortar con cuchillo de buen filo o rasgar con la mano; el cuchillo sin filo machaca y oxida los bordes.", "Repollo: entero dura semanas. Picado, en bolsa cerrada 3 a 4 días. No aderezar hasta servir: la sal le saca el agua."]],
    ["Tomate y cebolla", ["Tomate: fuera de la nevera hasta que madure, con el tallo hacia abajo. Maduro sí va a la nevera, y dura unos días más.", "Tomate picado para el turno: en recipiente tapado con papel en el fondo, y sin sal hasta servir.", "Cebolla cabezona entera: lugar fresco, seco, oscuro y ventilado, en malla. Lejos de las papas: juntas se dañan más rápido.", "Cebolla picada: en recipiente hermético en la nevera, 3 a 5 días. Si pica mucho, enjuagarla con agua fría la suaviza."]],
    ["Papa, plátano y yuca", ["Papa: en lugar oscuro y ventilado, nunca en nevera ni en bolsa plástica cerrada. Papa verde o con brotes grandes no se usa.", "Plátano: fuera de la nevera; el frío le negrea la cáscara. Para frenar la maduración, separarlos y envolver la punta del racimo.", "Yuca: pelada y en trozos, cubierta de agua en la nevera 2 a 3 días, o congelada varias semanas."]],
    ["Aguacate y limón", ["Aguacate pintón madura en bolsa de papel con un banano. Maduro, a la nevera para frenarlo.", "Aguacate partido: dejarle la pepa, untar limón, plástico pegado a la pulpa y a la nevera. O boca abajo en un recipiente con un dedo de agua.", "Limones: en bolsa cerrada en la nevera duran hasta un mes; afuera, una semana.", "El jugo de limón exprimido se amarga en horas: exprimir lo del turno, o congelar en cubetas."]],
    ["Frutas para jugos", ["Lavar y desinfectar antes de pelar, porque el cuchillo arrastra la mugre de la cáscara a la pulpa.", "Pulpa porcionada en bolsas (lo de un jugo o una jarra) y congelada: dura 2 a 3 meses y evita desperdicio.", "Banano, manzana y pera picados se oscurecen: unas gotas de limón lo frenan.", "Fresas y moras: sin lavar hasta el momento de usarlas; mojadas se llenan de moho en un día."]]
  ] },
  { k: 'mise', f: "Consejos prácticos de organización de cocina; no provienen de una norma oficial.", e: '🔪', n: 'Mise en place', s: 'Todo listo antes de abrir', it: [
    ["Qué es y por qué sirve", ["Es francés y significa «cada cosa en su sitio»: dejar todo picado, porcionado y a la mano antes de abrir.", "Con buen alistamiento se atiende más rápido, se desperdicia menos y no se improvisa con las manos sucias en pleno turno."]],
    ["Antes de abrir (30 a 60 minutos)", ["1. Manos lavadas, delantal limpio, mesones desinfectados.", "2. Revisar qué hay y qué falta: la Lista de compras de la app se llena sola con los insumos bajos.", "3. Picar y porcionar: verduras, quesos, carnes, salsas en sus dispensadores.", "4. Cada cosa en recipiente con tapa. Lo frío, en la nevera o con hielo hasta que se necesite.", "5. Encender plancha y freidora con tiempo; revisar gas, aceite, empaques, servilletas y cambio en la caja."]],
    ["Cómo organizar la estación", ["Lo que más usas, más cerca y del lado de tu mano fuerte. Lo que casi no usas, más lejos.", "Siempre en el mismo orden, para armar sin mirar: pan, proteína, queso, verduras, salsas, empaque.", "Zona de crudo a un lado y zona de armado y entrega al otro; nunca se cruzan.", "Un trapo limpio y un recipiente para desperdicios a la mano mantienen el mesón despejado."]],
    ["Porcionar para ganar plata", ["Porciones iguales = costos iguales. Usa la misma cuchara, cucharón o pesa cada vez.", "Carnes pesadas y embolsadas por unidad; queso tajado o rallado por medidas; papas por canastilla.", "Así la receta de la app coincide con lo que de verdad gastas, y la ganancia que te muestra es real."]],
    ["Cuánto alistar", ["Mira en Informes qué es lo que más se vende y qué días: alista para eso, no a ojo.", "Mejor quedarse corto y picar una segunda tanda, que botar al cierre.", "Lo que se oxida rápido (aguacate, hierbabuena, limón exprimido) se prepara en tandas pequeñas."]],
    ["Durante el turno", ["Limpiar mientras se trabaja: cada pedido termina con el mesón limpio.", "Reponer desde la nevera en cantidades pequeñas, en recipiente limpio, sin revolver con lo que quedaba.", "Tapar todo apenas se usa: moscas, polvo y sol dañan la comida en minutos."]],
    ["Al cerrar", ["Lo que estuvo en frío y tapado se marca con fecha y vuelve a la nevera. Lo que estuvo horas al calor se bota.", "Lavar y desinfectar utensilios, tablas, dispensadores y mesones. Colar el aceite. Sacar la basura.", "Dejar anotado lo que falta para mañana.", "Cierra la caja en la app: te dice si cuadra."]]
  ] },
  { k: 'invima', e: '🏛️', n: 'INVIMA y normas en Colombia', s: 'Qué te exigen, registro sanitario, visitas', f: "Resolución 2674 de 2013 del Ministerio de Salud (artículos 31 a 37, 39, 41 y 50), consultada en el normograma del INVIMA el 9 de diciembre de 2026; guías del INVIMA sobre registro sanitario; Resoluciones 5109 de 2005 y 810 de 2021.", it: [
    ["Quién te vigila a ti", ["El INVIMA vigila las fábricas de alimentos y da los registros, permisos y notificaciones sanitarias de los productos envasados.", "A los restaurantes, puestos de comida, cafeterías y tiendas los inspecciona la autoridad sanitaria de cada municipio, es decir, la Secretaría de Salud.", "La norma que aplican en la visita es la misma: la Resolución 2674 de 2013."]],
    ["Inscribir el negocio (artículo 50)", ["Todo establecimiento que prepara o vende alimentos debe inscribirse ante la autoridad sanitaria competente (la Secretaría de Salud de tu municipio), con el procedimiento que ella indique.", "También hay que avisarle de inmediato cualquier cambio de dueño, de nombre, de dirección o el cierre temporal o definitivo.", "Pregunta en tu Secretaría de Salud cómo se hace: en muchos municipios es gratis y por internet."]],
    ["Lo que exige la norma al preparar y servir (artículo 35)", ["Recibir los insumos en un lugar limpio y guardarlos en recipientes adecuados.", "Lavar con agua potable corriente las frutas, verduras, carnes y pescados antes de prepararlos.", "Las frutas y verduras que se comen crudas se lavan y además se desinfectan con sustancias autorizadas.", "Leche, quesos, carnes y pescados: en recipientes separados y en frío, nunca junto a comida ya preparada.", "Quien prepara o sirve la comida no debe manejar dinero al mismo tiempo.", "La comida exhibida va protegida: vitrinas, campanas plásticas o mallas.", "Servir con pinzas o cucharas, evitando tocar el alimento con las manos.", "Lavar y desinfectar los utensilios con agua potable, jabón y cepillo, con especial cuidado en las tablas de picar; estas deben ser de material sanitario, de preferencia plástico, nylon o polietileno.", "La desinfección se hace con agua caliente, vapor o productos químicos autorizados.", "Si no hay agua y equipos suficientes para lavar y desinfectar, los utensilios deben ser desechables, de un solo uso."]],
    ["Cómo debe ser el local (artículos 32 y 33)", ["Independiente de la vivienda: el área de preparación no puede usarse como dormitorio.", "En sitio seco, lejos de botaderos de basura y de aguas estancadas, y con los alrededores aseados.", "Con suficiente agua potable y construido para que no entren insectos ni roedores.", "Con baño para el personal, dotado y separado del área de preparación.", "Pisos resistentes, impermeables, no deslizantes y sin grietas. Paredes de color claro, lisas y fáciles de limpiar y desinfectar."]],
    ["Neveras y exhibición (artículo 31)", ["Hay que tener las neveras y congeladores necesarios para los alimentos que piden frío.", "Deben tener termómetro, estar encendidos todo el tiempo que guarden alimentos y no llenarse más de su capacidad.", "No se guardan juntos alimentos crudos y alimentos procesados o listos para comer."]],
    ["Responsabilidad y capacitación (artículo 36)", ["El dueño, el administrador y quienes manipulan los alimentos responden por la inocuidad de lo que se prepara y se vende.", "Los manipuladores de restaurantes y negocios de comida deben recibir capacitación en manipulación higiénica de alimentos, con cursos de la autoridad de salud local, de la misma empresa o de personas autorizadas.", "En la visita, la autoridad sanitaria verifica que esa capacitación exista: ten los certificados a la mano."]],
    ["¿Necesito registro sanitario? (artículo 37)", ["Todo alimento que se venda directamente al consumidor debe tener, según su riesgo, una autorización del INVIMA: Notificación (NSA) para riesgo bajo, Permiso (PSA) para riesgo medio o Registro (RSA) para riesgo alto.", "Duran: la NSA 10 años, el PSA 7 años y el RSA 5 años, y se renuevan pidiéndolo 3 meses antes de que venzan.", "No lo necesitan: los alimentos naturales sin transformar (granos, frutas y verduras frescas, miel), las carnes crudas refrigeradas o congeladas sin transformar, y las materias primas que van solo para la industria o para restaurantes.", "Si quieres envasar tu salsa, tus arepas o tus pulpas para venderlas en tiendas con tu marca, ese producto sí necesita NSA, PSA o RSA. El INVIMA publica en invima.gov.co una guía de pasos para obtenerlo.", "Si tienes dudas sobre tu caso (por ejemplo, comida preparada para consumo inmediato), consulta al INVIMA o a tu Secretaría de Salud antes de invertir."]],
    ["Cómo revisar el registro de lo que compras", ["1. Busca en la etiqueta el código que empieza por RSA, PSA o NSA.", "2. Entra a invima.gov.co, menú «Consultas y servicios en línea», opción de consulta de registros sanitarios.", "3. Elige el grupo «Alimentos».", "4. Escribe el número tal como aparece en la etiqueta (por ejemplo, RSA-003210-2017).", "5. Revisa que el producto, la marca y el fabricante coincidan y que el registro esté vigente.", "Si no aparece o está vencido, no lo compres para tu negocio."]],
    ["La etiqueta de los insumos que compras", ["Los alimentos envasados deben traer rótulo según la Resolución 5109 de 2005: nombre del alimento, ingredientes, contenido neto, fabricante, número de lote, fecha de vencimiento, forma de conservarlo y el registro sanitario.", "Desde la Resolución 810 de 2021 (modificada por la 2492 de 2022) los productos con exceso de azúcares, sodio o grasas saturadas llevan sellos negros de advertencia en el frente.", "No compres para el negocio productos sin etiqueta, sin fecha de vencimiento o con la fecha borrada o remarcada.", "Guarda las facturas de compra: en una visita sirven para demostrar de dónde vienen tus insumos."]],
    ["Para una visita de la Secretaría de Salud", ["Ten a la mano: certificados médicos y de capacitación del personal, facturas de los insumos y el comprobante de inscripción del negocio.", "Lo que más revisan: aseo del local, agua potable, baño dotado, neveras con termómetro, alimentos tapados y separados, basura con tapa, control de plagas y presentación del personal.", "La «Lista de aseo de hoy» de esta app te ayuda a tener eso al día."]]
  ] },
  { k: 'fuentes', e: '📚', n: 'Información oficial', s: 'OMS, Ministerio de Salud, USDA, CDC, FDA', f: 'Datos consultados el 9 de diciembre de 2026 en las páginas oficiales indicadas en cada tema.', it: [
    ["OMS: las cinco claves para la inocuidad de los alimentos", ["1. Mantenga la limpieza: lávese las manos antes de preparar alimentos y a menudo durante la preparación, y después de ir al baño. Lave y desinfecte superficies y utensilios. Proteja los alimentos de insectos y animales.", "2. Separe alimentos crudos y cocinados: use utensilios y tablas distintos para lo crudo y guarde los alimentos en recipientes separados.", "3. Cocine completamente: sobre todo carnes, pollo, huevos y pescado. Hierva sopas y guisos para asegurar que llegan a 70 °C. Recaliente completamente la comida cocinada.", "4. Mantenga los alimentos a temperaturas seguras: no deje alimentos cocinados a temperatura ambiente más de 2 horas; refrigere lo antes posible (preferiblemente por debajo de 5 °C); mantenga la comida caliente por encima de 60 °C; no descongele a temperatura ambiente.", "5. Use agua y materias primas seguras: agua potable, alimentos frescos y sanos, leche pasteurizada, frutas y verduras lavadas; no use alimentos vencidos.", "Dónde verlo: Organización Mundial de la Salud y OPS, paho.org, «Cinco claves para la inocuidad de los alimentos»."]],
    ["Colombia: Resolución 2674 de 2013 (Ministerio de Salud)", ["Es la norma sanitaria para quien fabrica, prepara, transporta o vende alimentos en Colombia.", "Artículo 11, estado de salud: certificación médica de aptitud para manipular alimentos y reconocimiento médico al menos una vez al año. Quien tenga heridas infectadas, afecciones de la piel o diarrea no manipula alimentos.", "Artículo 12, educación y capacitación: formación en educación sanitaria, Buenas Prácticas de Manufactura y prácticas higiénicas. El plan de capacitación del negocio debe ser de al menos 10 horas al año.", "Artículo 14, prácticas higiénicas: lavado de manos con agua y jabón antes de empezar, al cambiar de actividad y después del baño; uñas cortas, limpias y sin esmalte; cabello cubierto; sin joyas; no comer, beber, fumar ni escupir donde se manipulan alimentos.", "Temperaturas que fija la norma: refrigeración a no más de 4 °C (±2), alimentos calientes a más de 60 °C, congelación a -18 °C o menos.", "Quién vigila: el INVIMA y las secretarías de salud de cada municipio. Dónde verlo: normograma.invima.gov.co o minsalud.gov.co."]],
    ["USDA y FoodSafety.gov: temperaturas mínimas de cocción", ["Pollo, pavo y toda ave (entera, en presas o molida): 74 °C.", "Carnes molidas de res, cerdo o cordero (hamburguesas): 71 °C.", "Filetes, chuletas y asados de res, cerdo, ternera o cordero: 63 °C y dejar reposar 3 minutos.", "Pescados y mariscos: 63 °C. Platos con huevo: 71 °C.", "Sobras y guisos recalentados: 74 °C.", "La temperatura se mide con termómetro en la parte más gruesa. Dónde verlo: fsis.usda.gov/es y foodsafety.gov."]],
    ["FoodSafety.gov: cuánto dura en nevera (4 °C) y en congelador (-18 °C)", ["Carne molida y hamburguesas crudas: 1 a 2 días en nevera; 3 a 4 meses congeladas.", "Pollo crudo: 1 a 2 días en nevera; en presas 9 meses congelado, entero 1 año.", "Res y cerdo en filetes: 3 a 5 días en nevera; 4 a 12 meses congelados.", "Chorizo y salchicha cruda: 1 a 2 días en nevera; 1 a 2 meses congelados.", "Salchichas tipo perro, paquete abierto: 1 semana. Jamón y carnes frías tajadas, abiertas: 3 a 5 días. Tocineta: 1 semana.", "Carne o pollo ya cocinados (sobras): 3 a 4 días en nevera.", "Ensaladas con huevo, pollo, atún o pasta: 3 a 4 días; no se congelan bien.", "Huevos crudos con cáscara: 3 a 5 semanas en nevera.", "Dónde verlo: foodsafety.gov, «Cold Food Storage Chart»."]],
    ["FDA y USDA: la regla de las 2 horas", ["Los alimentos que necesitan frío no deben pasar más de 2 horas a temperatura ambiente.", "Si la temperatura ambiente supera los 32 °C, el límite es 1 hora.", "La nevera debe estar a 4 °C o menos; conviene tener un termómetro dentro."]],
    ["CDC: limpiar y desinfectar con blanqueador", ["Usar blanqueador común, sin aroma, con hipoclorito de sodio entre 5 % y 9 %.", "Superficies que tocan alimentos: primero lavar con agua y jabón, enjuagar, y luego pasar una mezcla de 1 cucharada de blanqueador en 1 galón de agua (unos 4 litros). Dejar secar al aire.", "Superficies duras que no tocan alimentos (pisos, mesones de trabajo): 1 taza (240 ml) en 5 galones de agua (unos 19 litros).", "Nunca mezclar blanqueador con amoníaco ni con otros limpiadores. Ventilar y usar guantes.", "Dónde verlo: cdc.gov, «How to Safely Clean and Sanitize with Bleach»."]],
    ["CDC: agua segura cuando no hay agua potable", ["Hervir es lo más seguro: 1 minuto a borbotones; 3 minutos a más de 2.000 metros de altura.", "Si no se puede hervir: 2 gotas de blanqueador sin aroma (5 % a 9 %) por litro de agua clara, revolver y esperar 30 minutos."]],
    ["FDA: cómo lavar frutas y verduras", ["Lavarse las manos 20 segundos antes y después de prepararlas.", "Lavar bajo el chorro de agua, frotando con las manos; las de cáscara firme (papa, pepino, melón), con un cepillo limpio. Lavar antes de pelar.", "No usar jabón, detergente ni blanqueador.", "Ojo: en Colombia la Resolución 2674 sí exige a los negocios de comida desinfectar las frutas y verduras que se comen crudas, con sustancias autorizadas. Se usa un desinfectante para alimentos, no blanqueador de ropa.", "Secar con toalla de papel o paño limpio. Quitar las hojas de afuera de lechugas y repollos. Cortar las partes golpeadas.", "Dónde verlo: fda.gov, «7 consejos para limpiar frutas y verduras»."]]
  ] }
];
const ASEO = ['Manos lavadas al empezar', 'Mesones y tablas desinfectados', 'Carnes y salsas en frío', 'Insumos marcados con fecha', 'Comida y salsas tapadas', 'Trapos limpios y desinfectados', 'Aceite colado o cambiado', 'Basura afuera y piso limpio'];
const aseoHoy = () => { if (!S.aseo || S.aseo.d !== dkey()) S.aseo = { d: dkey(), ok: [] }; return S.aseo; };
function vGuia() {
  const a = aseoHoy();
  return head('Cocina segura', 'Higiene, limpieza y conservación', true) + `<main><input class="gq" placeholder="🔎 Buscar: salsa, cloro, cilantro, carne…" style="margin-bottom:.7rem">
  <div class="grid">${GUIA.map(g => `<button class="tile" data-a="go" data-v="guiaSec" data-id="${g.k}"><span class="e">${g.e}</span>${g.n}<small>${g.s}</small></button>`).join('')}</div>
  <div id="gres"></div>
  <div class="card" style="margin-top:.8rem"><h2>Lista de aseo de hoy (${a.ok.length} de ${ASEO.length})</h2><div class="bar" style="margin-bottom:.4rem"><i style="width:${Math.round(a.ok.length / ASEO.length * 100)}%"></i></div>${ASEO.map((t, i) => `<div class="li" data-a="aseo" data-i="${i}"><span>${a.ok.includes(i) ? '✅' : '⬜'}</span><div class="g">${t}</div></div>`).join('')}</div>
  <p class="sm mut center">Los datos de higiene, temperaturas y conservación vienen de la OMS, el Ministerio de Salud de Colombia, USDA, CDC y FDA (ver «Información oficial»). No reemplaza el curso de manipulación de alimentos.</p></main>`;
}
const guiaTema = (t, open) => `<details class="card"${open ? ' open' : ''}><summary>${esc(t[0])}</summary><ul>${t[1].map(p => `<li>${esc(p)}</li>`).join('')}</ul></details>`;
function vGuiaSec(o) {
  const g = GUIA.find(x => x.k === o.id); if (!g) return vGuia();
  return head(g.n, g.s, true) + `<main>${g.it.map((t, i) => guiaTema(t, i === 0)).join('')}${g.f ? `<p class="sm mut" style="margin:.4rem .3rem"><b>Fuente:</b> ${esc(g.f)}</p>` : ''}</main>`;
}
VIEWS.guia = vGuia; VIEWS.guiaSec = vGuiaSec; VIEWS.setsec = vSetSec;

/* ---------- Modo guía: recorrido paso a paso por la app ---------- */
function guideBase() {
  const s = [
    { t: 'Bienvenido a Finance', area: 'N', tab: 'hoy', x: 'Te muestro en pocos pasos cómo llevar tus cuentas sin cuaderno. Puedes salir cuando quieras con «Saltar».' },
    { t: 'Inicio: cómo vas hoy', area: 'N', tab: 'hoy', sel: '#app main .card', x: 'Aquí ves la ganancia del día y tus accesos rápidos, para actuar en hora pico sin buscar.' },
    { t: 'La barra de abajo', area: 'N', tab: 'hoy', sel: '#nav', x: 'Desde aquí saltas entre tus pantallas principales. El Menú (☰) guarda todo lo demás.' },
    { t: 'Vender', area: 'N', tab: 'vender', sel: '#nav [data-v="vender"]', x: 'Toca los productos de tu carta y cobra en efectivo, transferencia o fiado. La app suma sola.' }
  ];
  if (S.modos.mesas) s.push({ t: 'Mesas y pedidos', area: 'N', tab: 'mesas', sel: '#nav [data-v="mesas"]', x: 'Lleva mesas, domicilios y pedidos de WhatsApp, cada uno con su propia cuenta.' });
  if (biz()) s.push({ t: 'Mi negocio', area: 'N', tab: 'negocio', sel: '#nav [data-v="negocio"]', x: 'Carta, insumos, empleados y gastos fijos. Con esto la app calcula tu ganancia real.' });
  s.push({ t: '¡Listo!', area: 'N', tab: 'hoy', x: 'Eso es todo. Puedes repetir esta guía cuando quieras desde Ajustes › Guía y ayuda.' });
  return s;
}
function guideGo() { const st = guideSteps()[GUIDE.i]; V.area = st.area || ''; S.area = V.area; V.tab = st.tab || 'hoy'; V.stack = []; render(); window.scrollTo(0, 0); }
function guideBar() {
  if (!GUIDE) return '';
  const steps = guideSteps(), s = steps[GUIDE.i], first = GUIDE.i === 0, last = GUIDE.i === steps.length - 1;
  return `<div class="gbar"><div class="gstep">Guía · ${GUIDE.i + 1} de ${steps.length}</div><h3>${esc(s.t)}</h3><p>${esc(s.x || '')}</p><div style="display:flex;gap:.4rem;margin-top:.6rem">${first ? '' : '<button class="btn s" data-a="tourback">‹ Atrás</button>'}<button class="btn s" data-a="tourskip">Saltar</button><button class="btn s p" data-a="tournext">${last ? 'Terminar ✓' : 'Siguiente ›'}</button></div></div>`;
}
function guideHighlight() {
  document.querySelectorAll('.ghi').forEach(e => e.classList.remove('ghi'));
  if (!GUIDE) return;
  const s = guideSteps()[GUIDE.i], el = s.sel ? document.querySelector(s.sel) : null;
  const gn = document.getElementById('nav'); if (gn) gn.classList.toggle('gnav', !!(el && el.closest('#nav')));
  if (el) { el.classList.add('ghi'); if (s.sel.indexOf('#nav') < 0) setTimeout(() => { try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { } }, 60); }
}
A.tour = () => { GUIDE = { i: 0 }; closeSheet(); guideGo(); };
A.tournext = () => { if (!GUIDE) return; const steps = guideSteps(); GUIDE.i++; if (GUIDE.i >= steps.length) { GUIDE = null; render(); return; } guideGo(); };
A.tourback = () => { if (!GUIDE || GUIDE.i <= 0) return; GUIDE.i--; guideGo(); };
A.tourskip = () => { GUIDE = null; render(); };
/* La guía se abre sola una sola vez, al terminar de configurar el negocio; luego solo desde Ajustes › Guía. */
function firstGuide() { if (S.guiaVista) return; S.guiaVista = true; save(); setTimeout(() => { if (!GUIDE && S.setup && !locked) A.tour(); }, 450); }
AYUDA.guia = 'Consejos que funcionan sin internet. Toca un tema o escribe una palabra en el buscador. Abajo, marca la lista de aseo cada día.';
AYUDA.guiaSec = 'Toca cada título para abrir o cerrar el tema.';
A.aseo = d => { const a = aseoHoy(), i = +d.i, k = a.ok.indexOf(i); k >= 0 ? a.ok.splice(k, 1) : a.ok.push(i); const y = window.scrollY; save(); render(); window.scrollTo(0, y); };
document.addEventListener('input', e => {
  const box = document.getElementById('gres'); if (!box || !e.target.classList.contains('gq')) return;
  const q = norm(e.target.value), r = [];
  if (q.length > 2) GUIA.forEach(g => g.it.forEach(t => { if (norm(t[0] + ' ' + t[1].join(' ')).includes(q)) r.push(t); }));
  box.innerHTML = q.length > 2 ? (r.length ? `<h2 class="sec">${r.length} resultado${r.length === 1 ? '' : 's'}</h2>` + r.slice(0, 12).map(t => guiaTema(t)).join('') : '<div class="empty">No encontré nada con esa palabra.</div>') : '';
});

/* ---------- Deudas y cobros del negocio: proveedores, otras deudas y clientes que deben, con recordatorio mensual hasta saldar ---------- */
const D_TIPO = { prov: ['🚚', 'Proveedor'], prest: ['🏦', 'Préstamo o banco'], otro: ['📌', 'Otra deuda'] };
const mesDia = (k, dia) => +k.slice(8) === Math.min(dia, new Date(+k.slice(0, 4), +k.slice(5, 7), 0).getDate());
function avMes(k) {
  const out = [];
  S.deudas.forEach(d => { const s = saldoDeuda(d); if (d.dia && s > 0 && mesDia(k, d.dia)) out.push({ e: '🔔', t: `Recordatorio del mes: aún debes ${money(s)} a ${d.n}`, go: 'deucob', g: 'pagos' }); });
  S.clientes.forEach(c => { const s = saldoCli(c); if (c.dia && s > 0 && mesDia(k, c.dia)) out.push({ e: '🔔', t: `Recordatorio del mes: ${c.n} te debe ${money(s)}`, go: 'deucob', g: 'pagos' }); });
  return out;
}
function vDeuCob() {
  const deu = S.deudas.map(d => ({ d, s: saldoDeuda(d) })).filter(x => x.s > 0), cli = S.clientes.map(c => ({ c, s: saldoCli(c) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const debo = deu.reduce((s, x) => s + x.s, 0), meDeben = cli.reduce((s, x) => s + x.s, 0), bell = (id, m, dia) => `<button class="btn s" data-a="recDia" data-id="${id}" data-m="${m}">🔔${dia ? ' ' + dia : ''}</button>`;
  const grupo = (t, tit) => { const g = deu.filter(x => (x.d.tipo || 'otro') === t); return `<div class="card"><h2>${D_TIPO[t][0]} ${tit} · ${money(g.reduce((s, x) => s + x.s, 0))}</h2>${g.length ? g.map(x => `<div class="li"><div class="g"><b>${esc(x.d.n)}</b><span class="sm mut">Me falta ${money(x.s)} de ${money(x.d.total)}${x.d.cuota ? ' · cuota ' + money(x.d.cuota) + ' cada ' + CADA_D[x.d.cada] : ''}${x.d.dia ? ' · aviso el día ' + x.d.dia : ''}</span></div><button class="btn s p" data-a="deudaPay" data-id="${x.d.id}">Abonar</button>${bell(x.d.id, 'deuda', x.d.dia)}</div>`).join('') : '<p class="sm mut">Nada pendiente.</p>'}<button class="btn w" data-a="deudaNew" data-m="${t}">＋ ${t === 'prov' ? 'Deuda con un proveedor' : t === 'prest' ? 'Préstamo o crédito' : 'Otra deuda'}</button></div>`; };
  return head('Deudas y cobros', 'Proveedores, clientes y demás', true) + `<main><button class="btn w" data-a="pdf" data-k="deu">📄 Guardar en PDF</button><div class="grid2"><div class="card stat"><span class="mut sm">Me deben</span><b>${money(meDeben)}</b><span class="sm mut">${cli.length} cliente${cli.length === 1 ? '' : 's'}</span></div><div class="card stat"><span class="mut sm">Debo</span><b>${money(debo)}</b><span class="sm mut">${deu.length} deuda${deu.length === 1 ? '' : 's'}</span></div></div>
  <div class="card hero"><h2>${meDeben >= debo ? 'Me deben más de lo que debo' : 'Debo más de lo que me deben'}</h2><div class="big">${money(Math.abs(meDeben - debo))}</div></div>
  ${grupo('prov', 'Debo a proveedores')}
  <div class="card"><h2>🤝 Clientes que me deben · ${money(meDeben)}</h2>${cli.length ? cli.map(x => `<div class="li"><div class="g" data-a="go" data-v="cliente" data-id="${x.c.id}"><b>${esc(x.c.n)}</b><span class="sm mut">Me debe ${money(x.s)}${x.c.dia ? ' · aviso el día ' + x.c.dia : ''}</span></div><button class="btn s p" data-a="go" data-v="cliente" data-id="${x.c.id}">Cobrar</button>${bell(x.c.id, 'cli', x.c.dia)}</div>`).join('') : '<p class="sm mut">Nadie te debe.</p>'}<button class="btn w" data-a="cliNew">＋ Cliente</button></div>
  ${grupo('prest', 'Préstamos y créditos')}${grupo('otro', 'Otras deudas')}
  <p class="sm mut">🔔 Te recuerda cada mes, el día que elijas, hasta que la deuda quede en cero.</p></main>`;
}
VIEWS.deucob = vDeuCob;
AYUDA.deucob = 'Aquí ves junto lo que debes a proveedores y otros, y lo que te deben los clientes. Con 🔔 eliges el día del mes en que la app te lo recuerda, hasta que la deuda se pague.';
Object.assign(A, {
  horasOk: () => { const o = {}, usadas = []; let movido = '';
    Object.keys(G_AV).forEach(g => { let h = val('hh_' + g) || horas()[g].h; const on = document.getElementById('ho_' + g).checked;
      if (on) { while (usadas.includes(h)) { const m = (+h.slice(0, 2) * 60 + +h.slice(3) + 15) % 1440; h = p2(Math.floor(m / 60)) + ':' + p2(m % 60); movido = `${G_AV[g][1]} quedó a las ${h} para no cruzarse`; } usadas.push(h); }
      o[g] = { on, h }; });
    S.horas = o; done(movido || 'Horas guardadas'); },
  recDia: d => { const x = d.m === 'cli' ? byId(S.clientes, d.id) : byId(S.deudas, d.id); sheet(`<h3>Recordatorio mensual</h3><p class="sm mut">${esc(x.n)} · se repite cada mes hasta que la deuda quede en cero.</p>${fld('Día del mes (1 a 31). Vacío = sin aviso', 'rd', x.dia || '', 'inputmode="numeric"')}<button class="btn w p" data-a="recDiaOk" data-id="${x.id}" data-m="${d.m}">Guardar</button>`); },
  recDiaOk: d => { const x = d.m === 'cli' ? byId(S.clientes, d.id) : byId(S.deudas, d.id), n = Math.min(31, num(val('rd'))); x.dia = n; done(n ? 'Te aviso el día ' + n + ' de cada mes' : 'Sin recordatorio'); }
});

/* ---------- PRÉSTAMOS: mini-aplicación propia (basada en «Cobrar hoy» de Finance para PC) ----------
   Inicio propio, barra inferior propia y submenús: Cobrar · Clientes · Préstamos · Caja · Informes · Ajustes.
   Cada préstamo: cliente, capital, % de interés, plazo y frecuencia. Cada pago se separa en abono a capital y abono a intereses.
   modo 'fijo': el interés es un % de lo prestado, en cuotas iguales. modo 'saldo': el % se cobra cada periodo sobre el capital que falta. */
let pPer = 'dia';
let pProxD = 7;
const P_VIEWS = ['pmenu', 'psocs', 'psoc', 'prest', 'pgrp', 'cobrar', 'pprox', 'pruta', 'pmora', 'pprom', 'plist', 'pclis', 'pcli', 'prestamo', 'pcaja', 'pinf', 'pcfg'];
const P_MODO = { fijo: 'Cuotas fijas (el % es sobre lo prestado)', abono: 'Cuota con abono a capital (el % es sobre lo que falta)', saldo: 'Solo interés cada periodo; el capital al final' };
const P_VEZ = { dia: 'diaria', semana: 'semanal', quincena: 'quincenal', mes: 'mensual' };
const P_MSG = { hoy: 'Hola {nombre}, te saluda {negocio}. Te recuerdo el pago de {valor} para hoy {fecha}. ¡Muchas gracias!', atr: 'Hola {nombre}, te escribe {negocio}. Tienes un saldo pendiente de {valor} con {dias} días de atraso. ¿Me confirmas cuándo puedes ponerte al día?' };
const P_VIS = { nopago: 'No pagó', noesta: 'No estaba', promesa: 'Prometió pagar' };
const P_CAJA = { base: ['➕', 'Plata que metí'], gasto: ['⛽', 'Gasto de ruta'], retiro: ['👛', 'Retiro para mí'] };
const pCfg = () => { const c = Object.assign({ pct: 20, n: 24, cada: 'dia', sinDom: false }, S.pcfg || {}); c.msgHoy = c.msgHoy || P_MSG.hoy; c.msgAtr = c.msgAtr || P_MSG.atr; return c; };
const pSum = (l, f) => (l.pagos || []).reduce((s, p) => s + (p[f] || 0), 0);
const pPl = (n, a, b) => n + ' ' + (n === 1 ? a : b || a + 's');
function pDue(l, k) {
  const d = new Date(l.ts);
  if (l.cada === 'mes') { const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + k); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); }
  else if (l.cada === 'dia' && l.sd) { let i = 0; while (i < k) { d.setDate(d.getDate() + 1); if (d.getDay() !== 0) i++; } }
  else d.setDate(d.getDate() + k * ({ dia: 1, semana: 7, quincena: 15 }[l.cada] || 1));
  return dkey(d.getTime());
}
/* modo 'abono': cada cuota trae una parte de capital y el interés del periodo, que se calcula sobre el capital
   que faltaba al empezar ese periodo. Si el cliente abona más capital, el plan se vuelve a repartir entre las
   cuotas que quedan y el interés baja. Si se atrasa, el interés sigue corriendo sobre lo que de verdad debe. */
function pAbono(l, key, cap, int, n, el, due) {
  const pct = l.pct / 100, paidTo = dk => (l.pagos || []).reduce((t, p) => t + (dkey(p.ts) <= dk ? p.cap || 0 : 0), 0), part = (b, k) => k >= n ? b : Math.ceil(b / (n - k + 1));
  let bal = l.m, intC = 0, first = 0;
  for (let k = 1; k <= el; k++) { const st = l.m - paidTo(due(k - 1)); if (st <= 0) break; bal = Math.min(bal, st); bal -= part(bal, k); intC += Math.round(st * pct); if (!first && (l.m - bal > cap || intC > int)) first = k; }
  const capPend = Math.max(0, l.m - cap), intPend = Math.max(0, intC - int), capDebe = Math.max(0, Math.min(capPend, l.m - bal - cap)), debe = capDebe + intPend;
  /* La cuota que viene */
  let k = el + 1, st = Math.max(0, l.m - paidTo(due(el))), b = Math.min(bal, st), qF = part(b, k), iF = Math.round(st * pct), prox = due(k);
  let qCap = Math.max(0, qF - Math.max(0, (st - capPend) - Math.max(0, st - bal))), qInt = Math.max(0, iF - Math.max(0, int - intC));
  if (capPend > 0 && qCap + qInt <= 0) { k++; prox = due(k); qCap = part(Math.min(b - qF, capPend), k) || capPend; qInt = Math.max(0, Math.round(capPend * pct) - Math.max(0, int - intC - iF)); }
  if (el >= n) qCap = capPend; qCap = Math.min(qCap, capPend);
  /* Intereses que faltan si paga a tiempo de aquí en adelante */
  let bb = capPend, proy = 0; for (let j = el + 1; j <= Math.max(n, el + 1) && bb > 0; j++) { proy += Math.round(bb * pct); bb -= part(bb, j); }
  return { cap, int, capPend, intPend, intTot: intC + proy, total: l.m + intC + proy, cuota: qCap + qInt, qCap, qInt, pend: capPend + intPend, debe, atraso: debe > 0 && first ? Math.max(0, ddiff(key, due(first))) : 0, prox: capPend > 0 ? prox : '', ok: capPend <= 0 && intPend <= 0, sCap: capDebe, fin: due(n) };
}
const pNextCard = (l, c) => { const r = (a, b) => `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b>${b}</b></div>`;
  return `<div class="card"><h2>La cuota que viene</h2>${r('Fecha', fdate(c.prox))}${r('Abono a capital', money(c.qCap))}${r('Interés (' + l.pct + '% de ' + money(c.capPend) + ')', money(c.qInt))}${r('Total de la cuota', money(c.cuota))}<p class="sm mut" style="margin:.4rem 0 0">Si abona más a capital, la cuota siguiente baja: el interés se calcula sobre lo que le falte.</p></div>`; };
function pCalc(l, key = dkey()) {
  if (l.saldada) { const cap = pSum(l, 'cap'), int = pSum(l, 'int'); return { cap, int, capPend: 0, intPend: 0, intTot: int, total: l.m + int, cuota: 0, qCap: 0, qInt: 0, pend: 0, debe: 0, atraso: 0, prox: '', ok: true, sCap: 0, fin: '', saldada: true }; }
  const cap = pSum(l, 'cap'), int = pSum(l, 'int'), n = Math.max(1, l.n || 1), lim = n, ds = {}, due = k => ds[k] || (ds[k] = pDue(l, k)); let el = 0;
  while (el < lim && due(el + 1) <= key) el++;
  if (l.modo === 'abono') return pAbono(l, key, cap, int, n, el, due);
  if (l.modo !== 'saldo') {
    const intTot = Math.round(l.m * l.pct / 100), total = l.m + intTot, cuota = Math.ceil(total / n), pag = cap + int, pend = Math.max(0, total - pag);
    const debe = Math.max(0, Math.min(total, el * cuota) - pag), idx = Math.min(n, Math.floor(pag / cuota) + 1);
    return { cap, int, capPend: Math.max(0, l.m - cap), intPend: Math.max(0, intTot - int), intTot, total, cuota, pend, debe, atraso: debe > 0 ? Math.max(0, ddiff(key, due(idx))) : 0, prox: pend > 0 ? due(idx) : '', ok: pend <= 0, sCap: 0, fin: due(n) };
  }
  /* modo 'saldo' = solo interés cada periodo (p. ej. mensual) sobre el SALDO; el capital queda vivo
     hasta que el cliente lo devuelva. "Debe hoy" = SOLO el interés del periodo vigente que ya venció y
     no se ha pagado: no se acumulan meses sin tope. Las observaciones son notas, nunca montos. */
  const bal = Math.max(0, l.m - cap);                 // saldo de capital
  let elp = 0; while (elp < 600 && due(elp + 1) <= key) elp++;   // periodos ya vencidos
  const perInt = Math.round(bal * l.pct / 100);       // interés de un periodo sobre el saldo
  const dueNow = elp >= 1 ? due(elp) : '';            // fecha del cobro vigente
  // 'pagHasta' (al importar) = último aniversario ya pagado: los ciclos anteriores NO se marcan en mora.
  const pagHasta = l.pagHasta || '';
  const pagadoCiclo = elp >= 1 && ((l.pagos || []).some(p => (p.int > 0) && dkey(p.ts) >= dueNow) || (pagHasta && dueNow <= pagHasta));
  const debe = (elp >= 1 && bal > 0 && !pagadoCiclo) ? perInt : 0;
  const atraso = debe > 0 ? Math.max(0, ddiff(key, dueNow)) : 0;
  const prox = bal > 0 ? (debe > 0 ? dueNow : due(elp + 1)) : '';
  return { cap, int, capPend: bal, intPend: debe, intTot: int + debe, total: l.m + int, cuota: perInt,
    pend: bal + debe, debe, atraso, prox, ok: bal <= 0, sCap: 0, fin: prox };
}
/* Dos cuentas separadas que NO se suman: 'mio' (hoja Cobros, tu dinero) y 'fam' (Cobros Familiares,
   dinero de socios). PCTA dice cuál se está viendo; pAll y la caja se filtran por ella. */
let PCTA = 'mio';
const pCtaOf = l => l.cuenta || 'mio';
A.pCta = d => { PCTA = d.k === 'fam' ? 'fam' : 'mio'; V.stack = [{ v: 'prest' }]; render(); };
const pAll = (key = dkey()) => S.prest.filter(l => pCtaOf(l) === PCTA).map(l => ({ l, c: pCalc(l, key) }));
const pProm = (l, key = dkey()) => (l.vis || []).filter(v => v.r === 'promesa' && v.f > key).sort((a, b) => b.ts - a.ts)[0];
const pVisHoy = l => (l.vis || []).filter(v => dkey(v.ts) === dkey()).pop();
const pCobrar = (key = dkey()) => pAll(key).filter(x => x.c.debe > 0).sort((a, b) => (a.l.ord || 0) - (b.l.ord || 0) || b.c.atraso - a.c.atraso || b.c.debe - a.c.debe);
function avPrest(k) {
  const g = pCobrar(k).filter(x => !pProm(x.l, k)); if (!g.length) return [];
  const nom = g.slice(0, 6).map(x => x.l.cli).join(', ') + (g.length > 6 ? ' y ' + (g.length - 6) + ' más' : '');
  return [{ e: '💸', t: `Cobrar hoy a ${pPl(g.length, 'cliente')}: ${nom} · ${money(g.reduce((s, x) => s + x.c.debe, 0))}`, go: 'cobrar', g: 'prest' }];
}
const pWaNum = t => { let n = String(t || '').replace(/\D/g, ''); if (n.length === 10 && n[0] === '3') n = '57' + n; return n; };
const pMsg = (l, c) => { const f = pCfg(), v = { nombre: l.cli.split(' ')[0], negocio: S.negocio || 'quien te prestó', valor: money(c.debe || c.cuota), dias: String(c.atraso), fecha: fdate(dkey()) }; return (c.atraso > 0 ? f.msgAtr : f.msgHoy).replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m); };
/* Clientes: se arman a partir de los préstamos; los datos extra (dirección, fiador, nota) van en S.pcli. */
function pClis() {
  const m = {};
  pAll().forEach(x => { const k = norm(x.l.cli), c = m[k] || (m[k] = { k, n: x.l.cli, tel: '', neg: '', doc: '', loans: [], act: 0, pend: 0, atraso: 0, pag: 0, x: (S.pcli || {})[k] || {} });
    c.loans.push(x); c.tel = x.l.tel || c.tel; c.neg = x.l.neg || c.neg; c.doc = x.l.doc || c.doc; if (x.c.ok) c.pag++; else { c.act++; c.pend += x.c.pend; c.atraso = Math.max(c.atraso, x.c.atraso); } });
  return Object.values(m).map(c => { c.nota = c.x.malo || c.atraso > 7 ? ['🔴', 'De cuidado'] : c.atraso > 0 ? ['🟡', 'Atrasado'] : c.pag > 0 ? ['🟢', 'Buen pagador'] : ['⚪', 'Nuevo']; return c; }).sort((a, b) => a.n.localeCompare(b.n));
}
const pTile = t => `<button class="tile" data-a="${t[3]}" data-v="${t[4] || ''}" data-id="${t[5] || ''}" data-m="${t[5] || ''}"><span class="e">${t[0]}</span>${t[1]}<small>${t[2]}</small></button>`;
const pGrps = () => { const g = pCobrar(), mora = g.filter(x => x.c.atraso > 0).length, act = S.prest.length - pAll().filter(x => x.c.ok).length; return [
  { k: 'cobranza', e: '🛵', n: 'Cobranza', s: mora ? pPl(mora, 'atrasado') + ' · ruta y promesas' : 'Ruta, atrasados, promesas', it: [
    ['🛵', 'Ruta de cobro', 'En el orden que los visito', 'go', 'pruta'], ['📅', 'Próximos cobros', 'Los que vencen en los próximos días', 'go', 'pprox'], ['⏰', 'Atrasados', mora ? pPl(mora, 'cliente') + ' en mora' : 'Nadie en mora', 'go', 'pmora'], ['🤝', 'Promesas de pago', 'Quién quedó de pagar', 'go', 'pprom']] },
  { k: 'caja', e: '💰', n: 'Caja', s: 'Base, entregas, recaudo, gastos', it: [
    ['💰', 'Caja de préstamos', 'Cuánta plata tengo', 'go', 'pcaja'], ['➕', 'Meter plata', 'Base o capital nuevo', 'pCajaNew', '', 'base'], ['⛽', 'Gasto de ruta', 'Gasolina, minutos', 'pCajaNew', '', 'gasto'], ['👛', 'Retiro', 'Plata que saco para mí', 'pCajaNew', '', 'retiro']] },
  { k: 'socios', e: '🤝', n: 'Socios', s: socs().length ? pPl(socs().length, 'socio') + ' · aportes y ganancia' : 'De quién es la plata', it: [
    ['🤝', 'Mis socios', 'Aportes y lo que le toca a cada uno', 'go', 'psocs'], ['➕', 'Nuevo socio', 'Nombre, aporte y porcentaje', 'pSocNew'], ['📄', 'Reporte de socios', 'Todos, en PDF', 'pdf', '', '']] },
  { k: 'informes', e: '📊', n: 'Informes', s: 'Ganancia, recaudo, cartera', it: [
    ['📊', 'Resumen', 'Hoy, semana o mes', 'go', 'pinf'], ['🧓', 'Cartera por atraso', 'Al día, 1–7, 8–30, +30 días', 'go', 'pinf', 'cartera'], ['📤', 'Compartir resumen', 'Por WhatsApp', 'pInfShare'], ['📄', 'Informe en PDF', 'Resumen y cartera', 'pdfPrest']] },
  { k: 'ajustes', e: '⚙️', n: 'Ajustes', s: 'Porcentaje, domingos, mensajes', it: [
    ['⚙️', 'Valores de siempre', '%, cuotas, domingos', 'go', 'pcfg'], ['💬', 'Mensajes de cobro', 'Lo que envío por WhatsApp', 'go', 'pcfg'], ['📥', 'Traer de Excel', 'Préstamos que ya llevas', 'go', 'excel']] }]; };
function pNav(v) { const on = { prest: 'prest', cobrar: 'cobrar', pclis: 'pclis', pcli: 'pclis', plist: 'plist', prestamo: 'plist' }[v] || 'pmenu';
  return [['prest', '🏠', 'Resumen'], ['cobrar', '📅', 'Cobrar hoy'], ['pclis', '👥', 'Clientes'], ['plist', '💸', 'Préstamos'], ['pmenu', '☰', 'Menú']].map(t => `<button class="${on === t[0] ? 'on' : ''}" data-a="pgo" data-v="${t[0]}"><span class="e">${t[1]}</span>${t[2]}</button>`).join(''); }
const pTabs = (v, id, ts) => `<div class="tabs">${ts.map(t => `<button class="${(id || '') === t[0] ? 'on' : ''}" data-a="pgo" data-v="${v}" data-id="${t[0]}">${t[1]}</button>`).join('')}</div>`;
function vPMenu() { return head('Menú de préstamos', 'Cobranza, caja, socios, informes y ajustes') + `<main><div class="grid">${pGrps().map(c => pTile([c.e, c.n, c.s, 'go', 'pgrp', c.k])).join('')}${pTile(['🔧', 'Ajustes de la app', 'Copia, PIN, licencia, impresora', 'go', 'ajustes'])}<button class="tile" data-a="area" data-k=""><span class="e">🏠</span>Pantalla principal<small>Cambiar de negocio</small></button></div></main>`; }
function pCajaCalc(a = 0, b = Infinity, soc) {
  const r = { base: 0, gasto: 0, retiro: 0, prestado: 0, cap: 0, int: 0, nPrest: 0, nPag: 0 }, en = t => t >= a && t < b;
  (S.pcaja || []).forEach(x => { if (en(x.ts) && soc === undefined) r[x.t] += x.m; });
  (S.psoc || []).forEach(z => { if (soc === undefined || z.id === soc) (z.mov || []).forEach(x => { if (en(x.ts)) r[x.t === 'ap' ? 'base' : 'retiro'] += x.m; }); });
  S.prest.filter(l => soc === undefined ? pCtaOf(l) === PCTA : (l.soc || '') === soc).forEach(l => { if (!l.imp && en(l.ts)) { r.prestado += l.m; r.nPrest++; } (l.pagos || []).forEach(p => { if (!p.imp && en(p.ts)) { r.cap += p.cap || 0; r.int += p.int || 0; r.nPag++; } }); });
  r.saldo = r.base + r.cap + r.int - r.prestado - r.gasto - r.retiro; r.gan = r.int - r.gasto; return r;
}
function pRango(p) { const d = new Date(); d.setHours(0, 0, 0, 0); if (p === 'semana') d.setDate(d.getDate() - 6); if (p === 'mes') d.setDate(1); return [d.getTime(), Infinity]; }
const pEst = x => x.c.ok ? 'Pagado ✓' : x.c.debe > 0 ? (x.c.atraso > 0 ? `<span class="bad">Atrasado ${pPl(x.c.atraso, 'día')}</span> · ` : 'Hoy · ') + 'cobrar ' + money(x.c.debe) : 'Al día · próxima ' + fdate(x.c.prox) + ' · ' + money(x.c.cuota);
/* Color de cada cobro: verde = falta para cobrar, amarillo = hoy o mañana, naranja = atrasado hasta 7 días, rojo = más de 7. */
const P_COL = { v: ['#2e9e5b', 'Al día'], a: ['#e3b505', 'Hoy o mañana'], n: ['#f08a24', 'Atrasado'], r: ['#e0403a', 'Más de 7 días'] };
const pCol = c => c.ok ? '' : c.atraso > 7 ? 'r' : c.atraso > 0 ? 'n' : c.debe > 0 || (c.prox && ddiff(c.prox, dkey()) <= 1) ? 'a' : 'v';
const pLey = () => `<p class="sm" style="display:flex;flex-wrap:wrap;gap:.3rem .9rem;margin:.2rem 0 .6rem">${Object.values(P_COL).map(k => `<span><span style="display:inline-block;width:.8rem;height:.8rem;border-radius:50%;background:${k[0]};vertical-align:-.05rem"></span> ${k[1]}</span>`).join('')}</p>`;
const pRow = (x, btn, ord) => { const v = pVisHoy(x.l), pr = pProm(x.l), k = pCol(x.c), col = k ? P_COL[k][0] : ''; return `<div class="li"${col ? ` style="border-left:.4rem solid ${col};padding-left:.6rem;border-radius:.3rem"` : ''}>${ord ? `<div style="display:flex;flex-direction:column;gap:.2rem"><button class="btn" style="padding:.1rem .6rem" data-a="pOrd" data-id="${x.l.id}" data-m="-1">▲</button><button class="btn" style="padding:.1rem .6rem" data-a="pOrd" data-id="${x.l.id}" data-m="1">▼</button></div>` : ''}<div class="g" data-a="prestSel" data-id="${x.l.id}"><b${col ? ` style="color:${col}"` : ''}>${esc(x.l.cli)}</b>${xPinLine(x.l.x)}<span class="sm mut">${pEst(x)} · falta ${money(x.c.pend)}${pr ? ' · 🤝 prometió el ' + fdate(pr.f) : v ? ' · hoy: ' + P_VIS[v.r].toLowerCase() : ''}</span></div>${btn ? `<button class="btn p" data-a="prestPay" data-id="${x.l.id}">Cobrar</button><button class="btn" data-a="pVis" data-id="${x.l.id}" aria-label="No pagó, no estaba o prometió" title="No pagó, no estaba o prometió">✋</button>` : ''}</div>`; };
let pFResp = '';
function vPrest() {
  const all = pAll(), act = all.filter(x => !x.c.ok), g = pCobrar().filter(x => !pProm(x.l)), mora = pCobrar().filter(x => x.c.atraso > 0).length, hoy = pCajaCalc(pRango('dia')[0]), caja = pCajaCalc();
  const dsem = k => { const dt = new Date(k + 'T12:00'); return ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][dt.getDay()] + ' ' + dt.getDate(); }, sem = [];
  for (let i = 1; i <= 7; i++) { const k = dkey(Date.now() + i * 864e5), dd = all.filter(x => !x.c.ok && x.c.debe <= 0 && x.c.prox === k); if (dd.length) sem.push({ k, n: dd.length, tot: dd.reduce((s, x) => s + x.c.cuota, 0) }); }
  const colo = act.reduce((s, x) => s + x.c.capPend, 0);
  const hayFam = S.prest.some(l => pCtaOf(l) === 'fam'), esFam = PCTA === 'fam';
  const tabs = hayFam ? `<div class="tabs">${[['mio', '🧍 Mi dinero'], ['fam', '👥 Cobros familiares']].map(t => `<button class="${PCTA === t[0] ? 'on' : ''}" data-a="pCta" data-k="${t[0]}">${t[1]}</button>`).join('')}</div>` : '';
  return head('Préstamos', 'Resumen de hoy, ' + fdate(dkey())) + `<main>${tabs}<div class="card hero"><h2>${esFam ? 'Capital de socios en la calle' : 'Tu capital en la calle'}</h2><div class="big">${money(colo)}</div><p class="sm" style="margin:.3rem 0 0">${pPl(act.length, 'préstamo activo', 'préstamos activos')}${esFam ? ' · de ' + pPl(socs().length, 'socio') : ' · en caja ' + money(caja.saldo)}</p></div>
  <div class="grid2"><div class="card stat" data-a="pgo" data-v="cobrar"><span class="mut sm">Por cobrar hoy</span><b>${money(g.reduce((s, x) => s + x.c.debe, 0))}</b><span class="sm mut">${pPl(g.length, 'cliente')}</span></div><div class="card stat" data-a="go" data-v="pinf"><span class="mut sm">Recaudado hoy</span><b>${money(hoy.cap + hoy.int)}</b><span class="sm mut">${pPl(hoy.nPag, 'pago')}</span></div></div>
  ${mora ? `<div class="warn" data-a="go" data-v="pmora">⏰ ${pPl(mora, 'cliente atrasado', 'clientes atrasados')}. Toca para verlos.</div>` : ''}
  ${sem.length ? `<div class="card" data-a="go" data-v="pprox"><h2>Esta semana</h2>${sem.map(d => `<div class="row sm"><div class="g">${dsem(d.k)} · ${pPl(d.n, 'cobro')}</div><b>${money(d.tot)}</b></div>`).join('')}<p class="sm mut" style="margin:.3rem 0 0">Lo que entra si todos pagan a tiempo. Toca para ver «Próximos cobros».</p></div>` : ''}
  <div class="grid">${rapTiles(true, { 'pgo|cobrar|': pPl(g.length, 'cliente'), 'go|pmora|': mora ? pPl(mora, 'atrasado') : 'Nadie en mora' })}</div></main>`;
}
function vPGrp(o) { const c = pGrps().find(x => x.k === o.id); if (!c) return vPMenu(); return head(c.n, 'Préstamos', true) + `<main><div class="grid">${c.it.map(pTile).join('')}</div></main>`; }
const pHoyCards = g => { const at = g.filter(x => x.c.atraso > 0).sort((a, b) => b.c.atraso - a.c.atraso), hoy = g.filter(x => !(x.c.atraso > 0)), cd = (t, l) => l.length ? `<div class="card"><h2>${t} (${l.length}) · ${money(l.reduce((s, x) => s + x.c.debe, 0))}</h2>${l.map(x => pRow(x, true)).join('')}</div>` : ''; return cd('Se pasaron de la fecha', at) + cd('Les toca hoy', hoy); };
function vCobrar(o) {
  const v = o.v, all = pCobrar(), man = dkey(Date.now() + 864e5);
  const g = v === 'pmora' ? all.filter(x => x.c.atraso > 0).sort((a, b) => b.c.atraso - a.c.atraso) : v === 'pprom' ? pAll().filter(x => pProm(x.l)) : all.filter(x => !pProm(x.l));
  const T = { cobrar: ['Cobrar hoy', 'Por cobrar hoy'], pruta: ['Ruta de cobro', 'Ruta de hoy'], pmora: ['Atrasados', 'En mora'], pprom: ['Promesas de pago', 'Prometido'] }[v], hechos = all.filter(x => pVisHoy(x.l)).length, prox = pAll().filter(x => !x.c.ok && !x.c.debe && x.c.prox === man);
  return head(T[0], 'Hoy, ' + fdate(dkey()), true) + `<main><div class="card hero"><h2>${T[1]}</h2><div class="big">${money(g.reduce((s, x) => s + (v === 'pprom' ? x.c.pend : x.c.debe), 0))}</div><p class="sm" style="margin:.3rem 0 0">${pPl(g.length, 'cliente')}${v === 'pruta' ? ' · ' + hechos + ' ya visitados' : v === 'cobrar' && g.some(x => x.c.atraso > 0) ? ' · ' + g.filter(x => x.c.atraso > 0).length + ' atrasado(s)' : ''}</p></div>
  ${v === 'pruta' ? '<p class="sm mut">Ordena con ▲▼ según tu recorrido. ✋ anota que no pagó, no estaba o prometió.</p>' : ''}
  ${g.length ? `${pLey()}${v === 'cobrar' ? pHoyCards(g) : `<div class="card">${g.map(x => pRow(x, true, v === 'pruta')).join('')}</div>`}${v === 'pprom' ? '' : '<button class="btn w" data-a="cobrarShare">📤 Compartir la lista de hoy</button>'}` : `<div class="card"><p>${v === 'pprom' ? 'Nadie tiene promesa de pago pendiente.' : v === 'pmora' ? 'Nadie está atrasado. 🎉' : 'Hoy no hay cobros pendientes. 🎉'}</p></div>`}
  ${v === 'cobrar' && prox.length ? `<div class="card"><h2>Mañana (${prox.length}) · ${money(prox.reduce((s, x) => s + x.c.cuota, 0))}</h2>${prox.map(x => `<div class="li" style="border-left:.4rem solid ${P_COL.a[0]};padding-left:.6rem;border-radius:.3rem"><div class="g" data-a="prestSel" data-id="${x.l.id}"><b style="color:${P_COL.a[0]}">${esc(x.l.cli)}</b><span class="sm mut">${money(x.c.cuota)}</span></div></div>`).join('')}</div>` : ''}</main>`;
}
function vPProx() {
  const list = pAll().filter(x => !x.c.ok && x.c.debe <= 0 && x.c.prox).map(x => ({ x, dd: ddiff(x.c.prox, dkey()) })).filter(o => o.dd >= 1 && o.dd <= pProxD).sort((a, b) => a.x.c.prox.localeCompare(b.x.c.prox) || b.x.c.cuota - a.x.c.cuota);
  const tot = list.reduce((s, o) => s + o.x.c.cuota, 0), chips = [['Mañana', 1], ['3 días', 3], ['7 días', 7], ['15 días', 15], ['30 días', 30]];
  return head('Próximos cobros', 'Lo que vence en los próximos días', true) + `<main><div class="tabs">${chips.map(c => `<button class="${pProxD === c[1] ? 'on' : ''}" data-a="pProxDias" data-v="${c[1]}">${c[0]}</button>`).join('')}</div>
  <div class="grid2"><div class="card stat"><span class="mut sm">Por vencer</span><b>${list.length}</b><span class="sm mut">en ${pProxD} día${pProxD === 1 ? '' : 's'}</span></div><div class="card stat"><span class="mut sm">Suma por cobrar</span><b>${money(tot)}</b></div></div>
  <p class="sm mut">Lo de hoy y lo atrasado está en <b>Cobrar hoy</b>. Aquí ves lo que viene, para que te adelantes.</p>
  ${list.length ? `<div class="card">${list.map(o => { const col = o.dd <= 1 ? P_COL.a[0] : ''; return `<div class="li"${col ? ` style="border-left:.4rem solid ${col};padding-left:.6rem;border-radius:.3rem"` : ''} data-a="prestSel" data-id="${o.x.l.id}"><div class="g"><b${col ? ` style="color:${col}"` : ''}>${esc(o.x.l.cli)}</b><span class="sm mut">${o.dd <= 1 ? 'mañana' : 'en ' + o.dd + ' días'} · ${fdate(o.x.c.prox)} · falta ${money(o.x.c.pend)}</span></div><b>${money(o.x.c.cuota)}</b></div>`; }).join('')}</div>` : `<div class="card"><p>🎉 Nadie por cobrar en los próximos ${pProxD} día${pProxD === 1 ? '' : 's'}.</p></div>`}</main>`;
}
VIEWS.pprox = vPProx;
AYUDA.pprox = 'Los clientes a los que toca cobrar en los próximos días, aparte de los de hoy. Cambia el rango arriba (mañana, 3, 7, 15 o 30 días). Toca un cliente para ver su préstamo.';
function vPList(o) { const pag = o.id === 'pag', g = pAll().filter(x => x.c.ok === pag);
  return head('Préstamos', pPl(g.length, pag ? 'pagado' : 'activo'), true) + `<main>${pTabs('plist', o.id, [['', 'Activos'], ['pag', 'Pagados']])}<div class="grid2"><button class="btn p" data-a="prestNew">＋ Nuevo préstamo</button><button class="btn" data-a="prestNew" data-m="sim">🧮 Simulador</button></div>${g.length ? `${pag ? '' : pLey()}<input class="q" placeholder="Buscar cliente…"><div class="card">${g.map(x => `<div data-n="${esc(norm(x.l.cli))}">${pRow(x)}</div>`).join('')}</div>` : `<div class="card"><p class="mut">${pag ? 'Todavía no hay préstamos pagados.' : 'No hay préstamos activos.'}</p></div>`}</main>`; }
function vPClis(o) { const f = o.id, cobs = [...new Set(S.prest.map(l => (l.resp || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  let g = pClis().filter(c => f === 'malos' ? c.nota[0] === '🔴' : f === 'buenos' ? c.nota[0] === '🟢' : true);
  if (pFResp) g = g.filter(c => c.loans.some(z => norm(z.l.resp) === norm(pFResp)));
  return head('Clientes', pPl(g.length, 'cliente'), true) + `<main>${pTabs('pclis', f, [['', 'Todos'], ['malos', '🔴 De cuidado'], ['buenos', '🟢 Buenos']])}${cobs.length ? `<label for="pfr">Ver por cobrador</label><select id="pfr" data-ch="pFResp"><option value="">Todos los cobradores</option>${cobs.map(cb => `<option value="${esc(cb)}"${norm(pFResp) === norm(cb) ? ' selected' : ''}>🧍 ${esc(cb)}</option>`).join('')}</select>` : ''}<button class="btn w p" data-a="prestNew" data-m="cli">＋ Cliente nuevo</button>${g.length ? `<input class="q" placeholder="Buscar cliente…"><div class="card">${g.map(c => `<div class="li" data-n="${esc(c.k)}" data-a="pCliSel" data-id="${esc(c.k)}"><span style="font-size:1.3rem">${c.nota[0]}</span><div class="g"><b>${esc(c.n)}</b>${xPinLine(Object.assign({}, ...c.loans.map(z => z.l.x || {})))}<span class="sm mut">${c.nota[1]} · ${c.act ? pPl(c.act, 'préstamo activo', 'préstamos activos') + ' · debe ' + money(c.pend) : 'sin deuda'}${c.pag ? ' · ' + c.pag + ' pagado(s)' : ''}</span></div><span>›</span></div>`).join('')}</div>` : '<div class="card"><p class="mut">No hay clientes en esta lista.</p></div>'}</main>`; }
function vPCli(o) { const c = pClis().find(x => x.k === o.id); if (!c) return vPClis({});
  const r = (a, b) => b ? `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b>${esc(b)}</b></div>` : '', tot = c.loans.reduce((s, x) => s + x.l.m, 0), int = c.loans.reduce((s, x) => s + x.c.int, 0);
  return head(c.n, c.nota[0] + ' ' + c.nota[1], true) + `<main><div class="card hero"><h2>Debe hoy en total</h2><div class="big">${money(c.pend)}</div><p class="sm" style="margin:.3rem 0 0">Le he prestado ${money(tot)} en ${pPl(c.loans.length, 'préstamo')} · me ha pagado ${money(int)} de intereses</p></div>
  <button class="btn w p" data-a="prestNew" data-id="${esc(c.k)}">＋ Prestarle de nuevo</button>
  <div class="card"><h2>Datos</h2>${r('Teléfono', c.tel)}${r('Quién cobra', [...new Set(c.loans.map(z => (z.l.resp || '').trim()).filter(Boolean))].join(', '))}${r('Negocio', c.neg)}${r('Cédula', c.doc)}${r('Dirección', c.x.dir)}${r('Fiador o referencia', c.x.ref)}${r('Nota', c.x.nota)}${c.x.dir ? `<button class="btn w" data-a="mapDir" data-q="${esc(c.x.dir)}">📍 Abrir en el mapa</button>` : ''}<button class="btn w" data-a="pCliEdit" data-id="${esc(c.k)}">✏️ Editar datos</button><button class="btn w ${c.x.malo ? '' : 'd'}" data-a="pCliMalo" data-id="${esc(c.k)}">${c.x.malo ? 'Quitar de «clientes de cuidado»' : '🔴 Marcar como cliente de cuidado'}</button></div>
  <button class="btn w" data-a="pdf" data-k="cli" data-id="${esc(c.k)}">📄 Estado de cuenta en PDF</button>
  <div class="card"><h2>Historial</h2>${c.loans.slice().reverse().map(x => `<div class="li" data-a="prestSel" data-id="${x.l.id}"><div class="g"><b>${money(x.l.m)} · ${fdate(dkey(x.l.ts))}</b><span class="sm mut">${pEst(x)}${x.c.ok ? '' : ' · falta ' + money(x.c.pend)}</span></div><span>›</span></div>`).join('')}</div></main>`; }
function vPrestamo(o) {
  const l = byId(S.prest, o.id); if (!l) return head('Préstamo', '', true) + '<main><div class="card"><p>Ese préstamo ya no existe.</p></div></main>';
  const c = pCalc(l), r = (a, b) => `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b>${b}</b></div>`, x = (S.pcli || {})[norm(l.cli)] || {}, pc = c.total ? Math.min(100, Math.round((c.cap + c.int) / c.total * 100)) : 0;
  return head(l.cli, l.neg || 'Préstamo del ' + fdate(dkey(l.ts)), true) + `<main><div class="card hero"><h2>${c.ok ? 'Pagado ✓' : 'Le falta'}</h2><div class="big">${money(c.pend)}</div>${c.debe > 0 ? `<p class="sm" style="margin:.3rem 0 0">Hoy debe pagar <b>${money(c.debe)}</b>${c.atraso > 0 ? ` · ${pPl(c.atraso, 'día')} de atraso` : ''}</p>` : c.prox ? `<p class="sm" style="margin:.3rem 0 0">Próximo pago: ${fdate(c.prox)} · ${money(c.cuota)}</p>` : ''}<p class="sm" style="margin:.3rem 0 0">Lleva pagado el ${pc}%</p></div>
  ${c.ok ? `<button class="btn w p" data-a="prestPaz" data-id="${l.id}">🧾 Paz y salvo</button>` : `<button class="btn w p" data-a="prestPay" data-id="${l.id}">💵 Registrar pago</button><div class="grid2"><button class="btn" data-a="pVis" data-id="${l.id}">✋ No pagó</button><button class="btn" data-a="pRenAsk" data-id="${l.id}">🔄 Renovar</button></div>`}${l.tel && !c.ok ? `<button class="btn w" data-a="prestWa" data-id="${l.id}">📲 Recordar por WhatsApp</button>` : ''}<button class="btn w" data-a="prestEstado" data-id="${l.id}">📤 Enviar estado de cuenta</button>
  <div class="card"><h2>El préstamo</h2>${r('Prestado', money(l.m))}${r('Interés', l.pct + '% ' + (l.modo === 'saldo' || l.modo === 'abono' ? 'cada ' + CADA_D[l.cada] + ' sobre lo que falta' : 'sobre lo prestado'))}${r('Plazo', pPl(l.n, 'cuota') + ' · ' + P_VEZ[l.cada] + (l.sd ? ' · sin domingos' : ''))}${(() => { const ap = apoOf(l), multi = ap.length > 1 || (ap[0] && ap[0].n); let out = ''; if (multi) out += r('Dueños del dinero', ap.map(a => (a.n ? esc(a.n) : 'Tú') + ' ' + money(a.m)).join(' · ')); else if (l.soc && socs().length) out += r('La plata es de', esc(socN(l.soc))); if (l.resp) out += r('Quién cobra', '🧍 ' + esc(l.resp)); return out; })()}${r('Fecha', fdate(dkey(l.ts)))}${r('Termina', fdate(c.fin))}${l.tel ? r('Teléfono', esc(l.tel)) : ''}${l.doc ? r('Cédula', esc(l.doc)) : ''}${x.dir ? r('Dirección', esc(x.dir)) : ''}${l.nota ? r('Nota', esc(l.nota)) : ''}${x.dir ? `<button class="btn w" data-a="mapDir" data-q="${esc(x.dir)}">📍 Abrir en el mapa</button>` : ''}<button class="btn w" data-a="prestEdit" data-id="${l.id}">✏️ Editar préstamo (fecha, monto, interés)</button><button class="btn w" data-a="pCliSel" data-id="${esc(norm(l.cli))}">👤 Ver ficha del cliente</button></div>
  ${l.modo === 'abono' && !c.ok ? pNextCard(l, c) : ''}<div class="card"><h2>Cómo va</h2>${r('Abonado a capital', money(c.cap))}${r('Abonado a intereses', money(c.int))}${r('Falta de capital', money(c.capPend))}${r(l.modo === 'saldo' || l.modo === 'abono' ? 'Intereses pendientes' : 'Falta de intereses', money(c.intPend))}</div>
  <div class="card"><h2>Pagos</h2>${(l.pagos || []).length ? l.pagos.slice().reverse().map(p => `<div class="li"><div class="g"><b>${money((p.cap || 0) + (p.int || 0))}${p.ren ? ' · renovación' : ''}</b><span class="sm mut">${fdate(dkey(p.ts))} · capital ${money(p.cap || 0)} · intereses ${money(p.int || 0)}</span></div><button class="btn" data-a="prestRecibo" data-id="${l.id}" data-p="${p.id}">🧾</button><button class="btn d" data-a="prestPagoDel" data-id="${l.id}" data-p="${p.id}">✕</button></div>`).join('') : '<p class="mut sm">Todavía no ha pagado nada.</p>'}</div>
  ${(l.vis || []).length ? `<div class="card"><h2>Visitas sin pago</h2>${l.vis.slice().reverse().slice(0, 15).map(v => `<div class="li"><div class="g"><b>${P_VIS[v.r]}${v.f ? ' el ' + fdate(v.f) : ''}</b><span class="sm mut">${fdate(dkey(v.ts))}${v.n ? ' · ' + esc(v.n) : ''}</span></div></div>`).join('')}</div>` : ''}
  <button class="btn w d" data-a="prestDelAsk" data-id="${l.id}">Borrar este préstamo</button></main>`;
}
function vPCaja() { const c = pCajaCalc(), h = pCajaCalc(pRango('dia')[0]), r = (a, b, cl) => `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b class="${cl || ''}">${b}</b></div>`;
  return head('Caja de préstamos', 'La plata que tengo para prestar', true) + `<main><div class="card hero"><h2>Tengo en caja</h2><div class="big">${money(c.saldo)}</div><p class="sm" style="margin:.3rem 0 0">Lo que metí, más lo recaudado, menos lo entregado, gastos y retiros</p></div>
  <div class="grid2"><button class="btn" data-a="pCajaNew" data-m="base">➕ Meter plata</button><button class="btn" data-a="pCajaNew" data-m="gasto">⛽ Gasto</button></div><button class="btn w" data-a="pCajaNew" data-m="retiro">👛 Retiro para mí</button>
  <div class="card"><h2>Cierre de hoy</h2>${r('Recaudé', money(h.cap + h.int))}${r('· de capital', money(h.cap))}${r('· de intereses', money(h.int))}${r('Entregué en préstamos', money(h.prestado))}${r('Gastos de ruta', money(h.gasto))}${r('Retiros', money(h.retiro))}${r('Metí', money(h.base))}<button class="btn w" data-a="pInfShare" data-m="dia">📤 Compartir cierre de hoy</button></div>
  <div class="card"><h2>Movimientos</h2>${(S.pcaja || []).length ? S.pcaja.slice().reverse().slice(0, 40).map(x => `<div class="li"><span>${P_CAJA[x.t][0]}</span><div class="g"><b>${money(x.m)}</b><span class="sm mut">${P_CAJA[x.t][1]}${x.n ? ' · ' + esc(x.n) : ''} · ${fdate(dkey(x.ts))}</span></div><button class="btn d" data-a="pCajaDel" data-id="${x.id}">✕</button></div>`).join('') : '<p class="mut sm">Empieza con «Meter plata»: la base con la que prestas.</p>'}</div></main>`; }
function pInfTxt(p) { const c = pCajaCalc(pRango(p)[0]); return `${S.negocio || 'Préstamos'} · ${{ dia: 'Hoy ' + fdate(dkey()), semana: 'Últimos 7 días', mes: 'Este mes' }[p]}\nRecaudado: ${money(c.cap + c.int)} (capital ${money(c.cap)}, intereses ${money(c.int)})\nPrestado: ${money(c.prestado)} en ${pPl(c.nPrest, 'préstamo')}\nGastos: ${money(c.gasto)}\nGanancia: ${money(c.gan)}\nCapital colocado: ${money(pAll().reduce((s, x) => s + x.c.capPend, 0))}\nEn caja: ${money(pCajaCalc().saldo)}`; }
function pEstadoTxt(l) { const c = pCalc(l), pc = c.total ? Math.min(100, Math.round((c.cap + c.int) / c.total * 100)) : 0, np = (l.pagos || []).length;
  let s = `Estado de cuenta${S.negocio ? ' · ' + S.negocio : ''}\nCliente: ${l.cli}\nPrestado: ${money(l.m)} el ${fdate(dkey(l.ts))}\nInterés: ${l.pct}% ${l.modo === 'saldo' || l.modo === 'abono' ? 'cada ' + CADA_D[l.cada] + ' sobre lo que falta' : 'sobre lo prestado'}\nPlazo: ${pPl(l.n, 'cuota')} · ${P_VEZ[l.cada]}\n\nPagado: ${money(c.cap + c.int)} en ${pPl(np, 'pago')}\n  Capital: ${money(c.cap)} de ${money(l.m)}\n  Intereses: ${money(c.int)}\nFalta: ${money(c.pend)}`;
  if (c.ok) s += '\n\n✅ Préstamo al día / pagado'; else if (c.debe > 0) s += `\n\nHoy debe pagar: ${money(c.debe)}${c.atraso > 0 ? ' · ' + pPl(c.atraso, 'día') + ' de atraso' : ''}`; else if (c.prox) s += `\n\nPróximo pago: ${fdate(c.prox)} · ${money(c.cuota)}`;
  s += `\nLleva pagado el ${pc}%`; return s; }
function vPInf() { const c = pCajaCalc(pRango(pPer)[0], Infinity, pSocF), act = pAll().filter(x => !x.c.ok && (pSocF === undefined || (x.l.soc || '') === pSocF)), r = (a, b) => `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b>${b}</b></div>`;
  const ed = [['Al día', x => x.c.atraso === 0], ['1 a 7 días', x => x.c.atraso > 0 && x.c.atraso <= 7], ['8 a 30 días', x => x.c.atraso > 7 && x.c.atraso <= 30], ['Más de 30 días', x => x.c.atraso > 30]].map(e => { const g = act.filter(e[1]); return [e[0], g.length, g.reduce((s, x) => s + x.c.pend, 0)]; }), tot = ed.reduce((s, e) => s + e[2], 0) || 1;
  return head('Informes', 'Cómo va la plata prestada', true) + `<main><div class="tabs">${[['dia', 'Hoy'], ['semana', '7 días'], ['mes', 'Mes']].map(t => `<button class="${pPer === t[0] ? 'on' : ''}" data-a="pPer" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>${socs().length ? `<div class="card"><h2>Ver cuentas de</h2><div style="display:flex;flex-wrap:wrap;gap:.4rem">${[['todo', 'Todo'], ['', 'Plata propia']].concat(socs().map(z => [z.id, z.n])).map(t => `<button class="btn s${(pSocF === undefined ? 'todo' : pSocF) === t[0] ? ' p' : ''}" data-a="pSocFil" data-id="${t[0]}">${esc(t[1])}</button>`).join('')}</div></div>` : ''}
  <div class="card hero"><h2>Ganancia (intereses menos gastos)</h2><div class="big">${money(c.gan)}</div></div>
  <div class="card"><h2>Movimiento</h2>${r('Recaudado', money(c.cap + c.int))}${r('· capital', money(c.cap))}${r('· intereses', money(c.int))}${r('Prestado', money(c.prestado) + ' · ' + c.nPrest)}${r('Gastos de ruta', money(c.gasto))}${r('Retiros', money(c.retiro))}<button class="btn w" data-a="pInfShare">📤 Compartir</button><button class="btn w" data-a="pdf" data-k="prest">📄 Guardar en PDF</button></div>
  <div class="card"><h2>Cartera por atraso</h2>${ed.map(e => `<div style="margin:.5rem 0"><div class="row"><span>${e[0]} · ${e[1]}</span><b>${money(e[2])}</b></div><div style="height:.5rem;border-radius:1rem;background:rgba(127,127,127,.25);overflow:hidden"><div style="height:100%;width:${Math.round(e[2] / tot * 100)}%;background:var(--acc)"></div></div></div>`).join('')}</div>
  <div class="card"><h2>Total</h2>${r('Capital colocado', money(act.reduce((s, x) => s + x.c.capPend, 0)))}${r('Intereses por cobrar', money(act.reduce((s, x) => s + x.c.intPend, 0)))}${r('Préstamos activos', act.length)}${r(pSocF === undefined ? 'En caja' : 'Disponible sin prestar', money(pCajaCalc(0, Infinity, pSocF).saldo))}</div></main>`; }
function vPCfg() { const f = pCfg();
  return head('Ajustes de préstamos', 'Lo que casi siempre usas', true) + `<main><div class="card"><h2>Valores de siempre</h2>${fld('Interés %', 'cp', f.pct, 'inputmode="decimal"')}${fld('Número de cuotas', 'cn', f.n, 'inputmode="numeric"')}<label>Paga cada</label><select id="cc">${Object.entries(CADA_D).map(c => `<option value="${c[0]}"${f.cada === c[0] ? ' selected' : ''}>${c[1]}</option>`).join('')}</select>
  <label><input type="checkbox" id="cd"${f.sinDom ? ' checked' : ''}> No cobrar los domingos (préstamos diarios nuevos)</label></div>
  <div class="card"><h2>Mensajes de cobro por WhatsApp</h2><p class="sm mut">Puedes usar {nombre}, {valor}, {dias}, {fecha} y {negocio}.</p><label for="ch">Recordatorio del día</label><textarea id="ch" rows="4">${esc(f.msgHoy)}</textarea><label for="ca">Pago atrasado</label><textarea id="ca" rows="4">${esc(f.msgAtr)}</textarea></div>
  <button class="btn w p" data-a="pCfgOk">Guardar</button></main>`; }
VIEWS.pmenu = vPMenu; VIEWS.prest = vPrest; VIEWS.pgrp = vPGrp; VIEWS.cobrar = vCobrar; VIEWS.pruta = vCobrar; VIEWS.pmora = vCobrar; VIEWS.pprom = vCobrar; VIEWS.plist = vPList; VIEWS.pclis = vPClis; VIEWS.pcli = vPCli; VIEWS.prestamo = vPrestamo; VIEWS.pcaja = vPCaja; VIEWS.pinf = vPInf; VIEWS.pcfg = vPCfg;
AYUDA.prest = 'Esta es tu oficina de préstamos. Abajo tienes Cobrar, Clientes y Caja; «Salir» vuelve al resto de la app.';
AYUDA.cobrar = AYUDA.pruta = AYUDA.pmora = AYUDA.pprom = 'Toca Cobrar para anotar el pago. Con ✋ anotas que no pagó, no estaba o prometió una fecha. En Ruta ordenas los clientes según tu recorrido.';
AYUDA.prestamo = 'Cada pago se separa en abono a capital y abono a intereses. Con 🧾 sacas el recibo y, cuando termine de pagar, el paz y salvo. Renovar cierra este préstamo y abre uno nuevo.';
AYUDA.pcaja = 'La caja suma lo que metiste y lo que recaudas, y resta lo que entregas en préstamos, los gastos de ruta y tus retiros.';
AYUDA.pinf = 'Ganancia = intereses cobrados menos gastos de ruta. La cartera por atraso muestra cuánta plata está al día y cuánta en mora.';
function pDoc(tit, body) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;max-width:420px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:20px;text-align:center;margin:0}h2{font-size:15px;text-align:center;margin:4px 0 16px;font-weight:normal}table{width:100%;border-collapse:collapse;margin:12px 0}td{padding:6px 0;border-bottom:1px solid #ddd}td:last-child{text-align:right;font-weight:bold}p{line-height:1.5}.f{margin-top:56px;border-top:1px solid #111;padding-top:6px;text-align:center}</style></head><body><h1>${esc(S.negocio || 'Préstamos')}</h1><h2>${tit}</h2>${body}</body></html>`;
}
const pCli = l => `<b>${esc(l.cli)}</b>${l.doc ? ', cédula ' + esc(l.doc) : ''}${l.neg ? ', de ' + esc(l.neg) : ''}`;
const pPrint = (h, t) => { if (NB && NB.print) NB.print(h, t); else { const w = window.open('', '_blank'); if (w) { w.document.write(h); w.document.close(); } else toast('Solo en el teléfono'); } };
const pForm = () => ({ soc: val('ps'), m: num(val('pm')), pct: parseFloat(val('pp').replace(',', '.')) || 0, n: num(val('pq')) || 1, modo: val('po') || 'fijo', cada: val('pk') || 'dia', ts: Date.parse((val('pf') || dkey()) + 'T12:00'), sd: pCfg().sinDom, pagos: [] });
Object.assign(A, {
  pgo: d => { V.area = 'P'; V.stack = []; if (d.v === 'prest') { render(); window.scrollTo(0, 0); } else go(d.v, d.id ? { id: d.id } : {}); },
  prestSel: d => go('prestamo', { id: d.id }),
  pCliSel: d => go('pcli', { id: d.id }),
  pPer: d => { pPer = d.v; render(); },
  pProxDias: d => { pProxD = +d.v || 7; render(); },
  prestNew: d => { const f = pCfg(), c = d && d.id && d.id !== 'sim' ? pClis().find(x => x.k === d.id) : null, sim = d && d.m === 'sim';
    sheet(`<h3>${sim ? 'Simulador de cuota' : d && d.m === 'cli' ? 'Cliente nuevo' : 'Nuevo préstamo'}</h3>${sim ? '' : `<label for="pn">Cliente</label><input id="pn" list="pnl" value="${esc(c ? c.n : '')}"><datalist id="pnl">${pClis().map(x => `<option value="${esc(x.n)}">`).join('')}</datalist>${fld('Teléfono (WhatsApp)', 'pt', c ? c.tel : '', 'inputmode="tel"')}${fld('Negocio del cliente (opcional)', 'pg', c ? c.neg : '')}${fld('Cédula (opcional)', 'pd', c ? c.doc : '', 'inputmode="numeric"')}${fld('Dirección (opcional)', 'pdi', c ? c.x.dir || '' : '')}${fld('Fiador o referencia (opcional)', 'prf', c ? c.x.ref || '' : '')}${socs().length ? `<label for="ps">¿De quién es la plata?</label><select id="ps"><option value="">Plata propia</option>${socs().map(z => `<option value="${z.id}">${esc(z.n)} · disponible ${money(sCalc(z).disp)}</option>`).join('')}</select>` : ''}`}${fld('¿Cuánto le prestas?', 'pm', '', 'inputmode="numeric"')}${fld('Interés %', 'pp', f.pct, 'inputmode="decimal"')}
    <label>¿Cómo se cobra el interés?</label><select id="po">${Object.entries(P_MODO).map(m => `<option value="${m[0]}">${m[1]}</option>`).join('')}</select>${fld('Plazo: número de cuotas', 'pq', f.n, 'inputmode="numeric"')}
    <label>Paga cada</label><select id="pk">${Object.entries(CADA_D).map(x => `<option value="${x[0]}"${f.cada === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>${fld('Fecha del préstamo', 'pf', dkey(), 'type="date"')}${sim ? '' : fld('Nota (opcional)', 'px', '')}
    <div id="psim" class="card" hidden></div><button class="btn w" data-a="prestSim">🧮 Ver cuota y total</button>${sim ? '' : '<button class="btn w p" data-a="prestOk">Guardar préstamo</button>'}`); },
  prestSim: () => { const l = pForm(); if (!l.m) return toast('Escribe cuánto prestas'); const c = pCalc(l, '0000'), e = document.getElementById('psim'); e.hidden = false;
    e.innerHTML = l.modo === 'abono' ? `<b>Primera cuota: ${money(c.cuota)}</b><p class="sm mut" style="margin:.2rem 0 0">Capital ${money(c.qCap)} + interés ${money(c.qInt)}. Las siguientes van bajando porque el interés se calcula sobre lo que falta. Pagando a tiempo devuelve ${money(c.total)} · ganas ${money(c.intTot)} · termina el ${fdate(c.fin)}</p>` : l.modo === 'saldo' ? `<b>Interés de ${money(Math.round(l.m * l.pct / 100))} cada ${CADA_D[l.cada]}</b><p class="sm mut" style="margin:.2rem 0 0">Mientras no abone a capital. El capital de ${money(l.m)} se paga a más tardar el ${fdate(c.fin)}.</p>` : `<b>${pPl(l.n, 'cuota')} de ${money(c.cuota)}</b><p class="sm mut" style="margin:.2rem 0 0">Devuelve ${money(c.total)} · ganas ${money(c.intTot)} · termina el ${fdate(c.fin)}</p>`; },
  prestOk: () => { const cli = val('pn'), l = Object.assign(pForm(), { id: uid(), cli, tel: val('pt'), neg: val('pg'), doc: val('pd'), nota: val('px'), vis: [], ord: S.prest.length, cuenta: PCTA }); if (!cli || !l.m) return toast('Pon el cliente y cuánto le prestas');
    if (val('pdi') || val('prf')) { S.pcli = S.pcli || {}; const z = S.pcli[norm(cli)] = S.pcli[norm(cli)] || {}; if (val('pdi')) z.dir = val('pdi'); if (val('prf')) z.ref = val('prf'); }
    S.prest.push(l); const c = pCalc(l); V.stack.push({ v: 'prestamo', id: l.id }); done(l.modo === 'abono' ? `Anotado. Primera cuota de ${money(c.cuota)}` : l.modo === 'saldo' ? `Anotado. Interés de ${money(c.cuota)} cada ${CADA_D[l.cada]}` : `Anotado. ${pPl(l.n, 'cuota')} de ${money(c.cuota)}. Total ${money(c.total)}`); },
  prestPay: d => { const l = byId(S.prest, d.id), c = pCalc(l); let int, cap;
    if (l.modo === 'abono') { cap = c.debe > 0 ? c.sCap : c.qCap; int = c.debe > 0 ? c.intPend : c.qInt; } else if (l.modo === 'saldo') { int = c.intPend || c.cuota; cap = c.sCap; } else { const x = Math.min(c.pend, c.debe || c.cuota); int = Math.min(c.intPend, Math.round(x * c.intTot / c.total)); cap = x - int; }
    sheet(`<h3>Pago de ${esc(l.cli)}</h3><p class="sm mut">${c.debe > 0 ? 'Hoy debe ' + money(c.debe) : 'Cuota: ' + money(c.cuota)} · le falta ${money(c.pend)} (capital ${money(c.capPend)})</p>${fld('Abono a capital', 'pc', cap || '', 'inputmode="numeric"')}${fld('Abono a intereses', 'pi', int || '', 'inputmode="numeric"')}${fld('Fecha', 'pfe', dkey(), 'type="date"')}<div id="pnx" class="card" hidden></div><button class="btn w" data-a="prestNext" data-id="${l.id}">🧮 Ver próxima cuota y saldo</button><button class="btn w p" data-a="prestPayOk" data-id="${l.id}">Guardar pago</button>${l.modo === 'saldo' ? '' : `<button class="btn w" data-a="prestPayAll" data-id="${l.id}">Paga todo: ${money(c.pend)}</button>`}<button class="btn w" data-a="prestSaldar" data-id="${l.id}">✅ Dar por saldada (sin mover dinero)</button>`); },
  prestNext: d => { const l = byId(S.prest, d.id), k = val('pfe') || dkey(), cap = num(val('pc')), int = num(val('pi')), c = pCalc(Object.assign({}, l, { pagos: (l.pagos || []).concat([{ ts: Date.parse(k + 'T12:00'), cap, int }]) }), k), e = document.getElementById('pnx'); e.hidden = false;
    e.innerHTML = c.ok ? '<b>Con este pago queda a paz y salvo.</b>' : `<b>${c.prox ? 'Próxima cuota: ' + money(c.cuota) : 'Queda debiendo: ' + money(c.pend)}</b><p class="sm mut" style="margin:.2rem 0 0">${c.prox ? 'Para el ' + fdate(c.prox) + (l.modo === 'abono' ? `: capital ${money(c.qCap)} + interés ${money(c.qInt)} (${l.pct}% de los ${money(c.capPend)} que le quedan)` : '') + '. ' : ''}Le queda debiendo <b>${money(c.pend)}</b> (capital ${money(c.capPend)}).${c.debe > 0 ? ' Trae ' + money(c.debe) + ' de cuotas pasadas.' : ''}</p>`; },
  prestPayAll: d => { const c = pCalc(byId(S.prest, d.id)); document.getElementById('pc').value = c.capPend; document.getElementById('pi').value = c.intPend; },
  prestSaldar: d => { const l = byId(S.prest, d.id), c = pCalc(l); sheet(`<h3>¿Dar por saldada la cuenta de ${esc(l.cli)}?</h3><p class="sm mut">Le falta ${money(c.pend)}. Esto cierra el préstamo y lo saca de cobros, <b>sin registrar dinero en la caja</b>. Úsalo solo si ya te pagó por fuera o decides no cobrarle. Queda el historial.</p><button class="btn w p" data-a="prestSaldarOk" data-id="${l.id}">Sí, dar por saldada</button><button class="btn w" data-a="closeSheet">No</button>`); },
  prestSaldarOk: d => { const l = byId(S.prest, d.id); l.saldada = true; l.saldadaTs = Date.now(); done('Cuenta dada por saldada'); },
  prestPayOk: d => { const l = byId(S.prest, d.id), c = pCalc(l), cap = Math.min(num(val('pc')), c.capPend), int = num(val('pi')); if (!cap && !int) return toast('Escribe cuánto pagó');
    const k = val('pfe') || dkey(); l.pagos.push({ id: uid(), ts: k === dkey() ? Date.now() : Date.parse(k + 'T12:00'), cap, int }); l.pagos.sort((a, b) => a.ts - b.ts);
    const ok = pCalc(l).ok; if (ok && cur().v !== 'prestamo') V.stack.push({ v: 'prestamo', id: l.id }); done(ok ? '¡Préstamo pagado! 🎉 Ya puedes darle el paz y salvo' : 'Pago guardado'); },
  prestPagoDel: d => { const l = byId(S.prest, d.id); l.pagos = l.pagos.filter(p => p.id !== d.p); done('Pago borrado'); },
  prestDelAsk: d => { const l = byId(S.prest, d.id); sheet(`<h3>¿Borrar el préstamo de ${esc(l.cli)}?</h3><p class="sm mut">Se borran también sus pagos. No se puede deshacer.</p><button class="btn w d" data-a="prestDel" data-id="${l.id}">Sí, borrar</button><button class="btn w" data-a="closeSheet">No</button>`); },
  prestDel: d => { S.prest = S.prest.filter(x => x.id !== d.id); V.stack = V.stack.filter(x => !(x.v === 'prestamo' && x.id === d.id)); done('Préstamo borrado'); },
  prestEdit: d => { const l = byId(S.prest, d.id); if (!l) return; sheet(`<h3>Editar préstamo de ${esc(l.cli)}</h3>${fld('Fecha del préstamo', 'ef', dkey(l.ts), 'type="date"')}${fld('¿Cuánto le prestaste?', 'em', l.m, 'inputmode="numeric"')}${fld('Interés %', 'ep', l.pct, 'inputmode="decimal"')}<label>¿Cómo se cobra el interés?</label><select id="eo">${Object.entries(P_MODO).map(m => `<option value="${m[0]}"${l.modo === m[0] ? ' selected' : ''}>${m[1]}</option>`).join('')}</select>${fld('Plazo: número de cuotas', 'eq', l.n, 'inputmode="numeric"')}<label>Paga cada</label><select id="ek">${Object.entries(CADA_D).map(x => `<option value="${x[0]}"${l.cada === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>${fld('Teléfono (WhatsApp)', 'ete', l.tel || '', 'inputmode="tel"')}${fld('Cédula', 'ede', l.doc || '', 'inputmode="numeric"')}${fld('Negocio del cliente', 'ege', l.neg || '')}${fld('Nota', 'ene', l.nota || '')}<p class="sm mut">Cambiar la fecha o el interés recalcula las cuotas y el atraso. Los pagos ya registrados se conservan.</p><button class="btn w p" data-a="prestEditOk" data-id="${l.id}">Guardar cambios</button>`); },
  prestEditOk: d => { const l = byId(S.prest, d.id), m = num(val('em')), k = val('ef') || dkey(l.ts); if (!m) return toast('Escribe cuánto le prestaste'); Object.assign(l, { m, pct: parseFloat(val('ep').replace(',', '.')) || 0, n: num(val('eq')) || 1, modo: val('eo') || l.modo, cada: val('ek') || l.cada, ts: Date.parse(k + 'T12:00'), tel: val('ete'), doc: val('ede'), neg: val('ege'), nota: val('ene') }); done('Préstamo actualizado'); },
  prestWa: d => { const l = byId(S.prest, d.id), n = pWaNum(l.tel); if (!n) return toast('Guarda primero el teléfono'); const u = 'https://wa.me/' + n + '?text=' + encodeURIComponent(pMsg(l, pCalc(l))); NB ? NB.open(u) : toast(u); },
  prestEstado: d => { const l = byId(S.prest, d.id); if (!l) return; const t = pEstadoTxt(l); NB ? NB.share(t) : toast(t); },
  mapDir: d => { const q = (d.q || '').trim(); if (!q) return toast('Sin dirección'); const u = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q); NB ? NB.open(u) : toast(u); },
  pVis: d => { const l = byId(S.prest, d.id); sheet(`<h3>${esc(l.cli)} no pagó hoy</h3>${fld('Nota (opcional)', 'vn', '')}<button class="btn w" data-a="pVisOk" data-id="${l.id}" data-m="nopago">🙅 No pagó</button><button class="btn w" data-a="pVisOk" data-id="${l.id}" data-m="noesta">🚪 No estaba</button>${fld('Prometió pagar el', 'vf', dkey(Date.now() + 864e5), 'type="date"')}<button class="btn w p" data-a="pVisOk" data-id="${l.id}" data-m="promesa">🤝 Guardar promesa</button>`); },
  pVisOk: d => { const l = byId(S.prest, d.id); l.vis = l.vis || []; l.vis.push({ ts: Date.now(), r: d.m, f: d.m === 'promesa' ? val('vf') : '', n: val('vn') }); done(d.m === 'promesa' ? 'Promesa guardada. Te aviso ese día' : 'Anotado'); },
  pOrd: d => { const g = pCobrar().map(x => x.l), i = g.findIndex(l => l.id === d.id), j = i + +d.m; if (j < 0 || j >= g.length) return; [g[i], g[j]] = [g[j], g[i]]; g.forEach((l, k) => l.ord = k); done(); },
  pRenAsk: d => { const l = byId(S.prest, d.id), c = pCalc(l), f = pCfg(); sheet(`<h3>Renovar a ${esc(l.cli)}</h3><p class="sm mut">Debe ${money(c.pend)}. Ese saldo se descuenta del préstamo nuevo y este queda pagado.</p>${fld('Préstamo nuevo por', 'pm', '', 'inputmode="numeric"')}${fld('Interés %', 'pp', l.pct, 'inputmode="decimal"')}<input type="hidden" id="po" value="${l.modo}">${fld('Número de cuotas', 'pq', l.n, 'inputmode="numeric"')}<input type="hidden" id="pk" value="${l.cada}"><button class="btn w p" data-a="pRenOk" data-id="${l.id}">Renovar</button>`); },
  pRenOk: d => { const o = byId(S.prest, d.id), c = pCalc(o), l = Object.assign(pForm(), { id: uid(), cli: o.cli, tel: o.tel, neg: o.neg, doc: o.doc, nota: 'Renovación', vis: [], ord: o.ord, ren: o.id, soc: o.soc || '' }); if (l.m <= c.pend) return toast('El préstamo nuevo debe ser mayor a lo que debe: ' + money(c.pend));
    o.pagos.push({ id: uid(), ts: Date.now(), cap: c.capPend, int: c.intPend, ren: true }); S.prest.push(l); V.stack = V.stack.filter(x => x.v !== 'prestamo'); V.stack.push({ v: 'prestamo', id: l.id }); done(`Renovado. Le entregas ${money(l.m - c.pend)} en la mano`); },
  pCliEdit: d => { const c = pClis().find(x => x.k === d.id); sheet(`<h3>${esc(c.n)}</h3>${fld('Teléfono', 'et', c.tel, 'inputmode="tel"')}${fld('Negocio', 'eg', c.neg)}${fld('Cédula', 'ed', c.doc)}${fld('Dirección', 'edi', c.x.dir || '')}${fld('Fiador o referencia', 'er', c.x.ref || '')}${fld('Nota', 'en', c.x.nota || '')}<button class="btn w p" data-a="pCliOk" data-id="${esc(c.k)}">Guardar</button>`); },
  pCliOk: d => { S.pcli = S.pcli || {}; S.pcli[d.id] = Object.assign(S.pcli[d.id] || {}, { dir: val('edi'), ref: val('er'), nota: val('en') }); S.prest.filter(l => norm(l.cli) === d.id).forEach(l => { l.tel = val('et'); l.neg = val('eg'); l.doc = val('ed'); }); done('Datos guardados'); },
  pCliMalo: d => { S.pcli = S.pcli || {}; const x = S.pcli[d.id] = S.pcli[d.id] || {}; x.malo = !x.malo; done(x.malo ? 'Marcado como cliente de cuidado' : 'Listo'); },
  pCajaNew: d => sheet(`<h3>${P_CAJA[d.m][1]}</h3>${fld('¿Cuánto?', 'jm', '', 'inputmode="numeric"')}${fld(d.m === 'gasto' ? '¿En qué? (gasolina, minutos…)' : 'Nota (opcional)', 'jn', '')}<button class="btn w p" data-a="pCajaOk" data-m="${d.m}">Guardar</button>`),
  pCajaOk: d => { const m = num(val('jm')); if (!m) return toast('Escribe el valor'); S.pcaja = S.pcaja || []; S.pcaja.push({ id: uid(), ts: Date.now(), t: d.m, m, n: val('jn') }); done('Guardado'); },
  pCajaDel: d => { S.pcaja = S.pcaja.filter(x => x.id !== d.id); done('Borrado'); },
  pInfShare: d => { const t = pInfTxt(d && d.m || pPer); NB ? NB.share(t) : toast(t); },
  pCfgOk: () => { S.pcfg = { pct: parseFloat(val('cp').replace(',', '.')) || 0, n: num(val('cn')) || 1, cada: val('cc'), sinDom: document.getElementById('cd').checked, msgHoy: val('ch'), msgAtr: val('ca') }; done('Ajustes guardados'); },
  cobrarShare: () => { const g = pCobrar().filter(x => !pProm(x.l)), t = `Cobrar hoy ${fdate(dkey())}${S.negocio ? ' · ' + S.negocio : ''}\n` + g.map((x, i) => `${i + 1}. ${x.l.cli}: ${money(x.c.debe)}${x.c.atraso > 0 ? ' (' + x.c.atraso + ' días de atraso)' : ''}`).join('\n') + `\nTotal: ${money(g.reduce((s, x) => s + x.c.debe, 0))}`; NB ? NB.share(t) : toast(t); },
  prestRecibo: d => { const l = byId(S.prest, d.id), p = l.pagos.find(x => x.id === d.p), c = pCalc(l); if (!p) return;
    tPrint(pDoc('Recibo de pago', `<p>Recibí de ${pCli(l)} el ${fdate(dkey(p.ts))}:</p><table><tr><td>Abono a capital</td><td>${money(p.cap || 0)}</td></tr><tr><td>Abono a intereses</td><td>${money(p.int || 0)}</td></tr><tr><td>Total recibido</td><td>${money((p.cap || 0) + (p.int || 0))}</td></tr><tr><td>Saldo pendiente a hoy</td><td>${money(c.pend)}</td></tr></table><p>Préstamo de ${money(l.m)} hecho el ${fdate(dkey(l.ts))}.</p><div class="f">Firma de quien recibe</div>`), 'Recibo ' + l.cli); },
  prestPaz: d => { const l = byId(S.prest, d.id), c = pCalc(l); if (!c.ok) return toast('Todavía le falta ' + money(c.pend)); const u = l.pagos.length ? l.pagos[l.pagos.length - 1].ts : Date.now();
    tPrint(pDoc('Paz y salvo', `<p>${esc(S.negocio || 'Quien firma')} hace constar que ${pCli(l)} pagó en su totalidad el préstamo de <b>${money(l.m)}</b> hecho el ${fdate(dkey(l.ts))}.</p><table><tr><td>Capital pagado</td><td>${money(c.cap)}</td></tr><tr><td>Intereses pagados</td><td>${money(c.int)}</td></tr><tr><td>Total pagado</td><td>${money(c.cap + c.int)}</td></tr><tr><td>Fecha del último pago</td><td>${fdate(dkey(u))}</td></tr><tr><td>Saldo</td><td>$0</td></tr></table><p>Por este préstamo queda a <b>paz y salvo</b>. Se expide el ${fdate(dkey())}.</p><div class="f">Firma · ${esc(S.negocio || '')}</div>`), 'Paz y salvo ' + l.cli); }
});

/* ---------- Importar de Excel (.xlsx) o CSV, sin internet ----------
   Lee el archivo, adivina qué es cada hoja (carta, insumos, ventas, gastos, clientes) y qué columna es cada dato.
   La persona puede corregir la propuesta antes de importar, y deshacer la última importación. */
let xl = null;
const XT = {
  carta: { n: 'Carta: productos y precios', f: ['nombre', 'precio', 'costo', 'cat', 'cant', 'min', 'cod'], req: ['nombre', 'precio'] },
  insumos: { n: 'Insumos o inventario', f: ['nombre', 'cant', 'unidad', 'costo', 'min'], req: ['nombre'] },
  ventas: { n: 'Ventas', f: ['fecha', 'total', 'nombre', 'medio'], req: ['fecha', 'total'] },
  gastos: { n: 'Gastos', f: ['fecha', 'nombre', 'total', 'cat'], req: ['nombre', 'total'] },
  fiados: { n: 'Me deben: clientes y préstamos que hice', f: ['nombre', 'debe', 'tel'], req: ['nombre'] },
  prest: { n: 'Préstamos que hice (con interés y cuotas)', f: ['nombre', 'tel', 'prestado', 'interes', 'plazo', 'cada', 'fecha', 'cobroini', 'fin', 'abonado', 'propietario', 'obs'], req: ['nombre', 'prestado'] },
  deudas: { n: 'Lo que debo: préstamos y créditos', f: ['nombre', 'prestado', 'apagar', 'saldo', 'cuota', 'cada', 'fecha'], req: ['nombre'] }
};
const XF = { cod: 'Código de barras', nombre: 'Nombre o descripción', precio: 'Precio de venta', costo: 'Costo', cat: 'Grupo o categoría', cant: 'Cantidad que hay', unidad: 'Unidad', min: 'Mínimo', fecha: 'Fecha', cobroini: 'Fecha de cobro inicial', fin: 'Fecha definitiva de pago', total: 'Valor', medio: 'Forma de pago', debe: 'Cuánto debe', tel: 'Teléfono', prestado: 'Valor prestado', interes: 'Interés %', plazo: 'Número de cuotas', abonado: 'Lo que ya pagó', apagar: 'Total a pagar (con intereses)', saldo: 'Lo que falta por pagar', cuota: 'Valor de la cuota', cada: 'Cada cuánto pago', propietario: 'Dueño del dinero', obs: 'Observaciones / reparto' };
const XS = {
  prestado: ['monto prestado', 'valor prestado', 'prestado', 'capital', 'prestamo', 'monto', 'valor'],
  interes: ['interes', 'tasa', 'porcentaje', '%'],
  plazo: ['numero de cuotas', 'cuotas', 'plazo', 'dias'],
  abonado: ['abonado', 'pagado', 'abonos', 'pagos'],
  apagar: ['total a pagar', 'total con intereses', 'valor total', 'total'],
  saldo: ['saldo', 'debo', 'pendiente', 'falta', 'resta'],
  cuota: ['valor cuota', 'cuota', 'abono', 'pago'],
  cada: ['frecuencia', 'periodicidad', 'cada cuanto', 'plazo', 'cada'],
  nombre: ['acreedor', 'prestamista', 'entidad', 'banco', 'a quien', 'deudor', 'nombre', 'producto', 'plato', 'articulo', 'item', 'insumo', 'ingrediente', 'cliente', 'concepto', 'descripcion', 'detalle', 'material', 'referencia'],
  cod: ['codigo de barras', 'codigo barras', 'barras', 'ean', 'sku', 'codigo', 'referencia'],
  precio: ['precio de venta', 'precio venta', 'pvp', 'precio', 'valor venta', 'valor', 'venta'],
  costo: ['costo unitario', 'costo', 'precio de compra', 'precio compra', 'valor unitario', 'vr unitario', 'compra', 'precio'],
  cat: ['categoria', 'grupo', 'tipo', 'clase', 'linea', 'familia'],
  cant: ['cantidad', 'stock', 'existencias', 'existencia', 'inventario', 'saldo', 'cant', 'unidades', 'disponible'],
  unidad: ['unidad de medida', 'unidad', 'medida', 'und', 'presentacion'],
  min: ['stock minimo', 'minimo', 'min'],
  fecha: ['fecha prestamo', 'fecha de prestamo', 'desembolso', 'fecha', 'dia'],
  cobroini: ['fecha cobro inicial', 'cobro inicial', 'inicio de cobro', 'primer cobro', 'primera cuota'],
  fin: ['fecha definitiva de pago', 'fecha definitiva', 'definitiva', 'fecha final', 'fecha limite', 'vencimiento'],
  total: ['total', 'valor total', 'valor', 'monto', 'importe', 'venta', 'ventas', 'precio', 'gasto'],
  medio: ['forma de pago', 'medio de pago', 'metodo de pago', 'pago', 'medio'],
  debe: ['debe', 'saldo', 'deuda', 'fiado', 'pendiente', 'cartera', 'valor', 'total'],
  tel: ['telefono', 'celular', 'whatsapp', 'movil', 'tel', 'contacto'],
  propietario: ['propietario del dinero', 'propietario', 'dueno', 'dueno del dinero', 'fuente', 'de quien', 'inversionista'],
  obs: ['observaciones', 'observacion', 'reparto', 'registros de pago', 'detalle', 'nota', 'notas']
};
const xnum = v => { if (typeof v === 'number') return v; let t = String(v == null ? '' : v).replace(/[^\d.,-]/g, ''); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); return parseFloat(t) || 0; };
function xdate(v) {
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12).getTime(); }
  const t = String(v || '').trim(); let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12).getTime();
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/); if (m) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 12).getTime();
  return 0;
}
/* Lector de .xlsx: es un ZIP con XML adentro. Se descomprime con el motor del propio navegador.
   Tolerante: si el directorio central viene raro (exportaciones de sistemas/POS, bytes extra
   al inicio, descriptores de datos) recorre las cabeceras locales para no dejar de leer el archivo. */
async function unzip(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), td = new TextDecoder(), files = {};
  // 1) Vía normal: el directorio central, al final del ZIP.
  let i = u8.length - 22;
  while (i >= 0 && dv.getUint32(i, true) !== 0x06054b50) i--;
  if (i >= 0) {
    let p = dv.getUint32(i + 16, true); const n = dv.getUint16(i + 10, true);
    for (let k = 0; k < n && p + 46 <= u8.length && dv.getUint32(p, true) === 0x02014b50; k++) {
      const nl = dv.getUint16(p + 28, true), name = td.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
      files[name] = { method: dv.getUint16(p + 10, true), size: dv.getUint32(p + 20, true), off: dv.getUint32(p + 42, true) };
      p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
    }
  }
  // 2) Respaldo: si el paso 1 no sirvió (sin directorio, o los offsets no apuntan a una
  //    cabecera local por bytes al inicio), recorrer las cabeceras locales una por una.
  const okCentral = Object.keys(files).length && Object.values(files).every(f => f.off + 4 <= u8.length && dv.getUint32(f.off, true) === 0x04034b50);
  if (!okCentral) {
    for (const k in files) delete files[k];
    let q = 0; while (q + 4 <= u8.length && dv.getUint32(q, true) !== 0x04034b50) q++;
    while (q + 30 <= u8.length && dv.getUint32(q, true) === 0x04034b50) {
      const method = dv.getUint16(q + 8, true), csize = dv.getUint32(q + 18, true), nl = dv.getUint16(q + 26, true), el = dv.getUint16(q + 28, true);
      const name = td.decode(u8.subarray(q + 30, q + 30 + nl)).replace(/\\/g, '/'), data = q + 30 + nl + el;
      let end; if (csize) end = data + csize;
      else { let r = data; while (r + 4 <= u8.length && dv.getUint32(r, true) !== 0x04034b50 && dv.getUint32(r, true) !== 0x02014b50) r++; end = r; }
      if (name && !name.endsWith('/')) files[name] = { method, dataAt: data, end };
      q = end;
    }
    if (!Object.keys(files).length) throw new Error('zip');
  }
  const getter = async name => {
    const f = files[name]; if (!f) return '';
    let st, end;
    if (f.dataAt != null) { st = f.dataAt; end = f.end; }
    else { st = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true); end = st + f.size; }
    const data = u8.subarray(st, end);
    if (f.method === 0) return td.decode(data);
    try { return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } catch (e) { return ''; }
  };
  getter.list = Object.keys(files);
  return getter;
}
/* ===== Descifrado de Excel con contraseña (Office Agile: AES-256/CBC + SHA-512). Todo en memoria:
   nunca se guarda un archivo descifrado en el disco, así que si roban el teléfono no hay nada legible. ===== */
const _K512 = [0x428a2f98,0xd728ae22,0x71374491,0x23ef65cd,0xb5c0fbcf,0xec4d3b2f,0xe9b5dba5,0x8189dbbc,0x3956c25b,0xf348b538,0x59f111f1,0xb605d019,0x923f82a4,0xaf194f9b,0xab1c5ed5,0xda6d8118,0xd807aa98,0xa3030242,0x12835b01,0x45706fbe,0x243185be,0x4ee4b28c,0x550c7dc3,0xd5ffb4e2,0x72be5d74,0xf27b896f,0x80deb1fe,0x3b1696b1,0x9bdc06a7,0x25c71235,0xc19bf174,0xcf692694,0xe49b69c1,0x9ef14ad2,0xefbe4786,0x384f25e3,0x0fc19dc6,0x8b8cd5b5,0x240ca1cc,0x77ac9c65,0x2de92c6f,0x592b0275,0x4a7484aa,0x6ea6e483,0x5cb0a9dc,0xbd41fbd4,0x76f988da,0x831153b5,0x983e5152,0xee66dfab,0xa831c66d,0x2db43210,0xb00327c8,0x98fb213f,0xbf597fc7,0xbeef0ee4,0xc6e00bf3,0x3da88fc2,0xd5a79147,0x930aa725,0x06ca6351,0xe003826f,0x14292967,0x0a0e6e70,0x27b70a85,0x46d22ffc,0x2e1b2138,0x5c26c926,0x4d2c6dfc,0x5ac42aed,0x53380d13,0x9d95b3df,0x650a7354,0x8baf63de,0x766a0abb,0x3c77b2a8,0x81c2c92e,0x47edaee6,0x92722c85,0x1482353b,0xa2bfe8a1,0x4cf10364,0xa81a664b,0xbc423001,0xc24b8b70,0xd0f89791,0xc76c51a3,0x0654be30,0xd192e819,0xd6ef5218,0xd6990624,0x5565a910,0xf40e3585,0x5771202a,0x106aa070,0x32bbd1b8,0x19a4c116,0xb8d2d0c8,0x1e376c08,0x5141ab53,0x2748774c,0xdf8eeb99,0x34b0bcb5,0xe19b48a8,0x391c0cb3,0xc5c95a63,0x4ed8aa4a,0xe3418acb,0x5b9cca4f,0x7763e373,0x682e6ff3,0xd6b2b8a3,0x748f82ee,0x5defb2fc,0x78a5636f,0x43172f60,0x84c87814,0xa1f0ab72,0x8cc70208,0x1a6439ec,0x90befffa,0x23631e28,0xa4506ceb,0xde82bde9,0xbef9a3f7,0xb2c67915,0xc67178f2,0xe372532b,0xca273ece,0xea26619c,0xd186b8c7,0x21c0c207,0xeada7dd6,0xcde0eb1e,0xf57d4f7f,0xee6ed178,0x06f067aa,0x72176fba,0x0a637dc5,0xa2c898a6,0x113f9804,0xbef90dae,0x1b710b35,0x131c471b,0x28db77f5,0x23047d84,0x32caab7b,0x40c72493,0x3c9ebe0a,0x15c9bebc,0x431d67c4,0x9c100d4c,0x4cc5d4be,0xcb3e42b6,0x597f299c,0xfc657e2a,0x5fcb6fab,0x3ad6faec,0x6c44198c,0x4a475817];
function _sha512(msg) {
  let h = new Int32Array([0x6a09e667,0xf3bcc908,0xbb67ae85,0x84caa73b,0x3c6ef372,0xfe94f82b,0xa54ff53a,0x5f1d36f1,0x510e527f,0xade682d1,0x9b05688c,0x2b3e6c1f,0x1f83d9ab,0xfb41bd6b,0x5be0cd19,0x137e2179]);
  const l = msg.length, withOne = new Uint8Array((((l + 16) >> 7) + 1) << 7); withOne.set(msg); withOne[l] = 0x80;
  const bits = l * 8, dv = new DataView(withOne.buffer); dv.setUint32(withOne.length - 4, bits >>> 0); dv.setUint32(withOne.length - 8, Math.floor(bits / 0x100000000));
  const w = new Int32Array(160);
  for (let off = 0; off < withOne.length; off += 128) {
    for (let i = 0; i < 32; i++) w[i] = dv.getInt32(off + i * 4);
    for (let i = 16; i < 80; i++) { const i2 = i * 2;
      let xh = w[i2-30], xl = w[i2-29]; let s0h = ((xh>>>1)|(xl<<31)) ^ ((xh>>>8)|(xl<<24)) ^ (xh>>>7); let s0l = ((xl>>>1)|(xh<<31)) ^ ((xl>>>8)|(xh<<24)) ^ ((xl>>>7)|(xh<<25));
      let yh = w[i2-4], yl = w[i2-3]; let s1h = ((yh>>>19)|(yl<<13)) ^ ((yl>>>29)|(yh<<3)) ^ (yh>>>6); let s1l = ((yl>>>19)|(yh<<13)) ^ ((yh>>>29)|(yl<<3)) ^ ((yl>>>6)|(yh<<26));
      const a7h=w[i2-14],a7l=w[i2-13], a16h=w[i2-32],a16l=w[i2-31]; let ll=(s0l>>>0)+(s1l>>>0); let lh=(s0h>>>0)+(s1h>>>0); ll+=(a7l>>>0); lh+=(a7h>>>0); ll+=(a16l>>>0); lh+=(a16h>>>0); lh += Math.floor(ll/0x100000000); ll=ll>>>0; w[i2]=lh|0; w[i2+1]=ll|0; }
    let ah=h[0],al=h[1],bh=h[2],bl=h[3],ch=h[4],cl=h[5],dh=h[6],dl=h[7],eh=h[8],el=h[9],fh=h[10],fl=h[11],gh=h[12],gl=h[13],hh=h[14],hl=h[15];
    for (let i = 0; i < 80; i++) { const i2 = i*2;
      let S1h = ((eh>>>14)|(el<<18)) ^ ((eh>>>18)|(el<<14)) ^ ((el>>>9)|(eh<<23)); let S1l = ((el>>>14)|(eh<<18)) ^ ((el>>>18)|(eh<<14)) ^ ((eh>>>9)|(el<<23));
      let chh=(eh&fh)^(~eh&gh), chl=(el&fl)^(~el&gl); let t1l=(hl>>>0)+(S1l>>>0)+(chl>>>0)+(_K512[i2+1]>>>0)+(w[i2+1]>>>0); let t1h=(hh>>>0)+(S1h>>>0)+(chh>>>0)+(_K512[i2]>>>0)+(w[i2]>>>0); t1h += Math.floor(t1l/0x100000000); t1l=t1l>>>0;
      let S0h = ((ah>>>28)|(al<<4)) ^ ((al>>>2)|(ah<<30)) ^ ((al>>>7)|(ah<<25)); let S0l = ((al>>>28)|(ah<<4)) ^ ((ah>>>2)|(al<<30)) ^ ((ah>>>7)|(al<<25));
      let majh=(ah&bh)^(ah&ch)^(bh&ch), majl=(al&bl)^(al&cl)^(bl&cl); let t2l=(S0l>>>0)+(majl>>>0); let t2h=(S0h>>>0)+(majh>>>0); t2h += Math.floor(t2l/0x100000000); t2l=t2l>>>0;
      hh=gh;hl=gl; gh=fh;gl=fl; fh=eh;fl=el; let el2=(dl>>>0)+(t1l>>>0); let eh2=(dh>>>0)+(t1h>>>0); eh2 += Math.floor(el2/0x100000000); eh=eh2|0; el=el2>>>0|0;
      dh=ch;dl=cl; ch=bh;cl=bl; bh=ah;bl=al; let al2=(t1l>>>0)+(t2l>>>0); let ah2=(t1h>>>0)+(t2h>>>0); ah2 += Math.floor(al2/0x100000000); ah=ah2|0; al=al2>>>0|0; }
    const add=(idx,hi,lo)=>{ let nl=(h[idx+1]>>>0)+(lo>>>0); let nh=(h[idx]>>>0)+(hi>>>0)+Math.floor(nl/0x100000000); h[idx]=nh|0; h[idx+1]=nl>>>0|0; };
    add(0,ah,al);add(2,bh,bl);add(4,ch,cl);add(6,dh,dl);add(8,eh,el);add(10,fh,fl);add(12,gh,gl);add(14,hh,hl); }
  const out = new Uint8Array(64), odv = new DataView(out.buffer); for (let i=0;i<16;i++) odv.setInt32(i*4, h[i]); return out;
}
const _SB=new Uint8Array(256), _ISB=new Uint8Array(256);
(function(){ let p=1,q=1; do{ p=p^(p<<1)^(p&0x80?0x11b:0); p&=0xff; q^=q<<1;q^=q<<2;q^=q<<4;q&=0xff; if(q&0x80)q^=0x09; const x=q^(q<<1|q>>7)^(q<<2|q>>6)^(q<<3|q>>5)^(q<<4|q>>4)&0xff; _SB[p]=(x^0x63)&0xff; }while(p!==1); _SB[0]=0x63; for(let i=0;i<256;i++)_ISB[_SB[i]]=i; })();
const _xt=a=>((a<<1)^((a>>7)*0x11b))&0xff;
const _mul=(a,b)=>{let r=0;for(;b;b>>=1){if(b&1)r^=a;a=_xt(a);}return r&0xff;};
function _keyExpand(key){ const Nk=8,Nr=14,w=new Uint32Array(4*(Nr+1)); for(let i=0;i<Nk;i++) w[i]=(key[4*i]<<24)|(key[4*i+1]<<16)|(key[4*i+2]<<8)|key[4*i+3]; let rcon=1;
  for(let i=Nk;i<w.length;i++){ let t=w[i-1]; if(i%Nk===0){ t=((t<<8)|(t>>>24))>>>0; t=(_SB[t>>>24]<<24)|(_SB[(t>>>16)&255]<<16)|(_SB[(t>>>8)&255]<<8)|_SB[t&255]; t^=(rcon<<24)>>>0; rcon=_xt(rcon); } else if(i%Nk===4){ t=(_SB[t>>>24]<<24)|(_SB[(t>>>16)&255]<<16)|(_SB[(t>>>8)&255]<<8)|_SB[t&255]; } w[i]=(w[i-Nk]^t)>>>0; } return w; }
function _decBlock(inp,off,w,out,oo){ const Nr=14; let s=new Uint8Array(16); for(let i=0;i<16;i++) s[i]=inp[off+i];
  for(let c=0;c<4;c++){ const k=w[Nr*4+c]; s[c*4]^=k>>>24; s[c*4+1]^=(k>>>16)&255; s[c*4+2]^=(k>>>8)&255; s[c*4+3]^=k&255; }
  for(let r=Nr-1;r>=1;r--){ const n=new Uint8Array(16);
    for(let c=0;c<4;c++)for(let row=0;row<4;row++){ n[c*4+row]=_ISB[s[((c-row+4)%4)*4+row]]; }
    for(let c=0;c<4;c++){ const k=w[r*4+c]; n[c*4]^=k>>>24;n[c*4+1]^=(k>>>16)&255;n[c*4+2]^=(k>>>8)&255;n[c*4+3]^=k&255; }
    for(let c=0;c<4;c++){ const a0=n[c*4],a1=n[c*4+1],a2=n[c*4+2],a3=n[c*4+3]; s[c*4]=_mul(a0,14)^_mul(a1,11)^_mul(a2,13)^_mul(a3,9); s[c*4+1]=_mul(a0,9)^_mul(a1,14)^_mul(a2,11)^_mul(a3,13); s[c*4+2]=_mul(a0,13)^_mul(a1,9)^_mul(a2,14)^_mul(a3,11); s[c*4+3]=_mul(a0,11)^_mul(a1,13)^_mul(a2,9)^_mul(a3,14); } }
  const n=new Uint8Array(16); for(let c=0;c<4;c++)for(let row=0;row<4;row++){ n[c*4+row]=_ISB[s[((c-row+4)%4)*4+row]]; } for(let c=0;c<4;c++){ const k=w[c]; n[c*4]^=k>>>24;n[c*4+1]^=(k>>>16)&255;n[c*4+2]^=(k>>>8)&255;n[c*4+3]^=k&255; } for(let i=0;i<16;i++) out[oo+i]=n[i]; }
function _aesCbcDec(key,iv,data){ const w=_keyExpand(key), out=new Uint8Array(data.length), prev=new Uint8Array(iv); for(let i=0;i<data.length;i+=16){ _decBlock(data,i,w,out,i); for(let j=0;j<16;j++){ out[i+j]^=prev[j]; prev[j]=data[i+j]; } } return out; }
function _cfbEntries(ab){ const u8=new Uint8Array(ab), dv=new DataView(ab);
  if(!(u8[0]===0xD0&&u8[1]===0xCF&&u8[2]===0x11&&u8[3]===0xE0)) return null;
  const secSize=1<<dv.getUint16(30,true), miniSize=1<<dv.getUint16(32,true); const firstDir=dv.getUint32(48,true), miniCutoff=dv.getUint32(56,true); const firstMiniFat=dv.getUint32(60,true), firstDifat=dv.getUint32(68,true), numDifat=dv.getUint32(72,true);
  const secOff=s=>(s+1)*secSize; const difat=[]; for(let i=0;i<109;i++){const v=dv.getUint32(76+i*4,true);if(v!==0xFFFFFFFF)difat.push(v);}
  let dsx=firstDifat; for(let k=0;k<numDifat&&dsx<0xFFFFFFFE;k++){const b=secOff(dsx),nn=secSize/4-1;for(let i=0;i<nn;i++){const v=dv.getUint32(b+i*4,true);if(v!==0xFFFFFFFF)difat.push(v);}dsx=dv.getUint32(b+nn*4,true);}
  const fat=new Uint32Array(difat.length*secSize/4); difat.forEach((sec,idx)=>{const b=secOff(sec);for(let i=0;i<secSize/4;i++)fat[idx*secSize/4+i]=dv.getUint32(b+i*4,true);});
  const chain=s=>{const o=[];while(s<0xFFFFFFFE&&s<fat.length){o.push(s);s=fat[s];}return o;};
  const readFat=(start,size)=>{const secs=chain(start);const o=new Uint8Array(secs.length*secSize);secs.forEach((s,i)=>o.set(u8.subarray(secOff(s),secOff(s)+secSize),i*secSize));return o.subarray(0,size);};
  const miniFat=new Uint32Array(chain(firstMiniFat).length*secSize/4); chain(firstMiniFat).forEach((sec,idx)=>{const b=secOff(sec);for(let i=0;i<secSize/4;i++)miniFat[idx*secSize/4+i]=dv.getUint32(b+i*4,true);});
  const dirSecs=chain(firstDir), dir=new Uint8Array(dirSecs.length*secSize); dirSecs.forEach((s,i)=>dir.set(u8.subarray(secOff(s),secOff(s)+secSize),i*secSize)); const ddv=new DataView(dir.buffer,dir.byteOffset,dir.byteLength);
  const entries=[]; for(let i=0;i*128<dir.length;i++){const o=i*128,nl=ddv.getUint16(o+64,true);if(nl<=0)continue;let name='';for(let j=0;j<nl/2-1;j++)name+=String.fromCharCode(ddv.getUint16(o+j*2,true));entries.push({name,type:dir[o+66],start:ddv.getUint32(o+116,true),size:Number(ddv.getBigUint64(o+120,true))});}
  const root=entries.find(e=>e.type===5), miniStream=root?readFat(root.start,root.size):new Uint8Array(0);
  const readMini=(start,size)=>{const o=new Uint8Array(Math.ceil(size/miniSize)*miniSize);let s=start,i=0;while(s<0xFFFFFFFE){o.set(miniStream.subarray(s*miniSize,s*miniSize+miniSize),i*miniSize);s=miniFat[s];i++;}return o.subarray(0,size);};
  const read=e=> e.size<miniCutoff ? readMini(e.start,e.size) : readFat(e.start,e.size);
  return { entries, read };
}
const _isEncXlsx = ab => { const c=_cfbEntries(ab); return !!(c && c.entries.find(e=>e.name==='EncryptionInfo') && c.entries.find(e=>e.name==='EncryptedPackage')); };
function _decryptAgile(ab, password){ const c=_cfbEntries(ab); if(!c) throw new Error('NO_CFB');
  const eiE=c.entries.find(e=>e.name==='EncryptionInfo'); if(!eiE) throw new Error('NO_ENCINFO'); const ei=c.read(eiE);
  if(new DataView(ei.buffer,ei.byteOffset,4).getUint16(0,true)!==4) throw new Error('FMT_VIEJO');
  const xml=new TextDecoder().decode(ei.subarray(8));
  if(!/hashAlgorithm="SHA512"/.test(xml)||!/cipherAlgorithm="AES"/.test(xml)) throw new Error('ALGO');
  const b64=s=>{const bin=atob(s);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;};
  const at=(tag,a)=>{const m=xml.match(new RegExp('<'+tag+'[^>]*\\b'+a+'="([^"]*)"'));return m?m[1]:null;};
  const kdSalt=b64(at('keyData','saltValue')), spin=+at('p:encryptedKey','spinCount'), keSalt=b64(at('p:encryptedKey','saltValue'));
  const encVerIn=b64(at('p:encryptedKey','encryptedVerifierHashInput')), encVerVal=b64(at('p:encryptedKey','encryptedVerifierHashValue')), encKeyVal=b64(at('p:encryptedKey','encryptedKeyValue'));
  const pw=new Uint8Array(password.length*2); for(let i=0;i<password.length;i++){const ch=password.charCodeAt(i);pw[i*2]=ch&255;pw[i*2+1]=ch>>8;}
  const cat=(a,b)=>{const o=new Uint8Array(a.length+b.length);o.set(a);o.set(b,a.length);return o;};
  let h=_sha512(cat(keSalt,pw)); const it=new Uint8Array(4); for(let i=0;i<spin;i++){new DataView(it.buffer).setUint32(0,i,true);h=_sha512(cat(it,h));}
  const derive=blk=>_sha512(cat(h,new Uint8Array(blk))).subarray(0,32);
  const BK_IN=[0xfe,0xa7,0xd2,0x76,0x3b,0x4b,0x9e,0x79], BK_VAL=[0xd7,0xaa,0x0f,0x6d,0x30,0x61,0x34,0x4e], BK_KEY=[0x14,0x6e,0x0b,0xe7,0xab,0xac,0xd0,0xd6];
  const verIn=_aesCbcDec(derive(BK_IN),keSalt,encVerIn), verVal=_aesCbcDec(derive(BK_VAL),keSalt,encVerVal), hvi=_sha512(verIn);
  let ok=true; for(let i=0;i<verVal.length;i++) if(hvi[i]!==verVal[i]){ok=false;break;} if(!ok) throw new Error('PASSWORD');
  const secretKey=_aesCbcDec(derive(BK_KEY),keSalt,encKeyVal).subarray(0,32);
  const pkg=c.read(c.entries.find(e=>e.name==='EncryptedPackage')); const total=Number(new DataView(pkg.buffer,pkg.byteOffset,8).getBigUint64(0,true)); const enc=pkg.subarray(8);
  const out=new Uint8Array(enc.length), SEG=4096; for(let i=0,seg=0;i<enc.length;i+=SEG,seg++){ new DataView(it.buffer).setUint32(0,seg,true); const iv=_sha512(cat(kdSalt,it)).subarray(0,16); out.set(_aesCbcDec(secretKey,iv,enc.subarray(i,Math.min(i+SEG,enc.length))),i); }
  const z=out.subarray(0,total); return z.buffer.slice(z.byteOffset, z.byteOffset+z.length);
}
const xdoc = t => new DOMParser().parseFromString(t, 'application/xml');
/* El id de relación puede venir con otro prefijo de espacio de nombres (no siempre "r:id"). */
const relId = sh => { let id = sh.getAttribute('r:id'); if (!id) for (const a of sh.attributes) if (a.localName === 'id' || /(^|:)id$/.test(a.nodeName)) { id = a.value; break; } return id; };
async function readXlsx(buf) {
  const get = await unzip(buf), wb = xdoc(await get('xl/workbook.xml')), rels = xdoc(await get('xl/_rels/workbook.xml.rels')), relMap = {};
  [...rels.getElementsByTagName('Relationship')].forEach(r => relMap[r.getAttribute('Id')] = r.getAttribute('Target'));
  const sst = [...xdoc(await get('xl/sharedStrings.xml') || '<a/>').getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join(''));
  const readSheet = async (name, path) => {
    try {
      const x = await get(path); if (!x) return null; const rows = [];
      for (const r of [...xdoc(x).getElementsByTagName('row')].slice(0, 5000)) {
        const row = [];
        for (const c of [...r.getElementsByTagName('c')]) {
          const ref = (c.getAttribute('r') || '').replace(/\d/g, ''); let ci = 0; for (const ch of ref) ci = ci * 26 + ch.charCodeAt(0) - 64;
          const t = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], is = c.getElementsByTagName('is')[0];
          let val = is ? is.textContent : v ? v.textContent : '';
          if (t === 's') val = sst[+val] || ''; else if (!is && t !== 'str' && t !== 'b' && val !== '' && !isNaN(val)) val = +val;
          row[(ci || row.length + 1) - 1] = val;
        }
        for (let k = 0; k < row.length; k++) if (row[k] == null) row[k] = '';
        if (row.some(v => v !== '')) rows.push(row);
      }
      return { n: name || 'Hoja', rows };
    } catch (e) { return null; }
  };
  const out = [];
  for (const sh of [...wb.getElementsByTagName('sheet')]) {
    let tg = relMap[relId(sh)] || ''; tg = tg ? (tg.startsWith('/') ? tg.slice(1) : 'xl/' + tg) : '';
    const s = tg ? await readSheet(sh.getAttribute('name'), tg) : null; if (s) out.push(s);
  }
  // Respaldo: si por relaciones no salió ninguna hoja, leer los worksheets directamente.
  if (!out.length) {
    const ws = get.list.filter(f => /xl\/worksheets\/sheet[^/]*\.xml$/i.test(f)).sort();
    for (let k = 0; k < ws.length; k++) { const s = await readSheet('Hoja ' + (k + 1), ws[k]); if (s) out.push(s); }
  }
  return out;
}
function readCsv(buf, name) {
  let t = new TextDecoder('utf-8').decode(buf); if (t.includes('�')) t = new TextDecoder('windows-1252').decode(buf);
  t = t.replace(/^﻿/, ''); const l1 = t.split('\n')[0], d = [';', '\t', ','].sort((a, b) => l1.split(b).length - l1.split(a).length)[0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true; else if (ch === d) { row.push(cur.trim()); cur = ''; }
    else if (ch === '\n') { row.push(cur.trim()); if (row.some(v => v !== '')) rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch; }
  row.push(cur.trim()); if (row.some(v => v !== '')) rows.push(row);
  return [{ n: name.replace(/\.[^.]+$/, ''), rows: rows.slice(0, 5000) }];
}
/* Dueños del dinero y cobrador. «Mío» = sin dueño externo o un nombre que la persona marcó como suyo (S.pYo).
   El reparto suele venir en Observaciones como «260.000 de Fulano». El responsable va entre paréntesis en el nombre. */
const pYo = () => (S.pYo || []).map(norm).filter(Boolean);
const esMio = n => { const x = norm(n); return !x || pYo().some(y => x.includes(y) || y.includes(x)); };
function pSplitCli(raw) { const m = String(raw || '').match(/^(.*?)\s*\(([^)]*)\)\s*$/); if (m && m[1].trim()) return { cli: m[1].trim(), resp: m[2].trim() }; return { cli: String(raw || '').trim(), resp: '' }; }
const pApoMerge = ap => { const o = {}; ap.forEach(a => o[a.n] = (o[a.n] || 0) + a.m); return Object.keys(o).map(n => ({ n, m: o[n] })); };
/* Unir dueños del dinero: variantes del mismo nombre escritas distinto (Ana / Ana K / Ana Karina)
   se vuelven un solo socio. xlRen mapea el nombre del Excel -> el nombre final que la persona
   confirmó en «Confirma tus socios». Si no tocó nada, cada nombre queda igual (comportamiento de antes). */
let xlRen = {};
const ownFinal = n => { const k = norm(n); return xlRen[k] != null ? xlRen[k] : String(n || '').trim(); };
const pOwnerSplit = s => String(s || '').split(/\s*[-,/&]\s*|\s+y\s+/).map(x => x.trim()).filter(Boolean);
/* Reparto del capital de un préstamo entre sus dueños. Los dueños salen de "Propietario del dinero";
   los montos salen de Observaciones, que la dueña escribe de muchas formas: "260.000 de Abraham",
   "1.000.000 Jesús D. Giraldo", "Abraham Nader 93.000", "410.000 Nancy Márquez". Por eso se lee el
   monto venga donde venga y se le asigna al dueño cuyo nombre más se parezca (y por orden si no
   coincide). Si no hay montos, se parte en partes iguales. Las observaciones NO suman al capital:
   solo dicen cuánto puso cada dueño de ese mismo capital. */
function pApoAmounts(obs) {
  const segs = String(obs || '').split(/\s*[-,;|\n]\s*/).map(s => s.trim()).filter(Boolean), out = [];
  for (const seg of segs) { const mm = seg.match(/\d[\d.,]*/); if (!mm) continue; const mo = xnum(mm[0]); if (mo <= 0) continue;
    const nm = (seg.slice(0, mm.index) + ' ' + seg.slice(mm.index + mm[0].length)).replace(/\b(de|y)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    out.push({ nm, m: Math.round(mo) }); }
  return out;
}
const _toks = s => norm(s).split(' ').filter(x => x.length > 1);
function pParseApo(cap, prop, obs) {
  const owners = pOwnerSplit(prop).map(n => ({ raw: n, fin: ownFinal(n), m: 0, set: false }));
  const pairs = pApoAmounts(obs);
  if (owners.length) {
    pairs.forEach((p, i) => { let best = -1, sc0 = 0; const a = _toks(p.nm);
      owners.forEach((ow, j) => { const b = _toks(ow.raw), sc = a.filter(t => b.includes(t)).length; if (sc > sc0) { sc0 = sc; best = j; } });
      if (best < 0 && owners[i] && !owners[i].set) best = i;            // sin coincidencia: por orden
      if (best >= 0) { owners[best].m += p.m; owners[best].set = true; } });
    let sum = owners.reduce((s, o) => s + o.m, 0); const unset = owners.filter(o => !o.set);
    if (cap - sum > 500) { if (unset.length) { const each = Math.round((cap - sum) / unset.length); unset.forEach(o => o.m += each); } else owners[0].m += cap - sum; }
    return pApoMerge(owners.map(o => ({ n: esMio(o.fin) ? '' : o.fin, m: o.m })).filter(a => a.m > 0));
  }
  if (pairs.length) { const ap = pairs.map(p => { const fin = ownFinal(p.nm); return { n: esMio(fin) ? '' : fin, m: p.m }; });
    const sum = ap.reduce((s, a) => s + a.m, 0); if (cap - sum > 500) ap.push({ n: '', m: Math.round(cap - sum) }); return pApoMerge(ap); }
  return [{ n: '', m: Math.round(cap) }];
}
/* Aportes de un préstamo (compatibles con los viejos que solo tenían un socio). */
const apoOf = l => (l.apo && l.apo.length) ? l.apo : [{ n: l.soc ? socN(l.soc) : '', m: l.m }];
const pMiCap = l => { const t = l.m || 1, mio = apoOf(l).filter(a => esMio(a.n)).reduce((s, a) => s + a.m, 0); return mio / t; }; // fracción mía del capital
const xhas = (heads, f) => XS[f].some(s => heads.some(h => h === s || h.includes(s)));
function xGuessTipo(name, heads) {
  const n = norm(name);
  // Hojas que NO son datos (eran mecánica del Excel): configuración, instrucciones, resumen, capital
  // consolidado, calendario, guía, portada. Se marcan "no importar" para no sumarlas por error (eso
  // inflaba el total a decenas de millones que no existen).
  if (/^(config|instrucc|resumen|calendario|capital|guia|ayuda|portada|inicio|leeme|total)/.test(n)) return '';
  if (/invent|insumo|bodega|stock|existenc/.test(n)) return 'insumos'; if (/gasto|egreso|compra/.test(n)) return 'gastos'; if (/(^| )(venta|diario|ingreso)/.test(n)) return 'ventas';
  const acre = heads.some(h => /acreedor|prestamista|entidad|banco|a quien/.test(h)), cli = heads.some(h => /cliente|deudor/.test(h));
  if (acre && !cli) return 'deudas'; if (/prestamo|gota|debo|obligac|acreed/.test(n)) return cli ? 'prest' : 'deudas';
  // Libro de préstamos REAL: columna "Cliente" por fila + capital por préstamo + (cuotas | dueño del
  // dinero | fecha). Una hoja-resumen (tiene "Capital prestado"/"Total a recuperar" pero sin filas por
  // cliente, p. ej. con "Clientes activos") NO cumple y no se confunde con préstamos.
  const cliReal = heads.some(h => h === 'cliente' || /^cliente[^a-z]/.test(h) || h === 'deudor');
  if (cliReal && xhas(heads, 'prestado') && (heads.some(h => /cuota/.test(h)) || heads.some(h => /propietario del dinero|dueno del dinero/.test(h)) || heads.some(h => /fecha/.test(h)))) return 'prest';
  if (cliReal && heads.some(h => /interes|tasa|porcentaje/.test(h))) return 'prest';
  if (/client|fiad|carter|deud|credit/.test(n)) return 'fiados'; if (/carta|menu|product|precio|lista/.test(n)) return 'carta';
  const fecha = xhas(heads, 'fecha');
  if (fecha && xhas(heads, 'total')) return heads.some(h => /concepto|gasto|egreso|proveedor/.test(h)) ? 'gastos' : 'ventas';
  if (heads.some(h => /debe|saldo|deuda|fiado|cartera/.test(h)) && heads.some(h => /cliente|nombre/.test(h))) return 'fiados';
  if (xhas(heads, 'cant') || xhas(heads, 'unidad') || xhas(heads, 'min')) return 'insumos';
  if (xhas(heads, 'precio') && xhas(heads, 'nombre')) return 'carta';
  return '';
}
function xGuessMap(heads, tipo) {
  const map = {}, used = new Set(); if (!XT[tipo]) return map;
  for (const pass of [0, 1]) for (const f of XT[tipo].f) { if (map[f] != null) continue;
    for (const s of XS[f]) { const k = heads.findIndex((h, i) => !used.has(i) && h && (pass ? h.includes(s) : h === s)); if (k >= 0) { map[f] = k; used.add(k); break; } } }
  return map;
}
function xPrep(sheets, name) {
  const all = Object.values(XS).flat();
  xl = { name, sheets: sheets.filter(s => s.rows.length > 1).map(s => {
    let hdr = 0, best = 0; s.rows.slice(0, 25).forEach((r, i) => { const k = r.filter(c => typeof c === 'string' && all.includes(norm(c))).length; if (k > best) { best = k; hdr = i; } });
    const heads = s.rows[hdr].map(c => norm(c)), tipo = revTipo(xGuessTipo(s.n, heads), heads);
    return { n: s.n, raw: s.rows[hdr].map(c => String(c)), heads, data: s.rows.slice(hdr + 1), tipo, map: xGuessMap(heads, tipo), extra: [] };
  }) };
  if (!xl.sheets.length) { xl = null; return toast('El archivo no tiene datos que pueda leer'); }
  if (xl.sheets.some(s => s.tipo === 'prest')) {
    const yo = new Set((S.pYo || []).slice()), nombres = new Set(), reO = /([\d][\d.,]*)\s*de\s+([^-,;|\n]+)/gi;
    xl.sheets.forEach(s => { if (s.tipo !== 'prest') return; const fam = /familiar/i.test(s.n); s.data.forEach(r => {
      const prop = s.map.propietario >= 0 ? String(xcell(r, s.map.propietario)).trim() : '';
      if (!fam) { if (prop && prop.length < 40) yo.add(prop); return; }   // hoja de MI dinero: el propietario soy yo
      // hoja de FAMILIARES: los dueños son socios (salen del «Propietario del dinero»; el monto de cada
      // uno lo saca pParseApo de las observaciones y se lo asigna a estos dueños).
      if (prop && prop.length < 40) pOwnerSplit(prop).forEach(x => nombres.add(x));
    }); });
    xl.yo = [...yo].slice(0, 6).join(', ');
    xl.socs = [...nombres].filter(n => n && !esMio(n)).slice(0, 30).map(raw => ({ raw, final: raw }));
  }
  V.stack = V.stack.filter(x => x.v !== 'excel'); go('excel');
}
async function xLoad(name, buf) {
  // Reconoce el archivo por su CONTENIDO, no solo por el nombre: así entran los .xlsx
  // que llegan de Google Drive/WhatsApp con nombre raro, sin extensión o en mayúsculas.
  const nm = String(name || '').toLowerCase().split('?')[0].trim();
  try {
    const u8 = new Uint8Array(buf);
    const esZip = u8[0] === 0x50 && u8[1] === 0x4b;   // "PK": todo .xlsx (y .xlsm) es un ZIP
    const esCfb = u8[0] === 0xd0 && u8[1] === 0xcf; // caja OLE2: .xls viejo O .xlsx con contraseña
    if (esCfb && _isEncXlsx(buf)) { _encPend = { buf, name }; return xlPwAsk(); } // Excel con contraseña (va primero: el nombre puede ser .xlsx)
    if (esZip || /\.(xlsx|xlsm|xltx)$/.test(nm)) {
      if (typeof DecompressionStream === 'undefined') return toast('Este teléfono no puede abrir .xlsx. Guarda el archivo como CSV e inténtalo de nuevo.');
      return xPrep(await readXlsx(buf), name);
    }
    if (esCfb || /\.xls$/.test(nm)) return toast('Ese es el formato viejo de Excel (.xls). Ábrelo y usa «Guardar como» .xlsx o CSV.');
    return xPrep(readCsv(buf, name), name); // .csv, .txt o cualquier texto con columnas
  } catch (e) { toast('No pude leer el archivo. Debe ser .xlsx o CSV.'); }
}
let _encPend = null;
const xlPwAsk = (err) => sheet('<h3>🔒 Este Excel tiene contraseña</h3><p class="sm mut">Escribe la contraseña del archivo. Se abre <b>solo dentro del teléfono</b>: no se guarda ningún archivo descifrado, así que si pierdes el teléfono nadie puede leerlo.</p>' + (err ? '<p class="sm bad">' + err + '</p>' : '') + fld('Contraseña del Excel', 'xlpw', '', 'type="password"') + '<button class="btn w p" data-a="xlPwOk">Abrir</button>');
const xcell = (r, k) => k == null || k < 0 ? '' : r[k] == null ? '' : r[k];
const xokSheet = s => XT[s.tipo] && XT[s.tipo].req.every(f => s.map[f] != null && s.map[f] >= 0);
function vExcel() {
  const sel = (i, f, s) => `<div class="row" style="margin-bottom:.3rem"><div class="g sm">${XF[f]}${XT[s.tipo].req.includes(f) ? ' *' : ''}</div><select style="width:55%" data-ch="xlMap" data-i="${i}" data-f="${f}"><option value="-1">— No tiene —</option>${s.raw.map((h, k) => `<option value="${k}"${s.map[f] === k ? ' selected' : ''}>${esc(h || 'Columna ' + (k + 1))}</option>`).join('')}</select></div>`;
  return head('Importar de Excel', 'Trae tus datos sin volver a escribirlos', true) + `<main>
  ${xl ? `<div class="card"><h2>Archivo</h2><b>${esc(xl.name)}</b><p class="sm mut" style="margin:.3rem 0 0">Revisa lo que entendí de cada hoja. Si algo no es, cámbialo. Lo marcado con * es obligatorio.</p></div>
  ${xl.sheets.some(s => s.tipo === 'prest') ? `<div class="card"><h2>¿Cuál es tu dinero?</h2><p class="sm mut" style="margin:.2rem 0 .4rem">Para no contar como de un socio lo que es tuyo. Escribe tu nombre tal como sale en el Excel (y otros nombres que signifiquen «tú»), separados por coma.</p><input data-ch="xlYo" value="${esc(xl.yo || '')}" placeholder="Ej.: Familia Oliveros Márquez, Abraham"></div>` : ''}
  ${xl.socs && xl.socs.length ? `<div class="card"><h2>👥 Confirma tus socios</h2><p class="sm mut" style="margin:.2rem 0 .4rem">Estos son los dueños del dinero que encontré. Si un mismo socio está escrito de varias formas (Ana, Ana K, Ana Karina), ponle el <b>mismo nombre</b> a todos y la app los junta en uno solo. Si alguno eres tú, déjalo vacío.</p>${xl.socs.map((o, i) => `<div class="row" style="margin-bottom:.3rem"><div class="g sm">${esc(o.raw)}</div><input style="width:55%" data-ch="xlSoc" data-i="${i}" value="${esc(o.final)}" placeholder="Es mío (vacío)"></div>`).join('')}</div>` : ''}
  ${xl.sheets.map((s, i) => `<div class="card"><h2>Hoja «${esc(s.n)}» · ${s.data.length} filas</h2><label>¿Qué contiene?</label><select data-ch="xlTipo" data-i="${i}"><option value="">— No importar esta hoja —</option>${Object.entries(XT).map(t => `<option value="${t[0]}"${s.tipo === t[0] ? ' selected' : ''}>${t[1].n}</option>`).join('')}</select>
   ${XT[s.tipo] ? ((xokSheet(s) && !s.adv) ? `<div class="li"><span style="font-size:1.4rem">✅</span><div class="g"><b>Lo reconocí: ${esc(XT[s.tipo].n)}</b><span class="sm mut">${s.tipo === 'prest' && s.map.prestado >= 0 ? pPl(s.data.filter(r => String(xcell(r, s.map.nombre)).trim()).length, 'préstamo') + ' · capital ' + money(s.data.reduce((t, r) => t + Math.round(xnum(xcell(r, s.map.prestado))), 0)) : 'Listo para importar'}</span></div></div>${s.data.slice(0, 3).map(r => `<div class="li sm"><div class="g">${XT[s.tipo].f.filter(f => s.map[f] >= 0).map(f => { const v = xcell(r, s.map[f]); return esc(['fecha', 'cobroini', 'fin'].includes(f) ? (xdate(v) ? fdate(dkey(xdate(v))) : '¿fecha?') : ['precio', 'costo', 'total', 'debe', 'prestado', 'apagar', 'saldo', 'cuota'].includes(f) ? money(xnum(v)) : String(v)); }).join(' · ')}</div></div>`).join('')}${xExtraHtml(s, i)}<button class="btn s" data-a="xlAdv" data-i="${i}" style="margin-top:.5rem">⚙️ Revisar o cambiar columnas</button>` : `<label>¿Qué columna es cada dato?</label>${XT[s.tipo].f.map(f => sel(i, f, s)).join('')}${xExtraHtml(s, i)}
   ${xokSheet(s) ? `<p class="sm mut" style="margin:.5rem 0 .2rem">Así quedarían las primeras filas:</p>${s.data.slice(0, 3).map(r => `<div class="li sm"><div class="g">${XT[s.tipo].f.filter(f => s.map[f] >= 0).map(f => { const v = xcell(r, s.map[f]); return esc(['fecha', 'cobroini', 'fin'].includes(f) ? (xdate(v) ? fdate(dkey(xdate(v))) : '¿fecha?') : ['precio', 'costo', 'total', 'debe', 'prestado', 'apagar', 'saldo', 'cuota'].includes(f) ? money(xnum(v)) : String(v)); }).join(' · ')}</div></div>`).join('')}<button class="btn s p" data-a="xlAdvOk" data-i="${i}" style="margin-top:.5rem">✓ Está bien, ocultar columnas</button>` : '<p class="sm bad">Falta indicar una columna obligatoria (*).</p>'}`) : ''}</div>`).join('')}
  <button class="btn w p" data-a="xlImport"${xl.sheets.some(xokSheet) ? '' : ' disabled style="opacity:.4"'}>Importar</button><button class="btn w" data-a="xlCancel">Cancelar</button>`
  : `${inbCard()}<div class="card"><p>Si ya llevas tu negocio en Excel, tráelo aquí. La app lee el archivo y acomoda sola:</p><div class="li"><span>📋</span><div class="g">La carta con precios y costos</div></div><div class="li"><span>🥫</span><div class="g">Los insumos o inventario</div></div><div class="li"><span>💵</span><div class="g">Las ventas y los gastos por fecha</div></div><div class="li"><span>🤝</span><div class="g">Los clientes que te deben y lo que prestaste</div></div><div class="li"><span>🏦</span><div class="g">Tus préstamos y deudas, con cuotas</div></div>
   <p class="sm mut">Sirven archivos .xlsx y CSV. La primera fila de cada hoja debe tener los títulos (Producto, Precio, Fecha…). Tu archivo no se modifica.</p><button class="btn w p" data-a="xlPick">Elegir archivo</button><input type="file" id="xlf" accept=".xlsx,.xlsm,.xls,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/octet-stream,*/*" hidden></div>
  ${S.impLast ? `<div class="card"><h2>Última importación</h2><p class="sm">${esc(S.impLast.t)}</p><button class="btn w d" data-a="xlUndo">Deshacer esa importación</button></div>` : ''}`}
  </main>`;
}
/* Columnas de más: de un Excel con 50 columnas, la persona marca cuáles quiere ver en la ficha. Solo en lo que tiene ficha: préstamos y clientes que deben. */
const X_FICHA = ['prest', 'fiados'];
const xLibres = s => { const u = new Set(Object.values(s.map).filter(k => k >= 0)); return s.raw.map((h, k) => k).filter(k => !u.has(k) && String(s.raw[k]).trim()); };
function xExtraHtml(s, i) {
  if (!X_FICHA.includes(s.tipo)) return ''; const lib = xLibres(s); if (!lib.length) return '';
  const on = lib.filter(k => s.extra.includes(k)).length, ej = k => { const r = s.data.find(r => String(xcell(r, k)).trim() !== ''); return r ? xVal(s.raw[k], xcell(r, k)) : 'vacía'; };
  return `<label style="margin-top:.8rem">Otras columnas de tu Excel · ${on} de ${lib.length} marcadas</label><p class="sm mut" style="margin:.2rem 0 .4rem">Marca las que quieres ver en la ficha de cada cliente. Las que no marques no se traen.</p>
  <div class="row" style="gap:.4rem"><button class="btn s" data-a="xlExAll" data-i="${i}">Marcar todas</button><button class="btn s" data-a="xlExNone" data-i="${i}">Ninguna</button></div>
  <div class="xlist">${lib.map(k => { const si = s.extra.includes(k); return `<div class="li sm" data-a="xlEx" data-i="${i}" data-k="${k}"><div class="g"><b>${esc(s.raw[k])}</b><span class="mut">Ej.: ${esc(ej(k))}</span></div><b class="${si ? 'ok' : 'mut'}">${si ? '✓ Traer' : '＋'}</b></div>`; }).join('')}</div>`;
}
const xVal = (h, v) => typeof v === 'number' && /fecha|dia|vence|nacim|inicio/.test(norm(h)) && xdate(v) ? fdate(dkey(xdate(v))) : String(v).trim().slice(0, 300);
function xExtra(s, r) {
  if (!X_FICHA.includes(s.tipo) || !s.extra.length) return null; const o = {}, lib = xLibres(s);
  s.extra.filter(k => lib.includes(k)).forEach(k => { const v = xcell(r, k); if (String(v).trim() !== '') o[String(s.raw[k]).trim().slice(0, 60)] = xVal(s.raw[k], v); });
  return Object.keys(o).length ? o : null;
}
const xAllKeys = () => [...new Set(S.prest.concat(S.clientes).flatMap(o => Object.keys(o.x || {})))];
const XPIN_MAX = 5, xPins = () => S.xpin || [];
const xSort = ks => { const ord = S.xord || [], pin = xPins(), pos = k => { const i = ord.indexOf(k); return i < 0 ? 999 : i; }; return ks.slice().sort((a, b) => (pin.includes(b) - pin.includes(a)) || pos(a) - pos(b)); };
const xRow = (x, k) => `<div class="xrow"><span>${esc(k)}</span><b>${esc(x[k])}</b></div>`;
function xTop(x) { const ks = xSort(Object.keys(x || {})).filter(k => xPins().includes(k)); return ks.length ? `<div class="card xtop">${ks.map(k => xRow(x, k)).join('')}</div>` : ''; }
function xCard(x) {
  const all = Object.keys(x || {}); if (!all.length) return ''; const hid = S.xhide || [], vis = xSort(all).filter(k => !hid.includes(k) && !xPins().includes(k)), oc = all.filter(k => hid.includes(k) && !xPins().includes(k)).length;
  return `<div class="card"><h2>Datos de tu Excel</h2>${vis.map(k => xRow(x, k)).join('') || '<p class="sm mut">Lo principal está arriba.</p>'}<button class="btn w" data-a="xCols" style="margin-top:.6rem">↕️ Ordenar y elegir datos${oc ? ' · ' + oc + ' sin mostrar' : ''}</button></div>`;
}
const xPinLine = x => { const ks = xSort(Object.keys(x || {})).filter(k => xPins().includes(k)).slice(0, 3); return ks.length ? `<span class="sm xpin">${ks.map(k => esc(x[k])).join(' · ')}</span>` : ''; };
/* Carpeta «Finance» del teléfono: se copia el Excel desde el computador y la app lo encuentra sola. */
let xlInb = '';
const inbOn = () => !!(NB && NB.inboxState), inbOk = () => inbOn() && NB.inboxState() === 'ok';
const inbList = () => { try { return JSON.parse(NB.inboxList()); } catch (e) { return []; } };
const inbKey = f => f.n + '|' + f.t + '|' + f.s;
const inbRow = f => `<div class="li"><span>📄</span><div class="g"><b>${esc(f.n)}</b><span class="sm mut">${f.s > 1048576 ? (f.s / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.s / 1024)) + ' KB'} · ${fdate(dkey(f.t))}</span></div><button class="btn s p" data-a="inbOpen" data-n="${esc(f.n)}">Importar</button></div>`;
const inbDir = () => NB && NB.inboxDir ? NB.inboxDir() : 'Finance';
function inbCard() {
  if (!inbOn()) return '';
  if (!inbOk()) return `<div class="card"><h2>📁 Carpeta de Finance en el teléfono</h2><p class="sm">La forma más fácil de traer tu Excel: la app crea su propia carpeta en el teléfono, tú copias ahí el archivo desde el computador y la app lo encuentra sola. También podrá buscar los Excel que ya tengas en Descargas o WhatsApp.</p><p class="sm mut">Android pedirá el permiso «acceso a todos los archivos». La app solo lee archivos de Excel y CSV.</p><button class="btn w p" data-a="inbAsk">Activar la carpeta</button></div>`;
  const fs = inbList();
  return `<div class="card"><h2>📁 Carpeta de Finance en el teléfono</h2><ol class="steps"><li><div>Conecta el teléfono al computador con el cable y elige <b>Transferir archivos</b>.</div></li><li><div>En el computador abre el teléfono › <b>Almacenamiento interno</b>. La carpeta es la primera de la lista:<span class="fname">📁 ${esc(inbDir())}</span></div></li><li><div>Copia ahí tu Excel o CSV y vuelve a esta pantalla.</div></li></ol>${fs.length ? `<h2 style="margin-top:.6rem">Listos para importar</h2>` + fs.map(inbRow).join('') : '<p class="sm mut">Todavía no hay archivos en la carpeta.</p>'}<button class="btn w" data-a="inbScan">🔄 Buscar de nuevo</button><button class="btn w" data-a="inbFind">🔎 Buscar Excel en todo el teléfono</button><p class="sm mut" style="margin:.4rem 0 0">Sirve si te lo mandaron por WhatsApp, Bluetooth o lo descargaste.</p></div>`;
}
function inbCheck() {
  if (!inbOn() || !S.setup || xl || !$('#sheet').hidden || (typeof locked !== 'undefined' && locked)) return;
  if (!inbOk()) { if (S.inbAsked) return; S.inbAsked = 1; save();
    return sheet(`<h3>📁 ¿Tienes tus datos en Excel?</h3><p class="sm">La app puede crear su propia carpeta en el teléfono: copias ahí tu archivo desde el computador y la app lo importa sola. También busca los Excel que ya tengas en Descargas o WhatsApp.</p><p class="sm mut">Android pedirá el permiso «acceso a todos los archivos». La app solo lee archivos de Excel y CSV.</p><button class="btn w p" data-a="inbAsk">Activar la carpeta</button><button class="btn w" data-a="inbLater">Ahora no</button>`); }
  const seen = S.inbSeen || [], nu = inbList().filter(f => !seen.includes(inbKey(f))); if (!nu.length) return;
  S.inbSeen = seen.concat(nu.map(inbKey)).slice(-200); save();
  sheet(`<h3>📥 ${nu.length === 1 ? 'Hay un archivo nuevo' : 'Hay ' + nu.length + ' archivos nuevos'} en la carpeta de Finance</h3>${nu.map(inbRow).join('')}<button class="btn w" data-a="inbLater">Ahora no</button>`);
}
window.financeResume = () => { if (cur().v === 'excel' && !xl && $('#sheet').hidden) render(); setTimeout(inbCheck, 500); };
setTimeout(inbCheck, 1800);
VIEWS.excel = vExcel;
const xAfterHero = (h, c) => { if (!c) return h; const i = h.indexOf('<div class="card hero"'); if (i < 0) { const m = h.indexOf('<main>'); return m < 0 ? h : h.slice(0, m + 6) + c + h.slice(m + 6); }
  const re = /<div\b|<\/div>/g; re.lastIndex = i; let d = 0, p = -1, m; while ((m = re.exec(h))) { d += m[0] === '</div>' ? -1 : 1; if (!d) { p = m.index + 6; break; } } return p < 0 ? h : h.slice(0, p) + c + h.slice(p); };
const xWrap = (fn, get) => o => { let h = fn(o); const x = get(o), c = xCard(x), i = h.lastIndexOf('</main>'); if (c && i >= 0) h = h.slice(0, i) + c + h.slice(i); return xAfterHero(h, xTop(x)); };
VIEWS.prestamo = xWrap(VIEWS.prestamo, o => (byId(S.prest, o.id) || {}).x);
VIEWS.cliente = xWrap(VIEWS.cliente, o => (byId(S.clientes, o.id) || {}).x);
VIEWS.pcli = xWrap(VIEWS.pcli, o => Object.assign({}, ...S.prest.filter(l => norm(l.cli) === o.id).map(l => l.x || {})));
Object.assign(A, {
  xlEx: d => { const s = xl.sheets[+d.i], k = +d.k, j = s.extra.indexOf(k); if (j >= 0) s.extra.splice(j, 1); else s.extra.push(k); const b = document.querySelectorAll('.xlist')[xl.sheets.slice(0, +d.i).filter(x => xExtraHtml(x, 0)).length], y = b ? b.scrollTop : 0, wy = window.scrollY; render(); const b2 = document.querySelectorAll('.xlist')[xl.sheets.slice(0, +d.i).filter(x => xExtraHtml(x, 0)).length]; if (b2) b2.scrollTop = y; window.scrollTo(0, wy); },
  xlExAll: d => { const s = xl.sheets[+d.i], wy = window.scrollY; s.extra = xLibres(s); render(); window.scrollTo(0, wy); },
  xlExNone: d => { const wy = window.scrollY; xl.sheets[+d.i].extra = []; render(); window.scrollTo(0, wy); },
  xCols: () => { const hid = S.xhide || [], pin = xPins(), ks = xSort(xAllKeys());
    sheet(`<h3>Ordenar y elegir datos</h3><p class="sm mut">⭐ deja el dato <b>siempre de primero</b> (hasta ${XPIN_MAX}) y lo muestra también en las listas de cobro y clientes. Las flechas cambian el orden. El ojo lo muestra u oculta; lo oculto no se borra.</p>${ks.map(k => { const p = pin.includes(k), h = hid.includes(k) && !p; return `<div class="xo"><button class="btn${p ? ' p' : ''}" data-a="xPin" data-k="${esc(k)}">${p ? '⭐' : '☆'}</button><div class="g"><b>${esc(k)}</b><span class="sm mut" style="display:block">${p ? 'Siempre de primero' : h ? 'Oculto' : 'Se ve en la ficha'}</span></div><button class="btn" data-a="xMove" data-k="${esc(k)}" data-m="-1">▲</button><button class="btn" data-a="xMove" data-k="${esc(k)}" data-m="1">▼</button><button class="btn" data-a="xColTog" data-k="${esc(k)}">${h ? '🚫' : '👁'}</button></div>`; }).join('')}<button class="btn w p" data-a="xColsOk" style="margin-top:.8rem">Listo</button>`); },
  xRe: () => { save(); const y = $('#sheetbox').scrollTop; A.xCols(); $('#sheetbox').scrollTop = y; },
  xColTog: d => { if (xPins().includes(d.k)) return toast('Está fijado de primero; quítale la ⭐ para ocultarlo'); const h = (S.xhide || []).slice(), i = h.indexOf(d.k); if (i >= 0) h.splice(i, 1); else h.push(d.k); S.xhide = h; A.xRe(); },
  xPin: d => { const p = xPins().slice(), i = p.indexOf(d.k); if (i >= 0) p.splice(i, 1); else { if (p.length >= XPIN_MAX) return toast('Máximo ' + XPIN_MAX + ' de primero: quita uno para poner otro'); p.push(d.k); S.xhide = (S.xhide || []).filter(k => k !== d.k); } S.xord = xSort(xAllKeys()); S.xpin = p; S.xord = xSort(xAllKeys()); A.xRe(); },
  xMove: d => { const l = xSort(xAllKeys()), i = l.indexOf(d.k), pin = xPins(), same = k => pin.includes(k) === pin.includes(d.k); let j = i + +d.m; while (j >= 0 && j < l.length && !same(l[j])) j += +d.m; if (i < 0 || j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; S.xord = l; A.xRe(); },
  xColsOk: () => { closeSheet(); render(); },
  inbAsk: () => { closeSheet(); if (NB && NB.inboxAsk) NB.inboxAsk(); },
  inbLater: () => closeSheet(),
  inbFind: () => { let l = []; try { l = JSON.parse(NB.inboxFind()); } catch (e) { } sheet(`<h3>🔎 Excel que hay en el teléfono</h3>${l.length ? `<p class="sm mut">Los más recientes primero. Toca el que quieres traer; el archivo original no se cambia.</p>` + l.map(f => `<div class="li" data-a="inbPath" data-k="${esc(f.p)}"><span>📄</span><div class="g"><b>${esc(f.n)}</b><span class="sm mut">${esc(f.d)} · ${fdate(dkey(f.t))}</span></div><span class="mut">›</span></div>`).join('') : '<p>No encontré archivos de Excel ni CSV en Descargas, Documentos, WhatsApp ni Bluetooth.</p>'}<button class="btn w" data-a="inbLater">Cerrar</button>`); },
  inbPath: d => { closeSheet(); if (!V.area) V.area = S.area || (S.mod === 'P' ? 'P' : 'N'); xlInb = ''; toast('Leyendo…'); NB.inboxOpenPath(d.k); },
  inbScan: () => { render(); toast(inbList().length ? 'Esto es lo que hay en la carpeta' : 'No hay archivos nuevos en la carpeta'); },
  inbOpen: d => { closeSheet(); if (!V.area) V.area = S.area || (S.mod === 'P' ? 'P' : 'N'); xlInb = d.n; toast('Leyendo ' + d.n + '…'); NB.inboxOpen(d.n); }
});
AYUDA.excel = 'Elige tu archivo de Excel. La app propone qué es cada hoja y cada columna; corrige lo que no coincida y toca Importar. Si algo sale mal, puedes deshacer la importación.';
Object.assign(A, {
  xlPick: () => (xlInb = '', 0) || NB && NB.pickSheet ? NB.pickSheet() : document.getElementById('xlf').click(),
  xlPwOk: () => { const pw = val('xlpw'); if (!pw) return toast('Escribe la contraseña'); if (!_encPend) return closeSheet();
    const box = $('#sheetbox'); if (box) box.innerHTML = '<div style="text-align:center;padding:2rem"><div class="big">🔓</div><p>Descifrando…</p></div>';
    setTimeout(async () => { try { const clear = _decryptAgile(_encPend.buf, pw); const nm = _encPend.name; _encPend = null; closeSheet(); await xPrep(await readXlsx(clear), nm); }
      catch (e) { xlPwAsk(e && e.message === 'PASSWORD' ? 'Esa contraseña no es. Inténtalo de nuevo.' : 'No pude abrir este archivo. ¿Seguro es un Excel con contraseña?'); } }, 30); },
  xlCancel: () => { xl = null; xlInb = ''; _encPend = null; render(); },
  xlAdv: d => { const wy = window.scrollY; xl.sheets[+d.i].adv = 1; render(); window.scrollTo(0, wy); },
  xlAdvOk: d => { const wy = window.scrollY; xl.sheets[+d.i].adv = 0; render(); window.scrollTo(0, wy); },
  xlImport: () => {
    const id = uid(), k = { carta: 0, insumos: 0, ventas: 0, gastos: 0, fiados: 0, deudas: 0, prest: 0 }, act = { carta: 0, insumos: 0 };
    if (xl.yo != null) S.pYo = [...new Set((S.pYo || []).concat(String(xl.yo).split(',').map(s => s.trim()).filter(Boolean)))];
    xlRen = {}; (xl.socs || []).forEach(o => { if (o && o.raw) xlRen[norm(o.raw)] = String(o.final || '').trim(); });
    // De-dup de préstamos: reimportar el mismo "Control de Cobros" no debe duplicar. Firma por
    // cliente+capital+fecha+cuotas. Primero colapsa las copias ya existentes (deja la que tenga más
    // pagos registrados) y luego no vuelve a agregar una firma que ya exista.
    const pSig = l => [norm(l.cli || ''), Math.round(l.m || 0), dkey(l.ts), l.n || 0].join('|');
    { const best = {}; for (const l of S.prest) { const s = pSig(l); if (!best[s] || (l.pagos || []).length > (best[s].pagos || []).length) best[s] = l; } S.prest = S.prest.filter(l => best[pSig(l)] === l); }
    const prestSigs = new Set(S.prest.map(pSig));
    for (const s of xl.sheets.filter(xokSheet)) for (const r of s.data) {
      const g = f => xcell(r, s.map[f]), n = String(g('nombre')).trim(), xo = xExtra(s, r);
      if (s.tipo === 'carta') { const p = Math.round(xnum(g('precio'))); if (!n || p <= 0) continue; const e = S.productos.find(x => norm(x.n) === norm(n)), c = Math.round(xnum(g('costo'))), cat = String(g('cat')).trim();
        if (e) { e.p = p; if (c) e.costo = c; if (cat) e.cat = cat; act.carta++; } else { S.productos.push({ id: uid(), n, p, receta: [], costo: c, cat, combo: [], imp: id }); k.carta++; } { const pp = S.productos.find(x => norm(x.n) === norm(n)), cd = s.map.cod >= 0 ? String(g('cod')).trim() : ''; if (pp && cd) pp.cod = cd; } revImp(n, s.map.cant >= 0 ? xnum(g('cant')) : null, s.map.min >= 0 ? xnum(g('min')) : 0, c); }
      else if (s.tipo === 'insumos') { if (!n) continue; const e = S.insumos.find(x => norm(x.n) === norm(n)), q = xnum(g('cant')), cu = xnum(g('costo')), u = String(g('unidad')).trim(), mi = xnum(g('min'));
        if (e) { if (s.map.cant >= 0) e.stock = q; if (cu) e.cu = cu; if (u) e.u = u; if (mi) e.min = mi; act.insumos++; } else { S.insumos.push({ id: uid(), n, u: u || 'unidades', stock: q, min: mi, merma: 0, lotes: [], cu, imp: id }); k.insumos++; } }
      else if (s.tipo === 'ventas') { const ts = xdate(g('fecha')), t = Math.round(xnum(g('total'))); if (!ts || t <= 0) continue; const m = norm(g('medio'));
        S.ventas.push({ id: uid(), num: ++S.nfac, ts, prop: 0, mes: '', dom: false, dir: '', costo: 0, items: [{ n: n || 'Venta importada', p: t, c: 1 }], total: t, desc: 0, pago: /transf|nequi|davi|banc|qr|tarjeta/.test(m) ? 'transfer' : 'efectivo', mesa: '', cli: '', ref: '', imp: id }); k.ventas++; }
      else if (s.tipo === 'gastos') { const t = Math.round(xnum(g('total'))); if (!n || t <= 0) continue; const cat = String(g('cat')).trim();
        S.gastos.push({ id: uid(), ts: xdate(g('fecha')) || Date.now(), c: n, m: t, cat: CAT_NEG.find(c => norm(c) === norm(cat)) || 'Otro', medio: 'efectivo', imp: id }); k.gastos++; }
      else if (s.tipo === 'prest') {
        /* Préstamo de "gota": interés mensual sobre el saldo; el capital queda hasta que lo devuelvan.
           El capital se lee de la columna, y si viene vacía (formato Control de Cobros) se saca del
           interés o del total, nunca del teléfono. Observaciones = nota, nunca montos (salvo el reparto
           de socios en la hoja de familiares). */
        let pct = xnum(g('interes')); if (pct > 0 && pct <= 1) pct = pct * 100; if (!pct) pct = 10;
        const hi = s.heads, ciIC = hi.findIndex(h => h === 'interes a cobrar'), ciTR = hi.findIndex(h => h === 'total a recuperar');
        let m = Math.round(xnum(g('prestado')));
        if (m <= 0 && ciIC >= 0) m = Math.round(xnum(xcell(r, ciIC)) * 100 / pct);
        if (m <= 0 && ciTR >= 0) m = Math.round(xnum(xcell(r, ciTR)) / (1 + pct / 100));
        if (!/[a-zñ]/i.test(n) || m <= 0) continue;                 // salta filas de resumen/plantilla
        const cuenta = /familiar/i.test(s.n) ? 'fam' : 'mio';       // dos cuentas que NO se suman
        const sp = pSplitCli(n), prop = s.map.propietario >= 0 ? g('propietario') : '', obs = s.map.obs >= 0 ? g('obs') : '';
        const ck = (() => { const cd = norm(g('cada')).replace(/mens\w*/, 'mes'); return Object.keys(CADA_D).find(c => cd && cd.includes(norm(CADA_D[c]))) || 'mes'; })();
        const ts = xdate(g('fecha')) || Date.parse(dkey() + 'T12:00');
        // pagHasta = último aniversario mensual antes de hoy: al importar nadie queda en mora, solo vence el que le toca hoy
        const d0 = new Date(ts), day = d0.getDate(); let ph = '';
        for (let kk = 0; kk < 600; kk++) { const d = new Date(d0); d.setDate(1); d.setMonth(d0.getMonth() + kk); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); const dk = dkey(d.getTime()); if (dk < dkey()) ph = dk; else break; }
        const apo = cuenta === 'fam' ? pParseApo(m, prop, obs) : [{ n: '', m }];   // mío: todo tuyo; familiar: reparto por socios
        const l = { id: uid(), ts, cli: sp.cli, resp: sp.resp, tel: String(g('tel')).replace(/\D/g, ''), neg: '', doc: '', m, pct, modo: 'saldo', n: Math.round(xnum(g('plazo'))) || 1, cada: ck, cuenta, pagHasta: ph, nota: obs && String(obs).trim() ? String(obs).trim().slice(0, 200) : '', apo, pagos: [], vis: [], ord: S.prest.length, imp: id };
        const psg = pSig(l); if (prestSigs.has(psg)) continue; prestSigs.add(psg);
        apo.forEach(a => { if (a.n && !socs().some(z => norm(z.n) === norm(a.n))) socs().push({ id: uid(), n: a.n, tel: '', rep: 100, cada: '', nota: 'Importado', imp: id }); });
        if (xo) l.x = xo; S.prest.push(l); k.prest++; }
      else if (s.tipo === 'deudas') { const pr = Math.round(xnum(g('prestado'))), ap = Math.round(xnum(g('apagar'))), sa = Math.round(xnum(g('saldo'))), t = s.map.saldo >= 0 ? sa : (ap || pr); if (!n || t <= 0 || S.deudas.some(x => norm(x.n) === norm(n))) continue;
        const cd = norm(g('cada')).replace(/mensw*/, 'mes'), ck = Object.entries(CADA_D).find(c => cd && (norm(c[0]) === cd || norm(c[1]).includes(cd) || cd.includes(norm(c[1])))) || Object.entries(CADA_D)[0];
        S.deudas.push({ id: uid(), ts: xdate(g('fecha')) || Date.now(), n, prestado: pr || t, total: t, cuota: Math.round(xnum(g('cuota'))), cada: ck[0], imp: id }); k.deudas++; }
      else if (s.tipo === 'fiados') { if (!n) continue; let c = S.clientes.find(x => norm(x.n) === norm(n)); if (!c) { c = { id: uid(), n, tel: '', movs: [], imp: id }; S.clientes.push(c); k.fiados++; }
        const tel = String(g('tel')).replace(/\D/g, ''); if (tel) c.tel = tel; if (xo) c.x = Object.assign(c.x || {}, xo); const d = Math.round(xnum(g('debe'))) - saldoCli(c); if (d > 0) c.movs.push({ ts: Date.now(), m: d, t: 'fiado', imp: id }); }
    }
    S.ventas.sort((a, b) => a.ts - b.ts); S.gastos.sort((a, b) => a.ts - b.ts);
    /* Acomoda las opciones a lo que trajo el Excel. */
    if (k.carta || k.insumos || act.carta || act.insumos) { S.simple = false; S.modos.venta = true; }
    const t = [k.carta && k.carta + ' productos', act.carta && act.carta + ' precios actualizados', k.insumos && k.insumos + ' insumos', act.insumos && act.insumos + ' insumos actualizados', k.ventas && k.ventas + ' ventas', k.gastos && k.gastos + ' gastos', k.fiados && k.fiados + ' clientes', k.deudas && k.deudas + ' deudas', k.prest && k.prest + ' préstamos'].filter(Boolean).join(', ');
    if (!t) return toast('No encontré filas válidas para importar');
    S.impLast = { id, t: fdate(dkey()) + ' · ' + xl.name + ': ' + t }; xl = null; if (xlInb && NB && NB.inboxDone) NB.inboxDone(xlInb); xlInb = ''; done('Importado: ' + t);
  },
  xlUndo: () => { const id = S.impLast && S.impLast.id; if (!id) return;
    ['productos', 'insumos', 'ventas', 'gastos', 'clientes', 'deudas', 'prest'].forEach(a => S[a] = S[a].filter(x => x.imp !== id)); if (S.psoc) S.psoc = S.psoc.filter(z => z.imp !== id); S.clientes.forEach(c => c.movs = c.movs.filter(m => m.imp !== id));
    S.impLast = null; done('Importación deshecha. Lo que solo se actualizó (precios, cantidades) no cambia.'); }
});
window.financeFile = (name, b64) => { if (!b64) return toast('No se pudo abrir el archivo'); const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); xLoad(name, u.buffer); };
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'xlf' && t.files[0]) { const f = t.files[0]; f.arrayBuffer().then(b => xLoad(f.name, b)); }
  if (t.dataset.ch === 'xlTipo') { const s = xl.sheets[+t.dataset.i]; s.tipo = t.value; s.map = xGuessMap(s.heads, s.tipo); render(); }
  if (t.dataset.ch === 'xlMap') { xl.sheets[+t.dataset.i].map[t.dataset.f] = +t.value; render(); }
  if (t.dataset.ch === 'xlYo') { xl.yo = t.value; }
  if (t.dataset.ch === 'xlSoc' && xl.socs) { xl.socs[+t.dataset.i].final = t.value; }
  if (t.dataset.ch === 'pFResp') { pFResp = t.value; render(); }
});

document.addEventListener('click', e => {
  if (e.target.id === 'sheet') return closeSheet();
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const f = A[el.dataset.a]; if (f && !vGuard(el.dataset)) f(el.dataset);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'pagacon') { const v = num(t.value) - +t.dataset.total; $('#vuelto').innerHTML = t.value ? (v >= 0 ? 'Vuelto: <span class="ok">' + money(v) + '</span>' : '<span class="bad">Faltan ' + money(-v) + '</span>') : '&nbsp;'; }
  if (t.id === 'cc' || t.id === 'cb') { const esp = num(val('cb')) + +$('#cc').dataset.esp, d = num(val('cc')) - esp; $('#cajares').innerHTML = `Debería haber <b>${money(esp)}</b>` + (val('cc') ? d === 0 ? ' · <span class="ok">Cuadra ✓</span>' : d > 0 ? ` · <span class="ok">Sobran ${money(d)}</span>` : ` · <span class="bad">Faltan ${money(-d)}</span>` : ''); }
});
document.addEventListener('input', e => { if (e.target.classList.contains('am')) $('#apt').textContent = money([...document.querySelectorAll('.am')].reduce((s, i) => s + num(i.value), 0)); });
window.financeOcr = t => { if (!t || !t.trim()) return toast('No pude leer nada. Prueba con más luz y más cerca.'); ocrLeido(t); };
document.addEventListener('change', e => { if (e.target.dataset.ch === 'dias') { S.diasAviso = +e.target.value; save(); } if (e.target.dataset.ch === 'mesero') { const p = pedido(cur()); if (p) { p.mes = e.target.value; save(); } } });

/* ---------- SOCIOS de préstamos (aportes, reparto, reporte individual), reportes en PDF y Acerca de ---------- */
P_VIEWS.push('psocs', 'psoc');
let pSocF, sPer = 'mes';
const socs = () => S.psoc || (S.psoc = []);
const socN = id => id ? (byId(socs(), id) || { n: 'Socio borrado' }).n : 'Plata propia';
const S_CADA = { semana: 'cada semana', quincena: 'cada quincena', mes: 'a fin de mes' };
const S_PER = [['semana', '7 días'], ['mes', 'Este mes'], ['todo', 'Todo']];
const sRango = p => p === 'todo' ? [0, Infinity] : pRango(p);
const sPct = s => s.rep == null ? 100 : s.rep;
function sCalc(s, a = 0, b = Infinity) {
  const en = t => t >= a && t < b, r = { ap: 0, ret: 0, pago: 0, pagoP: 0, prestado: 0, calle: 0, intPend: 0, cap: 0, int: 0, intP: 0, n: 0, act: 0 };
  (s.mov || []).forEach(x => { r[x.t] += x.m; if (x.t === 'pago' && en(x.ts)) r.pagoP += x.m; });
  /* Reparto PROPORCIONAL: en cada préstamo familiar, a este socio le toca la parte del interés igual
     a la fracción del capital que puso. (Antes se le adjudicaba el préstamo entero a un solo socio.) */
  S.prest.filter(l => pCtaOf(l) === 'fam' || l.soc === s.id).forEach(l => {
    const ap = apoOf(l), tot = ap.reduce((t, a) => t + a.m, 0) || l.m;
    const mine = ap.filter(a => a.n && norm(a.n) === norm(s.n)).reduce((t, a) => t + a.m, 0) + (l.soc === s.id && !ap.some(a => a.n) ? l.m : 0);
    if (mine <= 0) return; const fr = mine / tot, c = pCalc(l);
    r.n++; r.prestado += Math.round(fr * l.m); r.calle += Math.round(fr * c.capPend); r.intPend += Math.round(fr * c.intPend); if (!c.ok) r.act++;
    (l.pagos || []).forEach(p => { const pi = Math.round(fr * (p.int || 0)); r.cap += Math.round(fr * (p.cap || 0)); r.int += pi; if (en(p.ts)) r.intP += pi; });
  });
  r.capital = (r.ap - r.ret) || (r.calle + r.cap); r.disp = r.capital - r.prestado + r.cap; r.gan = Math.round(r.int * sPct(s) / 100); r.ganP = Math.round(r.intP * sPct(s) / 100); r.debo = r.gan - r.pago; return r;
}
const sRow = (a, b, cl) => `<div class="row" style="margin:.25rem 0"><span class="mut">${a}</span><b class="${cl || ''}">${b}</b></div>`;
function vPSocs() {
  const g = socs().map(s => ({ s, c: sCalc(s) })), t = k => g.reduce((x, y) => x + y.c[k], 0);
  return head('Socios', 'De quién es la plata y cuánto le toca a cada uno', true) + `<main><button class="btn w p" data-a="pSocNew">＋ Nuevo socio</button>
  ${g.length ? `<div class="card hero"><h2>Ganancia por entregar a socios</h2><div class="big">${money(t('debo'))}</div><p class="sm" style="margin:.3rem 0 0">Capital de socios ${money(t('capital'))} · colocado ${money(t('calle'))}</p></div>
  <div class="card">${g.map(x => `<div class="li" data-a="pSocSel" data-id="${x.s.id}"><span style="font-size:1.3rem">🤝</span><div class="g"><b>${esc(x.s.n)}</b><span class="sm mut">Aportó ${money(x.c.capital)} · ${pPl(x.c.act, 'préstamo activo', 'préstamos activos')} · le corresponde ${money(x.c.debo)}</span></div><span>›</span></div>`).join('')}</div>
  <button class="btn w" data-a="pdf" data-k="socs">📄 Reporte de todos los socios en PDF</button>` : '<div class="card"><p>Si otras personas ponen plata para prestar, anótalas aquí. Al hacer un préstamo eliges de quién es la plata, y la app lleva sola cuánto ha ganado cada socio y cuánto falta por entregarle.</p><p class="sm mut">Si toda la plata es tuya, no necesitas llenar nada.</p></div>'}</main>`;
}
function vPSoc(o) {
  const s = byId(socs(), o.id); if (!s) return vPSocs();
  const c = sCalc(s, ...sRango(sPer)), loans = pAll().filter(x => x.l.soc === s.id), M = { ap: ['➕', 'Aporte'], ret: ['↩️', 'Devolución de capital'], pago: ['💵', 'Entrega de ganancia'] };
  return head(s.n, 'Recibe el ' + sPct(s) + '% de los intereses · ' + S_CADA[s.cada || 'mes'], true) + `<main><div class="card hero"><h2>Le corresponde por entregar</h2><div class="big">${money(c.debo)}</div><p class="sm" style="margin:.3rem 0 0">Ha ganado ${money(c.gan)} · ya recibió ${money(c.pago)}</p></div>
  <div class="grid2"><button class="btn" data-a="pSocMov" data-id="${s.id}" data-m="ap">➕ Aporte</button><button class="btn" data-a="pSocMov" data-id="${s.id}" data-m="pago">💵 Entregar ganancia</button></div>
  <div class="grid2"><button class="btn" data-a="pSocWa" data-id="${s.id}">📤 Reporte WhatsApp</button><button class="btn" data-a="pdf" data-k="soc" data-id="${s.id}">📄 Reporte PDF</button></div>
  <div class="tabs">${S_PER.map(t => `<button class="${sPer === t[0] ? 'on' : ''}" data-a="sPer" data-v="${t[0]}">${t[1]}</button>`).join('')}</div>
  <div class="card"><h2>Ganancia del periodo</h2>${sRow('Intereses cobrados con su plata', money(c.intP))}${sRow('Su parte (' + sPct(s) + '%)', money(c.ganP))}${sRow('Entregado en el periodo', money(c.pagoP))}</div>
  <div class="card"><h2>Su plata</h2>${sRow('Aportó', money(c.ap))}${c.ret ? sRow('Se le devolvió', money(c.ret)) : ''}${sRow('Capital', money(c.capital))}${sRow('Capital colocado', money(c.calle))}${sRow('Disponible sin prestar', money(c.disp), c.disp < 0 ? 'bad' : '')}${sRow('Intereses por cobrar', money(c.intPend))}<button class="btn w" data-a="pSocFil" data-id="${s.id}" data-go="1">📊 Ver informes solo de este socio</button></div>
  <div class="card"><h2>Movimientos</h2>${(s.mov || []).length ? s.mov.slice().reverse().slice(0, 40).map(x => `<div class="li"><span>${M[x.t][0]}</span><div class="g"><b>${money(x.m)}</b><span class="sm mut">${M[x.t][1]} · ${fdate(dkey(x.ts))}${x.n ? ' · ' + esc(x.n) : ''}</span></div><button class="btn d" data-a="pSocMovDel" data-id="${s.id}" data-p="${x.id}">✕</button></div>`).join('') : '<p class="mut sm">Aún sin movimientos.</p>'}</div>
  <div class="card"><h2>Préstamos con su plata</h2>${loans.length ? loans.map(x => `<div class="li" data-a="prestSel" data-id="${x.l.id}"><div class="g"><b>${esc(x.l.cli)} · ${money(x.l.m)}</b><span class="sm mut">${pEst(x)}</span></div><span>›</span></div>`).join('') : '<p class="mut sm">Todavía no se ha prestado plata de este socio.</p>'}</div>
  <div class="grid2"><button class="btn" data-a="pSocNew" data-id="${s.id}">✏️ Editar</button><button class="btn" data-a="pSocMov" data-id="${s.id}" data-m="ret">↩️ Devolver capital</button></div><button class="btn w d" data-a="pSocDelAsk" data-id="${s.id}">Borrar socio</button></main>`;
}
VIEWS.psocs = vPSocs; VIEWS.psoc = vPSoc;
function sTxt(s) { const c = sCalc(s, ...sRango(sPer)), per = { semana: 'Últimos 7 días', mes: 'Este mes', todo: 'Desde el inicio' }[sPer];
  return `${S.negocio || 'Préstamos'} · Reporte para ${s.n}\n${fdate(dkey())}\n\nCapital aportado: ${money(c.capital)}\nCapital colocado: ${money(c.calle)} en ${pPl(c.act, 'préstamo activo', 'préstamos activos')}\nDisponible sin prestar: ${money(c.disp)}\n\n${per}\nIntereses cobrados: ${money(c.intP)}\nTu parte (${sPct(s)}%): ${money(c.ganP)}\nEntregado: ${money(c.pagoP)}\n\nGanancia acumulada: ${money(c.gan)}\nYa recibiste: ${money(c.pago)}\nPor entregarte: ${money(c.debo)}`; }

/* Reportes en PDF: se arma una hoja y Android la guarda como PDF o la imprime. */
function rDoc(tit, sub, body) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;max-width:720px;margin:24px auto;padding:0 18px;color:#111;font-size:13px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:18px 0 4px;border-bottom:2px solid #111;padding-bottom:3px}.s{color:#555;margin:2px 0 0}table{width:100%;border-collapse:collapse}td,th{padding:5px 4px;border-bottom:1px solid #ddd;text-align:left}th{font-size:11px;color:#555}td.n,th.n{text-align:right}tr.t td{font-weight:bold;border-top:2px solid #111;border-bottom:0}.f{margin-top:28px;color:#777;font-size:11px;text-align:center}</style></head><body><h1>${esc(S.negocio || 'Finance Mobile')}</h1><p class="s">${tit} · ${sub}</p>${body}<p class="f">Generado con Finance Mobile · DREAMHELL · ${fdate(dkey())}</p></body></html>`;
}
const rKV = a => `<table>${a.filter(Boolean).map(x => `<tr${x[2] ? ' class="t"' : ''}><td>${x[0]}</td><td class="n">${x[1]}</td></tr>`).join('')}</table>`;
const rTab = (h, rows) => rows.length ? `<table><tr>${h.map((x, i) => `<th${i ? ' class="n"' : ''}>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map((x, i) => `<td${i ? ' class="n"' : ''}>${x}</td>`).join('')}</tr>`).join('')}</table>` : '<p class="s">Sin registros.</p>';
const rPer = p => ({ dia: 'Hoy', semana: 'Últimos 7 días', mes: 'Este mes', todo: 'Desde el inicio' }[p]);
function sRep(s, full) { const c = sCalc(s, ...sRango(sPer)), loans = pAll().filter(x => x.l.soc === s.id);
  return `<h2>${esc(s.n)}</h2>` + rKV([['Capital aportado', money(c.capital)], ['Capital colocado', money(c.calle)], ['Disponible sin prestar', money(c.disp)], ['Intereses cobrados · ' + rPer(sPer), money(c.intP)], ['Su parte (' + sPct(s) + '%) · ' + rPer(sPer), money(c.ganP)], ['Ganancia acumulada', money(c.gan)], ['Ya entregado', money(c.pago)], ['Por entregar', money(c.debo), 1]])
    + (full ? '<h2>Préstamos con su plata</h2>' + rTab(['Cliente', 'Prestado', 'Falta', 'Estado'], loans.map(x => [esc(x.l.cli), money(x.l.m), money(x.c.pend), x.c.ok ? 'Pagado' : x.c.atraso > 0 ? x.c.atraso + ' d. de atraso' : 'Al día'])) + '<h2>Aportes y entregas</h2>' + rTab(['Fecha', 'Movimiento', 'Valor'], (s.mov || []).map(x => [fdate(dkey(x.ts)), { ap: 'Aporte', ret: 'Devolución de capital', pago: 'Entrega de ganancia' }[x.t], money(x.m)])) : ''); }
const REP = {
  neg: () => { const c = cuentas(rango(period)), deu = S.deudas.reduce((s, d) => s + Math.max(0, saldoDeuda(d)), 0), fia = S.clientes.reduce((s, x) => s + saldoCli(x), 0), top = Object.entries(c.top || {}).sort((a, b) => b[1] - a[1]).slice(0, 15);
    return ['Informe del negocio', rDoc('Informe del negocio', rPer(period), '<h2>Resultado</h2>' + rKV([['Vendido', money(c.ventas)], c.costo && ['Lo que costó preparar', money(-c.costo)], c.otros && ['Gastos', money(-c.otros)], c.fijos && ['Parte de arriendo y servicios', money(-c.fijos)], c.nomina && ['Parte de empleados', money(-c.nomina)], ['Ganancia real', money(c.real), 1]]) + (top.length ? '<h2>Lo más vendido</h2>' + rTab(['Producto', 'Cantidad'], top.map(t => [esc(t[0]), t[1]])) : '') + '<h2>Cuentas pendientes</h2>' + rKV([['Me deben mis clientes', money(fia)], ['Debo a proveedores y otros', money(deu)]]))]; },
  deu: () => { const deu = S.deudas.map(d => [d, saldoDeuda(d)]).filter(x => x[1] > 0), cli = S.clientes.map(c => [c, saldoCli(c)]).filter(x => x[1] > 0);
    return ['Deudas y cobros', rDoc('Deudas y cobros', fdate(dkey()), '<h2>Lo que debo</h2>' + rTab(['A quién', 'Tipo', 'Falta'], deu.map(x => [esc(x[0].n), D_TIPO[x[0].tipo || 'otro'][1] || '', money(x[1])])) + rKV([['Total que debo', money(deu.reduce((s, x) => s + x[1], 0)), 1]]) + '<h2>Lo que me deben</h2>' + rTab(['Cliente', 'Debe'], cli.map(x => [esc(x[0].n), money(x[1])])) + rKV([['Total que me deben', money(cli.reduce((s, x) => s + x[1], 0)), 1]]))]; },
  prest: () => { const c = pCajaCalc(pRango(pPer)[0], Infinity, pSocF), act = pAll().filter(x => !x.c.ok && (pSocF === undefined || (x.l.soc || '') === pSocF)), quien = pSocF === undefined ? 'Todo' : socN(pSocF);
    return ['Informe de prestamos', rDoc('Informe de préstamos', rPer(pPer) + ' · ' + esc(quien), '<h2>Movimiento</h2>' + rKV([['Recaudado', money(c.cap + c.int)], ['· capital', money(c.cap)], ['· intereses', money(c.int)], ['Prestado (' + c.nPrest + ')', money(c.prestado)], ['Gastos de ruta', money(c.gasto)], ['Ganancia', money(c.gan), 1]]) + '<h2>Cartera activa</h2>' + rTab(['Cliente', 'Prestado', 'Falta', 'Atraso', 'Plata de'], act.map(x => [esc(x.l.cli), money(x.l.m), money(x.c.pend), x.c.atraso ? x.c.atraso + ' d.' : 'Al día', esc(socN(x.l.soc))])) + rKV([['Capital colocado', money(act.reduce((s, x) => s + x.c.capPend, 0))], ['Intereses por cobrar', money(act.reduce((s, x) => s + x.c.intPend, 0))], ['Total por cobrar', money(act.reduce((s, x) => s + x.c.pend, 0)), 1]]))]; },
  soc: d => { const s = byId(socs(), d.id); return ['Reporte ' + s.n, rDoc('Reporte de socio', rPer(sPer), sRep(s, true))]; },
  socs: () => ['Reporte de socios', rDoc('Reporte de socios', rPer(sPer), socs().map(s => sRep(s)).join(''))],
  cli: d => { const c = pClis().find(x => x.k === d.id);
    return ['Estado de cuenta ' + c.n, rDoc('Estado de cuenta', esc(c.n), rKV([c.doc && ['Cédula', esc(c.doc)], c.tel && ['Teléfono', esc(c.tel)], ['Debe hoy en total', money(c.pend), 1]]) + c.loans.map(x => `<h2>Préstamo de ${money(x.l.m)} · ${fdate(dkey(x.l.ts))} · ${x.c.ok ? 'Pagado' : 'falta ' + money(x.c.pend)}</h2>` + rTab(['Fecha', 'Capital', 'Intereses', 'Total'], (x.l.pagos || []).map(p => [fdate(dkey(p.ts)), money(p.cap || 0), money(p.int || 0), money((p.cap || 0) + (p.int || 0))]))).join(''))]; }
};
Object.assign(A, {
  pdfPrest: () => A.pdf({ k: 'prest' }),
  pdf: d => { if (!d.k) d = { k: 'socs' }; if (d.k === 'socs' && !socs().length) return toast('Primero anota un socio'); const r = REP[d.k](d); pPrint(r[1], r[0]); if (NB) toast('Elige «Guardar como PDF»'); },
  pSocSel: d => go('psoc', { id: d.id }),
  sPer: d => { sPer = d.v; render(); },
  pSocFil: d => { pSocF = d.id === 'todo' ? undefined : d.id || ''; if (d.go) go('pinf'); else render(); },
  pSocNew: d => { const s = d && d.id ? byId(socs(), d.id) : null;
    sheet(`<h3>${s ? 'Editar socio' : 'Nuevo socio'}</h3>${fld('Nombre', 'sn', s ? s.n : '')}${fld('Teléfono (WhatsApp)', 'st', s ? s.tel : '', 'inputmode="tel"')}${s ? '' : fld('¿Cuánto aporta para empezar?', 'sa', '', 'inputmode="numeric"')}${fld('% de los intereses que recibe', 'sr', s ? sPct(s) : 100, 'inputmode="decimal"')}<p class="sm mut">Si tú administras y te quedas con una parte, pon menos de 100. Ejemplo: 60 = el socio recibe 60 y tú 40.</p><label for="sc">Se le entrega la ganancia</label><select id="sc">${Object.entries(S_CADA).map(x => `<option value="${x[0]}"${(s ? s.cada : 'mes') === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>${fld('Nota (opcional)', 'so', s ? s.nota : '')}<button class="btn w p" data-a="pSocOk" data-id="${s ? s.id : ''}">Guardar</button>`); },
  pSocOk: d => { const n = val('sn'); if (!n) return toast('Escribe el nombre del socio'); const rep = Math.min(100, Math.max(0, parseFloat(val('sr').replace(',', '.')))), f = { n, tel: val('st'), rep: isNaN(rep) ? 100 : rep, cada: val('sc'), nota: val('so') };
    if (d.id) Object.assign(byId(socs(), d.id), f); else { const s = Object.assign({ id: uid(), mov: [] }, f), a = num(val('sa')); if (a) s.mov.push({ id: uid(), ts: Date.now(), t: 'ap', m: a, n: 'Aporte inicial' }); socs().push(s); V.stack.push({ v: 'psoc', id: s.id }); }
    done('Socio guardado'); },
  pSocMov: d => { const s = byId(socs(), d.id), c = sCalc(s), T = { ap: ['Aporte de ' + s.n, 'Plata nueva que pone para prestar'], ret: ['Devolver capital a ' + s.n, 'Disponible sin prestar: ' + money(c.disp)], pago: ['Entregar ganancia a ' + s.n, 'Le corresponde: ' + money(c.debo)] }[d.m];
    sheet(`<h3>${esc(T[0])}</h3><p class="sm mut">${T[1]}</p>${fld('¿Cuánto?', 'sm', d.m === 'pago' && c.debo > 0 ? c.debo : '', 'inputmode="numeric"')}${fld('Fecha', 'sf', dkey(), 'type="date"')}${fld('Nota (opcional)', 'sx', '')}<button class="btn w p" data-a="pSocMovOk" data-id="${s.id}" data-m="${d.m}">Guardar</button>`); },
  pSocMovOk: d => { const m = num(val('sm')); if (!m) return toast('Escribe el valor'); const s = byId(socs(), d.id); s.mov = s.mov || []; s.mov.push({ id: uid(), ts: Date.parse((val('sf') || dkey()) + 'T12:00'), t: d.m, m, n: val('sx') }); s.mov.sort((a, b) => a.ts - b.ts); done('Guardado'); },
  pSocMovDel: d => { const s = byId(socs(), d.id); s.mov = s.mov.filter(x => x.id !== d.p); done('Borrado'); },
  pSocDelAsk: d => sheet(`<h3>¿Borrar este socio?</h3><p>Sus préstamos no se borran: quedan como plata propia. Sus aportes y entregas sí se borran.</p><button class="btn w d" data-a="pSocDel" data-id="${d.id}">Sí, borrar</button><button class="btn w" data-a="closeSheet">No</button>`),
  pSocDel: d => { S.psoc = socs().filter(s => s.id !== d.id); S.prest.forEach(l => { if (l.soc === d.id) l.soc = ''; }); if (pSocF === d.id) pSocF = undefined; V.stack = V.stack.filter(x => !(x.v === 'psoc' && x.id === d.id)); closeSheet(); done('Socio borrado'); },
  pSocWa: d => { const s = byId(socs(), d.id), t = sTxt(s), tel = (s.tel || '').replace(/\D/g, ''); if (!NB) return toast(t); tel.length >= 10 ? NB.open('https://wa.me/' + (tel.length === 10 ? '57' : '') + tel + '?text=' + encodeURIComponent(t)) : NB.share(t); },
  acercaWa: () => ownerSend('Hola, uso Finance Mobile y quiero saber más de lo que ofrece DREAMHELL.')
});

function vAcerca() {
  const p = (e, n, t) => `<div class="li"><span style="font-size:1.4rem">${e}</span><div class="g"><b>${n}</b><span class="sm mut">${t}</span></div></div>`;
  return head('Acerca de', 'Finance Mobile · DREAMHELL', true) + `<main>
  <div class="card"><h2>Por qué creamos Finance</h2><p>Quien trabaja con ganas merece cerrar el día sabiendo cuánto ganó de verdad. Finance pone tus cuentas en orden en segundos: tú te dedicas a vender, atender y crecer, y la app hace las sumas.</p><p class="sm mut">Funciona sin internet y tus datos se quedan en tu teléfono. Son tuyos.</p></div>
  <div class="card hero"><h2>El siguiente paso: Finance para Windows</h2><p style="margin:.2rem 0 .6rem">Todo lo que ya haces aquí, en la pantalla grande de tu computador: más espacio, más informes y tu negocio completo a la vista. Lo dejamos instalado y listo para usar.</p><button class="btn w p" data-a="acercaWa">📲 Quiero conocerlo</button></div>
  <div class="card"><h2>Más de DREAMHELL</h2>${p('🛡️', 'LEVIATHAN', 'Protección para tu celular: enlaces falsos, VPN y navegación segura con un toque.')}${p('🌱', 'Amire', 'Tu espacio de bienestar emocional, privado y sin internet.')}${p('🧠', 'MindCore', 'La herramienta de trabajo para profesionales de la psicología.')}${p('🔐', 'Ciberseguridad', 'Revisamos tu red, tu Wi‑Fi y tus cámaras y te entregamos un informe claro con las mejoras.')}${p('💻', 'Computadores al día', 'Optimización, mantenimiento y puesta a punto de tus equipos.')}${p('🧩', 'Software a tu medida', 'Si tu negocio necesita algo propio, lo construimos contigo.')}<button class="btn w" data-a="acercaWa">📲 Escríbenos por WhatsApp</button><p class="center sm mut">WhatsApp: <b>${OWNER_USER}</b></p></div>
  <p class="center sm mut">Finance Mobile 1.1 · DREAMHELL<br>Desarrollador: Abraham Nader</p></main>`;
}
VIEWS.acerca = vAcerca;

/* ---------- NEGOCIO: centro propio, como Préstamos (portada → grupo → pantalla) ---------- */
function vNegHub() {
  const c = cuentas(rango('dia')), m = cuentas(rango('mes')), ab = S.mesas.filter(x => x.items.length).length, fia = S.clientes.reduce((s, x) => s + saldoCli(x), 0), deu = S.deudas.reduce((s, d) => s + Math.max(0, saldoDeuda(d)), 0);
  const g = cats().filter(x => x.it && x.k !== 'ajustes'), q = [];
  if (S.modos.venta) q.push(['tab', 'vender', '💵 Vender']);
  if (S.modos.mesas || S.modos.dom) q.push(['tab', 'mesas', S.modos.mesas ? '🍽️ Mesas' + (ab ? ' (' + ab + ')' : '') : '🛵 Pedidos']);
  if (S.modos.mesas || S.modos.dom) q.push(['go', 'cocina', '🍳 Cocina']);
  if (S.modos.dom) q.push(['go', 'domis', '🛵 Domiciliarios']);
  q.push(['gastoNew', '', '✍️ Anotar gasto'], ['go', 'cierre', '🔐 Cerrar caja']);
  return head(S.negocio || 'Mi negocio', 'Todo tu negocio en un solo lugar') + `<main><div class="card hero"><h2>Ganancia real de hoy</h2><div class="big ${c.real < 0 ? 'bad' : 'ok'}">${money(c.real)}</div><p class="sm" style="margin:.3rem 0 0">Vendido ${money(c.ventas)} en ${c.n} venta${c.n === 1 ? '' : 's'} · este mes ${money(m.real)}</p></div>
  <div class="grid2"><div class="card stat" data-a="go" data-v="deucob"><span class="mut sm">Me deben</span><b>${money(fia)}</b><span class="sm mut">clientes</span></div><div class="card stat" data-a="go" data-v="deucob"><span class="mut sm">Debo</span><b>${money(deu)}</b><span class="sm mut">proveedores y otros</span></div></div>
  <div class="grid2">${q.map(x => `<button class="btn" data-a="${x[0]}" data-v="${x[1]}">${x[2]}</button>`).join('')}</div>
  ${S.productos.length ? '' : '<div class="warn">Completa los datos una sola vez y las cuentas salen solas.<button class="btn w p" data-a="go" data-v="negchk">Ver qué me falta</button></div>'}
  <div class="grid">${g.map(x => pTile([x.e, x.n, x.s, 'go', 'cat', x.k])).join('')}${pTile(['📊', 'Informes', 'Ganancia, ventas y PDF', 'go', 'informes'])}${pTile(['🧼', 'Cocina segura', 'Higiene e INVIMA', 'go', 'guia'])}</div></main>`;
}
VIEWS.negchk = vNegocio; VIEWS.negocio = vNegHub;

/* ---------- RESTAURANTE A FONDO: cocina, domiciliarios, mesas (zonas, mover, cuenta aparte), adiciones ---------- */
const tPrep = () => S.neg.tPrep || 15;
const minDe = t => Math.max(0, Math.round((Date.now() - t) / 60000));
const itemsTxt = p => p.items.filter(i => i.n !== 'Domicilio').map(i => `${i.c} x ${i.n}${i.nota ? ' (' + i.nota + ')' : ''}`).join('\n');
const adics = () => S.adic || (S.adic = []);
const notasR = () => S.notasR || (S.notasR = ['Sin cebolla', 'Sin salsas', 'Sin picante', 'Bien asado', 'Para llevar']);

/* Cocina: lo pendiente en orden de llegada, letra grande, con minutos de espera. */
function vCocina() {
  const q = cola().filter(p => !p.listo && p.items.some(i => i.n !== 'Domicilio'));
  const prodD = (() => {
    const dow = new Date().getDay(), hoy = dkey(), byDate = {};
    S.ventas.forEach(v => { if (!v.items) return; const dk = dkey(v.ts); if (dk === hoy) return; if (new Date(dk + 'T12:00').getDay() !== dow) return; const o = byDate[dk] = byDate[dk] || {}; v.items.forEach(i => { if (i.pid != null) o[i.pid] = (o[i.pid] || 0) + (+i.c || 0); }); });
    const dates = Object.keys(byDate); if (!dates.length) return '';
    const sum = {}; dates.forEach(dk => { const o = byDate[dk]; for (const pid in o) sum[pid] = (sum[pid] || 0) + o[pid]; });
    const rows = Object.keys(sum).map(pid => ({ pid, avg: sum[pid] / dates.length })).filter(x => x.avg >= 1).sort((a, b) => b.avg - a.avg).slice(0, 8).map(x => { const p = byId(S.productos, x.pid); return p ? { n: p.n, q: Math.round(x.avg) } : null; }).filter(Boolean);
    if (!rows.length) return '';
    const dnom = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][dow];
    return `<div class="card"><h2>Para preparar hoy</h2><p class="sm mut" style="margin:0 0 .4rem">Según lo que sueles vender los ${dnom} (promedio de ${pPl(dates.length, 'día')}).</p>${rows.map(r => `<div class="row sm"><div class="g">${esc(r.n)}</div><b>≈ ${fmt.format(r.q)}</b></div>`).join('')}</div>`;
  })();
  return head('Cocina', q.length ? pPl(q.length, 'pedido') + ' por preparar' : 'Nada pendiente', true) + `<main>${q.length ? q.map(p => { const m = minDe(p.t0 || p.ts || Date.now()), e = byId(S.empleados, p.mes);
    return `<div class="card"><div class="row"><b style="font-size:1.25rem">${p.turno ? '#' + p.turno + ' · ' : ''}${esc(p.dom ? p.cli : p.n)}${p.dom ? (p.tipo === 'rec' ? ' 🏃' : ' 🛵') : ''}</b><b class="${m >= tPrep() ? 'bad' : 'mut'}">${m} min</b></div>${e ? `<span class="sm mut">${esc(e.n)}</span>` : ''}
    ${p.items.filter(i => i.n !== 'Domicilio').map(i => `<div style="font-size:1.15rem;margin:.35rem 0"><b>${i.c} ×</b> ${esc(i.n)}${i.nota ? `<div class="sm bad" style="margin-left:1.6rem">${esc(i.nota)}</div>` : ''}</div>`).join('')}
    <div class="grid2"><button class="btn p" data-a="listo" data-id="${p.id}">✓ Listo</button><button class="btn" data-a="comandaPrint" data-id="${p.id}">🖨️ Comanda</button></div></div>`; }).join('') : '<div class="card"><p class="mut">Cuando tomes un pedido aparece aquí, en orden de llegada.</p></div>'}
  ${prodD}
  <div class="card"><label for="tprep">Avisar en rojo cuando un pedido lleve más de</label><select id="tprep" data-ch="tprep">${[10, 15, 20, 30, 45].map(n => `<option value="${n}"${tPrep() === n ? ' selected' : ''}>${n} minutos</option>`).join('')}</select></div></main>`;
}

/* Domiciliarios: quién lleva qué, cuánta plata trae cada uno y cuánto le corresponde. */
const domDesde = e => Math.max(new Date().setHours(0, 0, 0, 0), ...(S.domLiq || []).filter(x => x.eid === e.id).map(x => x.ts));
function domCalc(e) {
  const v = S.ventas.filter(x => x.dom && x.mes === e.id && x.ts > domDesde(e)), r = { n: v.length, ef: 0, tr: 0, env: 0, prop: 0 };
  v.forEach(x => { const tot = x.total + (x.prop || 0); if (x.pago === 'efectivo') r.ef += tot; else if (x.pago === 'transfer') r.tr += tot; r.prop += x.prop || 0; r.env += (x.items || []).filter(i => i.n === 'Domicilio').reduce((s, i) => s + i.p * i.c, 0); });
  const modo = S.neg.domPago || 'envio'; r.suyo = modo === 'envio' ? r.env : modo === 'fijo' ? r.n * (S.neg.domFijo || 0) : 0; r.debe = r.ef - r.suyo; r.ruta = S.doms.filter(d => d.mes === e.id && d.tipo !== 'rec'); return r;
}
function vDomis() {
  const sin = S.doms.filter(d => d.tipo !== 'rec' && !d.mes), g = S.empleados.map(e => ({ e, c: domCalc(e) })).filter(x => x.c.n || x.c.ruta.length), modo = S.neg.domPago || 'envio';
  const ped = d => `<div class="li" data-a="go" data-v="vender" data-dom="${d.id}"><span style="font-size:1.3rem">${d.estado === 'camino' ? '🛵' : d.listo ? '✅' : '🍳'}</span><div class="g"><b>${d.turno ? '#' + d.turno + ' · ' : ''}${esc(d.cli)}</b><span class="sm mut">${esc(d.dir)} · ${money(total(d.items))}${d.estado === 'camino' && d.tSale ? ' · salió hace ' + minDe(d.tSale) + ' min' : ''}</span></div><span>›</span></div>`;
  return head('Domiciliarios', 'Quién lleva qué y cuánta plata trae', true) + `<main>
  ${S.empleados.length ? '' : '<div class="warn">Anota a tus domiciliarios como empleados para asignarles pedidos y hacerles cuentas.<button class="btn w p" data-a="emp">＋ Añadir domiciliario</button></div>'}
  ${sin.length ? `<div class="card"><h2>Sin asignar (${sin.length})</h2>${sin.map(d => `<div class="li"><div class="g" data-a="go" data-v="vender" data-dom="${d.id}"><b>${esc(d.cli)}</b><span class="sm mut">${esc(d.dir)} · ${d.listo ? 'listo' : 'en preparación'}</span></div>${S.empleados.length ? `<button class="btn s p" data-a="domAsig" data-id="${d.id}">Asignar</button>` : ''}</div>`).join('')}</div>` : ''}
  ${g.map(x => `<div class="card"><h2>🛵 ${esc(x.e.n)}</h2>${x.c.ruta.length ? x.c.ruta.map(ped).join('') : '<p class="sm mut">Sin pedidos en la calle.</p>'}
    ${x.c.n ? `${sRow('Entregas desde la última cuenta', x.c.n)}${sRow('Cobró en efectivo', money(x.c.ef))}${x.c.tr ? sRow('Pagaron por transferencia', money(x.c.tr)) : ''}${modo === 'nada' ? '' : sRow('Lo suyo por domicilios', money(x.c.suyo))}${sRow(x.c.debe >= 0 ? 'Debe entregar' : 'Hay que pagarle', money(Math.abs(x.c.debe)), x.c.debe >= 0 ? '' : 'bad')}<div class="grid2"><button class="btn p" data-a="domLiqAsk" data-id="${x.e.id}">✓ Hacer cuentas</button><button class="btn" data-a="domRuta" data-id="${x.e.id}">📤 Enviarle su ruta</button></div>` : x.c.ruta.length ? `<button class="btn w" data-a="domRuta" data-id="${x.e.id}">📤 Enviarle su ruta</button>` : ''}</div>`).join('')}
  ${!g.length && !sin.length ? '<div class="card"><p class="mut">Hoy no hay domicilios todavía.</p></div>' : ''}
  <button class="btn w p" data-a="domNew">＋ Nuevo pedido a domicilio</button>
  <div class="card"><h2>¿Cómo le pagas al domiciliario?</h2><select id="dpm" data-ch="dompago"><option value="envio"${modo === 'envio' ? ' selected' : ''}>Se queda con el valor del domicilio</option><option value="fijo"${modo === 'fijo' ? ' selected' : ''}>Un valor fijo por cada entrega</option><option value="nada"${modo === 'nada' ? ' selected' : ''}>Tiene sueldo; entrega todo</option></select>${modo === 'fijo' ? `${fld('Valor por entrega', 'dfj', S.neg.domFijo || '', 'inputmode="numeric"')}<button class="btn w" data-a="domFijoOk">Guardar valor</button>` : ''}</div></main>`;
}

/* Adiciones con precio y notas rápidas para la cocina. */
function vAdic() {
  return head('Adiciones y notas', 'Lo que el cliente pide de más o de menos', true) + `<main><div class="card"><h2>Adiciones con precio</h2>${adics().length ? adics().map(a => `<div class="li"><div class="g"><b>${esc(a.n)}</b><span class="sm mut">+ ${money(a.p)}</span></div><button class="btn d" data-a="adicDel" data-id="${a.id}">✕</button></div>`).join('') : '<p class="sm mut">Ejemplo: queso extra, tocineta, porción de papas.</p>'}${fld('Nombre', 'an', '', 'placeholder="Ej. Queso extra"')}${fld('Precio', 'ap', '', 'inputmode="numeric"')}<button class="btn w p" data-a="adicOk">＋ Añadir adición</button></div>
  <div class="card"><h2>Notas rápidas para la cocina</h2><div style="display:flex;flex-wrap:wrap;gap:.4rem">${notasR().map((n, k) => `<button class="btn s" data-a="notaRDel" data-k="${k}">${esc(n)} ✕</button>`).join('')}</div>${fld('Nueva nota', 'nrn', '', 'placeholder="Ej. Sin tomate"')}<button class="btn w" data-a="notaROk">＋ Añadir nota</button><p class="sm mut">Al tomar el pedido, toca el producto y elige la adición o la nota.</p></div></main>`;
}
VIEWS.cartacats = vCartaCats; VIEWS.cocina = vCocina; VIEWS.domis = vDomis; VIEWS.adic = vAdic;

function comandaDoc(p) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;max-width:300px;margin:8px auto;color:#000}h1{font-size:22px;margin:0}p{margin:2px 0}.i{font-size:19px;margin:8px 0;border-top:1px dashed #000;padding-top:6px}.n{font-size:15px;font-weight:bold}</style></head><body><h1>${p.turno ? '#' + p.turno + ' · ' : ''}${esc(p.dom ? p.cli : p.n)}</h1><p>${new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}${p.dom ? (p.tipo === 'rec' ? ' · Lo recoge' : ' · Domicilio') : ''}</p>${p.items.filter(i => i.n !== 'Domicilio').map(i => `<div class="i"><b>${i.c} ×</b> ${esc(i.n)}${i.nota ? `<div class="n">→ ${esc(i.nota)}</div>` : ''}</div>`).join('')}</body></html>`;
}
Object.assign(A, {
  comandaPrint: d => { const p = byId(S.mesas, d.id) || byId(S.doms, d.id); if (p) tirSend(tirComanda(p), () => pPrint(comandaDoc(p), 'Comanda')); },
  domAsig: d => sheet(`<h3>¿Quién lo lleva?</h3>${S.empleados.map(e => `<button class="btn w" data-a="domAsigOk" data-id="${d.id}" data-e="${e.id}">🛵 ${esc(e.n)} · ${pPl(S.doms.filter(x => x.mes === e.id).length, 'pedido')} en la calle</button>`).join('')}`),
  domAsigOk: d => { const p = byId(S.doms, d.id); if (p) p.mes = d.e; done('Asignado'); },
  domRuta: d => { const e = byId(S.empleados, d.id), r = S.doms.filter(x => x.mes === e.id && x.tipo !== 'rec'); if (!r.length) return toast('No tiene pedidos en la calle');
    const t = `Ruta de ${e.n} · ${S.negocio || ''}\n\n` + r.map((x, k) => `${k + 1}. ${x.cli}${x.tel ? ' · ' + x.tel : ''}\n📍 ${x.dir}\n${itemsTxt(x)}\nCobrar: ${money(total(x.items))}`).join('\n\n'); NB ? NB.share(t) : toast(t); },
  domLiqAsk: d => { const e = byId(S.empleados, d.id), c = domCalc(e); sheet(`<h3>Cuentas con ${esc(e.n)}</h3>${sRow('Entregas', c.n)}${sRow('Cobró en efectivo', money(c.ef))}${sRow('Lo suyo', money(c.suyo))}${sRow(c.debe >= 0 ? 'Te entrega' : 'Le pagas', money(Math.abs(c.debe)))}<p class="sm mut">Al confirmar, lo suyo queda como gasto del negocio y las cuentas vuelven a cero.</p><button class="btn w p" data-a="domLiqOk" data-id="${e.id}">Listo, cuentas hechas</button>`); },
  domLiqOk: d => { const e = byId(S.empleados, d.id), c = domCalc(e); S.domLiq = S.domLiq || []; S.domLiq.push({ eid: e.id, ts: Date.now(), n: c.n, ef: c.ef, suyo: c.suyo }); if (c.suyo > 0) S.gastos.push({ id: uid(), ts: Date.now(), c: 'Domicilios de ' + e.n, m: c.suyo, cat: 'Domicilios', medio: 'efectivo' }); closeSheet(); done('Cuentas hechas con ' + e.n); },
  domFijoOk: () => { S.neg.domFijo = num(val('dfj')); done('Guardado'); },
  adicOk: () => { const n = val('an'), p = num(val('ap')); if (!n || !p) return toast('Pon el nombre y el precio'); adics().push({ id: uid(), n, p }); done('Adición guardada'); },
  adicDel: d => { S.adic = adics().filter(a => a.id !== d.id); done(); },
  notaROk: () => { const n = val('nrn'); if (!n) return; notasR().push(n); done(); },
  notaRDel: d => { notasR().splice(+d.k, 1); done(); },
  /* Toca un producto del pedido: nota, notas rápidas y adiciones con precio. */
  nota: d => { const i = orden()[+d.k];
    sheet(`<h3>${esc(i.n)}</h3>${fld('Nota para la cocina', 'nt', i.nota, 'placeholder="Ej. sin cebolla"')}<div style="display:flex;flex-wrap:wrap;gap:.4rem;margin:.4rem 0">${notasR().map(n => `<button class="btn s" data-a="notaAdd" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div><button class="btn w p" data-a="notaOk" data-k="${d.k}">Guardar nota</button>${adics().length ? `<h3 style="margin-top:1rem">Adiciones</h3>${adics().map(a => `<button class="btn w" data-a="adicAdd" data-k="${d.k}" data-id="${a.id}">＋ ${esc(a.n)} · ${money(a.p)}</button>`).join('')}` : '<button class="btn w" data-a="go" data-v="adic">Crear adiciones con precio</button>'}`); },
  notaAdd: d => { const e = document.getElementById('nt'), a = e.value.split(',').map(x => x.trim()).filter(Boolean); if (!a.includes(d.n)) a.push(d.n); e.value = a.join(', '); },
  adicAdd: d => { const o = orden(), a = byId(adics(), d.id); let i = o[+d.k]; if (!i || !a) return; const nt = val('nt');
    if (i.c > 1) { i.c--; i = Object.assign({}, i, { c: 1 }); o.splice(+d.k + 1, 0, i); }
    i.p += a.p; i.nota = [nt || i.nota, '+ ' + a.n].filter(Boolean).join(', '); marcar(); closeSheet(); done('Añadido: ' + a.n); },
  /* Mesas: editar, zona, varias de una vez, mover o unir, cuenta aparte, repartir. */
  mesaEdit: d => { const m = byId(S.mesas, d.id); sheet(`<h3>${esc(m.n)}</h3>${fld('Nombre', 'mn', m.n)}${fld('Zona (opcional)', 'mz', m.zona || '', 'placeholder="Ej. Terraza" list="mzl"')}<datalist id="mzl">${[...new Set(S.mesas.map(x => x.zona).filter(Boolean))].map(z => `<option value="${esc(z)}">`).join('')}</datalist><button class="btn w p" data-a="mesaEditOk" data-id="${m.id}">Guardar</button>`); },
  mesaEditOk: d => { const m = byId(S.mesas, d.id); m.n = val('mn') || m.n; m.zona = val('mz'); done('Guardado'); },
  mesaVarias: () => sheet(`<h3>Añadir varias mesas</h3>${fld('¿Cuántas?', 'mvn', '', 'inputmode="numeric"')}${fld('Zona (opcional)', 'mvz', '', 'placeholder="Ej. Segundo piso"')}<button class="btn w p" data-a="mesaVariasOk">Añadir</button>`),
  mesaVariasOk: () => { const n = Math.min(60, num(val('mvn'))); if (!n) return toast('Escribe cuántas'); let k = S.mesas.filter(m => m.n.startsWith('Mesa')).length; for (let i = 0; i < n; i++) S.mesas.push({ id: uid(), n: 'Mesa ' + (++k), zona: val('mvz'), items: [] }); done(pPl(n, 'mesa añadida', 'mesas añadidas')); },
  mesaMas: () => { const m = pedido(cur()); if (!m) return; const t = total(m.items);
    sheet(`<h3>${esc(m.n)} · ${money(t)}</h3><div class="grid2"><button class="btn" data-a="comanda">📤 Enviar comanda</button><button class="btn" data-a="comandaPrint" data-id="${m.id}">🖨️ Imprimir comanda</button></div>${m.dom ? '' : `<button class="btn w" data-a="mesaMover">↔️ Pasar a otra mesa o unir</button><button class="btn w" data-a="cuentaParte">✂️ Cobrar una parte (cuenta aparte)</button>`}<h3 style="margin-top:1rem">Repartir entre varios</h3><div class="grid">${[2, 3, 4, 5, 6, 8].map(n => `<div class="card stat"><span class="mut sm">Entre ${n}</span><b>${money(Math.ceil(t / n / 100) * 100)}</b><span class="sm mut">cada uno</span></div>`).join('')}</div>`); },
  mesaMover: () => { const m = pedido(cur()); sheet(`<h3>¿A cuál mesa?</h3><p class="sm mut">Si la mesa ya tiene pedido, se unen las dos cuentas.</p><div class="grid grid3">${S.mesas.filter(x => x.id !== m.id).map(x => `<button class="tile${x.items.length ? ' on' : ''}" data-a="mesaMoverOk" data-id="${x.id}">${esc(x.n)}<small>${x.items.length ? money(total(x.items)) : 'Libre'}</small></button>`).join('')}</div>`); },
  mesaMoverOk: d => { const m = pedido(cur()), x = byId(S.mesas, d.id); if (!m || !x) return; const une = x.items.length > 0; x.items.push(...m.items);
    if (!une) { x.turno = m.turno; x.t0 = m.t0; x.mes = m.mes; x.listo = m.listo; } else x.listo = false;
    if (m.tmp) S.mesas = S.mesas.filter(y => y.id !== m.id); else { m.items = []; m.mes = ''; m.turno = 0; m.listo = false; }
    V.stack.pop(); V.stack.push({ v: 'vender', mesa: x.id }); closeSheet(); done(une ? 'Cuentas unidas en ' + x.n : 'Pedido pasado a ' + x.n); },
  cuentaParte: () => { const m = pedido(cur()); sheet(`<h3>¿Qué va en la cuenta aparte?</h3>${m.items.map((i, k) => `<div class="row" style="margin:.35rem 0"><div class="g">${esc(i.n)} <span class="mut sm">(${i.c} · ${money(i.p)} c/u)</span></div><input style="width:5rem" id="cp_${k}" inputmode="numeric" placeholder="0"></div>`).join('')}<p class="sm mut">Escribe cuántos de cada uno paga esta persona.</p><button class="btn w p" data-a="cuentaParteOk">Separar y cobrar</button>`); },
  cuentaParteOk: () => { const m = pedido(cur()), sel = []; m.items.forEach((i, k) => { const q = Math.min(i.c, num(val('cp_' + k))); if (q > 0) sel.push([i, q]); }); if (!sel.length) return toast('Escribe al menos una cantidad');
    const t = { id: uid(), n: 'Cuenta aparte · ' + m.n, tmp: true, zona: m.zona || '', mes: m.mes || '', turno: m.turno, t0: m.t0, listo: m.listo, items: sel.map(x => Object.assign({}, x[0], { c: x[1] })) };
    sel.forEach(x => { x[0].c -= x[1]; }); m.items = m.items.filter(i => i.c > 0); S.mesas.push(t); V.stack.push({ v: 'vender', mesa: t.id }); closeSheet(); done('Cuenta separada: cóbrala aquí'); }
});
document.addEventListener('change', e => { const k = e.target.dataset.ch; if (k === 'tprep') { S.neg.tPrep = +e.target.value; save(); render(); } if (k === 'dompago') { S.neg.domPago = e.target.value; save(); render(); } });
/* La cocina y los domicilios se refrescan solos para que los minutos estén al día. */
setInterval(() => { if (['cocina', 'domis'].includes(cur().v) && $('#sheet').hidden && !locked && document.activeElement.tagName !== 'INPUT') render(); }, 30000);

function mesasGrid() {
  const zs = [...new Set(S.mesas.map(m => m.zona || ''))], t = m => { const e = byId(S.empleados, m.mes); return `<button class="tile${m.items.length ? ' on' : ''}" data-a="go" data-v="vender" data-mesa="${m.id}"><span class="e">${m.items.length && m.listo ? '✅' : m.tmp ? '✂️' : '🍽️'}</span>${esc(m.n)}<small>${m.items.length ? money(total(m.items)) + (m.t0 ? ' · ' + minDe(m.t0) + ' min' : '') + (e ? ' · ' + esc(e.n) : '') : 'Libre'}</small></button>`; };
  if (!zs.length) return '<h2 class="sec">Mesas</h2>';
  return zs.map(z => `<h2 class="sec">${esc(z || (zs.length > 1 ? 'Otras mesas' : 'Mesas'))} · ${S.mesas.filter(m => (m.zona || '') === z && m.items.length).length} ocupadas</h2><div class="grid grid3">${S.mesas.filter(m => (m.zona || '') === z).map(t).join('')}</div>`).join('');
}

/* ---------- IMPRESORA DE TIRILLA (térmica 58/80 mm por Bluetooth) ---------- */
const tCols = () => (S.imp && S.imp.w) || 32;
const tClean = x => String(x == null ? '' : x).replace(/[–—]/g, '-').replace(/[“”«»]/g, '"').replace(/[^\x20-\x7E\u00A1-\u00FF]/g, '').replace(/ +/g, ' ').trim();
const t2 = (a, b) => { const w = tCols(); a = tClean(a); b = tClean(b); const sp = w - a.length - b.length; return sp >= 1 ? a + ' '.repeat(sp) + b : a.slice(0, Math.max(1, w - b.length - 1)) + ' ' + b; };
const tWrap = (x, pre = '') => { const w = tCols(), out = []; let l = ''; tClean(x).split(' ').forEach(p => { if ((l + ' ' + p).trim().length > w) { out.push(pre + l); l = p; } else l = (l + ' ' + p).trim(); }); if (l) out.push(pre + l); return out; };
function tirRecibo(v) {
  const d = S.doc, f = new Date(v.ts), L = ['!B!' + tClean(S.negocio || 'Mi negocio')];
  [d.nit && 'NIT/CC ' + d.nit, d.dir, d.tel && 'Tel. ' + d.tel, d.extra].filter(Boolean).forEach(x => tWrap(x).forEach(y => L.push('!C!' + y)));
  L.push('!L!', '!C!' + tClean((v.pre ? 'CUENTA' : d.titulo || 'Recibo') + (v.num ? ' No. ' + v.num : '')), '!C!' + fdate(dkey(v.ts)) + ' ' + f.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }));
  if (v.mesa) L.push(t2('Mesa/pedido:', v.mesa)); if (v.mesN) L.push(t2('Atendió:', v.mesN)); if (v.cliN) L.push(t2('Cliente:', v.cliN)); if (v.dir) tWrap('Dir: ' + v.dir).forEach(y => L.push(y));
  L.push('!L!'); v.items.forEach(i => { L.push(t2(i.c + ' x ' + i.n, money(i.p * i.c))); if (i.nota) tWrap(i.nota, '   ').forEach(y => L.push(y)); });
  L.push('!L!'); if (v.desc) L.push(t2('Descuento', '-' + money(v.desc))); if (v.prop) L.push(t2('Propina voluntaria', money(v.prop)));
  L.push('!N!' + t2('TOTAL', money(v.total + (v.prop || 0))));
  const pago = { efectivo: 'Efectivo', transfer: 'Transferencia', fiado: 'Fiado (pendiente de pago)' }[v.pago]; if (pago) L.push(t2('Pago:', pago));
  L.push('!L!'); if (d.pie) tWrap(d.pie).forEach(y => L.push('!C!' + y)); if (v.pre) L.push('!C!Cuenta para revisar: aun no pagada'); return L;
}
function tirComanda(p) {
  const L = ['!B!' + tClean((p.turno ? '#' + p.turno + ' ' : '') + (p.dom ? p.cli : p.n)), '!C!' + new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) + (p.dom ? (p.tipo === 'rec' ? ' - Lo recoge' : ' - Domicilio') : ''), '!L!'];
  p.items.filter(i => i.n !== 'Domicilio').forEach(i => { L.push('!N!' + tClean(i.c + ' x ' + i.n)); if (i.nota) tWrap('-> ' + i.nota, '  ').forEach(y => L.push(y)); });
  if (p.dom && p.tipo !== 'rec') { L.push('!L!'); tWrap(p.dir).forEach(y => L.push(y)); if (p.tel) L.push('Tel. ' + tClean(p.tel)); L.push('!N!' + t2('Cobrar', money(total(p.items)))); } return L;
}
/* Documentos de préstamos (recibo, paz y salvo): se pasan de la hoja a la tirilla. */
function tirFromHtml(h) {
  const b = new DOMParser().parseFromString(h, 'text/html').body, L = [];
  [...b.children].forEach(e => { const t = e.textContent; if (e.tagName === 'H1') L.push('!B!' + tClean(t)); else if (e.tagName === 'H2') L.push('!C!' + tClean(t), '!L!');
    else if (e.tagName === 'TABLE') { [...e.querySelectorAll('tr')].forEach(r => { const c = r.children; L.push(c.length > 1 ? t2(c[0].textContent, c[c.length - 1].textContent) : tClean(r.textContent)); }); L.push('!L!'); }
    else if (e.className === 'f') L.push('', '', '!L!', '!C!' + tClean(t)); else tWrap(t).forEach(y => L.push(y)); });
  return L;
}
const tirOn = () => !!(NB && NB.btPrint && S.imp && S.imp.a);
const tirSend = (lines, otra) => { if (!tirOn()) return otra(); toast('Imprimiendo…'); NB.btPrint(S.imp.a, lines.join('\n'), tCols()); };
const tPrint = (h, t) => tirSend(tirFromHtml(h), () => pPrint(h, t));
window.financeBt = (ok, msg) => toast(ok ? 'Impreso ✓' : msg || 'No se pudo imprimir');
Object.assign(A, {
  impPick: () => { if (!NB || !NB.btList) return toast('Solo en el teléfono'); const r = JSON.parse(NB.btList());
    if (r.perm) return sheet('<h3>Permiso de Bluetooth</h3><p>Acepta el permiso que pide el teléfono y vuelve a tocar el botón.</p><button class="btn w p" data-a="impPick">Ya lo acepté</button>');
    if (r.error) return toast(r.error);
    sheet(`<h3>Elige tu impresora</h3>${r.list.length ? r.list.map(x => `<button class="btn w" data-a="impSet" data-a2="${esc(x.a)}" data-n="${esc(x.n)}">🖨️ ${esc(x.n)}</button>`).join('') : '<p>No hay aparatos emparejados.</p>'}<p class="sm mut">¿No aparece? Enciende la impresora, ve a Ajustes del teléfono › Bluetooth, emparéjala (la clave suele ser 0000 o 1234) y vuelve aquí.</p>`); },
  impSet: d => { S.imp = { a: d.a2, n: d.n, w: (S.imp && S.imp.w) || 32 }; closeSheet(); done('Impresora lista. Haz una prueba.'); },
  impW: d => { S.imp.w = +d.w; done(); },
  impOff: () => { S.imp = null; done('Impresora quitada'); },
  impTest: () => tirSend(tirRecibo({ num: 1, ts: Date.now(), items: [{ n: 'Hamburguesa sencilla', p: 12000, c: 2, nota: 'Sin cebolla' }, { n: 'Gaseosa', p: 3000, c: 1 }], total: 27000, pago: 'efectivo', mesa: 'Mesa 1' }), () => toast('Primero conecta la impresora'))
});

/* ---------- DATOS DE DEMOSTRACIÓN (solo Técnico): para mostrar la app a un cliente ---------- */
function demoData() {
  const D = 864e5, now = Date.now(), keep = { tema: S.tema, fs: S.fs, clients: S.clients || [], gcli: S.gcli, horas: S.horas, imp: S.imp, doc: S.doc, msgs: S.msgs };
  const P = (n, p, cat, costo) => ({ id: uid(), n, p, receta: [], costo, cat, combo: [] }), it = (p, c, nota) => Object.assign({ pid: p.id, n: p.n, p: p.p, c }, nota ? { nota } : {});
  S = Object.assign(JSON.parse(JSON.stringify(DEF)), keep);
  const pr = [P('Hamburguesa sencilla', 12000, 'Hamburguesas', 5200), P('Hamburguesa doble', 18000, 'Hamburguesas', 8300), P('Perro caliente', 9000, 'Perros', 3800), P('Perro especial', 13000, 'Perros', 5600), P('Salchipapa', 11000, 'Papas', 4500), P('Papas a la francesa', 6000, 'Papas', 2000), P('Gaseosa', 3000, 'Bebidas', 1600), P('Jugo natural', 5000, 'Bebidas', 1800), P('Agua', 2500, 'Bebidas', 1000)];
  const emp = [{ id: uid(), n: 'Camila', cargo: 'Mesera', pago: 50000, cada: 'dia' }, { id: uid(), n: 'Pedro', cargo: 'Domiciliario', pago: 20000, cada: 'dia' }, { id: uid(), n: 'Luis', cargo: 'Domiciliario', pago: 20000, cada: 'dia' }];
  Object.assign(S, { setup: true, simple: false, mod: 'N', negocio: 'Perros Don Julio', modos: { venta: true, mesas: true, dom: true, personal: false }, productos: pr, empleados: emp, nfac: 0 });
  S.neg.tipo = S.neg.tipo || 'Comida'; S.neg.solo = false; S.neg.envio = 4000;
  S.adic = [{ id: uid(), n: 'Queso extra', p: 2000 }, { id: uid(), n: 'Tocineta', p: 3000 }, { id: uid(), n: 'Huevo', p: 1500 }];
  S.insumos = [['Pan de hamburguesa', 'unidades', 60, 30, 700], ['Salchicha', 'unidades', 45, 40, 1200], ['Carne molida', 'kilos', 6, 4, 24000], ['Papa', 'kilos', 18, 10, 2800], ['Queso', 'kilos', 2, 3, 22000]].map(x => ({ id: uid(), n: x[0], u: x[1], stock: x[2], min: x[3], merma: 0, lotes: [], cu: x[4] }));
  S.fijos = [{ id: uid(), n: 'Arriendo', m: 800000, dia: 5 }, { id: uid(), n: 'Luz', m: 180000, dia: 15 }, { id: uid(), n: 'Gas', m: 95000, dia: 20 }];
  let r = 7; const rnd = n => { r = (r * 9301 + 49297) % 233280; return Math.floor(r / 233280 * n); };
  for (let d = 14; d >= 0; d--) for (let k = 0; k < (d ? 14 : 22) + rnd(6); k++) {
    const its = [it(pr[rnd(6)], 1 + rnd(2)), it(pr[6 + rnd(3)], 1 + rnd(2))], dom = rnd(4) === 0, ts = new Date(now - d * D).setHours(11 + rnd(d ? 10 : Math.max(1, new Date().getHours() - 11)), rnd(60), 0, 0);
    if (dom) its.push({ n: 'Domicilio', p: 4000, c: 1 });
    S.ventas.push({ id: uid(), num: ++S.nfac, ts, prop: !dom && rnd(3) === 0 ? 2000 : 0, mes: dom ? emp[1 + rnd(2)].id : emp[0].id, dom, dir: dom ? 'Cra ' + (3 + rnd(20)) + ' # ' + (10 + rnd(40)) + '-' + (5 + rnd(60)) : '', costo: its.reduce((s, i) => { const p = byId(pr, i.pid); return s + (p ? p.costo * i.c : 0); }, 0), items: its, total: total(its), desc: 0, pago: rnd(4) === 0 ? 'transfer' : 'efectivo', mesa: dom ? '' : 'Mesa ' + (1 + rnd(8)), cli: '', ref: '' });
  }
  S.ventas.sort((a, b) => a.ts - b.ts);
  S.gastos = [{ id: uid(), ts: now - 2 * D, c: 'Compra de pan', m: 42000, cat: 'Insumos', medio: 'efectivo' }, { id: uid(), ts: now - D, c: 'Servilletas y bolsas', m: 18000, cat: 'Otros', medio: 'efectivo' }, { id: uid(), ts: now - 36e5, c: 'Hielo', m: 6000, cat: 'Insumos', medio: 'efectivo' }];
  S.mesas = [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ id: uid(), n: 'Mesa ' + n, zona: n <= 5 ? 'Salón' : 'Terraza', items: [] }));
  Object.assign(S.mesas[1], { items: [it(pr[1], 2, 'Sin cebolla, + Queso extra'), it(pr[5], 1), it(pr[6], 2)], t0: now - 12 * 6e4, turno: 3, mes: emp[0].id }); S.mesas[1].items[0].p += 2000;
  Object.assign(S.mesas[5], { items: [it(pr[3], 2), it(pr[7], 2)], t0: now - 26 * 6e4, turno: 1, mes: emp[0].id, listo: true });
  Object.assign(S.mesas[3], { items: [it(pr[4], 1), it(pr[8], 1)], t0: now - 4 * 6e4, turno: 5, mes: emp[0].id });
  const dm = (cli, tel, dir, tipo, o) => Object.assign({ id: uid(), dom: true, tipo, n: (tipo === 'rec' ? '🏃 ' : '🛵 ') + cli, cli, tel, dir, estado: 'prep', mes: '', ts: now, items: [] }, o);
  S.doms = [dm('Ana Pérez', '3001234567', 'Cra 5 # 10-20, apto 301', 'dom', { estado: 'camino', tSale: now - 8 * 6e4, mes: emp[1].id, listo: true, turno: 2, t0: now - 30 * 6e4, items: [it(pr[0], 2), it(pr[6], 2), { n: 'Domicilio', p: 4000, c: 1 }] }),
    dm('Jorge Ruiz', '3107654321', 'Cl 22 # 8-15, casa azul', 'dom', { turno: 4, t0: now - 9 * 6e4, items: [it(pr[2], 3, 'Sin salsas'), { n: 'Domicilio', p: 4000, c: 1 }] }),
    dm('Sofía', '3159998877', '', 'rec', { turno: 6, t0: now - 2 * 6e4, items: [it(pr[4], 2), it(pr[7], 1)] })];
  S.dclientes = S.doms.map(d => ({ id: uid(), n: d.cli, tel: d.tel, dir: d.dir })); S.turno = { d: dkey(), n: 6 };
  S.clientes = [{ id: uid(), n: 'Don Raúl', tel: '3004445566', dia: 30, movs: [{ ts: now - 3 * D, m: 24000, t: 'fiado' }] }, { id: uid(), n: 'Taller de la esquina', tel: '', movs: [{ ts: now - 5 * D, m: 38000, t: 'fiado' }] }];
  S.deudas = [{ id: uid(), ts: now - 20 * D, n: 'Panadería El Trigal', prestado: 180000, total: 180000, cuota: 0, cada: 'mes', tipo: 'prov', dia: 10 }, { id: uid(), ts: now - 40 * D, n: 'Nevera a cuotas', prestado: 1200000, total: 1400000, cuota: 140000, cada: 'mes', tipo: 'otro', dia: 28 }];
  /* Préstamos y socios */
  const so = [{ id: uid(), n: 'Carlos Mejía', tel: '3012223344', rep: 60, cada: 'semana', nota: '', mov: [{ id: uid(), ts: now - 30 * D, t: 'ap', m: 2000000, n: 'Aporte inicial' }] }, { id: uid(), n: 'Marta Gómez', tel: '3025556677', rep: 50, cada: 'mes', nota: '', mov: [{ id: uid(), ts: now - 25 * D, t: 'ap', m: 1000000, n: 'Aporte inicial' }, { id: uid(), ts: now - 5 * D, t: 'pago', m: 10000, n: 'Semana pasada' }] }];
  S.psoc = so; S.pcaja = [{ id: uid(), ts: now - 30 * D, t: 'base', m: 1500000, n: 'Capital propio' }, { id: uid(), ts: now - D, t: 'gasto', m: 15000, n: 'Gasolina' }]; S.pcli = {};
  const loan = (cli, neg, tel, m, n, dias, falla, soc) => { const l = { id: uid(), soc: soc || '', cli, tel, neg, doc: '', nota: '', m, pct: 20, n, modo: 'fijo', cada: 'dia', ts: new Date(now - dias * D).setHours(12, 0, 0, 0), sd: false, pagos: [], vis: [], ord: S.prest.length }, tot = m * 1.2, cu = Math.ceil(tot / n), i = Math.round(cu / 6);
    for (let k = 1; k <= Math.min(n, dias - falla); k++) l.pagos.push({ id: uid(), ts: l.ts + k * D, cap: cu - i, int: i }); S.prest.push(l); };
  loan('Marta Pérez', 'Tienda La Esquina', '3001112233', 300000, 24, 10, 1, so[0].id); loan('Ana Ruiz', 'Salón de belleza', '3004445566', 500000, 30, 12, 1, so[0].id); loan('José Castro', 'Venta de frutas', '3007778899', 200000, 20, 15, 5, ''); loan('Rosa Díaz', 'Arepas Rosa', '3009990011', 400000, 24, 8, 0, so[1].id); loan('Hernán López', 'Zapatería', '3003332211', 150000, 10, 14, 0, ''); loan('Luz Marina', 'Papelería', '3006665544', 250000, 24, 3, 1, so[1].id);
  S.prest.push({ id: uid(), soc: '', cli: 'Diana Torres', tel: '3008887766', neg: 'Miscelánea Diana', doc: '', nota: '', m: 1000000, pct: 5, n: 10, modo: 'abono', cada: 'semana', ts: new Date(now - 15 * D).setHours(12, 0, 0, 0), sd: false, vis: [], ord: 9, pagos: [{ id: uid(), ts: now - 8 * D, cap: 100000, int: 50000 }, { id: uid(), ts: now - D, cap: 250000, int: 45000 }] });
  S.pcli[norm('José Castro')] = { dir: 'Plaza de mercado, puesto 14', ref: 'Su hermano Iván' };
  V.stack = []; V.tab = 'hoy'; closeSheet(); done('Datos de demostración cargados');
}
Object.assign(A, {
  demoAsk: () => sheet('<h3>Cargar datos de demostración</h3><p>Reemplaza TODO lo que hay en este teléfono por un negocio de ejemplo (comidas rápidas con mesas, domicilios y préstamos) para mostrar la app.</p><button class="btn w d" data-a="demoOk">Sí, reemplazar por el ejemplo</button><button class="btn w" data-a="closeSheet">No</button>'),
  demoOk: () => { if (LIC.tech) demoData(); }
});


/* ================= v1.4 · Perfil por tipo de negocio =================
   Cada negocio ve solo lo suyo. En Cliente la licencia puede dejar fijo el tipo; en Técnico se exploran todos. */
const GIROS = { comida: 'Comida', cafeteria: 'Cafetería o panadería', emprende: 'Emprendimiento', tienda: 'Tienda', licoreria: 'Licorería' };
const GIRO_E = { comida: '🍔', cafeteria: '☕', emprende: '🌱', tienda: '🏪', licoreria: '🍾' };
const licGiro = () => { const g = !LIC.tech && LIC.mods && LIC.mods.N && LIC.mods.N.active && LIC.mods.N.giro; return (g && GIROS[g]) || ''; };
/* Reventa: se compra hecho y se vende por unidad (licorería, tienda). No hay cocina, recetas ni mesas. */
function rev() { return S.neg.tipo === 'Licorería' || S.neg.tipo === 'Tienda'; }
const revIns = p => p && p.inv ? byId(S.insumos, p.inv) : null;
const revQ = p => { if (!rev()) return ''; const i = revIns(p); return i ? ' · ' + (i.stock > 0 ? 'quedan ' + fmt.format(i.stock) + (i.caja > 1 && i.stock >= i.caja ? ' (' + Math.floor(i.stock / i.caja) + ' cj)' : '') : 'agotado') : ''; };
const revFields = p => { const i = revIns(p) || {}; return (p.combo || []).length ? '' : '<label for="pcod">Código de barras (opcional)</label><div class="row" style="gap:.4rem"><input id="pcod" class="g" inputmode="numeric" autocomplete="off" value="' + esc(p.cod || '') + '" placeholder="Escríbelo o léelo con la cámara"><button class="btn s" data-a="codScan" data-m="field">📷</button></div>' + '<div class="row" style="gap:.5rem"><div class="g">' + fld('Cuántas tengo', 'pst', i.stock == null ? '' : i.stock, 'inputmode="decimal" placeholder="0"') + '</div><div class="g">' + fld('Avisar si quedan', 'pmin', i.min || '', 'inputmode="decimal" placeholder="Ej. 6"') + '</div></div>' + fld('Unidades por caja o paca (opcional)', 'pcj', i.caja || '', 'inputmode="numeric" placeholder="Ej. 24"') + fld('Precio de la caja o paca completa (opcional)', 'ppc', p.pc || '', 'inputmode="numeric" placeholder="Si la vendes más barata que por unidad"') + '<label style="display:flex;gap:.6rem;align-items:center"><input type="checkbox" id="plb"' + (p.libre ? ' checked' : '') + ' style="width:1.4rem;height:1.4rem"><span>Dejar cambiar el precio al vender (si no, el precio es fijo)</span></label>'; };
function giroFix() { if (LIC.tech && !S.setup && !S.ventas.length && !S.productos.length && typeof demoData === 'function') { try { demoData(); } catch (e) {} }
  let ch = false; ['provs', 'nsocios'].forEach(k => { if (!S[k]) { S[k] = []; ch = true; } }); if (!S.vend) { S.vend = { n: '', jefe: '' }; ch = true; }
  if (LIC.tech && !S.gcli) { S.gcli = (S.clients || []).map(c => ({ id: uid(), n: c.name || '', tel: c.phone || '', neg: '', giro: '', pc: false, pcNota: '', nota: '', devs: [{ id: c.id, alias: '', plan: c.plan, until: c.until, ts: c.ts }] })); ch = true; }
  if (!S.vends) { S.vends = S.vend.n ? [S.vend.n] : []; ch = true; }
  const g = licGiro(); if (g && S.neg.tipo !== g) { S.neg.tipo = g; S.rap = null; ch = true; }
  if (g && S.modos.personal) { S.modos.personal = false; ch = true; }
  if (soloNeg() && !V.area) V.area = 'N';
  if (rev()) { if (S.modos.mesas) { S.modos.mesas = false; ch = true; }
    S.productos.forEach(p => { if ((p.combo || []).length || revIns(p) || (p.receta || []).length) return; const i = { id: uid(), n: p.n, u: 'unidades', stock: 0, min: 0, lotes: [], cu: p.costo || 0, rev: true }; S.insumos.push(i); p.inv = i.id; p.receta = [{ i: i.id, q: 1 }]; ch = true; }); }
  if (rev()) { const n0 = S.insumos.length; S.insumos = S.insumos.filter(i => !i.rev || S.productos.some(p => p.inv === i.id)); if (S.insumos.length !== n0) ch = true; }
  if (ch) save();
}
function giroDom() { /* Cliente: una vez configurado, el tipo de negocio queda fijo. */ if (licGiro() || (!LIC.tech && S.setup && S.neg.tipo)) document.querySelectorAll('#stipo,#nti').forEach(e => { e.disabled = true; }); if (rev()) document.querySelectorAll('#app [data-a="modo"][data-k="mesas"]').forEach(e => { e.hidden = true; }); if (licGiro()) document.querySelectorAll('#app [data-a="modo"][data-k="personal"]').forEach(e => { e.hidden = true; }); }
/* Técnico: explorar cada negocio. Cada tipo guarda sus propios productos, inventario y ventas de muestra. */
const GBOX = ['productos', 'insumos', 'ventas', 'gastos', 'lista', 'provs', 'nsocios', 'rap', 'negocio', 'vend'];
const giroTech = () => LIC.tech ? '<button class="btn w p" data-a="go" data-v="ger" style="margin-top:.9rem">🧰 Gerencia: licencias de Mobile</button><div class="card" style="margin-top:.9rem"><h2>Explorar un negocio (Técnico)</h2><p class="sm mut">Al tocar uno, la app queda solo con lo de ese negocio. Cada uno guarda sus propios datos de muestra.</p><div class="grid">' + Object.entries(GIROS).map(g => '<button class="tile' + (S.neg.tipo === g[1] ? ' on' : '') + '" data-a="giroSet" data-k="' + g[0] + '"><span class="e">' + GIRO_E[g[0]] + '</span>' + g[1] + '</button>').join('') + '</div></div>' : '';
A.giroSet = d => { if (!LIC.tech) return; const t = GIROS[d.k]; if (!t) return;
  if (S.neg.tipo !== t) { const box = S.gbox = S.gbox || {}, old = S.neg.tipo || 'Otro'; box[old] = {}; GBOX.forEach(k => { box[old][k] = S[k]; });
    const nw = box[t]; GBOX.forEach(k => { S[k] = nw ? nw[k] : k === 'rap' ? null : k === 'negocio' ? '' : k === 'vend' ? { n: '', jefe: '' } : []; }); delete box[t];
    S.neg.tipo = t; S.setup = true; const sim = d.k === 'emprende', food = d.k === 'comida' || d.k === 'cafeteria'; S.simple = sim; S.neg.solo = sim; S.modos = { venta: true, mesas: food, dom: food, personal: false }; if (rev()) { S.modos.mesas = false; S.modos.dom = false; } if (!S.negocio) S.negocio = t + ' de muestra'; cargarEj(); }
  muestra(); save(); A.area({ k: 'N' }); toast('Viendo: ' + t); };
/* Técnico: cada negocio abre con un poco de todo (ventas de la semana, gastos, fiados, proveedores, socios, existencias) para mostrarlo sin llenar nada. */
function muestra() { if (!LIC.tech || S.ventas.length || !S.productos.length) return; const D = 864e5, now = Date.now(), pr = S.productos, R = rev(); let r = 11; const rnd = n => { r = (r * 9301 + 49297) % 233280; return Math.floor(r / 233280 * n); };
  pr.forEach((p, k) => { if (!p.costo) p.costo = Math.round(p.p * .65 / 100) * 100; if (!R || (p.combo || []).length) return; let i = revIns(p); if (!i) { i = { id: uid(), n: p.n, u: 'unidades', stock: 0, min: 0, lotes: [], cu: 0, rev: true }; S.insumos.push(i); p.inv = i.id; } i.stock = k % 7 === 3 ? 0 : k % 5 === 2 ? 3 : 12 + rnd(40); i.min = 6; i.cu = p.costo; });
  const cl = [{ id: uid(), n: 'Don Pedro', tel: '3001234567', movs: [{ ts: now - 3 * D, m: pr[0].p * 4, t: 'fiado' }, { ts: now - D, m: pr[0].p * 2, t: 'abono', medio: 'efectivo' }] }, { id: uid(), n: 'Marta (vecina)', tel: '', movs: [{ ts: now - 2 * D, m: pr[Math.min(1, pr.length - 1)].p * 3, t: 'fiado' }] }];
  S.clientes = (S.clientes || []).filter(c => c.n !== 'Don Pedro' && c.n !== 'Marta (vecina)').concat(cl);
  const vs = ['Carlos', 'Ana'], h = new Date().getHours();
  for (let d = 6; d >= 0; d--) for (let k = 0, tot = 0, n = (d ? 5 : 7) + rnd(4); k < n || (tot < (d ? 380000 : 520000) && k < 70); k++) { const its = []; for (let j = 0; j <= rnd(3); j++) { const p = pr[rnd(pr.length)]; if (!its.some(x => x.pid === p.id)) its.push({ pid: p.id, n: p.n, p: p.p, c: 1 + rnd(R ? 5 : 2) }); }
    const t = its.reduce((a, i) => a + i.p * i.c, 0), ts = new Date(now - d * D).setHours(d ? 9 + rnd(11) : Math.max(0, h - rnd(Math.max(1, Math.min(h, 8)))), rnd(60), 0, 0);
    tot += t; S.ventas.push({ id: uid(), num: ++S.nfac, ts: Math.min(ts, now), vend: R ? vs[rnd(2)] : '', prop: 0, mes: '', dom: false, dir: '', costo: its.reduce((a, i) => a + (byId(pr, i.pid).costo || 0) * i.c, 0), items: its, total: t, desc: 0, pago: rnd(5) === 0 ? 'transfer' : 'efectivo', mesa: '', cli: '', ref: '' }); }
  S.ventas.sort((a, b) => a.ts - b.ts);
  S.gastos = [{ id: uid(), ts: now - 4 * D, c: 'Pedido al proveedor', m: 380000, cat: 'Insumos', medio: 'transfer' }, { id: uid(), ts: now - 2 * D, c: 'Bolsas y servilletas', m: 18000, cat: 'Otros', medio: 'efectivo' }, { id: uid(), ts: now - 36e5, c: 'Hielo', m: 8000, cat: 'Insumos', medio: 'efectivo' }];
  if (!(S.provs || []).length) S.provs = [{ id: uid(), n: R ? 'Distribuidora de bebidas' : 'Proveedor de insumos', t: '3105551000', q: R ? 'Cervezas y gaseosas' : 'Pan, carnes y verduras' }, { id: uid(), n: R ? 'Licores del Valle' : 'Plaza de mercado', t: '3112223344', q: R ? 'Licores' : 'Frutas y verduras' }];
  if (!(S.nsocios || []).length) S.nsocios = [{ id: uid(), n: 'Yo', pct: 60 }, { id: uid(), n: 'Mi socio', pct: 40 }];
  if (R) { S.vend = Object.assign({ jefe: '', base: 0 }, S.vend, { n: 'Carlos', base: 100000 }); S.vends = vs.slice(); } }
/* ---- Productos de reventa: existencias junto al producto ---- */
{ const ps = A.prodSave; A.prodSave = d => { if (!rev()) return ps(d); const n = val('pn'), okp = num(val('pp')), st = val('pst'), mi = dec(val('pmin')), cj = num(val('pcj')), co = num(val('pc')), has = !!document.getElementById('pst'); ps(d); if (!n || !okp) return;
    const p = d.id ? byId(S.productos, d.id) : S.productos[S.productos.length - 1]; if (!p || (p.combo || []).length || !has) return;
    let i = revIns(p); if (!i) { i = { id: uid(), n, u: 'unidades', stock: 0, min: 0, lotes: [], cu: 0, rev: true }; S.insumos.push(i); p.inv = i.id; }
    i.n = n; if (st !== '') i.stock = dec(st); i.min = mi; if (cj) i.caja = cj; if (co) i.cu = co; p.receta = [{ i: i.id, q: 1 }]; save(); render(); };
  const pd = A.prodDel; A.prodDel = d => { const p = byId(S.productos, d.id); if (p && p.inv) S.insumos = S.insumos.filter(i => i.id !== p.inv); pd(d); };
  const vc = VIEWS.carta; VIEWS.carta = o => rev() ? vc(o).replace('>La carta<', '>Productos<').replace('De aquí salen las cuentas y el gasto de insumos', 'Precio, costo y cuánto queda').replace('＋ Añadir a la carta', '＋ Nuevo producto').replace('Mi carta en imagen', 'Mi lista de precios en imagen') : vc(o);
  const vi = VIEWS.insumos; VIEWS.insumos = o => rev() ? vi(o).replace('>Insumos<', '>Inventario<').replace('Lo que tengo para preparar', 'Cuánto queda de cada producto') : vi(o); }
/* ---- Compras por caja y proveedor ---- */
const provSel = sel => S.provs.length ? '<label for="cpv">¿A quién se lo compré?</label><select id="cpv"><option value="">Sin proveedor</option>' + S.provs.map(p => '<option value="' + p.id + '"' + (sel === p.id ? ' selected' : '') + '>' + esc(p.n) + '</option>').join('') + '</select>' : '';
{ const co = A.compraOk;
  A.compra = d => { const i = byId(S.insumos, d.id); sheet('<h3>Compré ' + esc(i.n) + '</h3>' + (i.rev || rev() ? '<div class="row" style="gap:.5rem"><div class="g">' + fld('Cajas o pacas', 'cb', '', 'inputmode="decimal"') + '</div><div class="g">' + fld('Unidades por caja', 'cx', i.caja || '', 'inputmode="numeric"') + '</div></div>' + fld('Unidades sueltas (además de las cajas)', 'cq', '', 'inputmode="decimal"') : fld('Cuánto compré (' + esc(i.u) + ')', 'cq', '', 'inputmode="decimal"')) + fld('Cuánto pagué en total', 'cm', '', 'inputmode="numeric"') + fld('Fecha de vencimiento (si tiene)', 'cv', '', 'type="date" min="' + dkey() + '"') + provSel(i.prov) + msel('cmed') + '<button class="btn w p" data-a="compraOk" data-id="' + d.id + '">Guardar compra</button>'); };
  A.compraOk = d => { const i = byId(S.insumos, d.id), b = dec(val('cb')), x = num(val('cx')), pv = val('cpv'), e = document.getElementById('cq'); if (e && b && x) { e.value = +(b * x + dec(val('cq'))).toFixed(3); i.caja = x; } const n0 = S.gastos.length; co(d); if (pv) { i.prov = pv; if (S.gastos.length > n0) S.gastos[S.gastos.length - 1].prov = pv; save(); } }; }
/* ---- Proveedores ---- */
const provMes = id => S.gastos.filter(g => g.prov === id && g.ts >= rango('mes')).reduce((a, g) => a + g.m, 0);
const provFalta = id => S.insumos.filter(i => i.prov === id && i.min > 0 && i.stock <= i.min);
function vProvs() {
  return head('Proveedores', 'A quién le compro y cuánto', true) + '<main>' + (S.provs.length ? '<div class="card">' + S.provs.map(p => { const f = provFalta(p.id).length; return '<div class="li" data-a="prov" data-id="' + p.id + '"><span>🚚</span><div class="g"><b>' + esc(p.n) + '</b><span class="sm ' + (f ? 'bad' : 'mut') + '">' + (f ? 'Hay ' + f + ' por pedirle · ' : '') + (p.q ? esc(p.q) + ' · ' : '') + 'este mes ' + money(provMes(p.id)) + '</span></div><span class="mut">›</span></div>'; }).join('') + '</div>' : '<div class="empty">Anota aquí a quién le compras. Al registrar una compra eliges el proveedor y la app lleva cuánto le has comprado y qué toca pedirle.</div>') + '<button class="btn w p" data-a="provEdit">＋ Proveedor</button></main>';
}
const provPedido = p => 'Pedido para ' + p.n + (S.negocio ? ' · ' + S.negocio : '') + '\n' + provFalta(p.id).map(i => '▫️ ' + i.n + ' (quedan ' + fmt.format(i.stock) + ')').join('\n');
Object.assign(A, {
  prov: d => { const p = byId(S.provs, d.id); if (!p) return; const c = S.gastos.filter(g => g.prov === p.id).slice(-5).reverse(), f = provFalta(p.id);
    sheet('<h3>🚚 ' + esc(p.n) + '</h3><p class="mut">' + (p.t ? '📞 ' + esc(p.t) + ' · ' : '') + (p.q ? esc(p.q) + ' · ' : '') + 'Este mes le compré ' + money(provMes(p.id)) + '</p>' + (f.length ? '<h2>Toca pedirle</h2>' + f.map(i => '<div class="xrow"><span>' + esc(i.n) + '</span><b>quedan ' + fmt.format(i.stock) + '</b></div>').join('') + '<button class="btn w p" data-a="provPedir" data-id="' + p.id + '" style="margin-top:.6rem">📤 Enviar el pedido</button>' : '') + (c.length ? '<h2 style="margin-top:.8rem">Últimas compras</h2>' + c.map(g => '<div class="xrow"><span>' + fdate(dkey(g.ts)) + ' · ' + esc(g.c) + '</span><b>' + money(g.m) + '</b></div>').join('') : '<p class="sm mut">Todavía no hay compras anotadas a este proveedor.</p>') + '<button class="btn w" data-a="provEdit" data-id="' + p.id + '" style="margin-top:.8rem">✏️ Editar</button><button class="btn w d" data-a="provDel" data-id="' + p.id + '">Eliminar</button>'); },
  provEdit: d => { const p = byId(S.provs, d.id) || {}; sheet('<h3>' + (p.id ? 'Editar proveedor' : 'Nuevo proveedor') + '</h3>' + fld('Nombre o empresa', 'vn', p.n, 'placeholder="Ej. Distribuidora La 14"') + fld('Teléfono', 'vt', p.t, 'inputmode="tel"') + fld('Qué me trae', 'vq', p.q, 'placeholder="Ej. Cervezas y gaseosas"') + '<button class="btn w p" data-a="provSave" data-id="' + (p.id || '') + '">Guardar</button>'); },
  provSave: d => { const n = val('vn'); if (!n) return toast('Escribe el nombre'); const o = { n, t: val('vt'), q: val('vq') }, p = byId(S.provs, d.id); if (p) Object.assign(p, o); else S.provs.push(Object.assign({ id: uid() }, o)); done('Guardado'); },
  provDel: d => { S.provs = S.provs.filter(p => p.id !== d.id); S.insumos.forEach(i => { if (i.prov === d.id) delete i.prov; }); done('Eliminado'); },
  provPedir: d => { const p = byId(S.provs, d.id), t = provPedido(p); NB ? NB.share(t) : toast(t); }
});
VIEWS.provs = vProvs;
/* ---- Cuentas de un mes completo (misma fórmula de la ganancia real) ---- */
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
function mesCalc(back) {
  const n = new Date(), a = new Date(n.getFullYear(), n.getMonth() - back, 1), b = new Date(n.getFullYear(), n.getMonth() - back + 1, 1), d0 = a.getTime(), d1 = b.getTime();
  const v = S.ventas.filter(x => x.ts >= d0 && x.ts < d1), g = S.gastos.filter(x => x.ts >= d0 && x.ts < d1), usa = S.productos.some(conCosto), dias = back ? Math.round((d1 - d0) / 864e5) : n.getDate();
  const r = { t: MESES[a.getMonth()] + ' ' + a.getFullYear(), d0, d1, n: v.length, ventas: v.reduce((s, x) => s + x.total, 0), costo: v.reduce((s, x) => s + (x.costo || 0), 0), v };
  r.otros = g.filter(x => !['Fijo', 'Empleados', 'Retiro', 'Propinas', 'Deuda', 'Ahorro'].includes(x.cat) && !(usa && x.cat === 'Insumos')).reduce((s, x) => s + x.m, 0);
  r.fijos = v.length || g.length ? (fijosDia() + nominaDia()) * dias : 0; r.real = r.ventas - r.costo - r.otros - r.fijos; return r;
}
function vVmes() { const l = []; for (let i = 0; i < 12; i++) { const m = mesCalc(i); if (i < 2 || m.n) l.push([i, m]); }
  return head('Ventas por mes', 'Toca un mes para ver sus días', true) + '<main><div class="card">' + l.map(x => '<div class="li" data-a="vmesVer" data-k="' + x[0] + '"><div class="g"><b>' + x[1].t + '</b><span class="sm mut">' + pPl(x[1].n, 'venta') + ' · ganancia <span class="' + (x[1].real < 0 ? 'bad' : 'ok') + '">' + money(x[1].real) + '</span></span></div><b>' + money(x[1].ventas) + '</b></div>').join('') + '</div><p class="sm mut">La ganancia descuenta el costo de lo vendido, los gastos y la parte de fijos y empleados de cada mes.</p></main>';
}
A.vmesVer = d => { const m = mesCalc(+d.k), dias = {}, top = {}; m.v.forEach(x => { const k = dkey(x.ts); dias[k] = (dias[k] || 0) + x.total; x.items.forEach(i => { top[i.n] = (top[i.n] || 0) + i.c; }); });
  sheet('<h3>' + m.t + '</h3><div class="xrow"><span>Vendido</span><b>' + money(m.ventas) + '</b></div><div class="xrow"><span>Costo de lo vendido</span><b>' + money(m.costo) + '</b></div><div class="xrow"><span>Gastos</span><b>' + money(m.otros) + '</b></div><div class="xrow"><span>Fijos y empleados</span><b>' + money(m.fijos) + '</b></div><div class="xrow"><span>Ganancia</span><b class="' + (m.real < 0 ? 'bad' : 'ok') + '">' + money(m.real) + '</b></div>' + (m.n ? '<h2 style="margin-top:.8rem">Lo que más se vendió</h2>' + Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 8).map(t => '<div class="xrow"><span>' + esc(t[0]) + '</span><b>' + fmt.format(t[1]) + '</b></div>').join('') + '<h2 style="margin-top:.8rem">Día por día</h2>' + Object.keys(dias).sort().map(k => '<div class="xrow"><span>' + fdate(k) + '</span><b>' + money(dias[k]) + '</b></div>').join('') : '<p class="sm mut">Sin ventas en este mes.</p>') + '<button class="btn w" data-a="inbLater" style="margin-top:.8rem">Cerrar</button>'); };
VIEWS.vmes = vVmes;
/* ---- Socios del negocio: la parte de cada uno en la ganancia del mes ---- */
let nsBack = 0;
function vNsocios() { const m = mesCalc(nsBack), tot = S.nsocios.reduce((s, x) => s + (x.pct || 0), 0);
  return head('Socios del negocio', 'La parte de cada uno en la ganancia', true) + '<main><div class="tabs"><button class="' + (nsBack ? '' : 'on') + '" data-a="nsMes" data-k="0">Este mes</button><button class="' + (nsBack ? 'on' : '') + '" data-a="nsMes" data-k="1">Mes pasado</button></div><div class="card hero"><h2>Ganancia de ' + m.t + '</h2><div class="big">' + money(m.real) + '</div><p class="sm" style="margin:.3rem 0 0">Vendido ' + money(m.ventas) + ' en ' + pPl(m.n, 'venta') + '</p></div>' + (S.nsocios.length ? '<div class="card">' + S.nsocios.map(x => '<div class="li" data-a="nsEdit" data-id="' + x.id + '"><span>🤝</span><div class="g"><b>' + esc(x.n) + '</b><span class="sm mut">' + fmt.format(x.pct) + '% de la ganancia</span></div><b class="' + (m.real < 0 ? 'bad' : 'ok') + '">' + money(Math.round(m.real * x.pct / 100)) + '</b></div>').join('') + '</div>' + (Math.abs(tot - 100) > .01 ? '<div class="warn">Los porcentajes suman ' + fmt.format(tot) + '%. Deberían sumar 100%.</div>' : '') + '<button class="btn w" data-a="nsShare">📤 Enviar el reparto</button>' : '<div class="empty">Si el negocio es de varios, anota a cada socio con su porcentaje. La app reparte la ganancia de cada mes.</div>') + '<button class="btn w p" data-a="nsEdit">＋ Socio</button></main>';
}
Object.assign(A, {
  nsMes: d => { nsBack = +d.k; render(); },
  nsEdit: d => { const x = byId(S.nsocios, d.id) || {}; sheet('<h3>' + (x.id ? 'Editar socio' : 'Nuevo socio') + '</h3>' + fld('Nombre', 'sn', x.n) + fld('Porcentaje de la ganancia', 'sp', x.pct, 'inputmode="decimal" placeholder="Ej. 50"') + '<button class="btn w p" data-a="nsSave" data-id="' + (x.id || '') + '">Guardar</button>' + (x.id ? '<button class="btn w d" data-a="nsDel" data-id="' + x.id + '">Eliminar</button>' : '')); },
  nsSave: d => { const n = val('sn'), pct = dec(val('sp')); if (!n || !(pct > 0) || pct > 100) return toast('Pon el nombre y un porcentaje entre 1 y 100'); const x = byId(S.nsocios, d.id); if (x) Object.assign(x, { n, pct }); else S.nsocios.push({ id: uid(), n, pct }); done('Guardado'); },
  nsDel: d => { S.nsocios = S.nsocios.filter(x => x.id !== d.id); done('Eliminado'); },
  nsShare: () => { const m = mesCalc(nsBack), t = 'Reparto de ' + m.t + (S.negocio ? ' · ' + S.negocio : '') + '\nVendido: ' + money(m.ventas) + '\nGanancia: ' + money(m.real) + '\n' + S.nsocios.map(x => '▫️ ' + x.n + ' (' + fmt.format(x.pct) + '%): ' + money(Math.round(m.real * x.pct / 100))).join('\n'); NB ? NB.share(t) : toast(t); }
});
VIEWS.nsocios = vNsocios;
/* ---- Vendedor: su reporte del día, en texto y en un archivo que se abre en Excel (y que podrá importar Finance para PC) ---- */
let vdBack = 0;
function vendDia() { const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() - vdBack); const d0 = a.getTime(), d1 = d0 + 864e5, k = dkey(d0);
  const v = S.ventas.filter(x => x.ts >= d0 && x.ts < d1 && vendMine(x)), g = S.gastos.filter(x => x.ts >= d0 && x.ts < d1 && !['Retiro', 'Ahorro'].includes(x.cat)), pr = {}, r = { k, v, g, n: v.length, total: 0, efectivo: 0, transfer: 0, fiado: 0 };
  v.forEach(x => { r.total += x.total; r[x.pago] = (r[x.pago] || 0) + x.total; x.items.forEach(i => { const o = pr[i.n] = pr[i.n] || { c: 0, m: 0 }; o.c += i.c; o.m += i.c * i.p; }); });
  r.gastos = g.reduce((s, x) => s + x.m, 0); r.gEf = g.filter(x => x.medio !== 'transfer').reduce((s, x) => s + x.m, 0); r.pr = Object.entries(pr).sort((a, b) => b[1].m - a[1].m); r.entrega = r.efectivo - r.gEf; r.base = S.vend.base || 0; r.cont = (S.conteos || []).filter(c => c.ts >= d0 && c.ts < d1).flatMap(c => c.items).filter(i => i.dif); r.falt = r.cont.reduce((a, i) => a + (i.dif < 0 ? -i.dif * (i.costo || 0) : 0), 0); r.low = rev() ? invRows().filter(x => x.i.min > 0 && x.i.stock <= x.i.min).map(x => x.p.n) : []; return r; }
const vendTxt = r => '📋 REPORTE DE VENTAS\n' + (S.vend.n ? 'Vendedor: ' + S.vend.n + '\n' : '') + (S.negocio ? 'Negocio: ' + S.negocio + '\n' : '') + 'Fecha: ' + fdate(r.k) + '\n\nVentas: ' + r.n + '\nTotal vendido: ' + money(r.total) + '\n  Efectivo: ' + money(r.efectivo) + '\n  Transferencia: ' + money(r.transfer) + '\n  Fiado: ' + money(r.fiado) + '\nGastos: ' + money(r.gastos) + '\nEfectivo para entregar: ' + money(r.entrega) + (r.base ? '\nBase de caja: ' + money(r.base) + '\nEn caja debe haber: ' + money(r.base + r.entrega) : '') + (r.cont.length ? '\n\nCONTEO DE INVENTARIO\n' + r.cont.map(i => (i.dif < 0 ? 'Faltan ' : 'Sobran ') + fmt.format(Math.abs(i.dif)) + ' de ' + i.n).join('\n') + (r.falt ? '\nValor de lo que falta: ' + money(r.falt) : '') : '') + (r.low.length ? '\n\nPOR AGOTARSE\n' + r.low.join(', ') : '') + (r.pr.length ? '\n\nPRODUCTOS\n' + r.pr.map(p => fmt.format(p[1].c) + ' x ' + p[0] + ' = ' + money(p[1].m)).join('\n') : '');
const csvC = x => { x = String(x == null ? '' : x).replace(/[\r\n]+/g, ' '); return /[;"]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
const hhmm = t => { const d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
function vendCsv(r) { const L = [['Tipo', 'Fecha', 'Hora', 'Vendedor', 'Negocio', 'Recibo', 'Producto o concepto', 'Categoría', 'Cantidad', 'Precio unidad', 'Total', 'Pago', 'Cliente']], ve = S.vend.n || '', ng = S.negocio || '';
  r.v.forEach((x, k) => x.items.forEach(i => { const p = byId(S.productos, i.pid); L.push(['VENTA', fdate(r.k), hhmm(x.ts), x.vend || ve, ng, x.num || k + 1, i.n, p ? p.cat || '' : '', i.c, i.p, i.c * i.p, x.pago === 'transfer' ? 'Transferencia' : x.pago === 'fiado' ? 'Fiado' : 'Efectivo', x.cli || '']); }));
  r.g.forEach(x => L.push(['GASTO', fdate(r.k), hhmm(x.ts), ve, ng, '', x.c, x.cat || '', 1, x.m, x.m, x.medio === 'transfer' ? 'Transferencia' : 'Efectivo', '']));
  L.push(['RESUMEN', fdate(r.k), '', ve, ng, '', 'Total vendido', '', r.n, '', r.total, '', '']); L.push(['RESUMEN', fdate(r.k), '', ve, ng, '', 'Efectivo para entregar', '', '', '', r.entrega, 'Efectivo', '']);
  if (r.base) L.push(['RESUMEN', fdate(r.k), '', ve, ng, '', 'Base de caja', '', '', '', r.base, 'Efectivo', '']);
  r.cont.forEach(i => L.push(['CONTEO', fdate(r.k), '', ve, ng, '', i.n, i.dif < 0 ? 'Faltante' : 'Sobrante', i.dif, i.costo || 0, Math.round(i.dif * (i.costo || 0)), '', '']));
  if (rev() && !vdBack) invRows().forEach(x => L.push(['INVENTARIO', fdate(r.k), '', ve, ng, '', x.p.n, x.p.cat || '', x.i.stock, Math.round(x.i.cu || 0), Math.round(x.i.stock * (x.i.cu || 0)), '', '']));
  return L.map(l => l.map(csvC).join(';')).join('\r\n') + '\r\n'; }
function vVend() { const r = vendDia();
  return head('Vendedor y reporte', 'Tu reporte del día para el jefe', true) + '<main><div class="card"><h2>¿Quién vende en este teléfono?</h2>' + fld('Nombre del vendedor', 'vdn', S.vend.n, 'placeholder="Ej. Carlos Pérez"') + fld('Base de caja con la que empiezo (opcional)', 'vdb', S.vend.base || '', 'inputmode="numeric"') + '<button class="btn w" data-a="vendSave">Guardar</button></div><div class="tabs"><button class="' + (vdBack ? '' : 'on') + '" data-a="vendDiaSel" data-k="0">Hoy</button><button class="' + (vdBack ? 'on' : '') + '" data-a="vendDiaSel" data-k="1">Ayer</button></div><div class="card hero"><h2>Vendido el ' + fdate(r.k) + '</h2><div class="big">' + money(r.total) + '</div><p class="sm" style="margin:.3rem 0 0">' + pPl(r.n, 'venta') + ' · efectivo para entregar ' + money(r.entrega) + '</p></div><div class="card"><div class="xrow"><span>Efectivo</span><b>' + money(r.efectivo) + '</b></div><div class="xrow"><span>Transferencia</span><b>' + money(r.transfer) + '</b></div><div class="xrow"><span>Fiado</span><b>' + money(r.fiado) + '</b></div><div class="xrow"><span>Gastos</span><b>' + money(r.gastos) + '</b></div>' + (r.base ? '<div class="xrow"><span>En caja debe haber</span><b>' + money(r.base + r.entrega) + '</b></div>' : '') + (r.cont.length ? '<div class="xrow"><span>Conteo: ' + r.cont.length + ' con diferencia</span><b class="' + (r.falt ? 'bad' : 'ok') + '">' + (r.falt ? 'faltan ' + money(r.falt) : 'sin faltantes') + '</b></div>' : '') + (r.pr.length ? '<h2 style="margin-top:.8rem">Productos</h2>' + r.pr.map(p => '<div class="xrow"><span>' + fmt.format(p[1].c) + ' × ' + esc(p[0]) + '</span><b>' + money(p[1].m) + '</b></div>').join('') : '') + '</div><button class="btn w p" data-a="vendFile">📎 Enviar reporte en archivo (Excel)</button><button class="btn w" data-a="vendText">💬 Enviar solo el resumen</button><p class="sm mut">El archivo se abre en Excel y trae cada venta con hora, producto, cantidad y forma de pago. El jefe puede juntar los de todos sus vendedores.</p></main>';
}
Object.assign(A, {
  vendSave: () => { S.vend.n = val('vdn'); S.vend.base = num(val('vdb')); vendAdd(S.vend.n); save(); render(); toast('Guardado'); },
  vendDiaSel: d => { vdBack = +d.k; render(); },
  vendText: () => { const t = vendTxt(vendDia()); NB ? NB.share(t) : toast(t); },
  vendFile: () => { const n = val('vdn'); if (n && n !== S.vend.n) { S.vend.n = n; save(); } if (!S.vend.n) return toast('Primero escribe el nombre del vendedor'); const r = vendDia(); if (!r.n && !r.g.length) return toast('No hay ventas ni gastos ese día');
    const name = 'Reporte_' + norm(S.vend.n).replace(/[^a-z0-9]+/g, '_') + '_' + r.k + '.csv'; if (NB && NB.shareFile) NB.shareFile(name, vendCsv(r), vendTxt(r)); else if (NB) NB.share(vendTxt(r)); else toast(name); }
});
VIEWS.vend = vVend;

/* ================= v1.7 · Vendedores por turno, clave del jefe y Gerencia (Técnico) ================= */
const vendMine = x => (S.vends || []).length < 2 || !x.vend || x.vend === S.vend.n;
const vendAdd = n => { if (n && !(S.vends || []).includes(n)) { (S.vends = S.vends || []).push(n); save(); } };
const jh = t => { let h = 5381; for (const c of 'dhf:' + t) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0; return h.toString(36); };
/* Con el bloqueo puesto, el vendedor solo vende, cuenta y manda su reporte. Precios, borrados y ajustes piden la clave del jefe. */
const LOCK_A = ['listaEnv', 'prod', 'prodSave', 'prodDel', 'insEdit', 'insDel', 'insNew', 'ventaAsk', 'ventaDel', 'retiro', 'giroSet', 'demoAsk', 'xlImport', 'area', 'vendQuit', 'compra', 'compraOk', 'provEdit', 'provDel', 'nsEdit', 'catNew'];
const LOCK_V = ['carta', 'cartacats', 'margen', 'datos', 'ajustes', 'setsec', 'empleados', 'nsocios', 'informes', 'vmes', 'provs', 'excel', 'fijos', 'metas', 'rapidos', 'deudas', 'promos', 'rota', 'negchk', 'mensajes', 'adic', 'pagos', 'ger', 'gcli', 'negocio'];
function vGuard(d) { if (!S.vlock || !S.jk) return false; if (LOCK_A.includes(d.a) || ((d.a === 'go' || d.a === 'tab') && LOCK_V.includes(d.v))) { A.jefeAsk(); return true; } return false; }
function lockCats() { const l = [{ k: 'turno', e: '🧑‍💼', n: 'Mi turno', s: 'Reporte del día, caja, ventas de hoy', it: [['📤', 'Reporte del día', 'Para enviarle al jefe', 'go', 'vend'], ['🔐', 'Cierre de turno', 'Cuadrar la caja y contar lo vendido', 'go', 'cierre'], ['📜', 'Historial de ventas', 'Lo vendido hoy', 'go', 'ventas']] }];
  if (rev()) l.push({ k: 'compras', e: '📦', n: 'Inventario', s: 'Ver existencias y contar', it: [['📦', 'Inventario', 'Cuánto queda', 'go', 'insumos'], ['📋', 'Contar inventario', 'Revisar lo que hay', 'go', 'conteo']] });
  l.push({ k: 'clientes', e: '🤝', n: 'Fiados', s: 'Quién debe', it: [['🤝', 'Me deben', 'Fiados: quién y cuánto', 'go', 'fiados'], ['➕', 'Nuevo cliente', 'Para fiarle', 'cliNew']] });
  l.push({ k: 'jefe', e: '🔓', n: 'Entrar como jefe', s: 'Pide la clave', act: 'jefeAsk' }); return l; }
Object.assign(A, {
  jefeAsk: () => sheet('<h3>🔒 Solo el jefe</h3><p class="sm mut">Esta parte está bloqueada para el vendedor. Escribe la clave del jefe para abrir todo.</p>' + fld('Clave del jefe', 'jkp', '', 'type="password" inputmode="numeric"') + '<button class="btn w p" data-a="jefeOk">Entrar</button><button class="btn w" data-a="inbLater">Cancelar</button>'),
  jefeOk: () => { if (jh(val('jkp')) !== S.jk) return toast('Clave incorrecta'); S.vlock = false; done('Abierto: ya puedes cambiar todo'); },
  vendLock: () => { const k = val('vjk'); if (!S.jk) { if (k.length < 4) return toast('La clave debe tener 4 números o más'); S.jk = jh(k); } S.vlock = true; V.stack = []; V.tab = 'hoy'; done('Bloqueado para el vendedor'); },
  vendKeyDel: () => { S.jk = ''; S.vlock = false; done('Clave quitada'); },
  vendPick: d => { S.vend.n = d.k; save(); render(); toast('Turno de ' + d.k); },
  vendQuit: d => { S.vends = (S.vends || []).filter(n => n !== d.k); if (S.vend.n === d.k) S.vend.n = S.vends[0] || ''; save(); render(); }
});
{ const vv = VIEWS.vend; VIEWS.vend = o => { let h = vv(o); const l = S.vends || [];
    if (l.length > 1) h = h.replace('<h2>¿Quién vende en este teléfono?</h2>', '<h2>¿Quién vende en este teléfono?</h2><p class="sm mut">Toca el nombre de quien recibe el turno. Cada venta queda a nombre de quien la hizo y cada uno manda su propio reporte.</p><div class="row" style="gap:.4rem;flex-wrap:wrap;margin-bottom:.5rem">' + l.map(n => '<button class="btn s' + (n === S.vend.n ? ' p' : '') + '" data-a="vendPick" data-k="' + esc(n) + '">' + esc(n) + '</button>').join('') + '</div>');
    const lock = '<div class="card"><h2>🔒 Bloqueo para el vendedor</h2>' + (S.vlock ? '<p class="sm">Está bloqueado: el vendedor solo vende, cuenta el inventario y manda su reporte.</p><button class="btn w" data-a="jefeAsk">🔓 Entrar como jefe</button>' : '<p class="sm mut">Con el bloqueo, el vendedor no puede cambiar precios, borrar ventas, ver ganancias ni entrar a los ajustes. Para abrir todo de nuevo se pide la clave del jefe.</p>' + (S.jk ? '' : fld('Crea la clave del jefe (4 números o más)', 'vjk', '', 'type="password" inputmode="numeric"')) + '<button class="btn w p" data-a="vendLock">🔒 Bloquear ahora</button>' + (S.jk ? '<button class="btn w" data-a="vendKeyDel">Quitar la clave</button>' : '')) + '</div>';
    return h.replace('</main>', lock + '</main>'); }; }
/* ---- Gerencia (solo Técnico): una sola pantalla. Generar licencia arriba y debajo las entregadas. Finance PC se lleva en DREAMHELL Admin. ---- */
let gerF = '', gerTok = null, gerRen = null;
const gDias = d => d.until ? Math.round((new Date(d.until + 'T00:00') - new Date(dkey() + 'T00:00')) / 864e5) : -999;
const gEst = d => { const n = gDias(d); return n < 0 ? ['🔴', 'Vencida'] : n <= 7 ? ['🟡', n ? 'Vence en ' + pPl(n, 'día') : 'Vence hoy'] : ['🟢', 'Vigente']; };
const gAll = () => (S.gcli || []).flatMap(c => (c.devs || []).map(d => ({ c, d })));
const gOpts = (o, sel) => Object.entries(o).map(p => '<option value="' + p[0] + '"' + (p[0] === sel ? ' selected' : '') + '>' + p[1] + '</option>').join('');
function vGer() { if (!LIC.tech) return vInicio(); const all = gAll(), r = gerRen, pv = all.filter(x => gDias(x.d) >= 0 && gDias(x.d) <= 7).length, ven = all.filter(x => gDias(x.d) < 0).length;
  const act = (S.gcli || []).filter(c => (c.devs || []).some(d => gDias(d) >= 0)).length, vig = all.filter(x => gDias(x.d) >= 0).length;
  const l = all.filter(x => gerF === 'pv' ? gDias(x.d) >= 0 && gDias(x.d) <= 7 : gerF === 'ven' ? gDias(x.d) < 0 : true).sort((x, y) => gDias(x.d) - gDias(y.d)), tab = (k, t) => '<button class="' + (gerF === k ? 'on' : '') + '" data-a="gerTab" data-k="' + k + '">' + t + '</button>';
  return head('Gerencia', 'Licencias de Finance Mobile', true) + '<main><div class="card" style="text-align:center"><div style="font-size:2.4rem;font-weight:800;line-height:1">' + act + '</div><div class="sm mut">' + pPl(act, 'cliente activo', 'clientes activos') + ' · ' + vig + ' con licencia vigente</div>' + (pv || ven ? '<div class="sm mut" style="margin-top:.3rem">🟡 ' + pv + ' por vencer · 🔴 ' + ven + ' vencidas</div>' : '') + '</div><div class="card"><h2>' + (r ? '🔄 Renovar a ' + esc(r.c.n || 'este teléfono') : 'Generar licencia') + '</h2>' + fld('Código del teléfono (el cliente lo ve al abrir la app)', 'guc', r ? r.d.id : '') + '<label for="gum">¿Para qué uso?</label><select id="gum">' + gOpts(MODS, r && r.d.mods ? r.d.mods : 'N') + '</select><label for="gug">Negocio fijo</label><select id="gug"><option value="">Cualquiera: el cliente elige</option>' + gOpts(GIROS, r ? r.d.giro || '' : '') + '</select><label for="gup">Plan</label><select id="gup">' + gOpts(PLANS, 'MONTH_1') + '</select>' + fld('Nombre (opcional)', 'gua', r ? r.c.n : '') + fld('WhatsApp (opcional)', 'gut', r ? r.c.tel : '', 'inputmode="tel"') + '<button class="btn w p" data-a="gerGen">Generar y copiar</button>' + (r ? '<button class="btn w" data-a="gerRenNo">Cancelar</button>' : '') +
    (gerTok ? '<div class="card" style="margin-top:.8rem"><h2>Licencia lista ✅</h2><div class="code">' + esc(gerTok.token) + '</div><div class="grid2"><button class="btn p" data-a="gerSend">📲 WhatsApp</button><button class="btn" data-a="gerCopy">Copiar</button></div></div>' : '') + '</div>' +
    (all.length ? '<h2 style="margin-top:1rem">Licencias entregadas</h2><div class="tabs">' + tab('', 'Todas (' + all.length + ')') + tab('pv', 'Por vencer (' + pv + ')') + tab('ven', 'Vencidas (' + ven + ')') + '</div>' + (l.length ? '<div class="card">' + l.map(x => { const e = gEst(x.d); return '<div class="li"><span>' + e[0] + '</span><div class="g"><b>' + esc(x.c.n || 'Sin nombre') + (x.d.alias ? ' · ' + esc(x.d.alias) : '') + '</b><span class="sm mut">' + esc(x.d.plan || '') + ' · hasta ' + (x.d.until ? fdate(x.d.until) : '—') + ' · ' + e[1] + '</span></div><button class="btn s p" data-a="gerRenew" data-id="' + x.c.id + '" data-k="' + x.c.devs.indexOf(x.d) + '">🔄</button><button class="btn s d" data-a="gerDel" data-id="' + x.c.id + '" data-k="' + x.c.devs.indexOf(x.d) + '">✕</button></div>'; }).join('') + '</div>' : '<div class="empty">Ninguna en esta lista.</div>') + '<button class="btn w" data-a="gerExport">📎 Exportar la lista a Excel</button>' : '') + '</main>';
}
Object.assign(A, {
  gerTab: d => { gerF = d.k; render(); },
  gerRenew: d => { const c = byId(S.gcli, d.id); if (!c) return; gerRen = { c, d: c.devs[+d.k] }; gerTok = null; render(); window.scrollTo(0, 0); },
  gerRenNo: () => { gerRen = null; render(); },
  gerDel: d => { const c = byId(S.gcli, d.id); if (!c) return; c.devs.splice(+d.k, 1); if (!c.devs.length) S.gcli = S.gcli.filter(x => x !== c); gerRen = null; done('Quitada de la lista'); },
  gerGen: () => { if (!NB || !NB.issue) return toast('Solo en el teléfono'); const mods = val('gum'), giro = mods.includes('N') ? val('gug') : '', r = JSON.parse(NB.issue(val('guc'), val('gup'), mods, giro)); if (r.error) return toast(r.error);
    const id = (val('guc').toLowerCase().match(/[0-9a-f]{32}/) || [''])[0], n = val('gua'), tel = val('gut'), o = { id, mods, giro, plan: r.plan + ' · ' + r.mods + (giro ? ' · ' + GIROS[giro] : ''), until: r.until, ts: Date.now() };
    let hit = gAll().find(x => x.d.id === id), c = hit ? hit.c : (n ? S.gcli.find(x => norm(x.n) === norm(n)) : null);
    if (!c) { c = { id: uid(), n: '', tel: '', devs: [] }; S.gcli.push(c); } if (n) c.n = n; if (tel) c.tel = tel;
    if (hit) Object.assign(hit.d, o); else c.devs.push(o);
    gerTok = { token: r.token, tel: c.tel }; gerRen = null; NB.copy(r.token); done('Licencia generada y copiada'); },
  gerCopy: () => { if (NB && gerTok) NB.copy(gerTok.token); toast('Licencia copiada'); },
  gerSend: () => { if (!gerTok || !NB) return; const p = waNum(gerTok.tel); if (p) NB.open('https://wa.me/' + p + '?text=' + encodeURIComponent(gerTok.token)); else NB.share(gerTok.token); },
  gerExport: () => { const L = [['Cliente', 'WhatsApp', 'Plan', 'Vence', 'Estado']]; gAll().forEach(x => L.push([x.c.n, x.c.tel, x.d.plan || '', x.d.until ? fdate(x.d.until) : '', gEst(x.d)[1]]));
    const t = L.map(l => l.map(csvC).join(';')).join('\r\n') + '\r\n'; if (NB && NB.shareFile) NB.shareFile('Licencias_Finance_Mobile_' + dkey() + '.csv', t, 'Licencias de Finance Mobile'); else toast('Solo en el teléfono'); }
});
VIEWS.ger = vGer;

/* ================= v1.8 · Código de barras y lista de productos para los vendedores ================= */
let codModo = 'sell', codBuf = '', codT = 0;
const codFind = c => { c = String(c || '').trim(); return c ? S.productos.find(p => p.cod && String(p.cod).trim() === c) : null; };
function codSell(c) { const p = codFind(c); if (!p) { toast('El código ' + c + ' no está en tus productos. Ábrelo en Productos y guárdale el código.'); return false; } A.add({ id: p.id }); toast('＋ ' + p.n); return true; }
window.financeCode = c => { if (codModo === 'pair') { codModo = 'sell'; return lanOnQr(c); } if (!c) return toast('No pude leer el código. Acércalo, con buena luz y derecho.'); if (codModo === 'field') { const el = document.getElementById('pcod'); if (el) el.value = c; toast('Código leído'); } else codSell(c); };
Object.assign(A, {
  codScan: d => { codModo = d.m || 'sell'; if (!NB || !NB.scanCode) return toast('La cámara solo funciona en el teléfono'); toast('Toma la foto del código de barras'); NB.scanCode(); },
  listaEnv: () => { if (!S.productos.length) return toast('Aún no tienes productos'); const L = [['Nombre', 'Precio de venta', 'Costo', 'Categoría', 'Mínimo', 'Código de barras']]; S.productos.forEach(p => { const i = revIns(p); L.push([p.n, p.p, Math.round((i && i.cu) || p.costo || 0), p.cat || '', i ? i.min || 0 : 0, p.cod || '']); });
    const t = L.map(l => l.map(csvC).join(';')).join('\r\n') + '\r\n', n = 'Productos_' + norm(S.negocio || 'negocio').replace(/[^a-z0-9]+/g, '_') + '_' + dkey() + '.csv';
    if (NB && NB.shareFile) NB.shareFile(n, t, 'Lista de productos de ' + (S.negocio || 'mi negocio') + '. En el otro teléfono: Menú › Productos y precios › Traer productos de Excel. Actualiza precios y crea los que falten, sin tocar las existencias.'); else toast(n); }
});
{ const ps2 = A.prodSave; A.prodSave = d => { const el = document.getElementById('pcod'), c = el ? el.value.trim() : null, n = val('pn'); ps2(d); if (c === null) return; const p = d.id ? byId(S.productos, d.id) : S.productos.slice().reverse().find(x => x.n === n); if (p && (p.cod || '') !== c) { const dup = c && S.productos.find(x => x !== p && x.cod === c); if (dup) toast('Ese código ya lo tiene ' + dup.n); else { p.cod = c; save(); } } }; }
/* Lector de pistola (Bluetooth o USB): escribe el número muy rápido y termina con Enter. En Vender, agrega el producto. */
document.addEventListener('keydown', e => { if (!document.querySelector('[data-a="codScan"][data-m="sell"]')) return; const t = e.target, inQ = t && t.classList && t.classList.contains('q'); if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName) && !inQ) return;
  const now = Date.now(); if (now - codT > 120) codBuf = ''; codT = now;
  if (e.key === 'Enter') { const c = inQ && codFind(t.value) ? t.value.trim() : codBuf; codBuf = ''; if (c && c.length >= 4 && codFind(c)) { e.preventDefault(); if (inQ) { t.value = ''; qF = ''; } codSell(c); } }
  else if (e.key && e.key.length === 1) codBuf += e.key; });

/* ================= v1.6 · Menú propio de Licorería/Tienda y cliente de un solo negocio ================= */
/* Cliente con licencia solo de Negocio: no ve la pantalla de elegir ni nada de otros usos. Técnico sí recorre todos. */
function soloNeg() { return !LIC.tech && !!S.setup && licOk('N') && !licOk('P'); }
function revCats() { const dom = S.modos.dom; return [
  { k: 'turno', e: '🧑‍💼', n: 'Mi turno', s: 'Reporte del día, caja, ventas de hoy', it: [
    ['📤', 'Reporte del día', 'Para enviarle al jefe', 'go', 'vend'], ['🔐', 'Cierre de turno', 'Cuadrar la caja y contar lo vendido', 'go', 'cierre'], ['📜', 'Historial de ventas', 'Ver, imprimir o anular', 'go', 'ventas'],
    dom && ['➕', 'Nuevo pedido de cliente', 'Domicilio o para recoger', 'domNew'], dom && ['🛵', 'Domiciliarios', 'Quién lleva qué y sus cuentas', 'go', 'domis']] },
  { k: 'vendedores', e: '👥', n: 'Vendedores', s: 'Perfil de cada uno y recibir sus reportes', it: [
    ['👥', 'Vendedores', 'Perfil de cada uno: ventas, caja y faltantes', 'go', 'vendedores'], ['📥', 'Recibir reporte de un vendedor', 'Abrir el archivo que te mandó', 'vrPick']] },
  { k: 'carta', e: '🍾', n: 'Productos y precios', s: 'Productos, categorías, lista de precios', it: [
    ['📋', 'Productos', 'Precio, costo y cuánto queda', 'go', 'carta'], ['🗂️', 'Mis categorías', 'Cervezas, licores, mecato…', 'go', 'cartacats'], ['💹', 'Ganancia por producto', 'Cuánto deja cada uno', 'go', 'margen'],
    ['📤', 'Enviar lista de precios', 'En imagen o con precios, por WhatsApp', 'cartaShare'], ['📲', 'Enviar mis productos a otro teléfono', 'Para que mis vendedores tengan los mismos precios', 'listaEnv'], ['📥', 'Traer productos de Excel', 'Precios, costo y existencias', 'go', 'excel']] },
  { k: 'compras', e: '📦', n: 'Inventario', s: 'Existencias, conteo, lo que rota', it: [
    ['📦', 'Inventario', 'Cuánto queda y cuánto vale', 'go', 'insumos'], ['📋', 'Contar inventario', 'Revisar lo que hay y hallar faltantes', 'go', 'conteo'], ['🔥', 'Qué se vende y qué no', 'Más vendidos y lo que está quieto', 'go', 'rota'], S.neg.tipo === 'Licorería' && ['🍾', 'Envases retornables', 'Botellas y canastas que te deben devolver', 'go', 'envases']] },
  { k: 'prov', e: '🚚', n: 'Proveedores y compras', s: 'Pedidos, lista, facturas, lo que debo', it: [
    ['🚚', 'Proveedores', 'A quién le compro y cuánto', 'go', 'provs'], ['🛒', 'Lista de compras', 'Lo que hay que comprar', 'go', 'lista'], ['🧾', 'Leer factura', 'Foto de una compra', 'ocrSrc', '', 'factura'],
    ['🏷️', 'Promociones', 'Dónde sale más barato', 'go', 'promos'], ['🏦', 'Yo debo', 'Proveedores, préstamos, cuotas', 'go', 'deudas']] },
  { k: 'plata', e: '💰', n: 'Plata y ganancia', s: 'Informes, meses, gastos, socios', it: [
    ['📊', 'Informes', 'Ganancia, ventas por categoría, PDF', 'go', 'informes'], ['📆', 'Ventas por mes', 'Mes a mes, con la ganancia', 'go', 'vmes'], ['🧾', 'Gastos', 'Ver y anotar lo que sale', 'go', 'gastos'], ['📅', 'Gastos fijos', 'Arriendo, luz, agua', 'go', 'fijos'],
    ['💰', 'Pagos recibidos', 'Efectivo y transferencias', 'go', 'pagos'], ['👛', 'Saqué para mí', 'Sin contarlo como gasto', 'retiro'], ['🫱🏽‍🫲🏽', 'Socios del negocio', 'La parte de cada uno en la ganancia', 'go', 'nsocios']] },
  { k: 'clientes', e: '🤝', n: 'Fiados y clientes', s: 'Quién me debe y cuánto', it: [
    ['🤝', 'Me deben', 'Fiados: quién y cuánto', 'go', 'fiados'], ['➕', 'Nuevo cliente', 'Para fiarle o cobrarle', 'cliNew'], ['⚖️', 'Resumen y recordatorios', 'Todo lo que debo y me deben', 'go', 'deucob'], ['💬', 'Mensajes a clientes', 'Textos de WhatsApp', 'go', 'mensajes']] },
  { k: 'negocio', e: '🏪', n: 'Negocio y equipo', s: 'Datos, empleados, metas', it: [
    ['📝', 'Datos del negocio', 'Nombre, NIT, logo, recibo', 'go', 'datos'], ['🧑‍🍳', 'Empleados', 'Pagos del personal', 'go', 'empleados'], ['🎯', 'Metas y ahorro', 'Apartar plata para algo', 'go', 'metas'], ['✅', 'Qué me falta', 'Lista de avance', 'go', 'negchk']] }]; }
/* Qué se vende y qué no: últimos 30 días. */
function vRota() { const d0 = Date.now() - 30 * 864e5, q = {}; S.ventas.filter(v => v.ts >= d0).forEach(v => v.items.forEach(i => { const o = q[i.n] = q[i.n] || { c: 0, m: 0 }; o.c += i.c; o.m += i.c * i.p; }));
  const top = Object.entries(q).sort((a, b) => b[1].c - a[1].c).slice(0, 10), quietos = invRows().filter(x => x.i.stock > 0 && !q[x.p.n]).sort((a, b) => b.i.stock * (b.i.cu || 0) - a.i.stock * (a.i.cu || 0)), plata = quietos.reduce((s, x) => s + x.i.stock * (x.i.cu || 0), 0);
  return head('Qué se vende y qué no', 'Últimos 30 días', true) + '<main><div class="card"><h2>🔥 Lo que más sale</h2>' + (top.length ? top.map((t, k) => '<div class="xrow"><span>' + (k + 1) + '. ' + esc(t[0]) + '</span><b>' + fmt.format(t[1].c) + ' · ' + money(t[1].m) + '</b></div>').join('') : '<p class="sm mut">Todavía no hay ventas en estos 30 días.</p>') + '</div><div class="card"><h2>🧊 Lo que está quieto</h2><p class="sm mut">Tiene existencias pero no se ha vendido en 30 días.' + (plata ? ' Plata quieta: <b>' + money(Math.round(plata)) + '</b>.' : '') + '</p>' + (quietos.length ? quietos.map(x => '<div class="xrow"><span>' + esc(x.p.n) + '</span><b>' + fmt.format(x.i.stock) + (x.i.cu ? ' · ' + money(Math.round(x.i.stock * x.i.cu)) : '') + '</b></div>').join('') : '<p class="ok">Todo lo que tienes se está moviendo. ✓</p>') + '</div></main>'; }
VIEWS.rota = vRota;
/* Ganancia por producto: cuánto deja cada uno. */
function vMargen() { const l = S.productos.filter(p => !(p.combo || []).length).map(p => { const c = costoPlato(p); return { p, c, g: p.p - c, pct: c > 0 && p.p > 0 ? Math.round((p.p - c) / p.p * 100) : null }; }).sort((a, b) => (a.pct == null) - (b.pct == null) || a.pct - b.pct);
  return head('Ganancia por producto', 'De menor a mayor ganancia', true) + '<main>' + (l.length ? '<div class="card">' + l.map(x => '<div class="li" data-a="prod" data-id="' + x.p.id + '"><div class="g"><b>' + esc(x.p.n) + '</b><span class="sm mut">' + (x.pct == null ? 'Falta el costo' : 'Vendo a ' + money(x.p.p) + ' · me cuesta ' + money(Math.round(x.c))) + '</span></div><b class="' + (x.pct == null ? 'mut' : x.g <= 0 ? 'bad' : 'ok') + '">' + (x.pct == null ? '—' : money(Math.round(x.g)) + ' · ' + x.pct + '%') + '</b></div>').join('') + '</div><p class="sm mut">Toca un producto para corregir su precio o su costo.</p>' : '<div class="empty">Todavía no hay productos.</div>') + '</main>'; }
VIEWS.margen = vMargen;

/* Licorería a fondo: envases retornables (botellas y canastas que prestas y te deben devolver). */
function vEnvases() {
  const mov = S.envases || [], bal = {};
  mov.forEach(m => { const key = norm(m.cli) + '|' + norm(m.tipo), o = bal[key] = bal[key] || { cli: m.cli, tipo: m.tipo, n: 0 }; o.n += (+m.cant || 0); });
  const out = Object.values(bal).filter(o => o.n > 0).sort((a, b) => a.cli.localeCompare(b.cli) || a.tipo.localeCompare(b.tipo)), tot = out.reduce((s, o) => s + o.n, 0);
  return head('Envases retornables', 'Botellas y canastas que prestas', true) + `<main>
  <div class="card hero"><h2>Por devolverte</h2><div class="big">${fmt.format(tot)}</div><p class="sm" style="margin:.3rem 0 0">${pPl(out.length, 'cuenta')} con envases afuera</p></div>
  <button class="btn w p" data-a="envaseNew">＋ Registrar envases prestados</button>
  ${out.length ? `<div class="card"><h2>Quién tiene qué</h2>${out.map(o => `<div class="li"><div class="g"><b>${esc(o.cli)}</b><span class="sm mut">${fmt.format(o.n)} × ${esc(o.tipo)}</span></div><button class="btn s p" data-a="envaseDev" data-k="${esc(o.cli)}" data-m="${esc(o.tipo)}">Devolvió</button></div>`).join('')}</div>` : '<div class="card"><p class="mut">Nadie tiene envases tuyos afuera. Cuando prestes canastas o botellas, anótalas aquí y la app te dice cuántas te deben devolver.</p></div>'}
  </main>`;
}
VIEWS.envases = vEnvases;
Object.assign(A, {
  envaseNew: () => sheet(`<h3>🍾 Envases prestados</h3>${fld('¿A quién?', 'ecli', '', 'placeholder="Nombre del cliente o tienda"')}${fld('¿Qué? (canasta, botella, garrafa…)', 'etipo', 'Canasta')}${fld('¿Cuántos?', 'ecant', '', 'inputmode="numeric"')}<button class="btn w p" data-a="envaseNewOk">Guardar</button><button class="btn w" data-a="inbLater">Cancelar</button>`),
  envaseNewOk: () => { const cli = val('ecli').trim(), tipo = val('etipo').trim() || 'Envase', cant = num(val('ecant')); if (!cli || cant <= 0) return toast('Pon a quién y cuántos'); (S.envases = S.envases || []).push({ id: uid(), cli, tipo, cant, ts: Date.now() }); done('Anotado: ' + cant + ' × ' + tipo); },
  envaseDev: d => { const cli = d.k, tipo = d.m, deb = (S.envases || []).filter(m => norm(m.cli) === norm(cli) && norm(m.tipo) === norm(tipo)).reduce((s, m) => s + (+m.cant || 0), 0); sheet(`<h3>↩️ ${esc(cli)} devolvió</h3><p class="sm mut">${esc(tipo)}: tiene ${fmt.format(deb)} afuera.</p>${fld('¿Cuántos devolvió?', 'edev', deb, 'inputmode="numeric"')}<button class="btn w p" data-a="envaseDevOk" data-k="${esc(cli)}" data-m="${esc(tipo)}">Guardar</button><button class="btn w" data-a="inbLater">Cancelar</button>`); },
  envaseDevOk: d => { const n = num(val('edev')); if (n <= 0) return toast('Pon cuántos devolvió'); (S.envases = S.envases || []).push({ id: uid(), cli: d.k, tipo: d.m, cant: -n, ts: Date.now() }); done(d.k + ' devolvió ' + n); }
});

/* ================= v1.5 · Licorería a fondo: inventario con valor, conteo y existencias desde Excel ================= */
const invRows = () => S.productos.filter(p => revIns(p)).map(p => ({ p, i: revIns(p) }));
function revImp(n, cant, min, costo) { if (!rev()) return; const p = S.productos.find(x => norm(x.n) === norm(n)); if (!p || (p.combo || []).length) return; let i = revIns(p);
  if (!i) { i = { id: uid(), n: p.n, u: 'unidades', stock: 0, min: 0, lotes: [], cu: 0, rev: true }; S.insumos.push(i); p.inv = i.id; p.receta = [{ i: i.id, q: 1 }]; }
  if (cant != null && cant >= 0) i.stock = cant; if (min > 0) i.min = min; if (costo > 0) i.cu = costo; }
/* En reventa, una hoja de inventario con precio es la lista de productos con sus existencias. */
function revTipo(t, heads) { return rev() && t === 'insumos' && xGuessMap(heads, 'carta').precio >= 0 ? 'carta' : t; }
let invF = '';
function vInv() {
  const all = invRows(), low = all.filter(x => x.i.stock > 0 && x.i.min > 0 && x.i.stock <= x.i.min), out = all.filter(x => !(x.i.stock > 0)), l = (invF === 'low' ? low : invF === 'out' ? out : all).slice().sort((a, b) => (a.p.cat || 'zz').localeCompare(b.p.cat || 'zz') || a.p.n.localeCompare(b.p.n));
  const costo = all.reduce((s, x) => s + x.i.stock * (x.i.cu || 0), 0), venta = all.reduce((s, x) => s + x.i.stock * x.p.p, 0), tab = (k, t) => '<button class="' + (invF === k ? 'on' : '') + '" data-a="invTab" data-k="' + k + '">' + t + '</button>';
  return head('Inventario', 'Cuánto queda de cada producto', true) + '<main><div class="card hero"><h2>Vale tu inventario</h2><div class="big">' + money(Math.round(costo)) + '</div><p class="sm" style="margin:.3rem 0 0">A precio de venta ' + money(venta) + ' · ' + pPl(all.length, 'producto') + '</p></div><div class="tabs">' + tab('', 'Todos') + tab('low', 'Por agotarse (' + low.length + ')') + tab('out', 'Agotados (' + out.length + ')') + '</div>' +
    (all.length > 8 ? '<input class="qb" placeholder="🔎 Buscar producto…" style="margin-bottom:.6rem">' : '') + (l.length ? '<div class="card">' + l.map((x, k) => { const st = x.i.stock, bad = !(st > 0) || (x.i.min > 0 && st <= x.i.min), cat = x.p.cat || 'Sin categoría';
      return (!k || (l[k - 1].p.cat || 'Sin categoría') !== cat ? '<h2 style="margin:' + (k ? '1rem' : '0') + ' 0 .2rem">' + esc(cat) + '</h2>' : '') + '<div class="li bli" data-n="' + esc(norm(x.p.n + ' ' + cat)) + '" data-a="ins" data-id="' + x.i.id + '"><div class="g"><b>' + esc(x.p.n) + '</b><span class="sm ' + (bad ? 'bad' : 'mut') + '">' + (!(st > 0) ? 'Agotado' : bad ? 'Toca reponer' : 'Bien') + (x.i.cu ? ' · costo ' + money(Math.round(x.i.cu)) + ' · vale ' + money(Math.round(st * x.i.cu)) : ' · falta el costo') + '</span></div><b>' + fmt.format(st) + '</b></div>'; }).join('') + '</div>' : '<div class="empty">' + (all.length ? 'Nada en esta lista.' : 'Crea tus productos y anota cuántas unidades tienes de cada uno.') + '</div>') +
    '<button class="btn w p" data-a="go" data-v="conteo">📋 Contar inventario</button><button class="btn w" data-a="prod">＋ Nuevo producto</button><button class="btn w" data-a="listaAuto">🛒 Pasar lo que falta a la lista de compras</button></main>';
}
A.invTab = d => { invF = d.k; render(); };
{ const vi2 = VIEWS.insumos; VIEWS.insumos = o => rev() ? vInv() : vi2(o); }
/* Conteo: se escribe lo que hay de verdad; la app ajusta y deja anotado lo que falta o sobra. */
function vConteo() { const l = invRows().sort((a, b) => (a.p.cat || 'zz').localeCompare(b.p.cat || 'zz') || a.p.n.localeCompare(b.p.n)), ult = (S.conteos || []).slice(-1)[0];
  return head('Contar inventario', 'Escribe lo que hay de verdad', true) + '<main><p class="sm mut">Cuenta lo que hay en el estante y escríbelo. Deja en blanco lo que no contaste. Al guardar, la app corrige las existencias y anota lo que falta o sobra.' + (ult ? ' Último conteo: ' + fdate(dkey(ult.ts)) + '.' : '') + '</p>' + (l.length > 8 ? '<input class="qb" placeholder="🔎 Buscar producto…" style="margin-bottom:.6rem">' : '') + (l.length ? '<div class="card">' + l.map((x, k) => { const cat = x.p.cat || 'Sin categoría'; return (!k || (l[k - 1].p.cat || 'Sin categoría') !== cat ? '<h2 style="margin:' + (k ? '1rem' : '0') + ' 0 .2rem">' + esc(cat) + '</h2>' : '') + '<div class="li bli" data-n="' + esc(norm(x.p.n + ' ' + cat)) + '"><div class="g"><b>' + esc(x.p.n) + '</b><span class="sm mut">Debería haber ' + fmt.format(x.i.stock) + '</span></div><input id="ct_' + x.i.id + '" inputmode="decimal" placeholder="Hay…" style="width:6.5rem;text-align:center"></div>'; }).join('') + '</div><button class="btn w p" data-a="conteoOk">Guardar conteo</button>' : '<div class="empty">Todavía no hay productos con existencias.</div>') + '</main>';
}
A.conteoOk = () => { const items = []; invRows().forEach(x => { const v = val('ct_' + x.i.id); if (v === '') return; const c = Math.max(0, dec(v)), dif = +(c - x.i.stock).toFixed(3); items.push({ n: x.p.n, antes: x.i.stock, contado: c, dif, costo: Math.round(x.i.cu || 0) }); x.i.stock = c; });
  if (!items.length) return toast('Escribe al menos una cantidad'); (S.conteos = S.conteos || []).push({ ts: Date.now(), vend: S.vend.n || '', items }); if (S.conteos.length > 60) S.conteos = S.conteos.slice(-60);
  const fa = items.filter(i => i.dif < 0), so = items.filter(i => i.dif > 0), val$ = fa.reduce((s, i) => s - i.dif * i.costo, 0); save(); V.stack.pop(); render();
  sheet('<h3>Conteo guardado</h3><p>' + pPl(items.length, 'producto contado', 'productos contados') + '.</p>' + (fa.length ? '<h2>Faltan</h2>' + fa.map(i => '<div class="xrow"><span>' + esc(i.n) + '</span><b class="bad">' + fmt.format(-i.dif) + '</b></div>').join('') + '<p class="sm">Valor de lo que falta: <b>' + money(val$) + '</b></p>' : '<p class="ok">No falta nada. ✓</p>') + (so.length ? '<h2>Sobran</h2>' + so.map(i => '<div class="xrow"><span>' + esc(i.n) + '</span><b>' + fmt.format(i.dif) + '</b></div>').join('') : '') + '<p class="sm mut">Esto sale en el reporte del vendedor de hoy.</p><button class="btn w p" data-a="inbLater">Listo</button>'); };
VIEWS.conteo = vConteo;

Object.assign(A, A_CATS, A_VCAT, A_RAP); VIEWS.rapidos = vRap; VIEWS.prap = vRap; VIEWS.buscar = vBuscar; VIEWS.pbuscar = vBuscar; P_VIEWS.push('prap', 'pbuscar');
{ const pm = VIEWS.pmenu; VIEWS.pmenu = o => pm(o).replace('<main>', '<main><button class="btn w" data-a="go" data-v="pbuscar" style="margin-bottom:.8rem">🔎 Buscar una opción</button>'); }
window.financeBack = () => { if (!$('#sheet').hidden) { closeSheet(); return true; } if (V.stack.length) { back(); return true; } if (V.tab !== 'hoy' && S.setup && LIC.active && !locked) { V.tab = 'hoy'; render(); return true; } if (V.area && S.setup && !locked && LIC.tech) { V.area = ''; V.stack = []; render(); return true; } return false; };
window.financeLock = () => { locked = true; closeSheet(); render(); };
let bkPass = '', barT = '';
window.financeBackup = (k, ok) => { if (k === 'auto') { if (ok) { S.bkTs = Date.now(); save(); } return; } if (k === 'import' && ok) { load(); for (const x in IMG) delete IMG[x]; V.stack = []; render(); } if (k === 'export' && ok) { S.bkTs = Date.now(); if (bkPass) S.bkPass = bkPass; save(); render(); } toast(ok ? (k === 'export' ? 'Copia guardada' : 'Copia recuperada') : 'No se pudo. Revisa la contraseña o el archivo.'); };

load();
/* Copia automática: una vez al día, sobre el archivo que el usuario eligió al guardar su primera copia. */
if (NB && NB.autoBackup && S.bkPass && S.ventas.length && dkey(S.bkTs || 1) !== dkey()) setTimeout(() => NB.autoBackup(S.bkPass), 3000);
locked = !!(NB && NB.hasPin());
render();

/* ================= v1.9 · Cierre de turno: caja y conteo de lo vendido en una sola pantalla ================= */
/* El turno va desde el último cierre (sirve para turnos de noche). La app ya sumó las ventas: no hay que revisar recibo por recibo. */
let CZ = { base: null, cash: '', cnt: {}, all: false };
const czDesde = () => { const u = (S.cierres || []).filter(c => c.ts).slice(-1)[0], h = new Date(); h.setHours(0, 0, 0, 0); return u ? u.ts : h.getTime(); };
function czTurno() { const d = czDesde(), v = S.ventas.filter(x => x.ts > d && vendMine(x)), g = S.gastos.filter(x => x.ts > d && !['Retiro', 'Ahorro'].includes(x.cat)), r = { d, n: v.length, total: 0, efectivo: 0, transfer: 0, fiado: 0, sold: {}, soldM: {} };
  v.forEach(x => { r.total += x.total; r[x.pago] = (r[x.pago] || 0) + x.total; x.items.forEach(i => { r.sold[i.pid] = (r.sold[i.pid] || 0) + i.c; r.soldM[i.pid] = (r.soldM[i.pid] || 0) + (+i.p || 0) * i.c; }); });
  r.gastos = g.reduce((a, x) => a + x.m, 0); r.gEf = g.filter(x => x.medio !== 'transfer').reduce((a, x) => a + x.m, 0); return r; }
/* Lo vendido del turno, por producto (nombre, cantidad y plata), de mayor plata a menor. */
function czSold(r) { return Object.keys(r.sold).map(pid => { const p = byId(S.productos, pid); return { n: p ? p.n : 'Valor suelto', c: r.sold[pid], m: (r.soldM || {})[pid] || 0 }; }).filter(x => x.c > 0).sort((a, b) => b.m - a.m || b.c - a.c); }
/* «4 de 50, 6 de 20 y 15 mil en monedas» → 335000 */
function czPlata(t) { t = String(t || '').toLowerCase().replace(/\$/g, ' '); let tot = 0, hit = false;
  t = t.replace(/(\d+)\s+(?:billetes?\s+)?de\s+(\d+)(?:\s*mil)?/g, (m, a, b) => { b = +b; if (![1, 2, 5, 10, 20, 50, 100, 1000, 2000, 5000, 10000, 20000, 50000, 100000].includes(b)) return m; tot += a * (b < 1000 ? b * 1000 : b); hit = true; return ' '; });
  const k = t.match(/(\d+(?:[.,]\d+)?)\s*mil\b/), e = t.match(/\d{1,3}(?:[.,]\d{3})+|\d{4,}/); if (k) { tot += Math.round(parseFloat(k[1].replace(',', '.')) * 1000); hit = true; } else if (e) { tot += +e[0].replace(/[.,]/g, ''); hit = true; }
  return hit ? tot : null; }
function czKeep() { const b = document.getElementById('czb'), c = document.getElementById('czc'); if (b) CZ.base = num(b.value); if (c) CZ.cash = c.value; document.querySelectorAll('[data-cz]').forEach(e => { CZ.cnt[e.dataset.cz] = e.value; }); }
function vCierre() { const r = czTurno(), base = CZ.base == null ? (S.vend.base || S.base || 0) : CZ.base, esp = base + r.efectivo - r.gEf, has = CZ.cash !== '', df = has ? num(CZ.cash) - esp : null;
  const rows = rev() ? invRows().filter(x => CZ.all || r.sold[x.p.id]).sort((a, b) => a.p.n.localeCompare(b.p.n)) : [], row = (a, b) => '<div class="xrow"><span>' + a + '</span><b>' + b + '</b></div>';
  const sold = czSold(r);
  return head('Cierre de turno', 'Desde ' + (dkey(r.d) === dkey() ? '' : fdate(dkey(r.d)) + ' ') + hhmm(r.d), true) + '<main><p class="sm mut">La app ya sumó todas las ventas del turno: no hay que revisar recibo por recibo. Solo cuenta la plata y lo que queda de lo que se vendió.</p>' +
    '<div class="card"><h2>1 · Lo vendido en el turno</h2>' + row(pPl(r.n, 'venta'), money(r.total)) + row('Efectivo', money(r.efectivo)) + row('Transferencia', money(r.transfer)) + (r.fiado ? row('Fiado', money(r.fiado)) : '') + row('Gastos', money(r.gastos)) + '</div>' +
    (sold.length ? '<div class="card"><h2>Lo que se vendió, uno por uno</h2><p class="sm mut">Cuántos de cada cosa salieron y cuánta plata entró por cada uno.</p>' + sold.map(x => row(esc(x.n) + ' <span class="sm mut">×' + fmt.format(x.c) + '</span>', money(x.m))).join('') + '</div>' : '') +
    '<div class="card"><h2>2 · Cuadrar la caja</h2>' + fld('Base (con cuánto se empezó)', 'czb', base || '', 'inputmode="numeric"') + fld('Plata contada en efectivo', 'czc', CZ.cash, 'inputmode="numeric"') + fld('O escríbela por billetes', 'czt', '', 'placeholder="4 de 50, 6 de 20 y 15 mil en monedas"') + '<button class="btn w" data-a="czSumar">Sumar y cuadrar</button>' + row('En efectivo debe haber', money(esp)) + (has ? '<p class="center ' + (df < 0 ? 'bad' : 'ok') + '" style="font-size:1.15rem;font-weight:700">' + (df === 0 ? 'La caja cuadra ✓' : df < 0 ? 'Faltan ' + money(-df) : 'Sobran ' + money(df)) + '</p>' : '') + '</div>' +
    (rev() ? '<div class="card"><h2>3 · Contar lo que queda</h2><div class="tabs"><button class="' + (CZ.all ? '' : 'on') + '" data-a="czScope" data-k="0">Solo lo vendido (' + Object.keys(r.sold).filter(k => invRows().some(x => x.p.id === k)).length + ')</button><button class="' + (CZ.all ? 'on' : '') + '" data-a="czScope" data-k="1">Todo</button></div>' + (rows.length ? rows.map(x => '<div class="li"><div class="g"><b>' + esc(x.p.n) + '</b><span class="sm mut">Vendido ' + fmt.format(r.sold[x.p.id] || 0) + ' · debe haber ' + fmt.format(x.i.stock) + '</span></div><input data-cz="' + x.i.id + '" value="' + esc(CZ.cnt[x.i.id] || '') + '" inputmode="decimal" placeholder="Hay" style="width:5.5rem;text-align:right"></div>').join('') : '<p class="sm mut">En este turno no se vendió nada del inventario.</p>') + '</div>' : '') +
    '<button class="btn w p" data-a="czOk">🔐 Cerrar turno y guardar</button></main>'; }
function czTxt(c) { return '🔐 CIERRE DE TURNO\n' + (c.vend ? 'Vendedor: ' + c.vend + '\n' : '') + (S.negocio ? 'Negocio: ' + S.negocio + '\n' : '') + fdate(c.d) + ' ' + hhmm(c.ts) + '\n\nVentas: ' + c.n + ' por ' + money(c.total) + '\n  Efectivo: ' + money(c.ef) + '\n  Transferencia: ' + money(c.tr) + (c.fi ? '\n  Fiado: ' + money(c.fi) : '') + '\nGastos: ' + money(c.gastos) + '\nBase: ' + money(c.base) + '\nEn caja debe haber: ' + money(c.esp) + (c.contado == null ? '' : '\nContado: ' + money(c.contado) + '\n' + (c.contado === c.esp ? 'La caja cuadra ✓' : c.contado < c.esp ? 'FALTAN ' + money(c.esp - c.contado) : 'SOBRAN ' + money(c.contado - c.esp))) + (c.sold && c.sold.length ? '\n\nLO QUE SE VENDIÓ\n' + c.sold.map(i => '  ' + fmt.format(i.c) + ' x ' + i.n + ' — ' + money(i.m)).join('\n') : '') + (c.items && c.items.length ? '\n\nINVENTARIO (' + c.items.length + ' contados)\n' + (c.items.filter(i => i.dif).map(i => (i.dif < 0 ? 'Faltan ' : 'Sobran ') + fmt.format(Math.abs(i.dif)) + ' de ' + i.n).join('\n') || 'Todo cuadra ✓') + (c.falt ? '\nValor de lo que falta: ' + money(c.falt) : '') : ''); }
Object.assign(A, {
  czSumar: () => { czKeep(); const t = val('czt'); if (t) { const n = czPlata(t); if (n == null) return toast('No entendí. Ejemplo: 4 de 50, 6 de 20 y 15 mil'); CZ.cash = String(n); } else if (CZ.cash === '') return toast('Escribe la plata contada'); render(); },
  czScope: d => { czKeep(); CZ.all = d.k === '1'; render(); },
  czOk: () => { czKeep(); const r = czTurno(), base = CZ.base == null ? (S.vend.base || S.base || 0) : CZ.base, esp = base + r.efectivo - r.gEf, items = [];
    if (rev()) invRows().forEach(x => { const v = CZ.cnt[x.i.id]; if (v == null || v === '') return; const c = Math.max(0, dec(v)), dif = +(c - x.i.stock).toFixed(3); items.push({ n: x.p.n, antes: x.i.stock, contado: c, dif, costo: Math.round(x.i.cu || 0) }); x.i.stock = c; });
    if (!r.n && !r.gastos && CZ.cash === '' && !items.length) return toast('No hay nada que cerrar en este turno');
    if (items.length) { (S.conteos = S.conteos || []).push({ ts: Date.now(), vend: S.vend.n || '', items }); if (S.conteos.length > 60) S.conteos = S.conteos.slice(-60); }
    const c = { ts: Date.now(), d: dkey(), vend: S.vend.n || '', base, contado: CZ.cash === '' ? null : num(CZ.cash), esp, n: r.n, total: r.total, ef: r.efectivo, tr: r.transfer, fi: r.fiado, gastos: r.gastos, items, sold: czSold(r), falt: items.reduce((a, i) => a + (i.dif < 0 ? -i.dif * i.costo : 0), 0) };
    if (c.contado == null) { c.contado = esp; c.sinContar = true; }
    S.cierres.push(c); S.base = base; if (S.cierres.length > 200) S.cierres = S.cierres.slice(-200); CZ = { base: null, cash: '', cnt: {}, all: false }; save(); V.stack.pop(); render();
    const df = c.sinContar ? null : c.contado - c.esp; sheet('<h3>Turno cerrado</h3>' + (df == null ? '<p class="mut">No contaste la plata; quedó anotado lo que debe haber: ' + money(c.esp) + '.</p>' : '<p class="' + (df < 0 ? 'bad' : 'ok') + '" style="font-size:1.1rem;font-weight:700">' + (df === 0 ? 'La caja cuadra ✓' : df < 0 ? 'Faltan ' + money(-df) : 'Sobran ' + money(df)) + '</p>') + '<div class="xrow"><span>' + pPl(c.n, 'venta') + '</span><b>' + money(c.total) + '</b></div>' + (items.length ? '<div class="xrow"><span>Inventario contado</span><b class="' + (c.falt ? 'bad' : 'ok') + '">' + (c.falt ? 'Falta ' + money(c.falt) : 'Cuadra ✓') + '</b></div>' : '') + '<button class="btn w p" data-a="czShare">📤 Enviar el cierre al jefe</button><button class="btn w" data-a="inbLater">Listo</button>'); },
  czShare: () => { const c = S.cierres.slice(-1)[0]; if (!c) return; const t = czTxt(c); NB ? NB.share(t) : toast(t); }
});
VIEWS.cierre = vCierre;

/* ================= v1.10 · Buscador de funciones, «ver todo» por categorías y guía completa =================
   🔍 en la cabecera de cada pantalla. Escribir busca en vivo entre todas las funciones; vacío muestra todo por categorías.
   Cada resultado se abre con un toque real sobre un botón, así pasa por los mismos permisos (licencia, modo vendedor). */
let EX = [];
function exploreGroups() {
  const g = [], ok = m => LIC.tech || licOk(m), add = (n, ar, it, ic) => { it = (it || []).filter(Boolean); if (g.some(x => x[0] === n)) n += ' generales'; if (it.length) g.push([n, it.map(t => ({ e: t[0], n: t[1], x: t[2] || '', a: t[3], v: t[4] || '', m: t[5] || '', ar })), ic || it[0][0]]); };
  const enP = V.area === 'P', enN = V.area === 'N' || V.area === 'F';
  if (enN && ok('N')) { if (biz()) { add('Lo de todos los días', 'N', S.vlock ? [['💵', 'Vender', 'Tocar la carta y cobrar', 'tab', 'vender']] : rapFix()); cats().forEach(c => add(c.n, 'N', c.it, c.e)); }
    if (!S.vlock && (!biz() || S.modos.personal)) add('Mis finanzas', '', [['👛', 'Mis finanzas', 'Mi plata personal', 'area', biz() ? 'F' : 'N']]); }
  if (enP && !S.vlock && ok('P')) { add('Lo de todos los días', 'P', rapPFix(), '💸'); pGrps().forEach(c => add(c.n, 'P', c.it, c.e)); }
  if (!S.vlock) { add('Ajustes', '', SET_META().map(r => [r[1], r[2], r[3], 'setsec', r[0]]), '⚙️');
    add('Ayuda', '', [['🧭', 'Guía paso a paso', 'Recorre toda la app con explicación', 'tour'], ['📖', 'Guía de la app', 'Cómo se hace cada cosa', 'go', 'guia'], ['ℹ️', 'Acerca de', 'Versión y soporte', 'go', 'acerca']], '❓');
    if (LIC.tech) add('Técnico', '', [['🧭', 'Tipos de negocio', 'Ver otro negocio de muestra', 'area', ''], ['🧰', 'Gerencia', 'Licencias de Mobile', 'go', 'ger']], '🧰'); }
  return g;
}
/* Vacío: menús por tipo de acción. Al tocar uno, su submenú con «‹ Menús». Con texto: búsqueda plana en todo. */
let EXM = null;
const exRow = t => { EX.push(t); return '<div class="li" data-a="exGo" data-i="' + (EX.length - 1) + '"><span style="font-size:1.4rem">' + t.e + '</span><div class="g"><b>' + esc(t.n) + '</b><span class="sm mut">' + esc(t.x) + '</span></div><span class="mut">›</span></div>'; };
function exHtml(q) { q = norm(q || ''); EX = []; let h = ''; const G = exploreGroups();
  if (!q && EXM && !G.some(x => x[0] === EXM)) EXM = null;
  if (!q && !EXM) return '<div class="grid" style="margin-top:.8rem">' + G.map(x => '<button class="tile" data-a="exMenu" data-k="' + esc(x[0]) + '"><span class="e">' + x[2] + '</span>' + esc(x[0]) + '<small>' + x[1].length + (x[1].length === 1 ? ' opción' : ' opciones') + '</small></button>').join('') + '</div>';
  if (!q) { const x = G.find(y => y[0] === EXM); return '<button class="btn w" data-a="exMenu" data-k="" style="margin-top:.8rem;text-align:left">‹ Menús</button><h4 style="margin:.9rem 0 .3rem">' + x[2] + ' ' + esc(x[0]) + '</h4>' + x[1].map(exRow).join(''); }
  G.forEach(([cat, it]) => { const r = it.filter(t => !q || norm(t.n + ' ' + t.x + ' ' + cat).includes(q)); if (!r.length) return;
    h += '<h4 style="margin:.9rem 0 .3rem;opacity:.75;font-size:.85rem;text-transform:uppercase;letter-spacing:.04em">' + esc(cat) + '</h4>' + r.map(t => { EX.push(t); return '<div class="li" data-a="exGo" data-i="' + (EX.length - 1) + '"><span style="font-size:1.4rem">' + t.e + '</span><div class="g"><b>' + esc(t.n) + '</b><span class="sm mut">' + esc(t.x) + '</span></div><span class="mut">›</span></div>'; }).join(''); });
  return h || '<p class="mut" style="margin-top:1rem">No encontré nada con esas palabras. Prueba con otra, o borra para ver todo.</p>'; }
A.exMenu = d => { EXM = d.k || null; const i = document.getElementById('exq'), r = document.getElementById('exr'); if (i) i.value = ''; if (r) r.innerHTML = exHtml(''); const b = document.getElementById('sheetbox'); if (b) b.scrollTop = 0; };
A.explorar = () => { EXM = null; sheet('<h3>🔍 Buscar una función</h3><p class="sm mut">Toca arriba para escribir, o entra a un menú: ahí está todo lo que tiene la app, ordenado por lo que quieres hacer.</p><input id="exq" readonly data-a="exFocus" autocomplete="off" placeholder="Escribe: caja, fiado, copia, precios…"><div id="exr">' + exHtml('') + '</div>'); };
A.exFocus = () => { const i = document.getElementById('exq'); if (i && i.readOnly) { i.readOnly = false; i.blur(); i.focus(); } };
A.exGo = d => { const t = EX[+d.i]; if (!t) return; closeSheet(); GUIDE = null;
  if (t.ar && V.area !== t.ar) { V.area = t.ar; S.area = t.ar; V.stack = []; V.tab = 'hoy'; save(); render(); }
  const b = document.createElement('button'); b.hidden = true; b.dataset.a = t.a; b.dataset.v = t.v; b.dataset.m = t.m; b.dataset.k = t.v; (document.getElementById('app') || document.body).appendChild(b); b.click(); b.remove(); };
document.addEventListener('input', e => { if (e.target.id === 'exq') { const r = document.getElementById('exr'); if (r) r.innerHTML = exHtml(e.target.value); } });
/* Guía completa: lo principal y, además, un paso por cada grupo del Menú, de Préstamos y de Ajustes. */
function guideSteps() { if (GUIDE ? GUIDE.P : V.area === 'P') return guideP(); const b = guideBase(), end = b.pop(), ok = m => LIC.tech || licOk(m), lst = it => it.filter(Boolean).map(t => t[1]).join(', ') + '.', out = [];
  b.forEach((st, k) => { out.push(st); if (k === 2) out.push({ t: 'Buscar cualquier función', area: st.area, tab: 'hoy', sel: 'header [data-a="explorar"]', x: 'La lupa 🔍 está arriba en todas las pantallas. Escribe lo que necesitas y te lleva directo. Sin escribir, te muestra menús y submenús con todo lo que tiene la app.' }); });
  if (ok('N') && biz()) { const nm = cats().filter(c => c.it).map(c => c.n); if (nm.length) out.push({ t: 'El Menú: todo por temas', area: 'N', tab: 'mas', sel: '#nav [data-v="mas"]', x: 'En el Menú (☰) está el resto, ordenado: ' + nm.join(', ') + '. Toca un tema para ver sus opciones.' }); }
  out.push({ t: 'Ajustes y copia', area: ok('N') ? 'N' : 'P', tab: 'mas', sel: '#nav [data-v="mas"]', x: 'En el Menú entras a Ajustes: apariencia, copia de seguridad en Drive, impresora, PIN y tu licencia.' });
  out.push(end); return out; }

/* ================= v1.11 · Vendedores: recibir reportes y perfil de cada uno =================
   Cada vendedor manda desde su teléfono el archivo de su reporte (Reporte del día). El dueño lo abre aquí:
   Finance suma ventas, gastos y fiados a nombre de ese vendedor, descuenta lo vendido y no repite lo ya integrado. */
let VR = null;
const vrCsv = t => { const R = []; let r = [], c = '', q = false; t = String(t).replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; } else if (ch === '"') q = true; else if (ch === ';') { r.push(c); c = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; if (r.some(x => x !== '')) R.push(r); r = []; } else c += ch; }
  r.push(c); if (r.some(x => x !== '')) R.push(r); return R; };
const vrIs = t => /^\uFEFF?Tipo;Fecha;Hora;Vendedor;Negocio;Recibo;/i.test(String(t).slice(0, 80));
const vrTs = (f, h) => { const m = String(f).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/), k = String(h || '').match(/^(\d{1,2}):(\d{2})/); return m ? new Date(+m[3], +m[2] - 1, +m[1], k ? +k[1] : 12, k ? +k[2] : 0).getTime() : 0; };
function vrParse(name, text) { const rows = vrCsv(text).slice(1), o = { name, vend: '', k: '', ventas: [], gastos: [], dup: 0, total: 0, entrega: null, base: 0, falt: 0, err: '' }, g = new Map();
  const pago = x => /transf/i.test(x) ? 'transfer' : /fiad/i.test(x) ? 'fiado' : 'efectivo';
  rows.forEach(r => { const tp = r[0], ts = vrTs(r[1], r[2]); if (!o.vend && r[3]) o.vend = r[3].trim(); if (!o.k && ts) o.k = dkey(ts);
    if (tp === 'VENTA' && ts) { const mk = 'vr|' + norm(r[3]) + '|' + r[1] + '|' + r[2] + '|' + r[5]; let v = g.get(mk); if (!v) { v = { mk, ts, vend: r[3].trim(), pago: pago(r[11]), cli: (r[12] || '').trim(), items: [] }; g.set(mk, v); } v.items.push({ n: r[6], c: dec(r[8]) || 1, p: num(r[9]) }); }
    else if (tp === 'GASTO' && ts) o.gastos.push({ mk: 'vr|' + norm(r[3]) + '|' + r[1] + '|' + r[2] + '|' + norm(r[6]) + '|' + r[10], ts, c: r[6], cat: r[7] || 'Otros', m: num(r[10]), medio: pago(r[11]) === 'transfer' ? 'transfer' : 'efectivo' });
    else if (tp === 'RESUMEN') { if (/entregar/i.test(r[6])) o.entrega = num(r[10]) * (/^-/.test(r[10]) ? -1 : 1); if (/base/i.test(r[6])) o.base = num(r[10]); }
    else if (tp === 'CONTEO' && dec(r[8]) < 0) o.falt += Math.abs(num(r[10])); });
  if (!o.vend) o.err = 'El reporte no dice de qué vendedor es.';
  const seenV = new Set(S.ventas.map(v => v.mk).filter(Boolean)), seenG = new Set(S.gastos.map(x => x.mk).filter(Boolean));
  g.forEach(v => { if (seenV.has(v.mk)) return o.dup++; v.total = v.items.reduce((a, i) => a + i.c * i.p, 0); o.total += v.total; o.ventas.push(v); });
  o.gastos = o.gastos.filter(x => seenG.has(x.mk) ? (o.dup++, false) : true); return o; }
function vrApply(o) { const pn = new Map(S.productos.map(p => [norm(p.n), p])); let fi = 0;
  o.ventas.forEach(v => { let costo = 0; const items = v.items.map(i => { const p = pn.get(norm(i.n)); if (p) { costo += (p.costo || 0) * i.c; const ins = rev() ? revIns(p) : null; if (ins) ins.stock = Math.max(0, +(ins.stock - i.c).toFixed(3)); } return { pid: p ? p.id : '', n: i.n, p: i.p, c: i.c }; });
    S.ventas.push({ id: uid(), num: ++S.nfac, ts: v.ts, vend: v.vend, prop: 0, mes: '', dom: false, dir: '', costo, items, total: v.total, desc: 0, pago: v.pago, mesa: '', cli: v.cli, ref: '', mk: v.mk });
    if (v.pago === 'fiado' && v.cli) { let c = S.clientes.find(x => norm(x.n) === norm(v.cli)); if (!c) { c = { id: uid(), n: v.cli, tel: '', movs: [] }; S.clientes.push(c); } c.movs.push({ ts: v.ts, m: v.total, t: 'fiado' }); fi++; } });
  o.gastos.forEach(x => S.gastos.push({ id: uid(), ts: x.ts, c: x.c, m: x.m, cat: x.cat, medio: x.medio, vend: o.vend, mk: x.mk }));
  S.ventas.sort((a, b) => a.ts - b.ts); vendAdd(o.vend);
  S.vreps = (S.vreps || []).filter(r => !(r.vend === o.vend && r.k === o.k)); S.vreps.push({ ts: Date.now(), vend: o.vend, k: o.k, n: o.ventas.length, total: o.total, entrega: o.entrega, base: o.base, falt: o.falt }); if (S.vreps.length > 400) S.vreps = S.vreps.slice(-400); save(); return fi; }
{ const x0 = xLoad; xLoad = function (name, buf) { let t = ''; try { if (/\.csv$/i.test(name || '')) t = new TextDecoder('utf-8').decode(buf); } catch (e) {}
    if (!t || !vrIs(t)) return x0(name, buf);
    if (S.vlock) return toast('Los reportes los integra el jefe');
    VR = vrParse(name, t); const o = VR; if (o.err) return toast(o.err);
    sheet('<h3>📥 Reporte de ' + esc(o.vend) + '</h3><p class="sm mut">' + (o.k ? fdate(o.k) : '') + ' · ' + esc(name) + '</p>' + (o.ventas.length || o.gastos.length ? '<div class="xrow"><span>Ventas nuevas</span><b>' + o.ventas.length + ' · ' + money(o.total) + '</b></div><div class="xrow"><span>Gastos nuevos</span><b>' + o.gastos.length + ' · ' + money(o.gastos.reduce((a, x) => a + x.m, 0)) + '</b></div>' + (o.entrega != null ? '<div class="xrow"><span>Efectivo que debe entregar</span><b>' + money(o.entrega) + '</b></div>' : '') + (o.falt ? '<div class="xrow"><span>Faltante en el conteo</span><b>' + money(o.falt) + '</b></div>' : '') + (o.dup ? '<p class="sm mut">' + o.dup + ' registros ya estaban integrados y no se repiten.</p>' : '') + '<p class="sm mut">Todo queda a nombre de ' + esc(o.vend) + (rev() ? ' y lo vendido se descuenta de tu inventario' : '') + '.</p><button class="btn w p" data-a="vrOk">Integrar a mi negocio</button>' : '<p>Este reporte ya estaba integrado completo. No hay nada nuevo.</p>') + '<button class="btn w" data-a="closeSheet">Cerrar</button>'); }; }
A.vrOk = () => { const o = VR; if (!o) return; VR = null; vrApply(o); closeSheet(); if (cur().v !== 'vendedor') { if (cur().v !== 'vendedores') V.stack.push({ v: 'vendedores' }); V.stack.push({ v: 'vendedor', n: o.vend }); } render(); toast('Reporte de ' + o.vend + ' integrado ✓'); };
if (!A.closeSheet) A.closeSheet = () => closeSheet();
const vdNames = () => [...new Set((S.vends || []).concat(S.ventas.map(v => v.vend), (S.vreps || []).map(r => r.vend)).filter(Boolean))];
function vdStats(n, d0, d1) { const v = S.ventas.filter(x => x.vend === n && x.ts >= d0 && x.ts < d1), r = { v, n: v.length, total: 0, efectivo: 0, transfer: 0, fiado: 0, pr: {}, dias: {} };
  v.forEach(x => { r.total += x.total; r[x.pago] = (r[x.pago] || 0) + x.total; const k = dkey(x.ts), d = r.dias[k] = r.dias[k] || { n: 0, t: 0 }; d.n++; d.t += x.total; x.items.forEach(i => { const o = r.pr[i.n] = r.pr[i.n] || { c: 0, m: 0 }; o.c += i.c; o.m += i.c * i.p; }); });
  r.g = S.gastos.filter(x => x.vend === n && x.ts >= d0 && x.ts < d1); r.gastos = r.g.reduce((a, x) => a + x.m, 0);
  r.reps = (S.vreps || []).filter(x => x.vend === n && x.k >= dkey(d0) && x.k < dkey(d1)); r.cz = (S.cierres || []).filter(c => c.vend === n && c.ts >= d0 && c.ts < d1);
  r.falt = r.reps.reduce((a, x) => a + (x.falt || 0), 0) + r.cz.reduce((a, c) => a + (c.falt || 0), 0); r.dif = r.cz.reduce((a, c) => a + (c.contado == null || c.sinContar ? 0 : c.contado - c.esp), 0); return r; }
let vdPer = 'mes';
const vdRango = () => { const a = new Date(); a.setHours(0, 0, 0, 0); const fin = a.getTime() + 864e5; if (vdPer === 'semana') a.setDate(a.getDate() - 6); else if (vdPer === 'mes') a.setDate(1); return [a.getTime(), fin]; };
const vdTabs = () => '<div class="tabs">' + [['dia', 'Hoy'], ['semana', '7 días'], ['mes', 'Este mes']].map(t => '<button class="' + (vdPer === t[0] ? 'on' : '') + '" data-a="vdPer" data-k="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
function vVendedores() { const [d0, d1] = vdRango(), L = vdNames().map(n => [n, vdStats(n, d0, d1)]).sort((a, b) => b[1].total - a[1].total), tot = L.reduce((a, x) => a + x[1].total, 0);
  return head('Vendedores', 'Lo que hizo cada uno', true) + '<main><div class="card"><h2>📥 Recibir el reporte de un vendedor</h2><p class="sm mut">Cada vendedor manda su archivo desde su teléfono (Menú › Mi turno › Reporte del día › Enviar archivo). Ábrelo aquí y Finance suma todo a su nombre, sin repetir.</p><button class="btn w p" data-a="vrPick">Elegir el archivo del reporte</button></div>' + vdTabs() + (L.length ? '<div class="card">' + L.map(x => '<div class="li" data-a="vdGo" data-n="' + esc(x[0]) + '"><span style="font-size:1.4rem">🧑‍💼</span><div class="g"><b>' + esc(x[0]) + '</b><span class="sm mut">' + pPl(x[1].n, 'venta') + (tot ? ' · ' + Math.round(x[1].total / tot * 100) + '% del total' : '') + '</span></div><b>' + money(x[1].total) + '</b></div>').join('') + '</div>' : '<div class="card"><p class="mut">Todavía no hay vendedores. Aparecen solos cuando integras el primer reporte, o cuando escribes el nombre en «Vendedor y reporte».</p></div>') + '</main>'; }
const vdTxt = (n, r) => '🧑‍💼 ' + n + (S.negocio ? ' · ' + S.negocio : '') + '\n' + { dia: 'Hoy', semana: 'Últimos 7 días', mes: 'Este mes' }[vdPer] + '\n\nVentas: ' + r.n + '\nTotal vendido: ' + money(r.total) + '\n  Efectivo: ' + money(r.efectivo) + '\n  Transferencia: ' + money(r.transfer) + '\n  Fiado: ' + money(r.fiado) + '\nGastos: ' + money(r.gastos) + (r.falt ? '\nFaltantes de inventario: ' + money(r.falt) : '') + (r.dif ? '\nDiferencia de caja: ' + money(r.dif) : '');
function vVendedor(o) { const n = o.n, [d0, d1] = vdRango(), r = vdStats(n, d0, d1), pr = Object.entries(r.pr).sort((a, b) => b[1].m - a[1].m).slice(0, 8), dias = Object.entries(r.dias).sort((a, b) => b[0] < a[0] ? -1 : 1);
  const row = (a, b) => '<div class="xrow"><span>' + a + '</span><b>' + b + '</b></div>';
  return head(n, 'Perfil del vendedor', true) + '<main>' + vdTabs() + '<div class="card hero"><h2>Vendido</h2><div class="big">' + money(r.total) + '</div><p class="sm" style="margin:.3rem 0 0">' + pPl(r.n, 'venta') + (r.n ? ' · promedio ' + money(Math.round(r.total / r.n)) : '') + '</p></div><div class="card">' + row('Efectivo', money(r.efectivo)) + row('Transferencia', money(r.transfer)) + row('Fiado', money(r.fiado)) + row('Gastos que reportó', money(r.gastos)) + row('Faltantes de inventario', money(r.falt)) + row('Diferencia de caja en cierres', (r.dif > 0 ? '+' : '') + money(r.dif)) + '</div>'
    + (dias.length ? '<div class="card"><h2>Día por día</h2>' + dias.map(d => row(fdate(d[0]) + ' · ' + pPl(d[1].n, 'venta'), money(d[1].t))).join('') + '</div>' : '')
    + (pr.length ? '<div class="card"><h2>Lo que más vendió</h2>' + pr.map(p => row(fmt.format(p[1].c) + ' × ' + esc(p[0]), money(p[1].m))).join('') + '</div>' : '')
    + (r.reps.length ? '<div class="card"><h2>Reportes recibidos</h2>' + r.reps.slice().reverse().map(x => row(fdate(x.k) + ' · ' + pPl(x.n, 'venta'), money(x.total) + (x.entrega != null ? ' · entrega ' + money(x.entrega) : ''))).join('') + '</div>' : '')
    + (r.cz.length ? '<div class="card"><h2>Cierres de turno</h2>' + r.cz.slice().reverse().map(c => row(fdate(c.d) + ' · ' + hhmm(c.ts), c.contado == null || c.sinContar ? 'sin contar' : (c.contado - c.esp === 0 ? 'cuadró' : (c.contado - c.esp > 0 ? 'sobran ' : 'faltan ') + money(Math.abs(c.contado - c.esp))))).join('') + '</div>' : '')
    + (r.g.length ? '<div class="card"><h2>Gastos</h2>' + r.g.slice().reverse().map(x => row(fdate(dkey(x.ts)) + ' · ' + esc(x.c), money(x.m))).join('') + '</div>' : '')
    + '<button class="btn w" data-a="vdShare" data-n="' + esc(n) + '">📤 Compartir este resumen</button><button class="btn w" data-a="vrPick">📥 Integrar otro reporte</button></main>'; }
A.vdPer = d => { vdPer = d.k; render(); };
A.vdShare = d => { const [d0, d1] = vdRango(), t = vdTxt(d.n, vdStats(d.n, d0, d1)); NB && NB.share ? NB.share(t) : toast(t); };
VIEWS.vendedores = vVendedores; VIEWS.vendedor = vVendedor;
A.vdGo = d => go('vendedor', { n: d.n });
A.vrPick = () => { xlInb = ''; if (NB && NB.pickSheet) NB.pickSheet(); else toast('Abre el archivo del reporte desde el teléfono'); };

/* ================= v1.11 · Cada negocio es su propia aplicación =================
   Técnico: elige el negocio en «Tipos de negocio» y solo ve lo de ese. Cliente: queda fijo en el que eligió al empezar. */
function cliArea() { if (!S.fijo) { S.fijo = S.area === 'P' || S.area === 'N' ? S.area : sMod(); if (!licOk(S.fijo) && licOk(S.fijo === 'P' ? 'N' : 'P')) S.fijo = S.fijo === 'P' ? 'N' : 'P'; save(); } return S.fijo; }
function guideP() { const lst = it => it.filter(Boolean).map(t => t[1]).join(', ') + '.', m = SET_META(), o = [
    { t: 'Bienvenido a Finance', area: 'P', x: 'Te muestro paso a paso cómo llevar tus préstamos y cobros sin cuaderno. Puedes salir cuando quieras con «Saltar».' },
    { t: 'Tu cartera de hoy', area: 'P', sel: '#app main .card', x: 'Aquí ves a quién cobrar hoy, lo atrasado y cuánto capital tienes colocado.' },
    { t: 'La barra de abajo', area: 'P', sel: '#nav', x: 'Cobrar hoy, clientes, préstamos y el Menú con todo lo demás.' },
    { t: 'Buscar cualquier función', area: 'P', sel: 'header [data-a="explorar"]', x: 'La lupa 🔍 está arriba en todas las pantallas. Escribe lo que necesitas y te lleva directo. Sin escribir, te muestra menús y submenús con todo.' },
    { t: 'Lo de todos los días', area: 'P', x: 'Aquí encuentras: ' + lst(rapPFix()) }];
  pGrps().forEach(c => o.push({ t: 'Menú › ' + c.n, area: 'P', x: 'Aquí encuentras: ' + lst(c.it) }));
  for (let i = 0; i < m.length; i += 4) o.push({ t: 'Ajustes (' + (i / 4 + 1) + ')', area: 'P', x: m.slice(i, i + 4).map(r => r[2] + ': ' + r[3].charAt(0).toLowerCase() + r[3].slice(1)).join('. ') + '.' });
  o.push({ t: '¡Listo!', area: 'P', x: 'Eso es todo. Puedes repetir esta guía cuando quieras desde la lupa 🔍 › Ayuda.' }); return o; }
{ const t0 = A.tour; A.tour = d => { const P = V.area === 'P'; t0(d); if (GUIDE) { GUIDE.P = P; if (P) guideGo(); } }; }

/* ================= v1.11 · Licorería y tienda: venta rápida con cantidad, cajas y precio =================
   Se escriben pocas letras («mede») y salen los productos; al tocar uno se pone la cantidad (unidades o cajas/pacas) y se confirma el precio.
   El precio es fijo, salvo en los productos marcados «Dejar cambiar el precio al vender». */
let RV = null;
const rvInfo = () => { const p = byId(S.productos, RV.id), i = revIns(p) || {}, cj = i.caja > 1 ? i.caja : 0, box = !!(RV.u && cj), base = box ? (p.pc || p.p * cj) : p.p; return { p, i, cj, box, base, pr: p.libre && RV.p != null ? RV.p : base }; };
function rvSheet() { const x = rvInfo(), p = x.p, st = x.i.stock;
  sheet('<h3>' + esc(p.n) + '</h3><p class="sm mut">' + (st == null ? '' : st > 0 ? 'Quedan ' + fmt.format(st) + (x.cj && st >= x.cj ? ' · ' + pPl(Math.floor(st / x.cj), 'caja') + (st % x.cj ? ' y ' + fmt.format(+(st % x.cj).toFixed(3)) + ' sueltas' : '') : '') : 'Agotado en el inventario') + '</p>'
    + (x.cj ? '<div class="tabs"><button class="' + (x.box ? '' : 'on') + '" data-a="rvU" data-k="0">Unidades</button><button class="' + (x.box ? 'on' : '') + '" data-a="rvU" data-k="1">Cajas o pacas de ' + x.cj + '</button></div>' : '')
    + '<label for="rvc">¿Cuántas' + (x.box ? ' cajas o pacas' : '') + '?</label><div class="row" style="gap:.4rem"><button class="btn" data-a="rvQ" data-d="-1" style="min-width:3.2rem">−</button><input id="rvc" class="g" inputmode="decimal" autocomplete="off" value="' + RV.c + '" style="text-align:center;font-size:1.3rem"><button class="btn" data-a="rvQ" data-d="1" style="min-width:3.2rem">＋</button></div>'
    + (p.libre ? fld('Precio por ' + (x.box ? 'caja o paca' : 'unidad') + ' (puedes cambiarlo)', 'rvp', x.pr, 'inputmode="numeric"') : '<div class="xrow" style="margin-top:.7rem"><span>Precio por ' + (x.box ? 'caja o paca' : 'unidad') + ' (fijo)</span><b>' + money(x.pr) + '</b></div>')
    + '<div class="xrow"><span>Total</span><b id="rvt" style="font-size:1.3rem">' + money(x.pr * RV.c) + '</b></div><button class="btn w p" data-a="rvOk">Agregar a la cuenta</button>');
  const q = document.getElementById('rvc'); if (q) setTimeout(() => { try { q.select(); } catch (e) {} }, 120); }
const rvRead = () => { const c = document.getElementById('rvc'), pr = document.getElementById('rvp'); if (c) RV.c = Math.max(0, dec(c.value)); if (pr) RV.p = num(pr.value); };
{ const a0 = A.add; A.add = d => { const p = byId(S.productos, d.id); if (!rev() || !p || (p.combo || []).length || pedido(cur())) return a0(d); RV = { id: p.id, u: 0, c: 1, p: null }; rvSheet(); }; }
A.rvU = d => { rvRead(); RV.u = +d.k; RV.p = null; rvSheet(); };
A.rvQ = d => { rvRead(); RV.c = Math.max(1, Math.round(RV.c + +d.d)); const c = document.getElementById('rvc'); if (c) c.value = RV.c; const t = document.getElementById('rvt'); if (t) t.textContent = money(rvInfo().pr * RV.c); };
A.rvOk = () => { rvRead(); const x = rvInfo(), p = x.p, c = RV.c; if (!c) return toast('Escribe cuántas'); if (!x.pr) return toast('Escribe el precio');
  const un = x.box ? c * x.cj : c, o = orden(), e = !x.box && x.pr === p.p ? o.find(i => i.pid === p.id && !i.nota) : null;
  if (e) e.c += un; else o.push(Object.assign({ pid: p.id, n: p.n, p: x.box ? x.pr / x.cj : x.pr, c: un }, x.box ? { nota: pPl(c, 'caja') + ' de ' + x.cj + ' · ' + money(x.pr) + ' c/u' } : x.pr !== p.p ? { nota: 'precio especial' } : {}));
  if (x.i.stock != null && un > x.i.stock) toast('Ojo: en inventario solo quedan ' + fmt.format(x.i.stock)); RV = null; qF = ''; marcar(); save(); closeSheet(); render(); setTimeout(() => { const q = document.querySelector('#app input.q'); if (q) q.focus(); }, 0); };
document.addEventListener('input', e => { if (!RV || (e.target.id !== 'rvc' && e.target.id !== 'rvp')) return; rvRead(); const t = document.getElementById('rvt'); if (t) t.textContent = money(rvInfo().pr * RV.c); });
{ const ps = A.prodSave; A.prodSave = d => { const has = !!document.getElementById('plb'), pc = num(val('ppc')), lb = has && document.getElementById('plb').checked, n0 = S.productos.length; ps(d); if (!has) return; const p = d.id ? byId(S.productos, d.id) : S.productos.length > n0 ? S.productos[S.productos.length - 1] : null; if (!p) return; p.pc = pc || 0; p.libre = !!lb; save(); }; }

/* ================= Actualizaciones por internet (igual que Amire) =================
   La edición Cliente revisa al abrir si hay una versión nueva en GitHub. Nunca se envían datos:
   solo se descarga la app y se verifica su firma (SHA-256 + misma clave) antes de instalar. */
A.chkupd = () => { if (NB && NB.checkUpdate) { window.__updManual = true; toast('Buscando actualización…'); NB.checkUpdate(); } };
A.doupd = () => { const u = window.__fUpd; if (u && NB && NB.doUpdate) { updProg(0, 'Descargando actualización…'); NB.doUpdate(u.url || '', u.sha256 || ''); } };
// Barra de progreso de la actualización, fija abajo; no se cierra sola hasta terminar.
function updProg(pct, label) {
  let b = document.getElementById('updprog');
  if (!b) { b = document.createElement('div'); b.id = 'updprog'; b.className = 'card'; b.style.cssText = 'position:fixed;left:.6rem;right:.6rem;bottom:.6rem;z-index:9999;margin:0;box-shadow:0 -2px 18px rgba(0,0,0,.45)'; document.body.appendChild(b); }
  const known = typeof pct === 'number' && pct >= 0;
  b.innerHTML = `<h2 style="margin:0 0 .5rem">${esc(label)}</h2><div class="bar"${known ? '' : ' style="opacity:.6"'}><i style="width:${known ? pct : 100}%"></i></div>${known ? `<div class="sm mut" style="text-align:right;margin-top:.35rem">${pct}%</div>` : ''}`;
}
function updClose() { const b = document.getElementById('updprog'); if (b) b.remove(); }
A.updlater = () => { window.__fUpd = null; render(); };
A.updstats = () => { if (NB && NB.updateStats) { toast('Consultando descargas…'); NB.updateStats(); } };

window.financeUpdate = s => {
  let u = null; try { u = JSON.parse(s); } catch (e) {}
  if (!u || !u.versionCode) { if (window.__updManual) toast(s === 'ERR' ? 'No se pudo revisar. Revisa tu conexión.' : 'Ya tienes la última versión.'); window.__updManual = false; return; }
  window.__fUpd = u; window.__updManual = false;
  render();
  if (cur().v !== 'setsec') toast('⬆️ Hay una versión nueva disponible.');
};
window.financeUpdateState = st => {
  if (typeof st === 'string' && st.slice(0, 3) === 'dl:') { updProg(+st.slice(3), 'Descargando actualización…'); return; }
  if (st === 'downloading') { updProg(0, 'Descargando actualización…'); return; }
  if (st === 'verifying') { updProg(-1, 'Verificando la actualización…'); return; }
  if (st === 'installing') { updProg(100, 'Abriendo el instalador…'); setTimeout(updClose, 2000); return; }
  const m = { need_permission: 'Permite «instalar apps desconocidas» y toca Actualizar otra vez.', error_hash: 'La descarga no coincide. Intenta de nuevo.', error_sign: 'La actualización no es auténtica. Cancelada por seguridad.', error_net: 'No se pudo descargar. Revisa tu conexión.' };
  updClose(); toast(m[st] || st);
};
window.financeStats = s => {
  let d = null; try { d = JSON.parse(s); } catch (e) {}
  if (!d || d === 'ERR' || !d.items) return toast('No se pudo consultar las descargas.');
  const rows = d.items.map(x => `<div class="xrow"><span>${esc((x.v || '') + (x.date ? ' · ' + x.date : ''))}</span><b>${x.n}</b></div>`).join('');
  sheet(`<h3>📊 Descargas del APK</h3><p class="sm mut">Total por versión, desde GitHub.</p>${rows}<div class="xrow"><span><b>Total</b></span><b>${d.total || 0}</b></div>`);
};
try { if (NB && NB.canUpdate && NB.canUpdate()) setTimeout(() => { try { NB.checkUpdate(); } catch (e) {} }, 1500); } catch (e) {}

/* ====================== ENLACE EN VIVO CON FINANCE PC (sin nube) ======================
   El PC es el servidor y muestra un QR: DHSYNC1|<ip>|<puerto>|<clave_hex>. El teléfono escanea,
   verifica con /ping y sincroniza de dos vías con /sync. La petición HTTP y el cifrado DHFINBK1 los
   hace el código nativo (Bridge lanPing/lanSync) para esquivar CORS y el bloqueo de tráfico en claro
   del WebView. PRIVACIDAD: la clave y la conexión viven SOLO en memoria (se pierden al cerrar la app);
   nada se descifra en disco ni sube a internet. */
let LAN = null;              // { ip, port, key, base, device } — SOLO en memoria (RAM)
let lanState = 'off';        // off | pairing | ok | error | syncing
let lanMsg = '';
let lanPoll = 0, lanPushT = 0, lanBusy = false, lanAgain = false;
const lanReqs = {};          // promesas pendientes por reqId
let lanReqN = 0;

function lanCall(method, args) {
  return new Promise((resolve, reject) => {
    if (!NB || !NB[method]) return reject(new Error('solo-telefono'));
    const id = 'l' + (++lanReqN);
    lanReqs[id] = { resolve, reject };
    setTimeout(() => { if (lanReqs[id]) { delete lanReqs[id]; reject(new Error('sin respuesta')); } }, 30000);
    try { NB[method](id, ...args); } catch (e) { delete lanReqs[id]; reject(e); }
  });
}
window.financeLan = (id, json) => {
  const p = lanReqs[id]; if (!p) return; delete lanReqs[id];
  let o = null; try { o = JSON.parse(json); } catch (e) {}
  p.resolve(o || {});
};

function lanSet(state, msg) { lanState = state; if (msg != null) lanMsg = msg; if (cur().v === 'link') render(); }

// Lee el QR: DHSYNC1|ip|puerto|clave
function lanOnQr(text) {
  const t = String(text || '').trim();
  const m = /^DHSYNC1\|([^|]+)\|(\d+)\|([0-9a-fA-F]+)$/.exec(t);
  if (!m) { lanSet('error', 'Ese QR no es de Finance PC. En el computador abre Finance › «Sincronizar con el teléfono» y muestra el QR.'); return; }
  LAN = { ip: m[1], port: +m[2], key: m[3].toLowerCase(), base: 'http://' + m[1] + ':' + m[2], device: '' };
  lanSet('pairing', 'Conectando con el PC (' + LAN.ip + ')…');
  lanVerify();
}

async function lanVerify() {
  if (!LAN) return;
  try {
    const r = await lanCall('lanPing', [LAN.base, LAN.key]);
    if (r.code === 200) { let b = {}; try { b = JSON.parse(r.body); } catch (e) {} LAN.device = b.device || ''; lanSet('ok', 'Conectado' + (LAN.device ? ' con ' + LAN.device : '') + '.'); lanSyncNow(); lanStartPoll(); }
    else if (r.code === 401) lanSet('error', 'La clave del QR no coincide. Vuelve a mostrar el QR en el PC y escanéalo otra vez.');
    else lanSet('error', 'No encontré el PC en la red. Revisa que estén en la misma WiFi (o Tailscale) y que Finance PC esté abierto mostrando el QR.');
  } catch (e) { lanSet('error', e.message === 'solo-telefono' ? 'El enlace solo funciona desde el teléfono.' : 'No pude conectar. ' + (e.message || '')); }
}

// Intercambio de dos vías: envía el paquete del teléfono y aplica la respuesta del PC.
async function lanSyncNow() {
  if (!LAN || lanBusy) { if (LAN) lanAgain = true; return; }
  lanBusy = true;
  if (lanState !== 'ok') lanSet('syncing');
  try {
    const pkg = window.FinanceSync.toPackage(S, { device: 'telefono', business: S.negocio || '' });
    const r = await lanCall('lanSync', [LAN.base, LAN.key, JSON.stringify(pkg)]);
    if (!r.ok) throw new Error(r.err === 'clave' ? 'clave' : (r.err || 'error'));
    const back = JSON.parse(r.data);
    const sum = window.FinanceSync.applyPackage(S, back);
    if (sum && sum.ok && (sum.added || sum.updated || sum.deleted)) { saveNoPush(); if (cur().v !== 'link') render(); }
    else saveNoPush();
    LAN.last = Date.now();
    if (lanState !== 'ok') lanSet('ok', 'Sincronizado.'); else if (cur().v === 'link') render();
  } catch (e) {
    if (e.message === 'clave') lanSet('error', 'La clave dejó de ser válida. Escanea el QR de nuevo.');
    else lanSet('error', 'Se perdió la conexión con el PC. Reintentando…');
  } finally {
    lanBusy = false;
    if (lanAgain) { lanAgain = false; lanSyncNow(); }
  }
}

// Guarda sin disparar otro push (evita bucle con lanOnSave).
function saveNoPush() { const h = lanOnSave; lanOnSave = null; try { save(); } finally { lanOnSave = h; } }

function lanStartPoll() { clearInterval(lanPoll); lanPoll = setInterval(() => { if (LAN && !lanBusy) lanSyncNow(); }, 4000); }
function lanStop() { clearInterval(lanPoll); lanPoll = 0; LAN = null; lanAgain = false; lanSet('off', ''); }

// Se llama en cada guardado local (ver save()): empuja los cambios al PC, con un pequeño retraso.
var lanOnSave = function () { if (!LAN) return; clearTimeout(lanPushT); lanPushT = setTimeout(() => lanSyncNow(), 600); };

VIEWS.link = vLink;
function vLink() {
  const on = !!LAN, badge = { off: '', pairing: '🔄 Conectando…', ok: '🟢 Conectado', error: '⚠️ ' , syncing: '🔄 Sincronizando…' }[lanState] || '';
  const estado = on
    ? `<div class="card"><h2>${lanState === 'ok' ? '🟢 Conectado con el PC' : lanState === 'error' ? '⚠️ Problema de conexión' : '🔄 Conectando…'}</h2>
        <p class="sm">${esc(lanMsg || '')}</p>
        <p class="sm mut">PC: ${esc(LAN.ip)}:${LAN.port}${LAN.device ? ' · ' + esc(LAN.device) : ''}${LAN.last ? ' · al día ' + new Date(LAN.last).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }) : ''}</p>
        <div class="grid2"><button class="btn p" data-a="lanSync">Sincronizar ahora</button><button class="btn d" data-a="lanOff">Desconectar</button></div></div>`
    : `<div class="card"><h2>Conectar con el PC</h2>
        <p class="sm">Enlaza este teléfono con <b>Finance</b> en el computador para que los préstamos, pagos, socios y clientes queden <b>iguales en los dos</b>, al instante.</p>
        <button class="btn w p" data-a="lanScan">📷 Escanear el QR del PC</button>
        ${lanState === 'error' ? `<p class="sm bad" style="margin-top:.6rem">${esc(lanMsg)}</p>` : ''}</div>`;
  return head('Conectar con el PC', 'Enlace en vivo, sin internet', true) + `<main>${estado}
    <div class="card"><h2>Cómo funciona</h2>
      <p class="sm">1. En el computador abre <b>Finance</b> y entra a <b>«Sincronizar con el teléfono»</b>. Aparece un <b>QR</b>.</p>
      <p class="sm">2. Toca <b>«Escanear el QR del PC»</b> y apunta la cámara al código.</p>
      <p class="sm">3. Listo: desde ahí se mantienen al día solos mientras los dos estén abiertos.</p></div>
    <div class="card"><h2>Lo importante</h2>
      <p class="sm">• Funciona por <b>la misma red WiFi</b>, o de lejos con <b>Tailscale</b> (una app gratis que une tus aparatos).</p>
      <p class="sm">• <b>Nada sube a internet.</b> Los datos van directo del teléfono al computador, cifrados.</p>
      <p class="sm">• La clave del enlace vive solo mientras la app está abierta: si la cierras, vuelve a escanear el QR.</p>
      <p class="sm mut">Si el PC no aparece: revisa que esté abierto mostrando el QR y que Windows permita a Finance en «redes privadas».</p></div></main>`;
}
Object.assign(A, {
  lanScan: () => { if (!NB || !NB.scanCode) { lanSet('error', 'La cámara (y el enlace) solo funcionan en el teléfono.'); return; } codModo = 'pair'; toast('Apunta al QR que muestra el PC'); NB.scanCode(); },
  lanSync: () => { if (LAN) { toast('Sincronizando…'); lanSyncNow(); } },
  lanOff: () => { lanStop(); toast('Desconectado del PC'); }
});
// Al volver del fondo, si seguía enlazado, sincroniza para traer lo nuevo del PC.
(function () { const prev = window.financeResume; window.financeResume = function () { try { prev && prev(); } catch (e) {} if (LAN && !lanBusy) lanSyncNow(); }; })();
