/* Finance Mobile · motor de reconocimiento de comandas (pedidos de negocios pequeños).
   Funciones PURAS: sin DOM, sin estado, sin red. Por eso se pueden probar con node
   (tests/engine.test.cjs) y se reutilizan en app.js a través de window.FinanceEngine.
   Convierte un pedido escrito o dictado ("2 empanadas, 1 jugo") en ítems de la carta. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinanceEngine = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Quita tildes, mayúsculas y signos: deja solo letras, números y espacios.
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); };
  // Singular aproximado: "empanadas" -> "empanada".
  var sing = function (w) { return w.length > 3 ? w.replace(/(es|s)$/, '') : w; };

  // Números dictados al cantar un pedido (incluye docena y media docena abajo).
  var NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
    once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
    veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, docena: 12, docenas: 12 };

  // Distancia de edición acotada: tolera a lo sumo una letra distinta.
  function lev(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; for (var j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1] ? 1 : 0)) : j; } return d[a.length][b.length]; }

  // ¿El token t del renglón calza con la palabra w del producto?
  function tokHit(t, w) {
    if (t === w) return true;
    if (w.length >= 5 && lev(t, w) <= 1) return true;                      // "gaseoza" -> "gaseosa"
    if (t.length >= 4 && w.length >= 4 && (w.indexOf(t) === 0 || t.indexOf(w) === 0)) return true; // "hamburg" -> "hamburguesa"
    return false;
  }

  // Busca en una lista (carta o insumos) el nombre que mejor calza con el renglón.
  function calza(linea, lista) {
    var tk = norm(linea).split(' ').map(sing).filter(Boolean), best = null, bs = 0;
    (lista || []).forEach(function (x) {
      var pt = norm(x.n).split(' ').map(sing).filter(function (w) { return w.length > 1; });
      if (!pt.length) return;
      var hit = pt.filter(function (w) { return tk.some(function (t) { return tokHit(t, w); }); }).length;
      var sc = hit / pt.length;
      // Un producto de una o dos palabras con su palabra distintiva presente ya calza.
      if (hit >= 1 && pt.length <= 2 && pt.some(function (w) { return w.length >= 4 && tk.some(function (t) { return tokHit(t, w); }); })) sc = Math.max(sc, 0.6);
      if (sc > bs || (sc === bs && best && sc > 0 && x.n.length > best.n.length)) { bs = sc; best = x; }
    });
    return bs >= 0.6 ? best : null;
  }

  // Montos de dinero del renglón (ignora números chicos que serían cantidades).
  var montos = function (l) { return (String(l).match(/\d{1,3}(?:[.,]\d{3})+|\d+/g) || []).map(function (x) { return +x.replace(/[.,]/g, ''); }).filter(function (n) { return n >= 100 && n < 1e8; }); };

  // Cantidad al principio del renglón: "3", "x3", "3x", "tres", "docena", "media docena".
  function cant(l) {
    var n = norm(l);
    if (/\bmedia docena\b/.test(n)) return 6;
    var m = n.match(/^(\d{1,3})\b(?! ?\d{3})/) || n.match(/\bx ?(\d{1,2})\b/) || n.match(/\b(\d{1,2}) ?x\b/);
    if (m) return +m[1] || 1;
    var w = (n.split(' ').filter(Boolean)[0]) || '';
    return NUMS[w] || 1;
  }

  // Lee un pedido (varias líneas; cada línea puede traer varios ítems separados por coma).
  function leerComanda(t, productos) {
    var items = [], no = [];
    var add = function (seg) {
      var p = calza(seg, productos);
      if (p) {
        var e = items.filter(function (i) { return i.pid === p.id; })[0];
        if (e) e.c += cant(seg); else items.push({ pid: p.id, n: p.n, p: p.p, c: cant(seg) });
        return true;
      }
      var a = montos(seg), txt = norm(seg).replace(/\d+/g, '').replace(/\bx\b/g, '').replace(/\bmedia docena\b|\bdocenas?\b/g, '').trim();
      if (a.length && txt.length > 2 && !/^(sub)?total/.test(txt)) { items.push({ n: txt.charAt(0).toUpperCase() + txt.slice(1), p: a[a.length - 1], c: cant(seg) }); return true; }
      return false;
    };
    String(t).split('\n').map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
      if (/^(sub)?total\b/.test(norm(l))) return;                 // ignora la línea del total
      var parts = l.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      // Solo parte por comas si CADA trozo se resuelve solo (evita romper nombres con coma).
      if (parts.length > 1 && parts.every(function (s) { return calza(s, productos) || montos(s).length; })) {
        parts.forEach(add); return;
      }
      if (!add(l)) no.push(l);
    });
    return { items: items, no: no };
  }

  // Cuántas unidades se vendió cada producto en los últimos `days` días (por pid).
  // Sirve para mostrar primero lo más vendido al armar una factura.
  function ventasCount(ventas, days, now) {
    var since = (now || Date.now()) - (days || 30) * 86400000, c = {};
    (ventas || []).forEach(function (v) {
      if (!v || !v.items || v.ts < since) return;
      v.items.forEach(function (i) { if (i && i.pid != null) c[i.pid] = (c[i.pid] || 0) + (+i.c || 0); });
    });
    return c;
  }

  // ---- Importar la carta desde una foto/texto: crea productos (nombre + precio + categoría) ----
  // Primera letra en mayúscula, el resto en minúscula ("HAMBURGUESA DOBLE" -> "Hamburguesa doble").
  function titulo(s) { s = String(s || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : s; }
  // El precio de un renglón de carta. Toma el último número con pinta de precio.
  // "18.000", "18000", "18k", "18 mil" y, si es de 1–2 cifras, "18" -> 18000. "500" -> 500.
  function precioCarta(line) {
    var s = String(line || ''), re = /\$?\s*(\d{1,3}(?:[.,]\d{3})+|\d+)\s*(k|mil)?/gi, m, last = null;
    while ((m = re.exec(s))) {
      var raw = m[1], suf = (m[2] || '').toLowerCase(), hadSep = /[.,]/.test(raw), n;
      if (hadSep) n = parseInt(raw.replace(/[.,]/g, ''), 10);
      else { n = parseInt(raw, 10); if (suf || raw.length <= 2) n *= 1000; }
      if (n > 0) last = { n: n, i: m.index, len: m[0].length };
    }
    return last;
  }
  // Convierte el texto de una carta en una lista de productos. Las líneas sin precio y
  // cortas se toman como categoría (encabezado). No inventa precios: deja revisar antes.
  function parseCarta(text) {
    var lines = String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var items = [], cat = '', seen = {};
    lines.forEach(function (l) {
      if (/^(sub\s*)?total\b/i.test(l)) return;
      var pr = precioCarta(l);
      if (!pr) {
        var letras = l.replace(/[^a-záéíóúñ ]/gi, '').trim();
        if (letras.length >= 3 && l.length <= 34) cat = titulo(l.replace(/[:：].*$/, '').replace(/[^0-9a-záéíóúñ /&-]/gi, ' ').replace(/\s+/g, ' ').trim());
        return;
      }
      var name = (l.slice(0, pr.i) + ' ' + l.slice(pr.i + pr.len)).replace(/\$/g, ' ').replace(/[·•*•]+/g, ' ').replace(/\.{2,}/g, ' ').replace(/[\-–—:]+/g, ' ').replace(/\s+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '');
      name = name.replace(/^\d+\s+/, '').trim();
      if (!name || !/[a-záéíóúñ]/i.test(name)) return;
      var key = norm(name); if (seen[key]) return; seen[key] = 1;
      items.push({ n: titulo(name), p: pr.n, cat: cat });
    });
    return { items: items };
  }

  return { norm: norm, sing: sing, NUMS: NUMS, lev: lev, tokHit: tokHit, calza: calza, montos: montos, cant: cant, leerComanda: leerComanda, ventasCount: ventasCount, parseCarta: parseCarta };
});
