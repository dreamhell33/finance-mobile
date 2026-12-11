/* Pruebas automáticas del motor de comandas de Finance Mobile.
   Correr:  node tests/engine.test.cjs
   Sin dependencias. Sale con código 1 si algo falla. */
'use strict';
const E = require('../app/src/main/assets/engine.js');

let ok = 0, bad = 0;
function eq(a, b, msg) { const A = JSON.stringify(a), B = JSON.stringify(b); if (A === B) { ok++; } else { bad++; console.log('✗ ' + msg + '\n   esperado ' + B + '\n   obtenido ' + A); } }
function is(cond, msg) { if (cond) ok++; else { bad++; console.log('✗ ' + msg); } }

const CARTA = [
  { id: 'h1', n: 'Hamburguesa sencilla', p: 12000 },
  { id: 'h2', n: 'Hamburguesa doble', p: 18000 },
  { id: 'p1', n: 'Perro caliente', p: 9000 },
  { id: 'pa', n: 'Papas a la francesa', p: 6000 },
  { id: 'g1', n: 'Gaseosa', p: 3000 },
  { id: 'ju', n: 'Jugo natural', p: 5000 },
  { id: 'ar', n: 'Arroz con pollo', p: 15000 }
];
const items = t => E.leerComanda(t, CARTA).items;

/* --- normalización --- */
eq(E.norm('Café  CON  Leche!'), 'cafe con leche', 'norm quita tildes, mayúsculas y signos');
eq(E.norm(null), '', 'norm tolera null');

/* --- cantidades --- */
eq(E.cant('3 perros'), 3, 'cantidad: número al inicio');
eq(E.cant('gaseosa x4'), 4, 'cantidad: "x4" al final');
eq(E.cant('x2 jugo'), 2, 'cantidad: "x2" al inicio');
eq(E.cant('tres empanadas'), 3, 'cantidad: número en palabra (tres)');
eq(E.cant('quince panes'), 15, 'cantidad: número en palabra (quince)');
eq(E.cant('docena de arepas'), 12, 'cantidad: docena = 12');
eq(E.cant('media docena de empanadas'), 6, 'cantidad: media docena = 6');
eq(E.cant('perro caliente'), 1, 'cantidad: sin número = 1');

/* --- montos --- */
eq(E.montos('domicilio 5000'), [5000], 'monto: toma 5000');
eq(E.montos('2 gaseosas'), [], 'monto: ignora el 2 (es cantidad, no precio)');
eq(E.montos('total 1.250.000'), [1250000], 'monto: separador de miles');

/* --- calza (emparejar un renglón con la carta) --- */
is(E.calza('hamburguesa sencilla', CARTA) && E.calza('hamburguesa sencilla', CARTA).id === 'h1', 'calza: nombre exacto');
is(E.calza('hamburg doble', CARTA) && E.calza('hamburg doble', CARTA).id === 'h2', 'calza: abreviatura por prefijo (hamburg)');
is(E.calza('gaseoza', CARTA) && E.calza('gaseoza', CARTA).id === 'g1', 'calza: una letra mal escrita (gaseoza)');
is(E.calza('jugo', CARTA) && E.calza('jugo', CARTA).id === 'ju', 'calza: palabra distintiva de un producto de dos palabras');
is(E.calza('cerveza', CARTA) === null, 'calza: lo que no está devuelve null');

/* --- leerComanda (pedido completo) --- */
eq(items('2 hamburguesa doble\n1 gaseosa'), [
  { pid: 'h2', n: 'Hamburguesa doble', p: 18000, c: 2 },
  { pid: 'g1', n: 'Gaseosa', p: 3000, c: 1 }
], 'comanda: un ítem por renglón');

eq(items('2 perros, 1 gaseosa'), [
  { pid: 'p1', n: 'Perro caliente', p: 9000, c: 2 },
  { pid: 'g1', n: 'Gaseosa', p: 3000, c: 1 }
], 'comanda: varios ítems en un renglón, separados por coma');

eq(items('1 gaseosa\n1 gaseosa'), [
  { pid: 'g1', n: 'Gaseosa', p: 3000, c: 2 }
], 'comanda: suma el mismo producto repetido');

const conTotal = E.leerComanda('1 jugo natural\nTotal 20000', CARTA);
eq(conTotal.items, [{ pid: 'ju', n: 'Jugo natural', p: 5000, c: 1 }], 'comanda: ignora la línea del total');
is(conTotal.no.length === 0, 'comanda: la línea del total no queda como "no entendido"');

const dom = items('domicilio 4000');
is(dom.length === 1 && dom[0].p === 4000 && dom[0].c === 1 && !dom[0].pid, 'comanda: ítem desconocido con precio (domicilio)');

const nada = E.leerComanda('cerveza fria', CARTA);
is(nada.items.length === 0 && nada.no.length === 1, 'comanda: lo que no reconoce va a "no entendido"');

eq(items('arroz con pollo'), [{ pid: 'ar', n: 'Arroz con pollo', p: 15000, c: 1 }], 'comanda: no rompe un nombre de varias palabras');

/* --- ventasCount (para mostrar lo más vendido primero) --- */
const DIA = 86400000, AHORA = 1000 * DIA;
const VENTAS = [
  { ts: AHORA - 1 * DIA, items: [{ pid: 'g1', c: 5 }, { pid: 'p1', c: 2 }] },
  { ts: AHORA - 2 * DIA, items: [{ pid: 'g1', c: 3 }] },
  { ts: AHORA - 40 * DIA, items: [{ pid: 'h2', c: 10 }] }   // fuera de la ventana de 30 días
];
eq(E.ventasCount(VENTAS, 30, AHORA), { g1: 8, p1: 2 }, 'ventasCount: suma por producto y descarta lo más viejo que 30 días');
is(Object.keys(E.ventasCount([], 30, AHORA)).length === 0, 'ventasCount: sin ventas devuelve vacío');
is(Object.keys(E.ventasCount(VENTAS, 30, AHORA)).indexOf('h2') < 0, 'ventasCount: no cuenta ventas fuera de la ventana');

/* --- parseCarta (importar la carta desde foto/texto) --- */
const CARTA_IMP = ['HAMBURGUESAS', 'Hamburguesa sencilla 12.000', 'Hamburguesa doble 18000',
  'BEBIDAS', 'Gaseosa 3.000', 'Agua $2.500', 'Perro caliente 9'].join('\n');
const pc = E.parseCarta(CARTA_IMP);
is(pc.items.length === 5, 'parseCarta: 5 productos (los encabezados no cuentan)');
eq(pc.items[0], { n: 'Hamburguesa sencilla', p: 12000, cat: 'Hamburguesas' }, 'parseCarta: nombre+precio+categoría');
eq(pc.items[1], { n: 'Hamburguesa doble', p: 18000, cat: 'Hamburguesas' }, 'parseCarta: 18000 sin separador');
eq(pc.items[3], { n: 'Agua', p: 2500, cat: 'Bebidas' }, 'parseCarta: $2.500 y cambio de categoría');
eq(pc.items[4], { n: 'Perro caliente', p: 9000, cat: 'Bebidas' }, 'parseCarta: precio de 1 cifra -> miles');
is(E.parseCarta('Arroz con pollo 15.000\nTotal 15.000\narroz con pollo 15000').items.length === 1, 'parseCarta: ignora total y duplicados');

console.log('\n' + ok + ' pasaron, ' + bad + ' fallaron');
process.exit(bad ? 1 : 0);
