/* SMARTFACTORY VENTO-C — этап 2. Единое состояние window.AppState, расчётное ядро,
   финансовая модель, контроль ресурсов, контекст сценариев, защищённый AS-IS. */
'use strict';

/* ---------- Фактические справочники (ФАКТ · DEMO) ---------- */
const ops = [
  [1,'Сборка корпуса пилота и крышки нижней',83,'Сборка нижней крышки, дюз, уплотнений и корпуса.'],
  [2,'Сборка корпуса управления и крышки верхней',66,'Установка колец, решётки, корпуса и крепёжных винтов.'],
  [3,'Сборка дросселя',13,'Кольцо дросселя, игла, конус и возвратная пружина.'],
  [4,'Установка тарелки и дросселя',61,'Установка дюзы, колец, тарелки и дросселя.'],
  [5,'Сборка мембраны',35,'Соединительный болт, мембрана, тарелка пружины и гайка.'],
  [6,'Сборка пробки',39,'Регулировочный болт с гайкой и установка в пробку.'],
  [7,'Сборка пульта управления',102,'Монтаж мембраны, ограничителя, пружины, крышки и пробки.'],
  [8,'Установка 6 болтов в пульт управления',170,'Соединение крышки и тарелки шестью болтами М6.'],
  [9,'Установка штуцеров и патрубка в корпус пилота',82,'Монтаж патрубка и трёх штуцеров.'],
  [10,'Контрольная операция',22,'Визуальный контроль, проверка вылета болта и штуцеров.']
];
const names = {1:'Корпус пилота',2:'Корпус управления',3:'Дроссель',4:'Тарелка и дроссель',5:'Мембранный узел',6:'Пробка',7:'Финальная сборка',8:'Крепёжная операция',9:'Штуцеры и патрубок',10:'Контроль изделия'};
/* Порядок постов в рядах задаётся стартовой позицией ТЗ (см. TZ_START.positions) */
const parts = ['Болт регулировочный','Гайка к болту регулировочному М12','Пробка','Тарелка регулировочная','Пружина пилота','Крышка','Болт М6','Шайба А6','Ограничитель мембранный','Гайка М6','Тарелка пружины','Мембрана','Кольцо 017','Болт соединительный мембранный М6','Игла дросселя','Дроссель','Кольцо дросселя','Конус','Пружина возвратная','Винт с цилиндрической головкой М5×10','Шайба тонкая','Тарелка','Кольцо резиновое малое','Кольцо резиновое','Крышка нижняя','Патрубок','Дюза','Резиновое кольцо дюзы','Прокладка резиновая','Штуцер с полой иглой','Штуцер с иглой','Шайба решётка','Кольцо сетчатое','Кольцо металлическое','Штуцер','Крышка верхняя','Винт с цилиндрической головкой М5×14','Корпус пилота'];
const partOps = {1:6,2:6,3:7,4:7,5:7,6:7,7:8,8:8,9:7,10:5,11:5,12:5,13:5,14:5,15:3,16:4,17:3,18:3,19:3,20:4,21:1,22:7,23:4,24:1,25:1,26:9,27:1,28:1,29:1,30:9,31:9,32:2,33:2,34:2,35:9,36:2,37:1,38:1};
/* Демо-справочники выше — только стартовые данные ТЗ. В модели они живут в AppState
   (opDefs / opNames / parts / unit) и свободно редактируются пользователем. */
const UNIT_LIST = ['шт.', 'кг', 'упак.', 'л', 'м'];
const MODES = { demo:'Демо-пример', free:'Своё производство' };
const STATUS_TXT = { ok:'В норме', warn:'Высокая загрузка', bad:'Перегрузка', missing:'Нет поста' };
const STATUS_COL = { ok:'#20a477', warn:'#e6a23c', bad:'#e45468', missing:'#9d8cff' };
const LAYOUT_NAME = { current:'AS-IS · два ряда', line:'Линейная', u:'U-ячейка', custom:'Своя планировка' };
const PARALLEL_LETTERS = ['Б','В','Г','Д','Е'];
const SCN_LETTERS = ['А','Б','В','Г','Д','Е','Ж','И','К','Л','М','Н'];
const MAX_STATIONS = 12;
const MAX_OPS = 12;
const SHIFTS_PER_MONTH = 22;
const LS_MODEL = 'ventoC_model_v5', LS_SCN = 'ventoC_scenarios_v5';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
const deep = o => JSON.parse(JSON.stringify(o));

/* ---------- Справочник операций: читаем из состояния, с откатом на демо-данные ---------- */
function opList(s) {
  const list = s && Array.isArray(s.opDefs) && s.opDefs.length ? s.opDefs : ops;
  return list;
}
function opDef(s, op) {
  const d = opList(s)[op-1];
  return d || [op, 'Операция ' + op, 30, ''];
}
function opName(s, op) { return opDef(s, op)[1]; }
function opDesc(s, op) { return opDef(s, op)[3] || ''; }
function opShort(s, op) {
  const nm = s && s.opNames ? s.opNames[op] : null;
  return nm || opName(s, op);
}
function prodUnit(s) { return (s && s.unit) || 'шт.'; }
window.AppOps = { list:opList, def:opDef, name:opName, desc:opDesc, short:opShort, unit:prodUnit, UNIT_LIST };

/* ---------- Стартовая позиция: данные ТЗ «Фабрика процессов» (папка danniieTZ) ----------
   Универсальный стартовый набор: подставляется в window.AppState при первом открытии
   (или после «Сбросить всё»). Все значения можно менять в интерфейсе — модель пересчитается. */
const TZ_START = {
  source:'ТЗ «Фабрика процессов» · danniieTZ',
  product:'VENTO-C',
  productName:'Пульт управления регулятора давления газа',
  weight:'≈ 2 кг',
  parts:38,                 // 38 комплектующих в спецификации
  operators:9,              // 9 операторов сборки (+ контролёр ОТК)
  planQty:10,               // за смену сдать клиенту 10 изделий
  planMinutes:20,           // продолжительность смены 20 минут
  transportBatch:2,         // логист возит комплекты по 2 изделия
  leadTimeMax:10,           // ВПП — не более 10 минут
  logistCount:1,            // в AS-IS один пеший логист на тележке
  logistRate:800,           // ставка логиста, ₽/час
  hall:{ length:18.4, width:6.15, height:8 },
  table:{ w:1.0, d:0.7, h:0.82 },
  positions:{ left:[6,3,4,2,9], right:[8,1,5,7,10] },   // как на планировке ТЗ (низ -> верх ряда)
  costs:{1:120000,2:95000,3:60000,4:110000,5:85000,6:70000,7:140000,8:160000,9:105000,10:90000}
};
window.APP_TZ = TZ_START;
const TZ_TAKT = TZ_START.planMinutes*60/TZ_START.planQty;  // 120 с

/* ---------- Значения по умолчанию ---------- */
/* Габариты поста: стол из ТЗ (1000 × 700 мм) + зазоры и место оператора */
const ST_W = +(TZ_START.table.w + 0.2).toFixed(2);   // 1.20 м
const ST_D = +(TZ_START.table.d + 0.9).toFixed(2);   // 1.60 м
function mkStation(op, x, z, a, cost) {
  return { id:'rm'+op+'_'+Math.random().toString(36).slice(2,7), op, x:+x.toFixed(2), z:+z.toFixed(2), a,
    w:ST_W, d:ST_D, time:ops[op-1][2], operators:1, cost:cost||100000 };
}
function defaultStations() {
  const costs = TZ_START.costs, P = TZ_START.positions, H = TZ_START.hall;
  const gap = Math.min(ST_W + 1.0, (H.length - 4)/5);           // 5 постов в ряд, проход ~1 м
  const rowZ = Math.max(1.25, Math.min(2.9, H.width/2 - ST_D/2 - 0.25)); // два ряда вдоль длинной стены
  const S = [];
  P.left.forEach((op,k) => S.push(mkStation(op, (k-2)*gap, -rowZ, 0, costs[op])));
  P.right.forEach((op,k) => S.push(mkStation(op, (k-2)*gap, rowZ, Math.PI, costs[op])));
  S.sort((a,b) => a.op - b.op);
  return S;
}
function defaultWarehouses() {
  const H = TZ_START.hall, x0 = -(H.length/2 - 1.9), x1 = H.length/2 - 1.9;
  return [
    { id:'whIn',  kind:'components', name:'Склад комплектующих', short:'Комплектующие', x:+x0.toFixed(2), z:0,    a:0, w:2.0, d:0.8, cost:180000 },
    { id:'whKit', kind:'kitting',    name:'Зона комплектации',   short:'Комплектация',  x:+x0.toFixed(2), z:-1.9, a:0, w:1.8, d:1.0, cost:60000 },
    { id:'whOut', kind:'finished',   name:'Склад готовой продукции', short:'Готовая продукция', x:+x1.toFixed(2), z:1.6, a:0, w:2.2, d:1.4, cost:90000 }
  ];
}
function defaultStock(qty) {
  const n = Math.max(1, Math.round(qty || TZ_START.planQty));  // запас комплектов под целевой план
  const st = {}; ops.forEach(o => { st[o[0]] = n; });
  return st;
}
function defaultData() {
  return {
    product:TZ_START.product,
    productName:TZ_START.productName,
    mode:'demo',
    unit:'шт.',
    opDefs:deep(ops),
    opNames:deep(names),
    parts:deep(parts),
    partOps:deep(partOps),
    hall:{ length:TZ_START.hall.length, width:TZ_START.hall.width, height:TZ_START.hall.height },
    stations:defaultStations(),
    warehouses:defaultWarehouses(),
    economics:{ planQty:TZ_START.planQty, planMinutes:TZ_START.planMinutes, takt:TZ_TAKT,
      logistCount:TZ_START.logistCount, logistRate:TZ_START.logistRate,
      rate:900, margin:3000, logSpeed:1.2, prodSpeed:1.0, heatGreen:5, heatRed:10 },
    improvements:[],
    stock:defaultStock()
  };
}

/* ---------- Геометрия ---------- */
function staticObstacles(hall) {
  const H = { x:hall.length/2, z:hall.width/2 };
  const list = [];
  // Крупные стационарные объекты добавляются только если цех достаточно широкий,
  // чтобы не перекрывать проходы и посты (универсально для любой планировки).
  if (hall.width >= 12) {
    [-0.75,-0.25,0.25,0.75].forEach(f => list.push({ x:Math.round(f*H.x), z:-H.z+2.8, w:0.75, d:0.75, kind:'column' }));
  }
  if (hall.width >= 14 && hall.length >= 26) list.push({ x:-H.x+4.75, z:-H.z+0.85, w:8.5, d:1.3, kind:'rack' });
  if (hall.width >= 10 && hall.length >= 22) list.push({ x:-H.x+3.1, z:H.z-5.9, w:3.6, d:5.2, kind:'receiving' });
  if (hall.width >= 10) list.push({ x:H.x-0.55, z:H.z-5.0, w:1.1, d:4.8, kind:'gate' });
  return list;
}
function footprint(o, x, z, a) {
  const rot = Math.abs(Math.round((a||0)/(Math.PI/2))) % 2 === 1;
  return { x, z, w:rot ? o.d : o.w, d:rot ? o.w : o.d };
}
function overlaps(A, B, pad) {
  pad = pad || 0.02;
  return Math.abs(A.x-B.x) < (A.w+B.w)/2 + pad && Math.abs(A.z-B.z) < (A.d+B.d)/2 + pad;
}
function validate(s, obj, x, z, a) {
  const H = { x:s.hall.length/2, z:s.hall.width/2 };
  const f = footprint(obj, x, z, a);
  if (Math.abs(x)+f.w/2 > H.x-0.2 || Math.abs(z)+f.d/2 > H.z-0.2) return { ok:false, reason:'Выход за стены цеха' };
  const others = [...s.stations, ...s.warehouses].filter(o => o.id !== obj.id);
  for (const o of others)
    if (overlaps(f, footprint(o, o.x, o.z, o.a)))
      return { ok:false, reason:'Пересечение с ' + (o.code ? 'РМ-'+o.code : o.name), hit:o.id };
  for (const r of staticObstacles(s.hall))
    if (overlaps(f, r))
      return { ok:false, reason:{ column:'Колонна цеха', rack:'Стационарный стеллаж', receiving:'Зона приёмки', gate:'Зона ворот' }[r.kind] };
  return { ok:true };
}
function findSpot(s, w, d, nx, nz) {
  const tmp = { id:'__tmp', w, d };
  for (let r=0; r<=16; r+=0.6) {
    const n = r === 0 ? 1 : Math.max(10, Math.round(r*6));
    for (let i=0; i<n; i++) {
      const a = i/n*Math.PI*2, x = nx+Math.cos(a)*r, z = nz+Math.sin(a)*r;
      if (validate(s, tmp, x, z, 0).ok) return { x:+x.toFixed(2), z:+z.toFixed(2) };
    }
  }
  return null;
}
window.AppGeom = { staticObstacles, footprint, overlaps, validate, findSpot, stW:ST_W, stD:ST_D };

/* ---------- Расчётное ядро ---------- */
function spot(st) { return [st.x + Math.sin(st.a)*0.72, st.z + Math.cos(st.a)*0.72]; }
function whFront(w) { return [w.x, w.z + w.d/2 + 0.4]; }
function hop(P, Q) {
  if (Math.abs(P[1]-Q[1]) < 0.2 || Math.abs(P[0]-Q[0]) < 0.2) return [P, Q];
  return [P, [Q[0], P[1]], Q];
}
function buildPath(stops, speed, handle, eco) {
  if (!stops.length) return { pts:[], segs:[], len:0, time:0, loss:0, stops:0 };
  const pts = [stops[0].p.slice()], segs = []; let len = 0;
  for (let i=1; i<stops.length; i++) {
    const h = hop(stops[i-1].p, stops[i].p);
    let sl = 0;
    for (let k=1; k<h.length; k++) sl += Math.hypot(h[k][0]-h[k-1][0], h[k][1]-h[k-1][1]);
    const straight = Math.hypot(stops[i].p[0]-stops[i-1].p[0], stops[i].p[1]-stops[i-1].p[1]);
    segs.push({ from:stops[i-1].label, to:stops[i].label, pts:h, len:sl, straight,
      level: sl <= eco.heatGreen ? 'ok' : sl <= eco.heatRed ? 'warn' : 'bad' });
    len += sl;
    h.slice(1).forEach(p => pts.push(p.slice()));
  }
  const loss = segs.reduce((a,s) => a + (s.len - s.straight), 0) / speed;
  return { pts, segs, len, time: len/speed + stops.length*handle, loss, stops:stops.length };
}
function computeRoutes(s) {
  const eco = s.economics, byOp = {};
  s.stations.forEach(st => { (byOp[st.op] = byOp[st.op] || []).push(st); });
  const opList = Object.keys(byOp).map(Number).sort((a,b) => a-b);
  const whOut = s.warehouses.find(w => w.kind === 'finished');
  const whIn  = s.warehouses.find(w => w.kind === 'components');
  const prodStops = opList.map(op => ({ p:spot(byOp[op][0]), label:'РМ-'+(byOp[op][0].code || String(op).padStart(2,'0')) }));
  if (whOut && prodStops.length) prodStops.push({ p:whFront(whOut), label:whOut.name });
  const product = buildPath(prodStops, eco.prodSpeed, 6, eco);
  product.branches = [];
  opList.forEach(op => byOp[op].slice(1).forEach(ex => {
    const h = hop(spot(byOp[op][0]), spot(ex));
    let l = 0; for (let k=1; k<h.length; k++) l += Math.hypot(h[k][0]-h[k-1][0], h[k][1]-h[k-1][1]);
    product.branches.push({ pts:h, len:l });
  }));
  const logStops = [];
  if (whIn) logStops.push({ p:whFront(whIn), label:whIn.name });
  opList.forEach(op => byOp[op].forEach(st => logStops.push({ p:spot(st), label:'РМ-'+(st.code || String(op).padStart(2,'0')) })));
  if (whOut) logStops.push({ p:whFront(whOut), label:whOut.name });
  if (whIn && logStops.length > 1) logStops.push({ p:whFront(whIn), label:whIn.name });
  const log = buildPath(logStops, eco.logSpeed, 12, eco);
  return { product, log };
}
function computeDerived(s) {
  const eco = s.economics;
  /* --- целевой план «N изделий за M минут»: единственный источник такта (сек) --- */
  const planQty = Math.max(1, Math.round(+eco.planQty || TZ_START.planQty));
  const planMinutes = Math.max(0.1, +eco.planMinutes || TZ_START.planMinutes);
  const planSec = planMinutes*60;
  const takt = planSec/planQty;                       // 10 изделий / 20 мин -> 120 с
  const byOp = {};
  s.stations.forEach(st => { (byOp[st.op] = byOp[st.op] || []).push(st); });
  const opsInfo = opList(s).map(o => {
    const list = byOp[o[0]] || [];
    const operators = list.reduce((a,st) => a + st.operators, 0);
    const cap = list.reduce((a,st) => a + st.operators/Math.max(1, st.time), 0);
    const eff = cap > 0 ? 1/cap : null;
    const status = eff == null ? 'missing' : eff > takt ? 'bad' : eff > takt*0.8 ? 'warn' : 'ok';
    return { op:o[0], name:o[1], norm:o[2], desc:o[3], ids:list.map(st => st.id), operators, eff, status,
      load: eff == null ? null : eff/takt*100 };
  });
  let bn = null;
  opsInfo.forEach(o => { if (o.eff != null && (!bn || o.eff > bn.eff)) bn = o; });
  const routes = computeRoutes(s);

  /* --- логистика: несколько логистов сокращают цикл подвоза с падающей отдачей ---
     Каждый дополнительный логист полезен на 78% (делят один маршрут, нужны передачи/ожидания),
     поэтому время цикла не стремится к нулю: n=1 -> 100%, n=2 -> 56%, n=3 -> 39%, n=4 -> 30%. */
  const logistCount = Math.max(1, Math.round(+eco.logistCount || +s.logistCount || 1));
  const logistRate = Math.max(0, +eco.logistRate || 0);
  const LOG_K = 0.78;
  const effLog = 1 + (logistCount - 1)*LOG_K;               // эффективное число логистов
  const logStops = Math.max(1, routes.log.stops);
  const logBaseCycle = routes.log.time;                     // цикл одного логиста по всему маршруту
  const logCycle = logBaseCycle/effLog;                     // параллельная работа n логистов
  const logWait = logCycle/logStops;                        // интервал подвоза к одному посту, с
  const opCycle = bn ? bn.eff : 0;
  const cycle = Math.max(opCycle, logWait);                 // узкое место: посты или подвоз деталей
  const cycleBy = opCycle > 0 ? (logWait > opCycle + 0.01 ? 'logistics' : 'station') : (logWait > 0 ? 'logistics' : null);

  const shiftSec = planSec;                                      // плановое окно (совместимость ключа)
  const output20 = cycle > 0 ? Math.floor(planSec/cycle) : 0;     // по узкому месту за плановое окно
  const outputShift = output20;                                   // совместимость ключа
  const minutesForPlan = cycle > 0 ? planQty*cycle/60 : 0;        // сколько минут нужно на весь план
  const present = opsInfo.filter(o => o.eff != null);
  const throughput = present.reduce((a,o) => a + o.eff, 0) + routes.product.time;
  const laborContent = present.reduce((a,o) => a + o.eff*o.operators, 0)/3600;
  const laborCost = laborContent*eco.rate;
  const moveTime = routes.product.time + logCycle/4;              // перемещение изделия + подвоз (с учётом логистов)
  const moveCost = moveTime/3600*eco.rate;
  /* оплата логистов за плановое окно -> на изделие: доп. логист повышает себестоимость */
  const planHours = planSec/3600;
  const logistShiftCost = logistCount*logistRate*planHours;
  const logistCost = outputShift > 0 ? logistShiftCost/outputShift : 0;
  const equipTotal = s.stations.reduce((a,st) => a + st.cost, 0) + s.warehouses.reduce((a,w) => a + w.cost, 0);
  const econ = { laborContent, laborCost, moveTime, moveCost, logistCost, logistShiftCost,
    unitCost:laborCost + moveCost + logistCost,
    marginShift:outputShift*eco.margin, equipTotal,
    wip: cycle > 0 ? Math.max(1, Math.round(throughput/cycle)) : 0, throughput };
  const logistics = { count:logistCount, rate:logistRate, eff:+effLog.toFixed(2),
    baseCycle:logBaseCycle, cycle:logCycle, wait:logWait, stops:routes.log.stops,
    limit:cycleBy === 'logistics', saved:Math.max(0, logBaseCycle - logCycle),
    savedPct:logBaseCycle > 0 ? (1 - 1/effLog)*100 : 0,
    shiftCost:logistShiftCost, unitCost:logistCost };
  /* очереди НЗП: запуск в темпе такта, накопление перед постами с меньшей мощностью */
  const launch = Math.floor(shiftSec/takt);
  const caps = present.map(o => Math.floor(shiftSec/o.eff));
  const queues = present.map((o,i) => {
    const arrival = i ? Math.min(launch, ...caps.slice(0,i)) : launch;
    const q = Math.max(0, arrival - caps[i]);
    return { op:o.op, queue:q, arrival, cap:caps[i], level: q > 50 ? 'bad' : q > 15 ? 'warn' : 'ok' };
  });
  /* комплектующие: потребность считается от целевого плана */
  const stock = present.map(o => {
    const kits = (s.stock && s.stock[o.op]) || 0;
    const cov = planQty > 0 ? kits/planQty*100 : 100;
    return { op:o.op, kits, need:planQty, cov, status: cov < 25 ? 'bad' : cov < 60 ? 'warn' : 'ok' };
  });
  const stockLimit = stock.length ? Math.min(...stock.map(x => x.kits)) : 0;
  /* --- сводка по плану «N изделий за M минут» --- */
  const realOutput = Math.min(outputShift, stockLimit);            // узкое место + комплектующие
  const planFeasible = cycle > 0 && realOutput >= planQty;
  const plan = { qty:planQty, minutes:planMinutes, sec:planSec, takt,
    cycle, capacity:outputShift, real:realOutput, delta:realOutput - planQty,
    feasible:planFeasible, stockLimited:stockLimit < outputShift,
    minutesForPlan, minutesPerUnit:cycle/60,
    lateMinutes:Math.max(0, minutesForPlan - planMinutes) };
  const balance = present.length && cycle > 0 ? present.reduce((a,o) => a + o.eff, 0)/(present.length*cycle)*100 : 0;
  const operatorsTotal = s.stations.reduce((a,st) => a + st.operators, 0);
  const issues = [];
  if (cycle > 0 && !planFeasible)
    issues.push({ sev:'bad', title:'План '+planQty+' изделий за '+planMinutes+' мин не выполняется',
      desc:'Фактический цикл '+Math.round(cycle)+' с против целевого такта '+Math.round(takt*10)/10+' с: за '+planMinutes+' мин выйдет '+realOutput+' изделий, на весь план нужно '+minutesForPlan.toFixed(1)+' мин. Ограничитель — '+(bn?'РМ-'+String(bn.op).padStart(2,'0')+' ('+Math.round(bn.eff)+' с)':'нет постов')+(plan.stockLimited?' · комплектующих на '+stockLimit+' изделий':'')+'.' });
  opsInfo.filter(o => o.status === 'missing').forEach(o =>
    issues.push({ sev:'bad', title:'Операция '+o.op+' не обеспечена постом', desc:'«'+o.name+'» выпала из маршрута. Добавьте РМ или верните удалённый пост.' }));
  present.filter(o => o.status === 'bad').forEach(o =>
    issues.push({ sev:'bad', title:'Перегрузка РМ-'+String(o.op).padStart(2,'0')+' · загрузка '+Math.round(o.load)+'%', desc:'Эффективное время '+Math.round(o.eff)+' с при такте '+takt+' с. Требуется балансировка или параллельный пост.' }));
  present.filter(o => o.status === 'warn').forEach(o =>
    issues.push({ sev:'warn', title:'Высокая загрузка операции '+o.op+' · '+Math.round(o.load)+'%', desc:Math.round(o.eff)+' с — более 80% такта. Резерв потока минимален.' }));
  queues.filter(q => q.level !== 'ok').forEach(q =>
    issues.push({ sev:q.level === 'bad' ? 'bad' : 'warn', title:'Очередь НЗП перед РМ-'+String(q.op).padStart(2,'0')+': +'+q.queue+' '+prodUnit(s)+' за план', desc:'Пост принимает '+q.arrival+' '+prodUnit(s)+', обрабатывает '+q.cap+'. Незавершённое производство копится на переходе.' }));
  stock.filter(x => x.status === 'bad').forEach(x =>
    issues.push({ sev:'bad', title:'Дефицит комплектующих на операции '+x.op, desc:x.kits+' комплектов при потребности '+x.need+' на план ('+Math.round(x.cov)+'% покрытия). Выпуск будет остановлен.' }));
  const redP = routes.product.segs.filter(x => x.level === 'bad').length;
  const redL = routes.log.segs.filter(x => x.level === 'bad').length;
  if (redP + redL > 0) issues.push({ sev:'warn', title:'Длинные участки маршрутов: '+(redP+redL), desc:'Изделие: '+redP+' уч., логист: '+redL+' уч. длиннее '+eco.heatRed+' м. Сблизьте посты или перенесите склады.' });
  if (present.length > 1) {
    const effs = present.map(o => o.eff), mx = Math.max(...effs), mn = Math.min(...effs);
    if (mx/mn > 4) issues.push({ sev:'info', title:'Дисбаланс загрузки потока · баланс '+Math.round(balance)+'%', desc:'Максимум '+Math.round(mx)+' с против минимума '+Math.round(mn)+' с. Рассмотрите перераспределение работ.' });
  }
  if (routes.log.segs.length && routes.log.segs[0].len > eco.heatRed)
    issues.push({ sev:'info', title:'Склад комплектующих далеко от начала линии', desc:'Первый участок снабжения '+routes.log.segs[0].len.toFixed(1)+' м.' });
  if (cycleBy === 'logistics')
    issues.push({ sev:'warn', title:'Подвоз деталей ограничивает поток: интервал '+Math.round(logWait)+' с на пост',
      desc:'Логистов: '+logistCount+'. Интервал подвоза больше цикла постов '+Math.round(opCycle)+' с — посты ждут комплектующие. Каждый следующий логист сокращает цикл подвоза примерно на '+Math.round(LOG_K*100)+'%.' });
  else if (logistCount > 1)
    issues.push({ sev:'info', title:'Логистов: '+logistCount+' · подвоз '+Math.round(logWait)+' с на пост',
      desc:'Цикл логиста '+Math.round(logCycle)+' с вместо '+Math.round(logBaseCycle)+' с (−'+Math.round(logistics.savedPct)+'%). Оплата труда: '+Math.round(logistShiftCost)+' ₽ за план (+'+fmt(Math.round(logistCost))+' ₽/изд. к себестоимости).' });
  return { ops:opsInfo, bottleneck:bn, cycle, cycleBy, output20, outputShift, shiftSec, routes, econ, issues, plan, takt,
    logistics, queues, stock, stockLimit, balance, operatorsTotal, launch,
    fulfillment: planQty > 0 ? realOutput/planQty*100 : 0 };
}
function cloneData(s) {
  return deep({ product:s.product, productName:s.productName, mode:s.mode, unit:s.unit,
    opDefs:s.opDefs || ops, opNames:s.opNames || names, parts:s.parts || [], partOps:s.partOps || {},
    hall:s.hall, stations:s.stations, warehouses:s.warehouses,
    economics:s.economics, improvements:s.improvements || [], stock:s.stock || defaultStock() });
}
function predict(mut) { const c = cloneData(AppState); mut(c); return computeDerived(c); }
function distributeOperators(data, total) {
  let cur = data.stations.reduce((a,s) => a + s.operators, 0), guard = 80;
  while (cur < total && guard--) {
    const d = computeDerived(data); let best = null;
    data.stations.forEach(st => { const e = d.ops[st.op-1].eff || 0; if (st.operators < 4 && (!best || e > best.e)) best = { st, e }; });
    if (!best) break; best.st.operators++; cur++;
  }
  while (cur > total && guard--) {
    const d = computeDerived(data); let best = null;
    data.stations.forEach(st => { const e = d.ops[st.op-1].eff || 0; if (st.operators > 1 && (!best || e < best.e)) best = { st, e }; });
    if (!best) break; best.st.operators--; cur--;
  }
  return data;
}
window.AppCalc = { computeDerived, computeRoutes, spot, whFront, hop, buildPath, clone:cloneData, predict, distribute:distributeOperators };

/* ---------- Единое реактивное состояние + контекст сценария ---------- */
const AppState = window.AppState = Object.assign(defaultData(), {
  ui:{ layout:'current', edit:true, showProduct:true, showLog:true, heatmap:false, labels:true, shadows:true, decor:true, selected:null },
  context:{ id:null, name:'AS-IS · базовый', dirty:false },
  scenarios:[],
  derived:null,
  _subs:[],
  subscribe(fn){ this._subs.push(fn); return () => { this._subs = this._subs.filter(f => f !== fn); }; },
  recalc(){
    /* План «N изделий за M минут» — единственный источник такта */
    const eco = this.economics || (this.economics = {});
    eco.planQty = clamp(Math.round(+eco.planQty || TZ_START.planQty), 1, 100000);
    eco.planMinutes = clamp(+eco.planMinutes || TZ_START.planMinutes, 0.5, 10080);
    eco.takt = +(eco.planMinutes*60/eco.planQty).toFixed(2);
    /* Логисты: число и ставка. Единый источник — economics.logistCount, зеркалим в AppState.logistCount */
    eco.logistCount = clamp(Math.round(+eco.logistCount || +this.logistCount || TZ_START.logistCount), 1, 8);
    eco.logistRate = Math.max(0, +eco.logistRate || 0);
    this.logistCount = eco.logistCount;
    /* Универсальный конструктор: справочник операций, единица выпуска, режим */
    if (!Array.isArray(this.opDefs) || !this.opDefs.length) this.opDefs = deep(ops);
    this.opDefs = this.opDefs.slice(0, MAX_OPS).map((d, i) => [
      i + 1,
      String((d && d[1]) || ('Операция ' + (i + 1))).slice(0, 80),
      clamp(Math.round(+(d && d[2]) || 30), 1, 3600),
      String((d && d[3]) || '').slice(0, 240)
    ]);
    if (!this.opNames || typeof this.opNames !== 'object') this.opNames = {};
    this.unit = UNIT_LIST.indexOf(this.unit) >= 0 ? this.unit : 'шт.';
    this.mode = this.mode === 'free' ? 'free' : 'demo';
    const seen = {};
    this.stations.forEach(st => {
      const k = seen[st.op] || 0; seen[st.op] = k+1;
      st.code = String(st.op).padStart(2,'0') + (k ? (PARALLEL_LETTERS[k-1] || k) : '');
    });
    this.derived = computeDerived(this);
    if (this.ui.selected && ![...this.stations, ...this.warehouses].find(o => o.id === this.ui.selected)) this.ui.selected = null;
  },
  commit(mut, tag){
    if (typeof mut === 'function') mut(this);
    this.recalc();
    const dataTag = tag !== 'ui' && tag !== 'select' && tag !== 'scenario';
    if (dataTag) {
      this.context.dirty = true;
      if (!this.context.id && this.context.name.indexOf('AS-IS') === 0) this.context.name = 'Рабочая копия AS-IS';
    }
    schedulePersist();
    this._subs.forEach(f => { try { f(tag || 'data', this); } catch(e){ console.error(e); } });
  }
});

/* ---------- Защищённый AS-IS ---------- */
const ASIS_DATA = defaultData();
const ASIS = computeDerived(ASIS_DATA);
window.ASIS_DATA = ASIS_DATA; window.ASIS = ASIS;
/* Базовый AS-IS пересобирается при правке справочника операций/единиц:
   планировка и расстановка остаются демо-примером, а нормативы и названия — текущие. */
function refreshBaseline() {
  ASIS_DATA.opDefs = deep(AppState.opDefs);
  ASIS_DATA.opNames = deep(AppState.opNames || {});
  ASIS_DATA.parts = deep(AppState.parts || []);
  ASIS_DATA.partOps = deep(AppState.partOps || {});
  ASIS_DATA.unit = AppState.unit; ASIS_DATA.mode = AppState.mode;
  ASIS_DATA.product = AppState.product; ASIS_DATA.productName = AppState.productName;
  ASIS_DATA.stations.forEach(st => { st.time = opDef(AppState, st.op)[2]; });
  Object.assign(ASIS_DATA.economics, { planQty:AppState.economics.planQty, planMinutes:AppState.economics.planMinutes,
    logistCount:AppState.economics.logistCount, logistRate:AppState.economics.logistRate });
  Object.assign(ASIS, computeDerived(ASIS_DATA));
}
window.AppRefreshBaseline = refreshBaseline;

/* ---------- Финансовая модель ---------- */
const AppFinance = window.AppFinance = {
  compute(data){
    const after = data === AppState ? AppState.derived : computeDerived(data);
    const before = ASIS;
    const ledger = data.improvements || [];
    let le = 0, li = 0, lo = 0;
    ledger.forEach(r => { le += r.cost.equip||0; li += r.cost.install||0; lo += r.cost.org||0; });
    const asisCount = {};
    ASIS_DATA.stations.forEach(st => { asisCount[st.op] = (asisCount[st.op]||0)+1; });
    const curCount = {};
    data.stations.forEach(st => { curCount[st.op] = (curCount[st.op]||0)+1; });
    let extraEquip = 0, extraN = 0;
    Object.keys(curCount).forEach(op => {
      const extra = Math.max(0, curCount[op] - (asisCount[op]||0));
      if (extra) {
        const sts = data.stations.filter(s => s.op === +op).slice(-extra);
        sts.forEach(s => { extraEquip += s.cost; });
        extraN += extra;
      }
    });
    const se = extraEquip, si = Math.round(extraEquip*0.15), so = extraN*25000;
    const invest = { equip:le+se, install:li+si, org:lo+so, total:le+li+lo+se+si+so,
      ledgerTotal:le+li+lo, stationTotal:se+si+so, extraStations:extraN };
    const savingsPerUnit = before.econ.unitCost - after.econ.unitCost;
    const addOutput = after.outputShift - before.outputShift;
    const monthlyEffect = (addOutput*data.economics.margin + savingsPerUnit*after.outputShift)*SHIFTS_PER_MONTH;
    const paybackMonths = monthlyEffect > 0 && invest.total > 0 ? invest.total/monthlyEffect : (invest.total === 0 ? 0 : null);
    /* логистика: изменение оплаты труда логистов уже входит в себестоимость (savingsPerUnit) */
    const logistShiftDelta = after.econ.logistShiftCost - before.econ.logistShiftCost;
    const logistUnitDelta = after.econ.logistCost - before.econ.logistCost;
    return { before, after, invest, savingsPerUnit, addOutput, monthlyEffect, paybackMonths,
      logistsBefore: before.logistics ? before.logistics.count : 1,
      logistsAfter: after.logistics ? after.logistics.count : 1,
      logistShiftDelta, logistUnitDelta, logistMonthDelta: logistShiftDelta*SHIFTS_PER_MONTH,
      marginShiftDelta: after.econ.marginShift - before.econ.marginShift };
  },
  paybackText(m){
    if (m === null) return '—';
    if (m === 0) return '0 мес.';
    if (m < 0.1) return '<0,1 мес.';
    return m.toFixed(1).replace('.',',')+' мес.';
  }
};

/* ---------- Персистентность ---------- */
let persistTimer = null;
function schedulePersist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    try {
      localStorage.setItem(LS_MODEL, JSON.stringify({ data:cloneData(AppState), context:AppState.context, ui:{ layout:AppState.ui.layout, decor:AppState.ui.decor } }));
      localStorage.setItem(LS_SCN, JSON.stringify(AppState.scenarios));
    } catch(e){}
  }, 400);
}
function persistScenarios(){ try { localStorage.setItem(LS_SCN, JSON.stringify(AppState.scenarios)); } catch(e){} }
function loadModel() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_SCN) || 'null');
    if (Array.isArray(s)) AppState.scenarios = s.filter(x => x && x.id && x.data);
  } catch(e){}
  try {
    let m = JSON.parse(localStorage.getItem(LS_MODEL) || 'null');
    if (!m) {
      const v3 = JSON.parse(localStorage.getItem('ventoC_model_v3') || 'null');
      if (v3 && Array.isArray(v3.stations)) m = { data:v3, context:{ id:null, name:'Рабочая копия AS-IS', dirty:true } };
    }
    if (!m || !m.data || !Array.isArray(m.data.stations)) return;
    const d = m.data;
    AppState.product = d.product || AppState.product;
    AppState.productName = d.productName || AppState.productName;
    if (d.mode) AppState.mode = d.mode === 'free' ? 'free' : 'demo';
    if (UNIT_LIST.indexOf(d.unit) >= 0) AppState.unit = d.unit;
    if (Array.isArray(d.opDefs) && d.opDefs.length) AppState.opDefs = deep(d.opDefs).slice(0, MAX_OPS);
    if (d.opNames && typeof d.opNames === 'object') AppState.opNames = Object.assign({}, d.opNames);
    if (Array.isArray(d.parts)) AppState.parts = d.parts;
    if (d.partOps && typeof d.partOps === 'object') AppState.partOps = d.partOps;
    AppState.hall = Object.assign(AppState.hall, d.hall || {});
    AppState.economics = Object.assign(AppState.economics, d.economics || {});
    AppState.stations = d.stations.filter(st => st && st.op >= 1 && st.op <= 10);
    AppState.warehouses = Array.isArray(d.warehouses) && d.warehouses.length ? d.warehouses : defaultWarehouses();
    AppState.improvements = Array.isArray(d.improvements) ? d.improvements : [];
    AppState.stock = Object.assign(defaultStock(), d.stock || {});
    if (m.context) AppState.context = m.context;
    if (m.ui && m.ui.layout) AppState.ui.layout = m.ui.layout;
    if (m.ui && m.ui.decor != null) AppState.ui.decor = m.ui.decor !== false;
    if (AppState.context.id && !AppState.scenarios.find(x => x.id === AppState.context.id))
      AppState.context = { id:null, name:'Рабочая копия AS-IS', dirty:true };
  } catch(e){ console.warn('Модель не загружена', e); }
}
function loadDataIntoState(d, context) {
  AppState.commit(s => {
    s.product = d.product; s.productName = d.productName || s.productName;
    if (d.mode) s.mode = d.mode === 'free' ? 'free' : 'demo';
    if (UNIT_LIST.indexOf(d.unit) >= 0) s.unit = d.unit;
    if (Array.isArray(d.opDefs) && d.opDefs.length) s.opDefs = deep(d.opDefs).slice(0, MAX_OPS);
    if (d.opNames && typeof d.opNames === 'object') s.opNames = Object.assign({}, d.opNames);
    if (Array.isArray(d.parts)) s.parts = d.parts;
    if (d.partOps && typeof d.partOps === 'object') s.partOps = d.partOps;
    s.hall = deep(d.hall); s.stations = deep(d.stations);
    s.warehouses = deep(d.warehouses); s.economics = Object.assign({}, d.economics);
    s.improvements = deep(d.improvements || []); s.stock = Object.assign({}, d.stock || defaultStock());
    s.ui.selected = null;
  }, 'geometry');
  refreshBaseline();
  AppState.context = context;
  schedulePersist();
}
window.AppLoadData = loadDataIntoState;

/* ---------- Навигация / toast ---------- */
function switchView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === id));
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.view === id));
  const btn = document.querySelector('[data-view="'+id+'"]');
  if (btn) $('crumb').textContent = btn.textContent.replace(/^[^A-Za-zА-Яа-я0-9]+/,'').trim();
  window.scrollTo({ top:0, behavior:'smooth' });
}
function notify(t, actionLabel, actionFn) {
  const e = $('toast');
  e.innerHTML = '<span>'+esc(t)+'</span>' + (actionLabel ? '<button id="toastAct">'+esc(actionLabel)+'</button>' : '');
  e.style.display = 'flex';
  if (actionLabel) $('toastAct').onclick = () => { e.style.display = 'none'; actionFn && actionFn(); };
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => e.style.display = 'none', actionLabel ? 6500 : 3200);
}
window.notify = notify;

/* ---------- Общие элементы рендера ---------- */
function deltaEm(cur, base, unit, lowerBetter) {
  const df = cur - base;
  if (Math.abs(df) < 0.05) return '<em class="flat">без изменений к AS-IS</em>';
  const good = lowerBetter ? df < 0 : df > 0;
  return '<em class="'+(good?'up':'down')+'">'+(df>0?'+':'')+(Math.abs(df)<10?df.toFixed(1):Math.round(df))+' '+unit+' к AS-IS</em>';
}
function barsHTML(list, takt) {
  return list.map(o => {
    const eff = o.eff == null ? 0 : o.eff;
    const cls = o.status === 'bad' ? 'hot' : o.status === 'warn' ? 'warm' : '';
    return '<div class="barrow"><span>Опер. '+o.op+'</span><div class="bar"><i class="'+cls+'" style="width:'+Math.min(100,eff/200*100)+'%"></i><u style="left:'+Math.min(100,takt/200*100)+'%"></u></div><b>'+(o.eff==null?'—':Math.round(eff)+' с')+'</b></div>';
  }).join('');
}
function issuesHTML(issues) {
  if (!issues.length) return '<p style="color:var(--green);font-size:13px">✓ Отклонений не обнаружено — поток в пределах такта.</p>';
  return issues.map(x => '<div class="issue '+x.sev+'"><h4>'+esc(x.title)+'</h4><p>'+esc(x.desc)+'</p></div>').join('');
}
function finCardsHTML(fin) {
  const pb = AppFinance.paybackText(fin.paybackMonths), u = prodUnit(AppState);
  return '<div class="fin-card"><small>Стоимость изменений</small><b>'+fmt(fin.invest.ledgerTotal)+' ₽</b><em>улучшения: оснастка + установка + организация</em></div>'+
    '<div class="fin-card"><small>Доп. инвестиции в РМ</small><b>'+fmt(fin.invest.stationTotal)+' ₽</b><em>'+fin.invest.extraStations+' новых постов · оборудование + 15% + 25 000 ₽</em></div>'+
    '<div class="fin-card"><small>Экономия себестоимости</small><b style="color:'+(fin.savingsPerUnit>=0?'var(--green)':'var(--bad)')+'">'+(fin.savingsPerUnit>=0?'−':'+')+fmt(Math.abs(fin.savingsPerUnit))+' ₽/'+u+'</b><em>'+fmt(fin.before.econ.unitCost)+' → '+fmt(fin.after.econ.unitCost)+' ₽</em></div>'+
    '<div class="fin-card"><small>Дополнительный выпуск</small><b style="color:'+(fin.addOutput>=0?'var(--green)':'var(--bad)')+'">'+(fin.addOutput>=0?'+':'')+fin.addOutput+' '+u+'/план</b><em>'+fin.before.outputShift+' → '+fin.after.outputShift+' '+u+'</em></div>'+
    '<div class="fin-card"><small>Маржинальный эффект</small><b>'+fmt(fin.monthlyEffect)+' ₽/мес</b><em>Δвыпуск × маржа + экономия × выпуск · 22 плановых окна</em></div>'+
    '<div class="fin-card"><small>Срок окупаемости</small><b style="color:var(--amber)">'+pb+'</b><em>инвестиции '+fmt(fin.invest.total)+' ₽ / эффект</em></div>';
}
window.AppFinCards = finCardsHTML;

/* ---------- План «N изделий за M минут»: ввод и сводка ---------- */
const PLAN_SCOPES = ['Home','An','Set'];
const fmtTakt = v => (Math.round(v*10)/10).toLocaleString('ru-RU');
const fmtMin = v => (Math.round(v*10)/10).toLocaleString('ru-RU');

function syncPlanInputs() {
  const e = AppState.economics;
  PLAN_SCOPES.forEach(sc => {
    [['planQty', e.planQty], ['planMin', e.planMinutes]].forEach(([pre, v]) => {
      const el = $(pre + sc);
      if (el) el.value = v;
    });
    const t = $('planTakt' + sc);
    if (t) t.textContent = 'такт ' + fmtTakt(e.takt) + ' с';
  });
}
function bindPlanInputs() {
  PLAN_SCOPES.forEach(sc => {
    const q = $('planQty' + sc), m = $('planMin' + sc);
    if (!q || !m) return;
    const apply = () => App.setPlan(+q.value, +m.value);
    const live = () => { const t = $('planTakt' + sc);
      if (t) t.textContent = 'такт ' + fmtTakt(Math.max(1, +m.value || 20)*60/Math.max(1, +q.value || 10)) + ' с'; };
    q.addEventListener('input', live); m.addEventListener('input', live);
    q.addEventListener('change', apply); m.addEventListener('change', apply);
  });
}
/* Сводка: успевает ли цех, сколько реально выйдет и сколько минут нужно на весь план */
function planSummaryHTML(compact) {
  const d = AppState.derived, p = d.plan || {}, bn = d.bottleneck, u = prodUnit(AppState);
  if (!p.qty) return '<p style="color:var(--ink3)">Нет постов — план рассчитать нельзя.</p>';
  const pct = Math.max(0, Math.min(100, p.real/p.qty*100));
  const col = p.feasible ? 'var(--green)' : 'var(--bad)';
  const bnTxt = bn ? 'РМ-' + String(bn.op).padStart(2,'0') + ' · ' + Math.round(bn.eff) + ' с' : 'нет постов';
  let html =
    '<div class="verdict ' + (p.feasible ? 'ok' : 'bad') + '">' +
      '<div class="vbig" style="color:' + col + '">' + (p.feasible ? '✓' : '✕') + '</div>' +
      '<div style="flex:1;min-width:230px">' +
        '<h4>' + (p.feasible
          ? 'Цех успевает: ' + p.qty + ' ' + u + ' за ' + fmtMin(p.minutes) + ' мин'
          : 'Цех не успевает: ' + p.real + ' из ' + p.qty + ' ' + u + ' за ' + fmtMin(p.minutes) + ' мин') + '</h4>' +
        '<p>Фактический такт <b style="color:' + col + '">' + Math.round(d.cycle) + ' с</b> против целевого <b>' + fmtTakt(p.takt) + ' с</b> · ' +
          'узкое место: <b>' + bnTxt + '</b>' + (p.stockLimited ? ' · комплектующих на ' + p.stockLimit + ' ' + u : '') + '</p>' +
      '</div><span class="tag calc">РАСЧЁТ</span></div>' +
    '<div class="progress" style="height:12px"><i style="width:' + pct + '%;' + (p.feasible ? '' : 'background:linear-gradient(90deg,#a83246,var(--bad));') + '"></i></div>' +
    '<div class="fc-res">' +
      '<div><small>Реально выйдет за ' + fmtMin(p.minutes) + ' мин</small><b style="color:' + col + '">' + p.real + ' ' + u + '</b></div>' +
      '<div><small>Целевой план</small><b>' + p.qty + ' ' + u + ' · такт ' + fmtTakt(p.takt) + ' с</b></div>' +
      '<div><small>Нужно минут на весь план</small><b style="color:' + (p.feasible ? 'var(--green)' : 'var(--amber)') + '">' + fmtMin(p.minutesForPlan) + ' мин</b></div>' +
      '<div><small>' + (p.delta >= 0 ? 'Резерв сверх плана' : 'Недовыпуск') + '</small><b style="color:' + (p.delta >= 0 ? 'var(--green)' : 'var(--bad)') + '">' + (p.delta >= 0 ? '+' + p.delta : String(-p.delta)) + ' ' + u + '</b></div>' +
    '</div>';
  if (compact) return html;
  const notes = [];
  if (!p.feasible && bn) notes.push('Чтобы уложиться в ' + fmtMin(p.minutes) + ' мин, цикл линии должен быть ≤ ' + fmtTakt(p.takt) + ' с. Сейчас ограничивает РМ-' + String(bn.op).padStart(2,'0') + ' (' + Math.round(bn.eff) + ' с) — добавьте оператора, параллельный пост или улучшение операции.');
  if (p.stockLimited) notes.push('Комплектующих хватает на ' + p.stockLimit + ' ' + u + ' — пополните запасы в разделе «Аналитика → Контроль комплектующих».');
  if (p.feasible && p.delta > 0) notes.push('Есть резерв ' + p.delta + ' ' + u + ': план можно увеличить или сократить окно до ' + fmtMin(p.qty*Math.round(d.cycle)/60) + ' мин.');
  if (!notes.length) notes.push('План сбалансирован: мощность линии и запас комплектующих покрывают ' + p.qty + ' ' + u + ' за ' + fmtMin(p.minutes) + ' мин.');
  html += '<ul class="lack-list" style="margin-top:4px">' + notes.map(n => '<li>' + esc(n) + '</li>').join('') + '</ul>';
  return html;
}
window.AppPlan = { summary:planSummaryHTML, sync:syncPlanInputs, fmtTakt };

/* ---------- Логисты: счётчик «Логисты: [ − ] N [ + ]» (Настройки, What-if) ---------- */
function syncLogistInputs() {
  const e = AppState.economics, n = e.logistCount || 1, lg = AppState.derived && AppState.derived.logistics;
  ['Set','Wf','An'].forEach(sc => { const el = $('logistVal' + sc); if (el) el.textContent = n; });
  const rate = $('setLogistRate');
  if (rate && document.activeElement !== rate) rate.value = e.logistRate || 0;
  const hint = $('logistHintSet');
  if (hint) hint.textContent = lg
    ? n + ' чел. · цикл подвоза ' + Math.round(lg.cycle) + ' с · оплата ' + fmt(Math.round(lg.shiftCost)) + ' ₽/план'
    : n + ' чел.';
}
window.AppLogist = { sync:syncLogistInputs };

/* ---------- Режим модели и единица выпуска ---------- */
function syncModelInputs() {
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === AppState.mode));
  ['setUnit','unitSel'].forEach(id => {
    const sel = $(id);
    if (!sel) return;
    if (!sel.options.length) sel.innerHTML = UNIT_LIST.map(u => '<option value="'+u+'">'+u+'</option>').join('');
    if (sel.value !== AppState.unit) sel.value = AppState.unit;
  });
  const mc = $('modeChip');
  if (mc) {
    mc.textContent = AppState.mode === 'free' ? 'СВОБОДНЫЙ КОНСТРУКТОР' : 'ДЕМО-ПРИМЕР';
    mc.className = 'tag ' + (AppState.mode === 'free' ? 'calc' : 'fact');
  }
  const st = $('shopTitle');
  if (st) st.textContent = '3D-цех · ' + (AppState.productName || AppState.product || 'цифровой двойник участка');
}

/* ---------- Главная ---------- */
function renderHome() {
  const d = AppState.derived, eco = AppState.economics, bn = d.bottleneck, p = d.plan, u = prodUnit(AppState);
  $('kpiHome').innerHTML =
    '<div class="kpi" style="--kc:'+(p.feasible?'var(--green)':'var(--bad)')+'"><small>План: '+p.qty+' '+u+' за '+fmtMin(p.minutes)+' мин <span class="tag calc">РАСЧЁТ</span></small><b>'+p.real+' <span class="u">'+u+' выйдет</span></b><em class="'+(p.feasible?'up':'down')+'">'+(p.feasible?'✓ план выполняется':'✕ недовыпуск '+Math.max(0,-p.delta)+' '+u)+'</em></div>'+
    '<div class="kpi" style="--kc:var(--amber)"><small>Такт / цикл</small><b>'+Math.round(d.cycle)+' <span class="u">с</span></b><em class="'+(d.cycle>p.takt?'down':'up')+'">целевой такт '+fmtTakt(p.takt)+' с · нужно '+fmtMin(p.minutesForPlan)+' мин на план</em></div>'+
    '<div class="kpi" style="--kc:var(--bad)"><small>Узкое место <span class="tag calc">РАСЧЁТ</span></small><b>'+(bn?'РМ-'+String(bn.op).padStart(2,'0'):'—')+'</b><em class="'+(bn&&bn.eff>p.takt?'down':'flat')+'">'+(bn?Math.round(bn.eff)+' с · загрузка '+Math.round(bn.load)+'%':'нет постов')+'</em></div>'+
    '<div class="kpi" style="--kc:var(--green)"><small>Маршрут продукции</small><b>'+d.routes.product.len.toFixed(1)+' <span class="u">м</span></b>'+deltaEm(d.routes.product.len, ASIS.routes.product.len, 'м', true)+'</div>'+
    '<div class="kpi" style="--kc:var(--violet)"><small>НЗП в потоке <span class="tag calc">РАСЧЁТ</span></small><b>'+d.econ.wip+' <span class="u">ед.</span></b><em class="flat">баланс линии '+Math.round(d.balance)+'%</em></div>'+
    '<div class="kpi" style="--kc:var(--cyan)"><small>Маржа за план <span class="tag calc">РАСЧЁТ</span></small><b>'+fmt(d.econ.marginShift)+' <span class="u">₽</span></b>'+deltaEm(d.econ.marginShift, ASIS.econ.marginShift, '₽', false)+'</div>';
  $('homeStations').innerHTML = AppState.stations.map(st => {
    const o = d.ops[st.op-1];
    return '<div class="station" onclick="App.focusStation(\''+st.id+'\')"><div><b>РМ-'+st.code+' · '+esc(st.title || opShort(AppState, st.op))+'</b><small>X '+st.x.toFixed(1)+' / Z '+st.z.toFixed(1)+' · '+st.operators+' оп. · '+st.time+' с</small></div><span class="sp"></span><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></div>';
  }).join('') || '<p style="color:var(--ink3)">Нет рабочих мест.</p>';
  $('homeBars').innerHTML = barsHTML(d.ops, p.takt);
  $('homeAlerts').innerHTML = issuesHTML(d.issues.slice(0,3));
  const fin = AppFinance.compute(AppState);
  $('finHome').innerHTML = finCardsHTML(fin);
  $('fcHome').innerHTML = planSummaryHTML();
  const pset = $('planSetSummary');
  if (pset) pset.innerHTML = planSummaryHTML(true) + (AppState.mode === 'free'
    ? '<p class="model-note">Режим «Своё производство»: переименуйте операции и рабочие места в таблице маршрута (3D-цех), выберите единицу выпуска и добавьте свои улучшения в «Оптимизации». Модель выгружается и загружается в JSON.</p>'
    : '<p class="model-note">Стартовая позиция — данные ТЗ «Фабрика процессов» (папка danniieTZ): изделие «' + esc(AppState.productName || TZ_START.productName) + '», ' + TZ_START.parts + ' комплектующих, ' + TZ_START.operators + ' операторов, ' + TZ_START.planQty + ' ' + u + ' за ' + TZ_START.planMinutes + ' минут (такт ' + fmtTakt(TZ_TAKT) + ' с), цех ' + AppState.hall.length + ' × ' + AppState.hall.width + ' м. Режим «Своё производство» в Настройках — свободный конструктор.</p>');
}

/* ---------- 3D-цех: планирование + оборудование ---------- */
function renderShopMerged() {
  const d = AppState.derived, eco = AppState.economics, u = prodUnit(AppState);
  $('planSummary').textContent = AppState.stations.length+' РМ · маршрут '+d.routes.product.len.toFixed(1)+' м · '+d.operatorsTotal+' операторов · '+u;
  $('planRows').innerHTML = d.ops.map(o => {
    const st = AppState.stations.find(s => s.op === o.op);
    const dv = o.eff == null ? null : Math.round(o.eff - eco.takt);
    return '<tr><td class="num">'+o.op+'</td>'+
      '<td><input class="inl" value="'+esc(o.name)+'" title="Название операции — можно изменить" onchange="App.setOpName('+o.op+',this.value)"></td>'+
      '<td class="num"><input class="inl num" type="number" min="1" max="3600" step="1" value="'+o.norm+'" title="Норматив операции, с" onchange="App.setOpTime('+o.op+',this.value)"> с</td>'+
      '<td class="num">'+(o.operators||'—')+'</td>'+
      '<td class="num"><b>'+(o.eff==null?'—':Math.round(o.eff)+' с')+'</b></td>'+
      '<td class="num" style="color:'+(dv==null?'var(--violet)':dv>0?'var(--bad)':'var(--green)')+'">'+(dv==null?'нет поста':(dv>0?'+':'')+dv+' с')+'</td>'+
      '<td>'+(st?'<input class="inl" value="'+esc(st.title||'')+'" placeholder="РМ-'+st.code+'" title="Своё название рабочего места" onchange="App.setStationTitle(\''+st.id+'\',this.value)">':'—')+'</td>'+
      '<td class="num" style="color:var(--ink3)">'+(st?st.x.toFixed(1)+' / '+st.z.toFixed(1):'—')+'</td>'+
      '<td><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></td>'+
      '<td>'+(st?'<button class="btn sm ghost" onclick="App.focusStation(\''+st.id+'\')">→ 3D</button>':'')+'</td></tr>';
  }).join('');
  $('equipmentGrid').innerHTML = AppState.stations.map(st => {
    const o = d.ops[st.op-1];
    const load = o.eff == null ? 0 : Math.round(o.load);
    const tag = o.status === 'bad' ? 'red' : o.status === 'warn' ? 'warn' : 'green';
    return '<div class="eq-card"><div style="display:flex;align-items:start;gap:8px"><div style="flex:1"><h4>РМ-'+st.code+'</h4><span class="op">'+esc(opName(AppState, st.op))+'</span></div><span class="tag '+tag+'">'+load+'%</span></div>'+
      '<div class="progress"><i style="width:'+Math.min(100,load)+'%;'+(o.status==='bad'?'background:linear-gradient(90deg,#a83246,var(--bad))':'')+'"></i></div>'+
      '<div class="row"><span>Название РМ</span></div>'+
      '<input class="inl" value="'+esc(st.title||'')+'" placeholder="РМ-'+st.code+(st.operators>1?' · параллельный пост':'')+'" title="Своё название рабочего места" onchange="App.setStationTitle(\''+st.id+'\',this.value)">'+
      '<div class="row"><span>Операторы</span><span class="sp"></span><span class="stepper"><button onclick="App.opAdj(\''+st.id+'\',-1)">−</button><b>'+st.operators+'</b><button onclick="App.opAdj(\''+st.id+'\',1)">+</button></span></div>'+
      '<div class="row"><span>Время, с</span><span class="sp"></span><input type="number" min="1" max="3600" value="'+st.time+'" onchange="App.setStationTime(\''+st.id+'\',this.value)"></div>'+
      '<div class="row"><span>Стоимость, ₽</span><span class="sp"></span><input type="number" value="'+st.cost+'" min="0" step="5000" onchange="App.setCost(\''+st.id+'\',this.value)"></div>'+
      '<div class="row"><span class="num" style="color:var(--ink3)">X '+st.x.toFixed(1)+' · Z '+st.z.toFixed(1)+'</span><span class="sp"></span><button class="btn sm" onclick="App.focusStation(\''+st.id+'\')">⬢ В 3D</button></div></div>';
  }).join('');
}

/* ---------- Аналитика: базовые блоки ---------- */
function renderAnalytics() {
  const d = AppState.derived, eco = AppState.economics;
  $('anKpis').innerHTML =
    '<div class="kpi" style="--kc:var(--cyan)"><small>Маршрут продукции <span class="tag calc">РАСЧЁТ</span></small><b>'+d.routes.product.len.toFixed(1)+' <span class="u">м</span></b><em class="flat">'+Math.round(d.routes.product.time)+' с · крюк '+Math.round(d.routes.product.loss)+' с</em></div>'+
    '<div class="kpi" style="--kc:var(--amber)"><small>Цикл логиста</small><b>'+d.routes.log.len.toFixed(1)+' <span class="u">м</span></b><em class="flat">'+Math.round(d.logistics.cycle)+' с · '+d.logistics.count+' чел. · подвоз '+Math.round(d.logistics.wait)+' с</em></div>'+
    '<div class="kpi" style="--kc:var(--violet)"><small>Себестоимость обработки</small><b>'+fmt(d.econ.unitCost)+' <span class="u">₽/'+prodUnit(AppState)+'</span></b><em class="flat">труд '+fmt(d.econ.laborCost)+' + перемещ. '+fmt(d.econ.moveCost)+' + логистика '+fmt(d.econ.logistCost||0)+'</em></div>'+
    '<div class="kpi" style="--kc:var(--green)"><small>Исполнение плана</small><b>'+Math.round(d.fulfillment)+' <span class="u">%</span></b><em class="'+(d.plan.feasible?'up':'down')+'">'+d.plan.real+' / '+d.plan.qty+' '+prodUnit(AppState)+' за '+fmtMin(d.plan.minutes)+' мин</em></div>';
  $('anBars').innerHTML = d.ops.map(o => {
    const eff = o.eff == null ? 0 : o.eff;
    const cls = o.status === 'bad' ? 'hot' : o.status === 'warn' ? 'warm' : '';
    return '<div class="barrow"><span>Опер. '+o.op+'</span><div class="bar"><i class="'+cls+'" style="width:'+Math.min(100,eff/200*100)+'%"></i><u style="left:'+Math.min(100,eco.takt/200*100)+'%"></u></div><b>'+(o.eff==null?'—':Math.round(eff)+' / '+o.norm+' с')+'</b></div>';
  }).join('');
  $('anIssues').innerHTML = issuesHTML(d.issues);
  const lvl = { ok:['green','Оптимально'], warn:['warn','Средняя'], bad:['red','Потери времени'] };
  const segRow = (r, name) => r.segs.map(s =>
    '<tr><td>'+name+'</td><td>'+esc(s.from)+' → '+esc(s.to)+'</td><td class="num"><b>'+s.len.toFixed(1)+'</b></td><td class="num">'+s.straight.toFixed(1)+'</td><td class="num">'+Math.round((s.len-s.straight)/(name==='Изделие'?eco.prodSpeed:eco.logSpeed))+'</td><td><span class="tag '+lvl[s.level][0]+'">'+lvl[s.level][1]+'</span></td></tr>').join('');
  $('anSegments').innerHTML = segRow(d.routes.product,'Изделие') + segRow(d.routes.log,'Логист') || '<tr><td colspan="6" style="color:var(--ink3)">Маршруты пусты.</td></tr>';
}

/* ---------- Инфоцентр ---------- */
function renderInfocenter() {
  const d = AppState.derived, eco = AppState.economics, p = d.plan, u = prodUnit(AppState);
  const tiles = [
    ['Безопасность','0','несчастных случаев · пример','var(--green)','fact'],
    ['Качество','98%','годной продукции · пример','var(--cyan)','fact'],
    ['Исполнение заказов', p.real+' / '+p.qty+' '+u, 'расчётный выпуск за '+fmtMin(p.minutes)+' мин', p.feasible?'var(--green)':'var(--warn)','calc'],
    ['Затраты · НЗП', String(d.econ.wip), 'единиц в потоке · '+fmt(d.econ.unitCost)+' ₽/ед.', 'var(--warn)','calc'],
    ['Культура','4','предложения улучшений · пример','var(--violet)','fact']
  ];
  $('icTiles').innerHTML = tiles.map(t =>
    '<div class="ic-tile" style="--tc:'+t[3]+'"><small>'+t[0]+' <span class="tag '+t[4]+'">'+(t[4]==='fact'?'ФАКТ':'РАСЧЁТ')+'</span></small><b>'+t[1]+'</b><p>'+t[2]+'</p></div>').join('');
  $('icJournal').innerHTML = [
    ['02 мин','1','0 / 0','−1','Нет принятой продукции'],
    ['04 мин','1','1 / 1','−1','Задержка на операции'],
    ['06 мин','1','0 / 1','−2','Ожидание передачи между постами'],
    ['08 мин','1','1 / 2','−2','Факт принятой продукции']
  ].map(r => '<tr>'+r.map(c => '<td>'+c+'</td>').join('')+'</tr>').join('');
  $('icUpdated').textContent = 'Обновлено: '+new Date().toLocaleTimeString('ru-RU');
}

/* ---------- Отчёты: базовые счётчики и выгрузки ---------- */
function renderReports() {
  $('repOps').textContent = AppState.derived.ops.length+' операций · '+AppState.stations.length+' РМ';
  $('repSegs').textContent = (AppState.derived.routes.product.segs.length+AppState.derived.routes.log.segs.length)+' сегментов маршрутов';
  $('repIssues').textContent = AppState.derived.issues.length+' отклонений · экономика · DEMO';
}
function downloadCSV(filename, rows) {
  const csv = '\ufeff' + rows.map(r => r.map(v => '"'+String(v ?? '').replace(/"/g,'""')+'"').join(';')).join('\r\n');
  const blob = new Blob([csv], { type:'text/csv;charset=utf-8;' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
window.AppCSV = downloadCSV;
function exportPlan() {
  downloadCSV('SMARTFACTORY_'+String(AppState.product||'model')+'_marshrut.csv', [
    ['№','Операция','Норматив (факт), с','Операторы','Эффективное (расчёт), с','X','Z','Стоимость, ₽'],
    ...AppState.derived.ops.map(o => { const st = AppState.stations.find(s => s.op === o.op);
      return [o.op, o.name, o.norm, o.operators, o.eff==null?'нет поста':Math.round(o.eff), st?st.x:'', st?st.z:'', st?st.cost:'']; })
  ]); notify('Маршрут выгружен');
}
function exportAnalytics() {
  const d = AppState.derived, lvl = { ok:'Оптимально', warn:'Средняя', bad:'Потери времени' };
  downloadCSV('SMARTFACTORY_'+String(AppState.product||'model')+'_analitika.csv', [
    ['Маршрут','Откуда','Куда','Длина, м','Прямая, м','Интенсивность'],
    ...d.routes.product.segs.map(s => ['Изделие',s.from,s.to,s.len.toFixed(1),s.straight.toFixed(1),lvl[s.level]]),
    ...d.routes.log.segs.map(s => ['Логист',s.from,s.to,s.len.toFixed(1),s.straight.toFixed(1),lvl[s.level]])
  ]); notify('Аналитика выгружена');
}
function exportFull() {
  const d = AppState.derived, fin = AppFinance.compute(AppState), u = prodUnit(AppState);
  downloadCSV('SMARTFACTORY_'+String(AppState.product||'model')+'_otchet.csv', [
    ['SMARTFACTORY — отчёт по модели цеха'],['Режим', MODES[AppState.mode] || 'Демо-пример'],[], 
    ['Контекст', AppState.context.name],['Цех, м', AppState.hall.length+' × '+AppState.hall.width],
    ['Целевой план', d.plan.qty+' '+u+' за '+d.plan.minutes+' мин'],['Целевой такт, с', d.plan.takt],
    ['Фактический такт (узкое место), с', Math.round(d.cycle)],['Выпуск за плановое окно (расчёт), '+u, d.plan.real],
    ['Нужно минут на весь план', d.plan.minutesForPlan.toFixed(1)],['План выполняется', d.plan.feasible?'да':'нет'],
    ['Логистов, чел.', d.logistics.count],['Цикл подвоза, с', Math.round(d.logistics.cycle)],
    ['Логистика в себестоимости, ₽/изд.', Math.round(d.econ.logistCost||0)],
    ['Маршрут изделия, м', d.routes.product.len.toFixed(1)],['Инвестиции, ₽', fin.invest.total],
    ['Окупаемость', AppFinance.paybackText(fin.paybackMonths)],[], 
    ['№','Операция','Норматив, с','Текущее, с','Загрузка, %'],
    ...d.ops.map(o => [o.op, o.name, o.norm, o.eff==null?'—':Math.round(o.eff), o.load==null?'—':Math.round(o.load)]),[], 
    ['Отклонения'], ...d.issues.map(i => [i.title, i.desc])
  ]); notify('Отчёт CSV сформирован');
}
function exportJSON() {
  const blob = new Blob([JSON.stringify(cloneData(AppState), null, 2)], { type:'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  const nm = String(AppState.product || 'model').replace(/[^\wА-Яа-яЁё-]+/g, '_');
  a.download = 'SMARTFACTORY_' + nm + '_model.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500); notify('Модель цеха сохранена в .json');
}

/* ---------- Настройки ---------- */
function fillSettings() {
  const e = AppState.economics, h = AppState.hall;
  $('setProduct').value = AppState.product;
  if ($('setProductName')) $('setProductName').value = AppState.productName || '';
  $('setRate').value = e.rate; $('setMargin').value = e.margin;
  $('setLen').value = h.length; $('setWid').value = h.width;
  $('setLogSpeed').value = e.logSpeed; $('setProdSpeed').value = e.prodSpeed;
  $('setHeatG').value = e.heatGreen; $('setHeatR').value = e.heatRed;
  syncLogistInputs();
  syncModelInputs();
  syncPlanInputs();
}
function syncSettingsLive() {
  const map = { setLen:AppState.hall.length, setWid:AppState.hall.width };
  Object.keys(map).forEach(id => { const el = $(id); if (el && document.activeElement !== el) el.value = map[id]; });
  syncLogistInputs();
  syncModelInputs();
  syncPlanInputs();
}
function saveSettings() {
  AppState.commit(s => {
    s.product = $('setProduct').value.trim() || 'VENTO-C';
    if ($('setProductName')) {
      const pn = $('setProductName').value.trim();
      s.productName = pn || s.productName;
    }
    s.economics.rate = Math.max(0, +$('setRate').value||0);
    if ($('setLogistRate')) s.economics.logistRate = Math.max(0, +$('setLogistRate').value||0);
    s.economics.margin = Math.max(0, +$('setMargin').value||0);
    s.hall.length = clamp(+$('setLen').value||TZ_START.hall.length, 6, 120);
    s.hall.width = clamp(+$('setWid').value||TZ_START.hall.width, 4, 60);
    s.economics.logSpeed = clamp(+$('setLogSpeed').value||1.2, 0.3, 3);
    s.economics.prodSpeed = clamp(+$('setProdSpeed').value||1.0, 0.3, 3);
    s.economics.heatGreen = clamp(+$('setHeatG').value||5, 1, 30);
    s.economics.heatRed = Math.max(s.economics.heatGreen+1, clamp(+$('setHeatR').value||10, 2, 60));
    [...s.stations, ...s.warehouses].forEach(o => {
      if (!validate(s, o, o.x, o.z, o.a).ok) { const p = findSpot(s, o.w, o.d, o.x, o.z); if (p) { o.x = p.x; o.z = p.z; } }
    });
  }, 'geometry');
  $('setStatus').textContent = 'Параметры сохранены в этом браузере.';
  notify('Настройки сохранены · модель пересчитана');
}

/* ---------- Публичный API ---------- */
window.App = {
  go:switchView,
  focusStation(id){ switchView('shop3d'); AppState.commit(s => { s.ui.selected = id; }, 'select'); if (window.F3D && F3D.focus) F3D.focus(id); },
  opAdj(id, d){ AppState.commit(s => { const st = s.stations.find(x => x.id === id); if (st) st.operators = clamp(st.operators+d, 1, 4); }, 'station'); },
  setCost(id, v){ AppState.commit(s => { const st = s.stations.find(x => x.id === id); if (st) st.cost = Math.max(0, +v||0); }, 'station'); },
  /* План «N изделий за M минут»: такт считается автоматически (M*60/N) */
  setPlan(qty, minutes) {
    AppState.commit(s => {
      s.economics.planQty = clamp(Math.round(+qty || s.economics.planQty || TZ_START.planQty), 1, 100000);
      s.economics.planMinutes = clamp(+minutes || s.economics.planMinutes || TZ_START.planMinutes, 0.5, 10080);
      s.economics.takt = +(s.economics.planMinutes*60/s.economics.planQty).toFixed(2);
    }, 'plan');
  },
  resetPlan() { this.setPlan(TZ_START.planQty, TZ_START.planMinutes); notify('План сброшен к ТЗ: '+TZ_START.planQty+' изделий за '+TZ_START.planMinutes+' минут'); },
  /* Логисты: число влияет на цикл подвоза (быстрее) и на оплату труда (дороже) */
  setLogist(n) {
    AppState.commit(s => {
      s.economics.logistCount = clamp(Math.round(+n || 1), 1, 8);
      s.logistCount = s.economics.logistCount;
    }, 'station');
    const lg = AppState.derived.logistics;
    notify('Логистов: '+lg.count+' · цикл подвоза '+Math.round(lg.cycle)+' с · оплата '+fmt(Math.round(lg.shiftCost))+' ₽/план');
  },
  logistAdj(d) { this.setLogist((AppState.economics.logistCount || 1) + (+d || 1)); },

  /* ---------- универсальный конструктор ---------- */
  setMode(mode) {
    const m = mode === 'free' ? 'free' : 'demo';
    AppState.commit(s => { s.mode = m; }, 'ui');
    if (m === 'free') notify('Режим «Своё производство»: переименуйте операции, РМ, время и единицу выпуска', 'Нейтральные названия', () => App.neutralize());
    else notify('Режим демо-примера: данные ТЗ «Фабрика процессов»');
  },
  setUnit(u) {
    AppState.commit(s => { s.unit = UNIT_LIST.indexOf(u) >= 0 ? u : 'шт.'; }, 'station');
    refreshBaseline();
    notify('Единица выпуска: ' + AppState.unit);
  },
  setOpName(op, name) {
    const v = String(name || '').trim().slice(0, 80);
    if (!v) { renderAll(); return; }
    AppState.commit(s => { s.opDefs[op-1][1] = v; }, 'station');
    refreshBaseline();
    notify('Операция ' + op + ' переименована: «' + v + '»');
  },
  setOpTime(op, sec) {
    const t = clamp(Math.round(+sec || 0), 1, 3600);
    if (!t) { renderAll(); return; }
    AppState.commit(s => {
      s.opDefs[op-1][2] = t;
      s.stations.filter(st => st.op === op).forEach(st => { st.time = t; });
      s.improvements = s.improvements.filter(r => r.op !== op);   // улучшения операции сброшены вместе с нормативом
    }, 'station');
    refreshBaseline();
    notify('Норматив операции ' + op + ': ' + t + ' с');
  },
  setOpDesc(op, text) {
    AppState.commit(s => { s.opDefs[op-1][3] = String(text || '').slice(0, 240); }, 'station');
    refreshBaseline();
  },
  setOpShort(op, text) {
    const v = String(text || '').trim().slice(0, 40);
    AppState.commit(s => { if (v) s.opNames[op] = v; else delete s.opNames[op]; }, 'station');
    refreshBaseline();
  },
  setStationTitle(id, title) {
    const v = String(title || '').trim().slice(0, 60);
    AppState.commit(s => { const st = s.stations.find(x => x.id === id); if (st) st.title = v || null; }, 'station');
  },
  setStationTime(id, sec) {
    const t = clamp(Math.round(+sec || 0), 1, 3600);
    if (!t) { renderAll(); return; }
    AppState.commit(s => { const st = s.stations.find(x => x.id === id); if (st) st.time = t; }, 'station');
    notify('Время рабочего места: ' + t + ' с');
  },
  neutralize() {
    AppState.commit(s => {
      s.mode = 'free';
      s.product = 'МОЁ ПРОИЗВОДСТВО';
      s.productName = 'Моё производство';
      s.unit = 'шт.';
      s.opDefs = s.opDefs.map((d, i) => [i+1, 'Операция ' + (i+1), d[2], 'Краткое описание операции ' + (i+1)]);
      s.opNames = {};
      s.parts = []; s.partOps = {};
      s.improvements = [];
    }, 'geometry');
    refreshBaseline();
    notify('Нейтральный шаблон: переименуйте операции и рабочие места под своё производство');
  },
  importJSON() { const el = $('jsonImport'); if (el) el.click(); },
  restock(op, n){ AppState.commit(s => { s.stock[op] = (s.stock[op]||0)+(n||60); }, 'stock'); notify('Комплектующие операции '+op+' пополнены на '+(n||60)+' комплектов'); },
  exportPlan, exportAnalytics, exportFull, exportJSON,
  refresh(){ renderAll(); }
};
window.AppRender = {};

/* ---------- Общий рендер ---------- */
function renderAll() {
  const d = AppState.derived; if (!d) return;
  $('productChip').textContent = AppState.product+' · план '+AppState.economics.planQty+' / '+AppState.economics.planMinutes+' мин';
  const ctx = $('ctxChip');
  ctx.textContent = AppState.context.name;
  ctx.classList.toggle('dirty', AppState.context.dirty);
  renderHome(); renderShopMerged(); renderAnalytics(); renderInfocenter(); renderReports(); syncSettingsLive();
  const R = window.AppRender || {};
  if (R.analyticsExtra) R.analyticsExtra();
  if (R.optimization) R.optimization();
  if (R.whatif) R.whatif();
  if (R.forecast) R.forecast();
  if (R.report) R.report();
}

/* ---------- События и загрузка ---------- */
function bind() {
  document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
  bindPlanInputs();
  $('icRefresh').addEventListener('click', () => { renderInfocenter(); notify('Показатели инфоцентра обновлены'); });
  $('setSave').addEventListener('click', saveSettings);
  $('setResetLayout').addEventListener('click', () => {
    AppState.commit(s => { s.stations = defaultStations(); s.warehouses = defaultWarehouses(); s.ui.layout = 'current'; s.ui.selected = null; }, 'geometry');
    notify('Планировка сброшена к AS-IS (по планировке ТЗ)');
  });
  $('setResetAll').addEventListener('click', () => {
    localStorage.removeItem(LS_MODEL);
    AppState.commit(s => { const d = defaultData();
      s.product = d.product; s.productName = d.productName; s.mode = d.mode; s.unit = d.unit;
      s.opDefs = d.opDefs; s.opNames = d.opNames; s.parts = d.parts; s.partOps = d.partOps;
      s.hall = d.hall; s.stations = d.stations; s.warehouses = d.warehouses; s.economics = d.economics;
      s.improvements = []; s.stock = defaultStock(); s.ui.layout = 'current'; s.ui.selected = null; }, 'geometry');
    refreshBaseline();
    AppState.context = { id:null, name:'AS-IS · базовый', dirty:false };
    fillSettings(); $('setStatus').textContent = 'Восстановлена стартовая позиция из ТЗ.';
    notify('Все параметры сброшены к ТЗ');
  });
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => App.setMode(b.dataset.mode)));
  $('jsonImport').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const s = JSON.parse(rd.result);
        if (!Array.isArray(s.stations) || !Array.isArray(s.warehouses) || !s.hall || !s.economics) throw new Error('формат');
        AppState.commit(st => {
          st.product = s.product || st.product; st.productName = s.productName || st.productName;
          st.mode = s.mode === 'free' ? 'free' : 'demo';
          st.unit = UNIT_LIST.indexOf(s.unit) >= 0 ? s.unit : (s.unit || st.unit);
          if (Array.isArray(s.opDefs) && s.opDefs.length) st.opDefs = deep(s.opDefs).slice(0, MAX_OPS);
          if (s.opNames && typeof s.opNames === 'object') st.opNames = Object.assign({}, s.opNames);
          st.parts = Array.isArray(s.parts) ? s.parts : st.parts;
          st.partOps = s.partOps && typeof s.partOps === 'object' ? s.partOps : st.partOps;
          st.hall = s.hall; st.stations = s.stations; st.warehouses = s.warehouses;
          st.economics = Object.assign(st.economics, s.economics);
          st.improvements = Array.isArray(s.improvements) ? s.improvements : [];
          st.stock = Object.assign(defaultStock(), s.stock || {});
          st.ui.layout = 'custom'; st.ui.selected = null;
        }, 'geometry');
        refreshBaseline();
        fillSettings(); syncPlanInputs(); syncLogistInputs();
        notify('Модель цеха загружена · расчёт обновлён');
      } catch(err){ console.error('Импорт модели: ', err); notify('Импорт отклонён: неверный формат модели'); }
      e.target.value = '';
    };
    rd.readAsText(f);
  });
  setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString('ru-RU'); }, 1000);
  $('clock').textContent = new Date().toLocaleTimeString('ru-RU');
}

loadModel();
AppState.recalc();
refreshBaseline();
AppState.subscribe(() => renderAll());
fillSettings();
renderAll();
bind();
switchView('home');