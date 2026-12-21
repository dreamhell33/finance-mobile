/* Prueba de interoperabilidad REAL móvil <-> PC del enlace en vivo.
   - Usa la capa canónica del teléfono (app/src/main/assets/sync.js).
   - Usa la lógica de referencia del PC (src/sync-canonical.js) y el contenedor cifrado del PC
     (electron/sync-crypto.cjs), simulando el intercambio dos vías por DHFINBK1 que hace el servidor.
   Ejecuta:  node tests/sync.test.cjs    (desde la carpeta del móvil)
   El PC debe estar en:  D:\DREAMHELL PROJECT\3 CODIGO FUENTE\Finance  (o variable FINANCE_PC_DIR). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PC = process.env.FINANCE_PC_DIR || 'D:/DREAMHELL PROJECT/3 CODIGO FUENTE/Finance';
const Sync = require('../app/src/main/assets/sync.js');

// ---- Cargar la lógica ESM del PC como CommonJS (quitando los `export`) ----
function loadPcCanonical() {
  const src = fs.readFileSync(path.join(PC, 'src', 'sync-canonical.js'), 'utf8')
    .replace(/export\s+const\s+/g, 'const ').replace(/export\s+function\s+/g, 'function ');
  const mod = { exports: {} };
  const names = ['SYNC_KIND', 'SYNC_SCHEMA', 'CANON_COLLECTIONS', 'stampSync', 'toSyncPackage', 'isSyncPackage', 'previewMerge', 'applyMerge'];
  new Function('module', 'exports', src + '\nmodule.exports={' + names.join(',') + '};')(mod, mod.exports);
  return mod.exports;
}
const PCC = loadPcCanonical();
const { packSync, unpackSync } = require(path.join(PC, 'electron', 'sync-crypto.cjs'));

// ---- utilidades de prueba ----
let fails = 0;
function ok(cond, msg) { console.log((cond ? 'OK  ' : 'FALLA ') + msg); if (!cond) fails++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + (a === b ? '' : '  (' + JSON.stringify(a) + ' vs ' + JSON.stringify(b) + ')')); }

const KEY = crypto.randomBytes(16).toString('hex'); // clave de emparejamiento = contraseña DHFINBK1

// El "PC" como lo haría App.jsx: mantiene su propio `data`, descifra lo del móvil, une y responde.
function makePC() {
  const data = {}; (PCC.CANON_COLLECTIONS).forEach(c => data[c] = []); data.deletedLog = []; data.profile = { businessName: 'Oficina PC' };
  return {
    data,
    onSync(encFromPhone) {
      const pkg = unpackSync(encFromPhone, KEY);           // paquete del teléfono (en claro, en RAM)
      ok(PCC.isSyncPackage(pkg), 'PC reconoce el paquete del móvil');
      const merged = PCC.applyMerge(pkg)(PCC.stampSync({}, this.data)); // une sobre el estado sellado del PC
      Object.assign(this.data, merged);
      const reply = PCC.toSyncPackage(this.data, { device: 'PC-oficina' });
      return packSync(reply, KEY);                          // cifrado para el teléfono
    }
  };
}

// --------- Estado inicial del teléfono (préstamos, pagos, socios, caja, fiados) ---------
function phoneState() {
  return {
    negocio: 'Cobros Juan',
    psoc: [{ id: 's1', n: 'María Socia', tel: '3001112233', rep: 50, cada: 'mes', nota: 'mitad', mov: [{ id: 'm1', ts: Date.parse('2026-12-01T12:00'), t: 'ap', m: 500000, n: 'Aporte inicial' }] }],
    pcaja: [{ id: 'j1', ts: Date.parse('2026-12-02T12:00'), t: 'ap', m: 1000000, n: 'caja propia' }],
    prest: [{
      id: 'L1', cli: 'Pedro Pérez', tel: '3014445566', neg: 'Tienda Pedro', doc: 'CC123', nota: 'diario',
      m: 300000, pct: 20, n: 20, modo: 'fijo', cada: 'dia', ts: Date.parse('2026-12-05T12:00'), sd: false,
      resp: 'Juan', soc: '', apo: [], vis: [], ord: 0,
      pagos: [{ id: 'p1', ts: Date.parse('2026-12-06T12:00'), cap: 15000, int: 3000, medio: 'efectivo' }]
    }],
    clientes: [{ id: 'f1', n: 'Ana Fiado', tel: '3020001122', movs: [{ ts: Date.parse('2026-12-03T12:00'), m: 50000, t: 'fiado' }] }]
  };
}

console.log('\n== 1) Round-trip móvil -> paquete -> móvil (sin PC): no debe perder nada ==');
{
  const S = phoneState();
  const pkg = Sync.toPackage(S, { device: 'telefono' });
  eq(pkg.kind, Sync.SYNC_KIND, 'kind correcto');
  eq(pkg.app, 'mobile', 'app=mobile');
  ok(pkg.records.loans.length === 1 && pkg.records.payments.length === 1, 'préstamo y pago en el paquete');
  ok(pkg.records.partners.length === 1 && pkg.records.capital.length === 2, 'socio y 2 movimientos de capital');
  ok(pkg.records.clients.length === 2, 'cliente de préstamo + fiado');
  // Aplicar el PROPIO paquete de vuelta debe dejar el estado igual (idempotente, superset lossless).
  const S2 = phoneState();
  Sync.applyPackage(S2, pkg);
  eq(S2.prest[0].m, 300000, 'préstamo conserva capital');
  eq(S2.prest[0].pagos.length, 1, 'préstamo conserva su pago');
  eq(S2.prest[0].pagos[0].cap, 15000, 'pago conserva capital');
  eq(S2.psoc[0].mov.length, 1, 'socio conserva su aporte');
  eq(S2.pcaja.length, 1, 'caja conserva su movimiento');
  eq(S2.clientes.length, 1, 'fiado conservado');
}

console.log('\n== 2) Intercambio DOS VÍAS real con el PC por DHFINBK1 ==');
{
  const S = phoneState();
  const pc = makePC();
  // teléfono -> PC
  const enc1 = packSync(Sync.toPackage(S, { device: 'telefono' }), KEY);
  const reply1 = pc.onSync(enc1);
  // PC ya tiene el préstamo del móvil
  ok(pc.data.loans.find(l => l.id === 'L1'), 'el PC recibió el préstamo del móvil');
  ok(pc.data.payments.find(p => p.id === 'p1'), 'el PC recibió el pago del móvil');
  ok(pc.data.partners.find(p => p.id === 's1'), 'el PC recibió al socio del móvil');
  // El PC crea un préstamo propio (esquema canónico puro, SIN _mob)
  pc.data.loans.push({ id: 'PC9', clientId: 'c_cliPC', principal: 800000, rate: 10, ratePer: 'cuota', installments: 10, freq: 'semanal', method: 'frances', startDate: '2026-12-10', lateRate: 0, owners: [{ partnerId: '', amount: 800000 }], collector: 'Oficina', notes: 'creado en PC', updatedAt: new Date().toISOString() });
  pc.data.clients.push({ id: 'c_cliPC', name: 'Lucía PC', phone: '3099998877', doc: 'CC999', updatedAt: new Date().toISOString() });
  pc.data.payments.push({ id: 'ppc1', clientId: 'c_cliPC', loanId: 'PC9', amount: 90000, date: '2026-12-11T12:00:00.000Z', method: 'transferencia', split: { interest: 8000, capital: 82000 }, updatedAt: new Date().toISOString() });

  // teléfono vuelve a sincronizar: recibe el préstamo del PC
  const reply2 = pc.onSync(packSync(Sync.toPackage(S, { device: 'telefono' }), KEY));
  const back = unpackSync(reply2, KEY);
  Sync.applyPackage(S, back);
  const pcLoan = S.prest.find(l => l.id === 'PC9');
  ok(!!pcLoan, 'el teléfono ahora ve el préstamo creado en el PC');
  eq(pcLoan && pcLoan.m, 800000, 'préstamo del PC: capital mapeado');
  eq(pcLoan && pcLoan.modo, 'abono', 'método frances -> modo abono');
  eq(pcLoan && pcLoan.cada, 'semana', 'freq semanal -> cada semana');
  eq(pcLoan && pcLoan.cli, 'Lucía PC', 'nombre del cliente resuelto por clientId');
  ok(pcLoan && pcLoan.pagos.length === 1 && pcLoan.pagos[0].cap === 82000, 'pago del PC agrupado en el préstamo');
  // el préstamo propio del móvil sigue intacto
  ok(S.prest.find(l => l.id === 'L1'), 'el préstamo propio del móvil sigue ahí');
}

console.log('\n== 3) LWW (gana el updatedAt mayor) y borrado por tombstone ==');
{
  const S = phoneState();
  const pc = makePC();
  pc.onSync(packSync(Sync.toPackage(S, { device: 'telefono' }), KEY)); // PC conoce L1
  // El PC edita el capital de L1 (más nuevo)
  const l = pc.data.loans.find(x => x.id === 'L1');
  l.principal = 350000; l.updatedAt = new Date(Date.now() + 1000).toISOString();
  const back = unpackSync(pc.onSync(packSync(Sync.toPackage(S, { device: 'telefono' }), KEY)), KEY);
  Sync.applyPackage(S, back);
  eq(S.prest.find(x => x.id === 'L1').m, 350000, 'cambio del PC gana por updatedAt mayor');

  // El teléfono borra el fiado -> tombstone -> el PC lo borra
  S.clientes = [];
  const enc = packSync(Sync.toPackage(S, { device: 'telefono' }), KEY);
  pc.onSync(enc);
  ok(!pc.data.clients.find(c => c.id === 'f1'), 'el PC borra el fiado por tombstone del móvil');
}

console.log('\n== 4) Idempotencia: aplicar dos veces el mismo paquete no cambia nada ==');
{
  const S = phoneState();
  const pc = makePC();
  const back = unpackSync(pc.onSync(packSync(Sync.toPackage(S, { device: 'telefono' }), KEY)), KEY);
  Sync.applyPackage(S, back);
  const snap = JSON.stringify(S.prest);
  Sync.applyPackage(S, back);
  eq(JSON.stringify(S.prest), snap, 'segunda aplicación idéntica (idempotente)');
}

console.log('\n' + (fails ? '>> ' + fails + ' PRUEBA(S) FALLARON' : '>> TODAS LAS PRUEBAS PASARON'));
process.exit(fails ? 1 : 0);
