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
const positions = { left:[9,2,4,3,6], right:[10,7,5,1,8] };
const parts = ['Болт регулировочный','Гайка к болту регулировочному М12','Пробка','Тарелка регулировочная','Пружина пилота','Крышка','Болт М6','Шайба А6','Ограничитель мембранный','Гайка М6','Тарелка пружины','Мембрана','Кольцо 017','Болт соединительный мембранный М6','Игла дросселя','Дроссель','Кольцо дросселя','Конус','Пружина возвратная','Винт с цилиндрической головкой М5×10','Шайба тонкая','Тарелка','Кольцо резиновое малое','Кольцо резиновое','Крышка нижняя','Патрубок','Дюза','Резиновое кольцо дюзы','Прокладка резиновая','Штуцер с полой иглой','Штуцер с иглой','Шайба решётка','Кольцо сетчатое','Кольцо металлическое','Штуцер','Крышка верхняя','Винт с цилиндрической головкой М5×14','Корпус пилота'];
const partOps = {1:6,2:6,3:7,4:7,5:7,6:7,7:8,8:8,9:7,10:5,11:5,12:5,13:5,14:5,15:3,16:4,17:3,18:3,19:3,20:4,21:1,22:7,23:4,24:1,25:1,26:9,27:1,28:1,29:1,30:9,31:9,32:2,33:2,34:2,35:9,36:2,37:1,38:1};
const STATUS_TXT = { ok:'В норме', warn:'Высокая загрузка', bad:'Перегрузка', missing:'Нет поста' };
const STATUS_COL = { ok:'#20a477', warn:'#e6a23c', bad:'#e45468', missing:'#9d8cff' };
const LAYOUT_NAME = { current:'AS-IS · два ряда', line:'Линейная', u:'U-ячейка', custom:'Своя планировка' };
const PARALLEL_LETTERS = ['Б','В','Г','Д','Е'];
const SCN_LETTERS = ['А','Б','В','Г','Д','Е','Ж','И','К','Л','М','Н'];
const MAX_STATIONS = 12;
const SHIFTS_PER_MONTH = 22;
const LS_MODEL = 'ventoC_model_v4', LS_SCN = 'ventoC_scenarios_v4';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const clamp = (v,a,b) => Math.min(b, Math.max(a, v));
const deep = o => JSON.parse(JSON.stringify(o));

/* ---------- Значения по умолчанию ---------- */
function mkStation(op, x, z, a, cost) {
  return { id:'rm'+op+'_'+Math.random().toString(36).slice(2,7), op, x:+x.toFixed(2), z:+z.toFixed(2), a,
    w:1.8, d:1.9, time:ops[op-1][2], operators:1, cost:cost||100000 };
}
function defaultStations() {
  const costs = {1:120000,2:95000,3:60000,4:110000,5:85000,6:70000,7:140000,8:160000,9:105000,10:90000};
  const S = [];
  positions.left.forEach((op,k) => S.push(mkStation(op, (k-2)*2.4, -2.9, 0, costs[op])));
  positions.right.forEach((op,k) => S.push(mkStation(op, (k-2)*2.4, 2.9, Math.PI, costs[op])));
  S.sort((a,b) => a.op - b.op);
  return S;
}
function defaultWarehouses() {
  return [
    { id:'whIn',  kind:'components', name:'Склад комплектующих',     x:-10.2, z:-7.6, a:0, w:3.6, d:1.2, cost:180000 },
    { id:'whKit', kind:'kitting',    name:'Зона комплектации',       x:-14.5, z:-4.0, a:0, w:2.8, d:1.4, cost:60000 },
    { id:'whOut', kind:'finished',   name:'Склад готовой продукции', x:15.2,  z:4.4,  a:0, w:3.4, d:2.2, cost:90000 }
  ];
}
function defaultStock() { return {1:120,2:110,3:15,4:90,5:80,6:70,7:45,8:12,9:60,10:100}; }
function defaultData() {
  return {
    product:'VENTO-C',
    hall:{ length:40, width:22, height:8 },
    stations:defaultStations(),
    warehouses:defaultWarehouses(),
    economics:{ takt:120, planShift:240, shiftHours:8, rate:900, margin:3000, logSpeed:1.2, prodSpeed:1.0, heatGreen:5, heatRed:10 },
    improvements:[],
    stock:defaultStock()
  };
}

/* ---------- Геометрия ---------- */
function staticObstacles(hall) {
  const H = { x:hall.length/2, z:hall.width/2 };
  const list = [-0.75,-0.25,0.25,0.75].map(f => ({ x:Math.round(f*H.x), z:-H.z+2.8, w:0.75, d:0.75, kind:'column' }));
  list.push({ x:-H.x+4.75, z:-H.z+0.85, w:8.5, d:1.3, kind:'rack' });
  list.push({ x:-H.x+3.1,  z:H.z-5.9,   w:3.6, d:5.2, kind:'receiving' });
  list.push({ x:H.x-0.55,  z:H.z-5.0,   w:1.1, d:4.8, kind:'gate' });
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
window.AppGeom = { staticObstacles, footprint, overlaps, validate, findSpot };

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
  const eco = s.economics, takt = eco.takt;
  const byOp = {};
  s.stations.forEach(st => { (byOp[st.op] = byOp[st.op] || []).push(st); });
  const opsInfo = ops.map(o => {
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
  const cycle = bn ? bn.eff : 0;
  const shiftSec = eco.shiftHours*3600;
  const output20 = cycle > 0 ? Math.floor(1200/cycle) : 0;
  const outputShift = cycle > 0 ? Math.floor(shiftSec/cycle) : 0;
  const routes = computeRoutes(s);
  const present = opsInfo.filter(o => o.eff != null);
  const throughput = present.reduce((a,o) => a + o.eff, 0) + routes.product.time;
  const laborContent = present.reduce((a,o) => a + o.eff*o.operators, 0)/3600;
  const laborCost = laborContent*eco.rate;
  const moveTime = routes.product.time + routes.log.time/4;
  const moveCost = moveTime/3600*eco.rate;
  const equipTotal = s.stations.reduce((a,st) => a + st.cost, 0) + s.warehouses.reduce((a,w) => a + w.cost, 0);
  const econ = { laborContent, laborCost, moveTime, moveCost, unitCost:laborCost + moveCost,
    marginShift:outputShift*eco.margin, equipTotal,
    wip: cycle > 0 ? Math.max(1, Math.round(throughput/cycle)) : 0, throughput };
  /* очереди НЗП: запуск в темпе такта, накопление перед постами с меньшей мощностью */
  const launch = Math.floor(shiftSec/takt);
  const caps = present.map(o => Math.floor(shiftSec/o.eff));
  const queues = present.map((o,i) => {
    const arrival = i ? Math.min(launch, ...caps.slice(0,i)) : launch;
    const q = Math.max(0, arrival - caps[i]);
    return { op:o.op, queue:q, arrival, cap:caps[i], level: q > 50 ? 'bad' : q > 15 ? 'warn' : 'ok' };
  });
  /* комплектующие */
  const stock = present.map(o => {
    const kits = (s.stock && s.stock[o.op]) || 0;
    const cov = outputShift > 0 ? kits/outputShift*100 : 100;
    return { op:o.op, kits, need:outputShift, cov, status: cov < 25 ? 'bad' : cov < 60 ? 'warn' : 'ok' };
  });
  const stockLimit = stock.length ? Math.min(...stock.map(x => x.kits)) : 0;
  const balance = present.length && cycle > 0 ? present.reduce((a,o) => a + o.eff, 0)/(present.length*cycle)*100 : 0;
  const operatorsTotal = s.stations.reduce((a,st) => a + st.operators, 0);
  const issues = [];
  opsInfo.filter(o => o.status === 'missing').forEach(o =>
    issues.push({ sev:'bad', title:'Операция '+o.op+' не обеспечена постом', desc:'«'+o.name+'» выпала из маршрута. Добавьте РМ или верните удалённый пост.' }));
  present.filter(o => o.status === 'bad').forEach(o =>
    issues.push({ sev:'bad', title:'Перегрузка РМ-'+String(o.op).padStart(2,'0')+' · загрузка '+Math.round(o.load)+'%', desc:'Эффективное время '+Math.round(o.eff)+' с при такте '+takt+' с. Требуется балансировка или параллельный пост.' }));
  present.filter(o => o.status === 'warn').forEach(o =>
    issues.push({ sev:'warn', title:'Высокая загрузка операции '+o.op+' · '+Math.round(o.load)+'%', desc:Math.round(o.eff)+' с — более 80% такта. Резерв потока минимален.' }));
  queues.filter(q => q.level !== 'ok').forEach(q =>
    issues.push({ sev:q.level === 'bad' ? 'bad' : 'warn', title:'Очередь НЗП перед РМ-'+String(q.op).padStart(2,'0')+': +'+q.queue+' шт./смену', desc:'Пост принимает '+q.arrival+' изделий, обрабатывает '+q.cap+'. Незавершённое производство копится на переходе.' }));
  stock.filter(x => x.status === 'bad').forEach(x =>
    issues.push({ sev:'bad', title:'Дефицит комплектующих на операции '+x.op, desc:x.kits+' комплектов при потребности '+x.need+' на смену ('+Math.round(x.cov)+'% покрытия). Выпуск будет остановлен.' }));
  const redP = routes.product.segs.filter(x => x.level === 'bad').length;
  const redL = routes.log.segs.filter(x => x.level === 'bad').length;
  if (redP + redL > 0) issues.push({ sev:'warn', title:'Длинные участки маршрутов: '+(redP+redL), desc:'Изделие: '+redP+' уч., логист: '+redL+' уч. длиннее '+eco.heatRed+' м. Сблизьте посты или перенесите склады.' });
  if (present.length > 1) {
    const effs = present.map(o => o.eff), mx = Math.max(...effs), mn = Math.min(...effs);
    if (mx/mn > 4) issues.push({ sev:'info', title:'Дисбаланс загрузки потока · баланс '+Math.round(balance)+'%', desc:'Максимум '+Math.round(mx)+' с против минимума '+Math.round(mn)+' с. Рассмотрите перераспределение работ.' });
  }
  if (routes.log.segs.length && routes.log.segs[0].len > eco.heatRed)
    issues.push({ sev:'info', title:'Склад комплектующих далеко от начала линии', desc:'Первый участок снабжения '+routes.log.segs[0].len.toFixed(1)+' м.' });
  return { ops:opsInfo, bottleneck:bn, cycle, output20, outputShift, shiftSec, routes, econ, issues,
    queues, stock, stockLimit, balance, operatorsTotal, launch,
    fulfillment: eco.planShift > 0 ? outputShift/eco.planShift*100 : 0 };
}
function cloneData(s) {
  return deep({ product:s.product, hall:s.hall, stations:s.stations, warehouses:s.warehouses,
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
  ui:{ layout:'current', edit:true, showProduct:true, showLog:true, heatmap:false, labels:true, shadows:true, selected:null },
  context:{ id:null, name:'AS-IS · базовый', dirty:false },
  scenarios:[],
  derived:null,
  _subs:[],
  subscribe(fn){ this._subs.push(fn); return () => { this._subs = this._subs.filter(f => f !== fn); }; },
  recalc(){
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
    return { before, after, invest, savingsPerUnit, addOutput, monthlyEffect, paybackMonths,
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
      localStorage.setItem(LS_MODEL, JSON.stringify({ data:cloneData(AppState), context:AppState.context, ui:{ layout:AppState.ui.layout } }));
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
    AppState.hall = Object.assign(AppState.hall, d.hall || {});
    AppState.economics = Object.assign(AppState.economics, d.economics || {});
    AppState.stations = d.stations.filter(st => st && st.op >= 1 && st.op <= 10);
    AppState.warehouses = Array.isArray(d.warehouses) && d.warehouses.length ? d.warehouses : defaultWarehouses();
    AppState.improvements = Array.isArray(d.improvements) ? d.improvements : [];
    AppState.stock = Object.assign(defaultStock(), d.stock || {});
    if (m.context) AppState.context = m.context;
    if (m.ui && m.ui.layout) AppState.ui.layout = m.ui.layout;
    if (AppState.context.id && !AppState.scenarios.find(x => x.id === AppState.context.id))
      AppState.context = { id:null, name:'Рабочая копия AS-IS', dirty:true };
  } catch(e){ console.warn('Модель не загружена', e); }
}
function loadDataIntoState(d, context) {
  AppState.commit(s => {
    s.product = d.product; s.hall = deep(d.hall); s.stations = deep(d.stations);
    s.warehouses = deep(d.warehouses); s.economics = Object.assign({}, d.economics);
    s.improvements = deep(d.improvements || []); s.stock = Object.assign({}, d.stock || defaultStock());
    s.ui.selected = null;
  }, 'geometry');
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
  const pb = AppFinance.paybackText(fin.paybackMonths);
  return '<div class="fin-card"><small>Стоимость изменений</small><b>'+fmt(fin.invest.ledgerTotal)+' ₽</b><em>улучшения: оснастка + установка + организация</em></div>'+
    '<div class="fin-card"><small>Доп. инвестиции в РМ</small><b>'+fmt(fin.invest.stationTotal)+' ₽</b><em>'+fin.invest.extraStations+' новых постов · оборудование + 15% + 25 000 ₽</em></div>'+
    '<div class="fin-card"><small>Экономия себестоимости</small><b style="color:'+(fin.savingsPerUnit>=0?'var(--green)':'var(--bad)')+'">'+(fin.savingsPerUnit>=0?'−':'+')+fmt(Math.abs(fin.savingsPerUnit))+' ₽/изд.</b><em>'+fmt(fin.before.econ.unitCost)+' → '+fmt(fin.after.econ.unitCost)+' ₽</em></div>'+
    '<div class="fin-card"><small>Дополнительный выпуск</small><b style="color:'+(fin.addOutput>=0?'var(--green)':'var(--bad)')+'">'+(fin.addOutput>=0?'+':'')+fin.addOutput+' шт./смена</b><em>'+fin.before.outputShift+' → '+fin.after.outputShift+' шт.</em></div>'+
    '<div class="fin-card"><small>Маржинальный эффект</small><b>'+fmt(fin.monthlyEffect)+' ₽/мес</b><em>Δвыпуск × маржа + экономия × выпуск · 22 смены</em></div>'+
    '<div class="fin-card"><small>Срок окупаемости</small><b style="color:var(--amber)">'+pb+'</b><em>инвестиции '+fmt(fin.invest.total)+' ₽ / эффект</em></div>';
}
window.AppFinCards = finCardsHTML;

/* ---------- Главная ---------- */
function renderHome() {
  const d = AppState.derived, eco = AppState.economics, bn = d.bottleneck;
  $('kpiHome').innerHTML =
    '<div class="kpi" style="--kc:var(--cyan)"><small>Выпуск за смену <span class="tag calc">РАСЧЁТ</span></small><b>'+d.outputShift+' <span class="u">шт. / '+eco.shiftHours+' ч</span></b>'+deltaEm(d.outputShift, ASIS.outputShift, 'шт.', false)+'</div>'+
    '<div class="kpi" style="--kc:var(--amber)"><small>Такт / цикл</small><b>'+Math.round(d.cycle)+' <span class="u">с</span></b><em class="'+(d.cycle>eco.takt?'down':'up')+'">такт '+eco.takt+' с · за 20 мин: '+d.output20+' шт.</em></div>'+
    '<div class="kpi" style="--kc:var(--bad)"><small>Узкое место <span class="tag calc">РАСЧЁТ</span></small><b>'+(bn?'РМ-'+String(bn.op).padStart(2,'0'):'—')+'</b><em class="'+(bn&&bn.eff>eco.takt?'down':'flat')+'">'+(bn?Math.round(bn.eff)+' с · загрузка '+Math.round(bn.load)+'%':'нет постов')+'</em></div>'+
    '<div class="kpi" style="--kc:var(--green)"><small>Маршрут изделия</small><b>'+d.routes.product.len.toFixed(1)+' <span class="u">м</span></b>'+deltaEm(d.routes.product.len, ASIS.routes.product.len, 'м', true)+'</div>'+
    '<div class="kpi" style="--kc:var(--violet)"><small>НЗП в потоке <span class="tag calc">РАСЧЁТ</span></small><b>'+d.econ.wip+' <span class="u">ед.</span></b><em class="flat">баланс линии '+Math.round(d.balance)+'%</em></div>'+
    '<div class="kpi" style="--kc:var(--cyan)"><small>Маржа за смену <span class="tag calc">РАСЧЁТ</span></small><b>'+fmt(d.econ.marginShift)+' <span class="u">₽</span></b>'+deltaEm(d.econ.marginShift, ASIS.econ.marginShift, '₽', false)+'</div>';
  $('homeStations').innerHTML = AppState.stations.map(st => {
    const o = d.ops[st.op-1];
    return '<div class="station" onclick="App.focusStation(\''+st.id+'\')"><div><b>РМ-'+st.code+' · '+esc(names[st.op])+'</b><small>X '+st.x.toFixed(1)+' / Z '+st.z.toFixed(1)+' · '+st.operators+' оп. · '+st.time+' с</small></div><span class="sp"></span><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></div>';
  }).join('') || '<p style="color:var(--ink3)">Нет рабочих мест.</p>';
  $('homeBars').innerHTML = barsHTML(d.ops, eco.takt);
  $('homeAlerts').innerHTML = issuesHTML(d.issues.slice(0,3));
  const fin = AppFinance.compute(AppState);
  $('finHome').innerHTML = finCardsHTML(fin);
  const pct = Math.min(100, d.fulfillment);
  const real = Math.min(d.outputShift, d.stockLimit);
  $('fcHome').innerHTML =
    '<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px">'+
    '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--ink2)"><span>Реальный выпуск с учётом комплектующих: <b style="color:var(--ink)">'+real+'</b> / план '+eco.planShift+'</span><b style="font-family:var(--mono);color:'+(real>=eco.planShift?'var(--green)':'var(--bad)')+'">'+Math.round(real/eco.planShift*100)+'%</b></div>'+
    '<div class="progress" style="height:12px"><i style="width:'+Math.min(100,real/eco.planShift*100)+'%;'+(real<eco.planShift?'background:linear-gradient(90deg,#a83246,var(--bad))':'')+'"></i></div></div>'+
    '<div class="chips"><span>Задержка: '+(bn?'РМ-'+String(bn.op).padStart(2,'0')+' · '+Math.round(bn.eff)+' с':'—')+'</span><span>Лимит комплектующих: '+d.stockLimit+' компл.</span><span>Операторов: '+d.operatorsTotal+'</span></div></div>';
}

/* ---------- 3D-цех: планирование + оборудование ---------- */
function renderShopMerged() {
  const d = AppState.derived, eco = AppState.economics;
  $('planSummary').textContent = AppState.stations.length+' РМ · маршрут '+d.routes.product.len.toFixed(1)+' м · '+d.operatorsTotal+' операторов';
  $('planRows').innerHTML = d.ops.map(o => {
    const st = AppState.stations.find(s => s.op === o.op);
    const dv = o.eff == null ? null : Math.round(o.eff - eco.takt);
    return '<tr><td class="num">'+o.op+'</td><td>'+esc(o.name)+'</td><td class="num">'+o.norm+' с</td><td class="num">'+(o.operators||'—')+'</td>'+
      '<td class="num"><b>'+(o.eff==null?'—':Math.round(o.eff)+' с')+'</b></td>'+
      '<td class="num" style="color:'+(dv==null?'var(--violet)':dv>0?'var(--bad)':'var(--green)')+'">'+(dv==null?'нет поста':(dv>0?'+':'')+dv+' с')+'</td>'+
      '<td class="num">'+(st?st.x.toFixed(1)+' / '+st.z.toFixed(1):'—')+'</td>'+
      '<td><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></td>'+
      '<td>'+(st?'<button class="btn sm ghost" onclick="App.focusStation(\''+st.id+'\')">→ 3D</button>':'')+'</td></tr>';
  }).join('');
  $('equipmentGrid').innerHTML = AppState.stations.map(st => {
    const o = d.ops[st.op-1];
    const load = o.eff == null ? 0 : Math.round(o.load);
    const tag = o.status === 'bad' ? 'red' : o.status === 'warn' ? 'warn' : 'green';
    return '<div class="eq-card"><div style="display:flex;align-items:start;gap:8px"><div style="flex:1"><h4>РМ-'+st.code+'</h4><span class="op">'+esc(ops[st.op-1][1])+'</span></div><span class="tag '+tag+'">'+load+'%</span></div>'+
      '<div class="progress"><i style="width:'+Math.min(100,load)+'%;'+(o.status==='bad'?'background:linear-gradient(90deg,#a83246,var(--bad))':'')+'"></i></div>'+
      '<div class="row"><span>Операторы</span><span class="sp"></span><span class="stepper"><button onclick="App.opAdj(\''+st.id+'\',-1)">−</button><b>'+st.operators+'</b><button onclick="App.opAdj(\''+st.id+'\',1)">+</button></span></div>'+
      '<div class="row"><span>Стоимость, ₽</span><span class="sp"></span><input type="number" value="'+st.cost+'" min="0" step="5000" onchange="App.setCost(\''+st.id+'\',this.value)"></div>'+
      '<div class="row"><span class="num" style="color:var(--ink3)">X '+st.x.toFixed(1)+' · Z '+st.z.toFixed(1)+'</span><span class="sp"></span><button class="btn sm" onclick="App.focusStation(\''+st.id+'\')">⬢ В 3D</button></div></div>';
  }).join('');
}

/* ---------- Аналитика: базовые блоки ---------- */
function renderAnalytics() {
  const d = AppState.derived, eco = AppState.economics;
  $('anKpis').innerHTML =
    '<div class="kpi" style="--kc:var(--cyan)"><small>Маршрут изделия <span class="tag calc">РАСЧЁТ</span></small><b>'+d.routes.product.len.toFixed(1)+' <span class="u">м</span></b><em class="flat">'+Math.round(d.routes.product.time)+' с · крюк '+Math.round(d.routes.product.loss)+' с</em></div>'+
    '<div class="kpi" style="--kc:var(--amber)"><small>Цикл логиста</small><b>'+d.routes.log.len.toFixed(1)+' <span class="u">м</span></b><em class="flat">'+Math.round(d.routes.log.time)+' с · '+d.routes.log.stops+' точек</em></div>'+
    '<div class="kpi" style="--kc:var(--violet)"><small>Себестоимость обработки</small><b>'+fmt(d.econ.unitCost)+' <span class="u">₽/изд.</span></b><em class="flat">труд '+fmt(d.econ.laborCost)+' + перемещ. '+fmt(d.econ.moveCost)+'</em></div>'+
    '<div class="kpi" style="--kc:var(--green)"><small>Исполнение плана</small><b>'+Math.round(d.fulfillment)+' <span class="u">%</span></b><em class="'+(d.fulfillment>=100?'up':'down')+'">'+d.outputShift+' / '+eco.planShift+' шт.</em></div>';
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
  const d = AppState.derived, eco = AppState.economics;
  const plan20 = Math.max(1, Math.round(1200/eco.takt));
  const tiles = [
    ['Безопасность','0','несчастных случаев · пример','var(--green)','fact'],
    ['Качество','98%','годных изделий · пример','var(--cyan)','fact'],
    ['Исполнение заказов', d.output20+' / '+plan20, 'расчётный выпуск за 20 мин', d.output20>=plan20?'var(--green)':'var(--warn)','calc'],
    ['Затраты · НЗП', String(d.econ.wip), 'единиц в потоке · '+fmt(d.econ.unitCost)+' ₽/изд.', 'var(--warn)','calc'],
    ['Культура','4','предложения улучшений · пример','var(--violet)','fact']
  ];
  $('icTiles').innerHTML = tiles.map(t =>
    '<div class="ic-tile" style="--tc:'+t[3]+'"><small>'+t[0]+' <span class="tag '+t[4]+'">'+(t[4]==='fact'?'ФАКТ':'РАСЧЁТ')+'</span></small><b>'+t[1]+'</b><p>'+t[2]+'</p></div>').join('');
  $('icJournal').innerHTML = [
    ['02 мин','1','0 / 0','−1','Нет принятого изделия'],
    ['04 мин','1','1 / 1','−1','Задержка на крепёжной операции'],
    ['06 мин','1','0 / 1','−2','Ожидание передачи подсборки'],
    ['08 мин','1','1 / 2','−2','Факт принятого изделия']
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
  downloadCSV('VENTO-C_marshrut_DEMO.csv', [
    ['№','Операция','Норматив (факт), с','Операторы','Эффективное (расчёт), с','X','Z','Стоимость, ₽'],
    ...AppState.derived.ops.map(o => { const st = AppState.stations.find(s => s.op === o.op);
      return [o.op, o.name, o.norm, o.operators, o.eff==null?'нет поста':Math.round(o.eff), st?st.x:'', st?st.z:'', st?st.cost:'']; })
  ]); notify('Маршрут выгружен');
}
function exportAnalytics() {
  const d = AppState.derived, lvl = { ok:'Оптимально', warn:'Средняя', bad:'Потери времени' };
  downloadCSV('VENTO-C_analitika_DEMO.csv', [
    ['Маршрут','Откуда','Куда','Длина, м','Прямая, м','Интенсивность'],
    ...d.routes.product.segs.map(s => ['Изделие',s.from,s.to,s.len.toFixed(1),s.straight.toFixed(1),lvl[s.level]]),
    ...d.routes.log.segs.map(s => ['Логист',s.from,s.to,s.len.toFixed(1),s.straight.toFixed(1),lvl[s.level]])
  ]); notify('Аналитика выгружена');
}
function exportFull() {
  const d = AppState.derived, fin = AppFinance.compute(AppState);
  downloadCSV('SMARTFACTORY_VENTO-C_otchet_DEMO.csv', [
    ['SMARTFACTORY VENTO-C — демонстрационный отчёт'],['Статус','DEMO — модельные значения'],[],
    ['Контекст', AppState.context.name],['Цех, м', AppState.hall.length+' × '+AppState.hall.width],
    ['Выпуск за смену (расчёт)', d.outputShift],['Цикл, с', Math.round(d.cycle)],
    ['Маршрут изделия, м', d.routes.product.len.toFixed(1)],['Инвестиции, ₽', fin.invest.total],
    ['Окупаемость', AppFinance.paybackText(fin.paybackMonths)],[],
    ['№','Операция','Норматив AS-IS, с','Текущее, с','Загрузка, %'],
    ...d.ops.map(o => [o.op, o.name, o.norm, o.eff==null?'—':Math.round(o.eff), o.load==null?'—':Math.round(o.load)]),[],
    ['Отклонения'], ...d.issues.map(i => [i.title, i.desc])
  ]); notify('Отчёт CSV сформирован');
}
function exportJSON() {
  const blob = new Blob([JSON.stringify(cloneData(AppState), null, 2)], { type:'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'VENTO-C_model_DEMO.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500); notify('Модель JSON выгружена');
}

/* ---------- Настройки ---------- */
function fillSettings() {
  const e = AppState.economics, h = AppState.hall;
  $('setProduct').value = AppState.product; $('setTakt').value = e.takt; $('setPlan').value = e.planShift;
  $('setShift').value = e.shiftHours; $('setRate').value = e.rate; $('setMargin').value = e.margin;
  $('setLen').value = h.length; $('setWid').value = h.width;
  $('setLogSpeed').value = e.logSpeed; $('setProdSpeed').value = e.prodSpeed;
  $('setHeatG').value = e.heatGreen; $('setHeatR').value = e.heatRed;
}
function syncSettingsLive() {
  const map = { setLen:AppState.hall.length, setWid:AppState.hall.width, setTakt:AppState.economics.takt };
  Object.keys(map).forEach(id => { const el = $(id); if (el && document.activeElement !== el) el.value = map[id]; });
}
function saveSettings() {
  AppState.commit(s => {
    s.product = $('setProduct').value.trim() || 'VENTO-C';
    s.economics.takt = clamp(+$('setTakt').value||120, 10, 600);
    s.economics.planShift = clamp(+$('setPlan').value||240, 1, 5000);
    s.economics.shiftHours = clamp(+$('setShift').value||8, 1, 24);
    s.economics.rate = Math.max(0, +$('setRate').value||0);
    s.economics.margin = Math.max(0, +$('setMargin').value||0);
    s.hall.length = clamp(+$('setLen').value||40, 24, 60);
    s.hall.width = clamp(+$('setWid').value||22, 14, 30);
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
  restock(op, n){ AppState.commit(s => { s.stock[op] = (s.stock[op]||0)+(n||60); }, 'stock'); notify('Комплектующие операции '+op+' пополнены на '+(n||60)+' комплектов'); },
  exportPlan, exportAnalytics, exportFull, exportJSON,
  refresh(){ renderAll(); }
};
window.AppRender = {};

/* ---------- Общий рендер ---------- */
function renderAll() {
  const d = AppState.derived; if (!d) return;
  $('productChip').textContent = AppState.product+' · Смена 1';
  const ctx = $('ctxChip');
  ctx.textContent = AppState.context.name;
  ctx.classList.toggle('dirty', AppState.context.dirty);
  renderHome(); renderShopMerged(); renderAnalytics(); renderInfocenter(); renderReports(); syncSettingsLive();
  if (AppRender.analyticsExtra) AppRender.analyticsExtra();
  if (AppRender.optimization) AppRender.optimization();
  if (AppRender.whatif) AppRender.whatif();
  if (AppRender.forecast) AppRender.forecast();
  if (AppRender.report) AppRender.report();
}

/* ---------- События и загрузка ---------- */
function bind() {
  document.querySelectorAll('.nav button').forEach(b => b.addEventListener('click', () => switchView(b.dataset.view)));
  $('icRefresh').addEventListener('click', () => { renderInfocenter(); notify('Показатели инфоцентра обновлены'); });
  $('setSave').addEventListener('click', saveSettings);
  $('setResetLayout').addEventListener('click', () => {
    AppState.commit(s => { s.stations = defaultStations(); s.warehouses = defaultWarehouses(); s.ui.layout = 'current'; s.ui.selected = null; }, 'geometry');
    notify('Планировка сброшена к AS-IS');
  });
  $('setResetAll').addEventListener('click', () => {
    localStorage.removeItem(LS_MODEL);
    AppState.commit(s => { const d = defaultData(); s.product = d.product; s.hall = d.hall; s.stations = d.stations; s.warehouses = d.warehouses; s.economics = d.economics; s.improvements = []; s.stock = defaultStock(); s.ui.layout = 'current'; s.ui.selected = null; }, 'geometry');
    AppState.context = { id:null, name:'AS-IS · базовый', dirty:false };
    fillSettings(); $('setStatus').textContent = 'Восстановлены демонстрационные параметры.';
    notify('Все параметры сброшены');
  });
  $('jsonImport').addEventListener('change', e => {
    const f = e.target.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const s = JSON.parse(rd.result);
        if (!Array.isArray(s.stations) || !Array.isArray(s.warehouses) || !s.hall || !s.economics) throw new Error('формат');
        AppState.commit(st => { st.product = s.product||st.product; st.hall = s.hall; st.stations = s.stations; st.warehouses = s.warehouses;
          st.economics = Object.assign(st.economics, s.economics); st.improvements = s.improvements||[]; st.stock = Object.assign(defaultStock(), s.stock||{});
          st.ui.layout = 'custom'; st.ui.selected = null; }, 'geometry');
        fillSettings(); notify('Модель импортирована · расчёт обновлён');
      } catch(err){ notify('Импорт отклонён: неверный формат модели'); }
      e.target.value = '';
    };
    rd.readAsText(f);
  });
  setInterval(() => { $('clock').textContent = new Date().toLocaleTimeString('ru-RU'); }, 1000);
  $('clock').textContent = new Date().toLocaleTimeString('ru-RU');
}

loadModel();
AppState.recalc();
AppState.subscribe(() => renderAll());
fillSettings();
renderAll();
bind();
switchView('home');