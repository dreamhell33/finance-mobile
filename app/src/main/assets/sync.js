/* Finance Mobile · capa de SINCRONIZACIÓN con Finance PC (enlace en vivo por red local, sin nube).
   Convierte el modelo del teléfono `S` al ESQUEMA CANÓNICO de Finance PC y de vuelta, y une los dos
   lados por `id` (idempotente, gana el `updatedAt` mayor, borrados por tombstone). Es el mismo contrato
   de `src/sync-canonical.js` del PC. Funciones PURAS (sin DOM, sin red): se prueban con node.

   Estrategia "superset": cada registro canónico lleva también los campos nativos del móvil dentro de
   `_mob`, para que lo que crea el teléfono vuelva EXACTO al teléfono (el PC ignora `_mob`). Lo que crea
   el PC se proyecta al modelo del móvil al importarlo. Dominio sincronizado: PRÉSTAMOS (clientes de
   préstamo, préstamos, pagos, socios, capital) y clientes "fiados". El resto viaja vacío. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FinanceSync = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SYNC_KIND = 'dreamhell-finance-sync', SYNC_SCHEMA = 1;
  var CANON = ['clients', 'loans', 'payments', 'reminders', 'expenses',
    'products', 'sales', 'purchases', 'orders', 'stockMoves', 'collectLog',
    'partners', 'capital', 'employees', 'suppliers'];

  var nowISO = function () { return new Date().toISOString(); };
  var iso = function (ts) { var n = +ts; return isFinite(n) && n > 0 ? new Date(n).toISOString() : nowISO(); };
  var parseTs = function (s, fb) { var t = Date.parse(s); return isFinite(t) ? t : (fb || Date.now()); };
  var norm = function (s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); };
  var arr = function (a) { return Array.isArray(a) ? a : []; };
  var round = function (n) { return Math.round(+n || 0); };
  var stableJSON = function (r) { var o = {}; Object.keys(r || {}).sort().forEach(function (k) { if (k !== 'updatedAt') o[k] = r[k]; }); return JSON.stringify(o); };

  // --- Mapeos de enumeraciones préstamo (móvil <-> canónico), sin pérdida gracias a `_mob` ---
  var MODO2METHOD = { fijo: 'fijo', abono: 'frances', saldo: 'interes' };
  var METHOD2MODO = { fijo: 'fijo', frances: 'abono', interes: 'saldo' };
  var CADA2FREQ = { dia: 'diario', semana: 'semanal', quincena: 'quincenal', mes: 'mensual' };
  var FREQ2CADA = { diario: 'dia', semanal: 'semana', quincenal: 'quincena', mensual: 'mes' };
  var MOV2TYPE = { ap: 'aporte', ret: 'retiro', pago: 'utilidad' };
  var TYPE2MOV = { aporte: 'ap', retiro: 'ret', utilidad: 'pago' };

  var loanClientId = function (l) { return l && l.cli ? 'lc_' + norm(l.cli) : 'lc_' + (l ? l.id : ''); };

  // ---------------- MÓVIL  ->  CANÓNICO ----------------
  function loanToCanon(l) {
    var owners = (l.apo && l.apo.length)
      ? l.apo.map(function (a) { return { partnerId: a.n ? norm(a.n) : '', amount: round(a.m) }; })
      : [{ partnerId: l.soc || '', amount: round(l.m) }];
    return {
      id: l.id,
      clientId: loanClientId(l),
      principal: round(l.m),
      rate: +l.pct || 0,
      ratePer: 'cuota',
      installments: +l.n || 1,
      freq: CADA2FREQ[l.cada] || 'diario',
      method: MODO2METHOD[l.modo] || 'fijo',
      startDate: iso(l.ts).slice(0, 10),
      lateRate: 0,
      owners: owners,
      collector: l.resp || '',
      notes: l.nota || '',
      closed: !!l.closed,
      _mob: { m: round(l.m), pct: +l.pct || 0, n: +l.n || 1, modo: l.modo || 'fijo', cada: l.cada || 'dia', ts: +l.ts || 0, sd: !!l.sd, cli: l.cli || '', tel: l.tel || '', neg: l.neg || '', doc: l.doc || '', nota: l.nota || '', soc: l.soc || '', apo: arr(l.apo), resp: l.resp || '', imp: l.imp || '', ren: l.ren || '', x: l.x || null }
    };
  }

  function paymentToCanon(l, p) {
    return {
      id: p.id,
      clientId: loanClientId(l),
      loanId: l.id,
      amount: round(p.cap) + round(p.int),
      date: iso(p.ts),
      method: p.medio || '',
      concept: p.ren ? 'Renovación' : '',
      split: { interest: round(p.int), capital: round(p.cap) },
      _mob: { ts: +p.ts || 0, cap: round(p.cap), int: round(p.int), medio: p.medio || '', ren: !!p.ren, imp: p.imp || '' }
    };
  }

  function partnerToCanon(s) {
    return {
      id: s.id, name: s.n || '', doc: '', phone: s.tel || '',
      commission: (s.rep == null ? 100 : s.rep), bank: '', notes: s.nota || '',
      _mob: { cada: s.cada || '' }
    };
  }

  function capitalFromSocio(s, m) {
    return {
      id: m.id, partnerId: s.id, type: MOV2TYPE[m.t] || 'aporte',
      amount: round(m.m), date: iso(m.ts), method: '', notes: m.n || '',
      _mob: { src: 'soc', t: m.t, ts: +m.ts || 0 }
    };
  }
  function capitalFromCaja(e) {
    return {
      id: e.id, partnerId: '', type: (e.t === 'ret' || e.t === 'retiro' || e.t === 'out') ? 'retiro' : 'aporte',
      amount: round(e.m), date: iso(e.ts), method: '', notes: e.n || '',
      _mob: { src: 'caja', t: e.t || '', ts: +e.ts || 0 }
    };
  }

  function fiadoToCanon(c) {
    return {
      id: c.id, name: c.n || '', doc: '', phone: c.tel || '', email: '', address: '', notes: '',
      _mob: { kind: 'fiado', n: c.n || '', tel: c.tel || '', movs: arr(c.movs), dia: c.dia || 0 }
    };
  }
  function loanClientToCanon(l, meta) {
    meta = meta || {};
    return {
      id: loanClientId(l), name: l.cli || '', doc: l.doc || meta.doc || '', phone: l.tel || meta.tel || '',
      email: '', address: '', notes: l.neg || meta.neg || '',
      _mob: { kind: 'loan', key: norm(l.cli), dia: meta.dia || 0 }
    };
  }

  // Construye las colecciones canónicas desde `S` (SIN sellar updatedAt; eso lo hace stamp()).
  function buildRecords(S) {
    var rec = {}; CANON.forEach(function (c) { rec[c] = []; });
    var prest = arr(S.prest), psoc = arr(S.psoc), pcaja = arr(S.pcaja), fiados = arr(S.clientes), pcli = S.pcli || {};

    // clientes de préstamo (uno por nombre distinto) + clientes fiados
    var seenLc = {};
    prest.forEach(function (l) {
      var id = loanClientId(l);
      if (seenLc[id]) return; seenLc[id] = 1;
      rec.clients.push(loanClientToCanon(l, pcli[norm(l.cli)]));
    });
    fiados.forEach(function (c) { if (c && c.id) rec.clients.push(fiadoToCanon(c)); });

    prest.forEach(function (l) {
      if (!l || !l.id) return;
      rec.loans.push(loanToCanon(l));
      arr(l.pagos).forEach(function (p) { if (p && p.id) rec.payments.push(paymentToCanon(l, p)); });
    });

    psoc.forEach(function (s) {
      if (!s || !s.id) return;
      rec.partners.push(partnerToCanon(s));
      arr(s.mov).forEach(function (m) { if (m && m.id) rec.capital.push(capitalFromSocio(s, m)); });
    });
    pcaja.forEach(function (e) { if (e && e.id) rec.capital.push(capitalFromCaja(e)); });

    return rec;
  }

  // Sella updatedAt (nuevo o modificado => now; igual => conserva el de la base) y acumula tombstones.
  // Equivale a stampSync() del PC, pero comparando contra la base (records previos) guardada.
  function stamp(base, next, prevDeleted, now) {
    now = now || nowISO();
    var baseR = (base && base.records) || base || {};
    var deletes = arr(prevDeleted).slice();
    var seen = {}; deletes.forEach(function (d) { seen[d.coll + ':' + d.id] = 1; });
    var out = {};
    CANON.forEach(function (coll) {
      var before = arr(baseR[coll]).filter(function (r) { return r && r.id; });
      var beforeById = {}; before.forEach(function (r) { beforeById[r.id] = r; });
      var afterIds = {};
      out[coll] = arr(next[coll]).map(function (r) {
        if (!r || !r.id) return r;
        afterIds[r.id] = 1;
        var old = beforeById[r.id];
        if (!old) return assign({}, r, { updatedAt: r.updatedAt || now });
        if (stableJSON(old) !== stableJSON(r)) return assign({}, r, { updatedAt: now });
        return r.updatedAt ? r : assign({}, r, { updatedAt: old.updatedAt || now });
      });
      Object.keys(beforeById).forEach(function (id) {
        if (!afterIds[id] && !seen[coll + ':' + id]) { deletes.push({ coll: coll, id: id, at: now }); seen[coll + ':' + id] = 1; }
      });
    });
    return { records: out, deletedLog: deletes };
  }

  function assign(t) { for (var i = 1; i < arguments.length; i++) { var s = arguments[i]; if (s) for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) t[k] = s[k]; } return t; }

  function isSyncPackage(o) { return !!o && o.kind === SYNC_KIND && !!o.records && typeof o.records === 'object' && !Array.isArray(o.records); }

  // Une el paquete entrante sobre un estado canónico local (LWW por updatedAt + tombstones). Devuelve
  // {records, deletedLog}. Igual que applyMerge() del PC.
  function mergeCanon(local, pkg) {
    var localR = (local && local.records) || {};
    var localD = arr((local && local.deletedLog));
    var incD = arr(pkg.deletedLog);
    var outR = {};
    CANON.forEach(function (coll) {
      var byId = {}; arr(localR[coll]).forEach(function (r) { if (r && r.id) byId[r.id] = r; });
      arr(pkg.records && pkg.records[coll]).forEach(function (r) {
        if (!r || !r.id) return;
        var cur = byId[r.id];
        if (!cur || (r.updatedAt || '') > (cur.updatedAt || '')) byId[r.id] = r;
      });
      incD.forEach(function (d) { if (d.coll === coll) { var cur = byId[d.id]; if (cur && (d.at || '') >= (cur.updatedAt || '')) delete byId[d.id]; } });
      outR[coll] = Object.keys(byId).map(function (k) { return byId[k]; });
    });
    var seen = {}; var outD = localD.slice(); outD.forEach(function (d) { seen[d.coll + ':' + d.id] = 1; });
    incD.forEach(function (d) { var k = d.coll + ':' + d.id; if (!seen[k]) { seen[k] = 1; outD.push(d); } });
    return { records: outR, deletedLog: outD };
  }

  // ---------------- CANÓNICO  ->  MÓVIL ----------------
  function writeBack(S, merged) {
    var R = merged.records || {};
    var clientsById = {}; arr(R.clients).forEach(function (c) { if (c && c.id) clientsById[c.id] = c; });
    var payByLoan = {};
    arr(R.payments).forEach(function (c) {
      if (!c || !c.id) return;
      (payByLoan[c.loanId] = payByLoan[c.loanId] || []).push(c);
    });
    var prevLoan = {}; arr(S.prest).forEach(function (l) { if (l && l.id) prevLoan[l.id] = l; });

    // Préstamos
    S.prest = arr(R.loans).map(function (c) {
      var mob = c._mob || {};
      var cli = clientsById[c.clientId];
      var pagos = (payByLoan[c.id] || []).map(canonToPago).sort(function (a, b) { return a.ts - b.ts; });
      var prev = prevLoan[c.id] || {};
      return assign({}, prev, {
        id: c.id,
        cli: (cli && cli.name) || mob.cli || '',
        tel: (cli && cli.phone) || mob.tel || '',
        neg: (cli && cli.notes) || mob.neg || '',
        doc: (cli && cli.doc) || mob.doc || '',
        nota: c.notes != null ? c.notes : (mob.nota || ''),
        m: round(c.principal),
        pct: +c.rate || 0,
        n: +c.installments || 1,
        modo: METHOD2MODO[c.method] || mob.modo || 'fijo',
        cada: FREQ2CADA[c.freq] || mob.cada || 'dia',
        ts: mob.ts || parseTs(c.startDate + 'T12:00'),
        sd: mob.sd != null ? mob.sd : false,
        resp: c.collector || mob.resp || '',
        soc: ownersSoc(c.owners, mob),
        apo: ownersApo(c.owners, mob),
        imp: mob.imp || '',
        ren: mob.ren || '',
        pagos: pagos,
        vis: prev.vis || [],
        ord: prev.ord != null ? prev.ord : 0
      });
    });

    // Socios y sus movimientos; capital de caja
    var capBySoc = {}, caja = [];
    arr(R.capital).forEach(function (c) {
      if (!c || !c.id) return;
      var mob = c._mob || {};
      if (mob.src === 'caja' || !c.partnerId) { caja.push({ id: c.id, ts: mob.ts || parseTs(c.date), t: mob.t || (c.type === 'retiro' ? 'ret' : 'ap'), m: round(c.amount), n: c.notes || '' }); }
      else { (capBySoc[c.partnerId] = capBySoc[c.partnerId] || []).push({ id: c.id, ts: mob.ts || parseTs(c.date), t: TYPE2MOV[c.type] || mob.t || 'ap', m: round(c.amount), n: c.notes || '' }); }
    });
    S.pcaja = caja.sort(function (a, b) { return a.ts - b.ts; });
    S.psoc = arr(R.partners).map(function (c) {
      var mob = c._mob || {};
      var mov = (capBySoc[c.id] || []).sort(function (a, b) { return a.ts - b.ts; });
      return { id: c.id, n: c.name || '', tel: c.phone || '', rep: (c.commission == null ? 100 : c.commission), cada: mob.cada || '', nota: c.notes || '', mov: mov };
    });

    // Clientes fiados y meta de clientes de préstamo (S.pcli)
    var fiados = [], pcli = {};
    arr(R.clients).forEach(function (c) {
      var mob = c._mob || {};
      if (mob.kind === 'fiado') fiados.push({ id: c.id, n: c.name || mob.n || '', tel: c.phone || mob.tel || '', movs: arr(mob.movs), dia: mob.dia || 0 });
      else { var key = norm(c.name); if (key) pcli[key] = assign({}, (S.pcli || {})[key], { tel: c.phone || '', neg: c.notes || '', doc: c.doc || '' }); }
    });
    S.clientes = fiados;
    S.pcli = pcli;
  }

  function canonToPago(c) {
    var mob = c._mob || {};
    return { id: c.id, ts: mob.ts || parseTs(c.date), cap: (c.split && c.split.capital != null) ? round(c.split.capital) : round(mob.cap), int: (c.split && c.split.interest != null) ? round(c.split.interest) : round(mob.int), medio: c.method || mob.medio || '', ren: !!mob.ren, imp: mob.imp || '' };
  }
  function ownersSoc(owners, mob) {
    if (mob && mob.soc != null && (!owners || owners.length <= 1)) return mob.soc;
    if (owners && owners.length === 1) return owners[0].partnerId || '';
    return (mob && mob.soc) || '';
  }
  function ownersApo(owners, mob) {
    if (mob && mob.apo && mob.apo.length) return mob.apo;
    if (owners && owners.length > 1) return owners.map(function (o) { return { n: o.partnerId || '', m: round(o.amount) }; });
    return [];
  }

  // ---------------- API de alto nivel (usada por app.js) ----------------
  function ensure(S) { if (!S._sync || typeof S._sync !== 'object') S._sync = { base: null, deleted: [] }; return S._sync; }

  // Paquete del teléfono para ENVIAR al PC. Sella y guarda la base para que updatedAt sea estable.
  function toPackage(S, meta) {
    var st = ensure(S);
    var stamped = stamp(st.base, buildRecords(S), st.deleted);
    st.base = stamped.records; st.deleted = stamped.deletedLog;
    return {
      kind: SYNC_KIND, schema: SYNC_SCHEMA, app: 'mobile',
      device: (meta && meta.device) || '', business: (meta && meta.business) || (S.negocio || ''),
      exportedAt: nowISO(), records: stamped.records, deletedLog: stamped.deletedLog
    };
  }

  // Aplica el paquete del PC sobre `S` (muta S). Devuelve un resumen {added,updated,deleted} por si se quiere mostrar.
  function applyPackage(S, pkg) {
    if (!isSyncPackage(pkg)) return { ok: false, error: 'no es un paquete de sincronización' };
    var st = ensure(S);
    var local = stamp(st.base, buildRecords(S), st.deleted); // estado local sellado
    var summary = previewMerge(local, pkg);
    var merged = mergeCanon(local, pkg);
    writeBack(S, merged);
    st.base = merged.records; st.deleted = merged.deletedLog;
    return assign({ ok: true }, summary);
  }

  function previewMerge(local, pkg) {
    var localR = (local && local.records) || {};
    var s = { added: 0, updated: 0, deleted: 0 };
    CANON.forEach(function (coll) {
      var byId = {}; arr(localR[coll]).forEach(function (r) { if (r && r.id) byId[r.id] = r; });
      arr(pkg.records && pkg.records[coll]).forEach(function (r) {
        if (!r || !r.id) return; var cur = byId[r.id];
        if (!cur) s.added++; else if ((r.updatedAt || '') > (cur.updatedAt || '')) s.updated++;
      });
      arr(pkg.deletedLog).forEach(function (d) { if (d.coll === coll && byId[d.id] && (d.at || '') >= (byId[d.id].updatedAt || '')) s.deleted++; });
    });
    return s;
  }

  return {
    SYNC_KIND: SYNC_KIND, SYNC_SCHEMA: SYNC_SCHEMA, CANON: CANON,
    norm: norm, buildRecords: buildRecords, stamp: stamp, mergeCanon: mergeCanon,
    writeBack: writeBack, isSyncPackage: isSyncPackage, previewMerge: previewMerge,
    toPackage: toPackage, applyPackage: applyPackage
  };
});
