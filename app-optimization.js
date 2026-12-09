/* Этап 2 — Оптимизация: 3 модельных варианта на каждую из 10 операций,
   коэффициент эффективности, пересчёт всей линии, предупреждение о переносе узкого места. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;

/* каталог: [тип, название, описание, доля экономии, стоимость {equip, install, org}] */
const TYPES = { seq:'Последовательность действий', tool:'Спецоснастка', lay:'Расположение комплектующих' };
const CATALOG = {
  1:[['seq','Сборка крышки до установки дюз','Изменить порядок: сначала крышка и уплотнения, затем дюза — меньше перехватов.',0.12,{equip:0,install:4000,org:6000}],
     ['tool','Позиционер корпуса пилота','Быстродействующий зажим фиксирует корпус, освобождая вторую руку.',0.22,{equip:38000,install:6000,org:5000}],
     ['lay','Kit-лоток в зоне досягаемости','Комплектующие подаются готовым набором слева от точки сборки.',0.08,{equip:6000,install:2000,org:3000}]],
  2:[['seq','Предварительная установка колец','Кольца и решётка собираются в подсборку до установки в корпус.',0.10,{equip:0,install:3000,org:5000}],
     ['tool','Пневмоотвёртка с ограничением момента','Крепёж затягивается без ручного контроля момента.',0.24,{equip:42000,install:5000,org:4000}],
     ['lay','Наклонные лотки решёток и колец','Гравитационная подача к точке сборки, без поиска деталей.',0.07,{equip:5000,install:1500,org:2500}]],
  3:[['seq','Совмещение иглы и конуса','Игла с конусом собираются одним движением до установки пружины.',0.15,{equip:0,install:2000,org:4000}],
     ['tool','Кондуктор сборки дросселя','Направляющая фиксирует иглу, исключая повторное позиционирование.',0.28,{equip:26000,install:4000,org:3500}],
     ['lay','Кассетница мелких деталей','Иглы и кольца в ячейках у края стола — меньше мелких движений.',0.09,{equip:4000,install:1000,org:2000}]],
  4:[['seq','Установка тарелки до колец','Сначала тарелка, затем кольца — меньше поправок посадки.',0.12,{equip:0,install:3000,org:5000}],
     ['tool','Пресс-фиксатор тарелки','Ручной пресс обеспечивает посадку без подгонки.',0.26,{equip:44000,install:6000,org:5000}],
     ['lay','Подача дюз комплектами','Дюзы с уплотнениями приходят собранными парами.',0.08,{equip:5500,install:1500,org:2500}]],
  5:[['seq','Затяжка мембраны за один проход','Болт и гайка затягиваются без промежуточного контроля.',0.14,{equip:0,install:2500,org:4500}],
     ['tool','Динамометрический ключ с автоотсечкой','Момент фиксируется автоматически, повторная проверка не нужна.',0.25,{equip:36000,install:4500,org:4000}],
     ['lay','Мембраны в кассете-питателе','Подача по одной, без перекладывания стопки.',0.08,{equip:4500,install:1200,org:2200}]],
  6:[['seq','Болт с гайкой как подсборка','Регулировочная пара собирается заранее партией.',0.11,{equip:0,install:2500,org:4000}],
     ['tool','Кассетница резьбовых соединений','Ориентированная подача болтов, без вращения в пальцах.',0.20,{equip:22000,install:3500,org:3000}],
     ['lay','Пробки справа от точки сборки','Убрать поворот корпуса за деталями.',0.09,{equip:4000,install:1000,org:2000}]],
  7:[['seq','Параллельно-последовательная сборка','Мембрана и ограничитель ставятся до установки пружины.',0.16,{equip:0,install:5000,org:8000}],
     ['tool','Сборочный стенд-спутник','Изделие перемещается по позициям без ручного базирования.',0.30,{equip:68000,install:9000,org:7000}],
     ['lay','Комплект узла в одном лотке','Все 7 деталей операции приходят одним набором.',0.10,{equip:7000,install:2000,org:3000}]],
  8:[['seq','Крестовая затяжка без перехватов','Оптимизированная схема обхода 6 болтов, без смены инструмента.',0.18,{equip:0,install:4000,org:7000}],
     ['tool','Многошпиндельная головка М6','Все 6 болтов затягиваются одновременно с контролем момента.',0.35,{equip:85000,install:12000,org:9000}],
     ['lay','KLT-подача болтов к точке сборки','Болты и шайбы подаются в зону затяжки, без хода за деталями.',0.08,{equip:9000,install:2500,org:3500}]],
  9:[['seq','Штуцеры до патрубка','Три штуцера ставятся первыми, патрубок — последним.',0.13,{equip:0,install:3000,org:5000}],
     ['tool','Быстрозажимной патрон штуцеров','Установка и затяжка штуцера одним инструментом.',0.27,{equip:40000,install:5500,org:4500}],
     ['lay','Штуцеры в ориентированных гнёздах','Исключить поиск ориентации иглы перед установкой.',0.08,{equip:5000,install:1500,org:2500}]],
  10:[['seq','Совмещённый контроль','Визуальный и функциональный контроль в одном проходе.',0.15,{equip:0,install:3000,org:6000}],
     ['tool','Калибр-шаблон вылета болта','Проверка размеров шаблоном вместо измерений.',0.25,{equip:24000,install:3500,org:3000}],
     ['lay','Зона годных / брака у края стола','Сортировка без лишних движений и перекладывания.',0.07,{equip:3500,install:1000,org:2000}]]
};
let lastWarn = null;

function costTotal(c){ return (c.equip||0)+(c.install||0)+(c.org||0); }
function applied(stationId, key){ return (S.improvements||[]).find(r => r.stationId === stationId && r.key === key); }

function renderSummary() {
  const d = S.derived, fin = window.AppFinance.compute(S);
  $('optSummary').textContent = 'цикл '+Math.round(d.cycle)+' с · выпуск '+d.outputShift+' шт./смена · применено '+S.improvements.length+' · инвестиции '+fmt(fin.invest.ledgerTotal)+' ₽';
}
function renderWarn() {
  const el = $('optShiftWarn');
  if (!lastWarn) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="shift-warn"><div><h4>⚠ '+esc(lastWarn.title)+'</h4><p>'+esc(lastWarn.text)+'</p></div><button class="x" onclick="AppOpt.dismiss()">×</button></div>';
}
function renderBA() {
  const d = S.derived;
  const rows = d.ops.map(o => {
    const a = window.ASIS.ops[o.op-1];
    const av = a.eff == null ? null : Math.round(a.eff), cv = o.eff == null ? null : Math.round(o.eff);
    const dv = av != null && cv != null ? cv-av : null;
    return '<tr><td><b>'+o.op+' · '+esc(o.name)+'</b></td><td class="num">'+(av==null?'—':av)+'</td><td class="num"><b>'+(cv==null?'—':cv)+'</b></td>'+
      '<td class="delta" style="color:'+(dv==null?'var(--ink3)':dv<0?'var(--green)':dv>0?'var(--bad)':'var(--ink3)')+'">'+(dv==null?'—':(dv>0?'+':'')+dv)+'</td>'+
      '<td class="num">'+(o.load==null?'—':Math.round(o.load)+'%')+'</td><td><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></td></tr>';
  }).join('');
  const tot = (label, a, b, unit, lower) => {
    const dv = b-a, good = lower ? dv<0 : dv>0;
    return '<tr class="total"><td>'+label+'</td><td class="num">'+a+' '+unit+'</td><td class="num">'+b+' '+unit+'</td><td class="delta" style="color:'+(Math.abs(dv)<0.05?'var(--ink3)':good?'var(--green)':'var(--bad)')+'">'+(dv>0?'+':'')+(Math.abs(dv)<10?dv.toFixed(1):Math.round(dv))+'</td><td colspan="2"></td></tr>';
  };
  $('optBA').innerHTML = rows +
    tot('Цикл линии', Math.round(window.ASIS.cycle), Math.round(d.cycle), 'с', true) +
    tot('Выпуск за смену', window.ASIS.outputShift, d.outputShift, 'шт.', false) +
    tot('Маршрут изделия', +window.ASIS.routes.product.len.toFixed(1), +d.routes.product.len.toFixed(1), 'м', true) +
    tot('Себестоимость', Math.round(window.ASIS.econ.unitCost), Math.round(d.econ.unitCost), '₽', true);
}
function renderCatalog() {
  const d = S.derived;
  $('optCatalog').innerHTML = S.stations.map(st => {
    const o = d.ops[st.op-1];
    const variants = CATALOG[st.op].map((v,i) => {
      const key = st.op+'-'+i;
      const saved = Math.max(1, Math.round(st.time*v[3]));
      const newTime = Math.max(5, st.time-saved);
      const cost = costTotal(v[4]);
      const coef = saved/cost*10000;
      const isApplied = !!applied(st.id, key);
      const p = C.predict(s => { const t = s.stations.find(x => x.id === st.id); t.time = newTime; });
      return { key, i, v, saved, newTime, cost, coef, isApplied, cycle:p.cycle, out:p.outputShift };
    });
    const free = variants.filter(v => !v.isApplied);
    const bestCoef = free.length ? Math.max(...free.map(v => v.coef)) : null;
    const tag = o.status === 'bad' ? 'red' : o.status === 'warn' ? 'warn' : 'green';
    return '<div class="opt-group" id="optg-'+st.id+'">'+
      '<div class="opt-ghead" onclick="App.focusStation(\''+st.id+'\')"><h4>РМ-'+st.code+'</h4><span class="opname">'+esc(ops[st.op-1][1])+'</span><span class="sp"></span>'+
      '<span class="tag '+tag+'">'+Math.round(o.load||0)+'%</span><span class="t">'+st.time+' с</span><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></div>'+
      '<div class="vgrid">'+variants.map(v => {
        const best = !v.isApplied && bestCoef != null && Math.abs(v.coef-bestCoef) < 1e-9;
        return '<div class="vcard'+(best?' best':'')+(v.isApplied?' applied':'')+'">'+
          '<span class="coef" title="Экономия секунд на 10 000 ₽ затрат">Кэф '+v.coef.toFixed(1)+'</span>'+
          '<span class="vtype">'+TYPES[v.v[0]]+(best?' <span class="best-badge">★ ВЫГОДНЫЙ</span>':'')+'</span>'+
          '<h5>'+esc(v.v[1])+'</h5><div class="vdesc">'+esc(v.v[2])+'</div>'+
          '<div class="vnums">'+
            '<div><small>Экономия</small><b class="good">−'+v.saved+' с (−'+Math.round(v.v[3]*100)+'%)</b></div>'+
            '<div><small>Новое время</small><b>'+v.newTime+' с</b></div>'+
            '<div><small>Внедрение</small><b>'+fmt(v.cost)+' ₽</b></div>'+
            '<div><small>Цикл линии</small><b>'+Math.round(v.cycle)+' с</b></div>'+
          '</div>'+
          '<div class="vcycle">оснастка '+fmt(v.v[4].equip)+' · установка '+fmt(v.v[4].install)+' · организация '+fmt(v.v[4].org)+' ₽</div>'+
          (v.isApplied
            ? '<button class="btn sm" style="width:100%" onclick="AppOpt.undo(\''+st.id+'\',\''+v.key+'\')">✓ Применено · откатить</button>'
            : '<button class="btn sm '+(best?'amber':'primary')+'" style="width:100%" onclick="AppOpt.apply(\''+st.id+'\',\''+v.key+'\')">Применить · выпуск '+v.out+' шт.</button>')+
        '</div>';
      }).join('')+'</div></div>';
  }).join('');
}
function renderLedger() {
  const el = $('optLedger');
  if (!S.improvements.length) { el.innerHTML = '<p style="color:var(--ink3);font-size:12.5px">Улучшения ещё не применялись. Выберите вариант в каталоге выше.</p>'; return; }
  el.innerHTML = S.improvements.map(r =>
    '<div class="ledger-row"><div><b>'+esc(r.title)+'</b><small>РМ операции '+r.op+' · −'+r.savedSec+' с · '+fmt(costTotal(r.cost))+' ₽ · '+new Date(r.ts).toLocaleString('ru-RU')+'</small></div><span class="sp"></span>'+
    '<span class="tag calc">УЧТЕНО В ФИНАНСАХ</span><button class="btn sm danger" onclick="AppOpt.undo(\''+r.stationId+'\',\''+r.key+'\')">Откатить</button></div>').join('');
}

window.AppOpt = {
  apply(stationId, key) {
    const st = S.stations.find(x => x.id === stationId); if (!st) return;
    const idx = +key.split('-')[1], v = CATALOG[st.op][idx];
    if (applied(stationId, key)) return;
    const before = S.derived;
    const saved = Math.max(1, Math.round(st.time*v[3]));
    const after = C.predict(s => { const t = s.stations.find(x => x.id === stationId); t.time = Math.max(5, t.time-saved); });
    S.commit(s => {
      const t = s.stations.find(x => x.id === stationId);
      const old = t.time; t.time = Math.max(5, t.time-saved);
      s.improvements.push({ id:'imp_'+Math.random().toString(36).slice(2,8), key, op:st.op, stationId,
        title:v[1], savedSec:old-t.time, cost:v[4], ts:Date.now() });
    }, 'station');
    if (before.bottleneck && after.bottleneck && after.bottleneck.op !== before.bottleneck.op) {
      const nq = after.queues.find(q => q.op === after.bottleneck.op);
      lastWarn = { title:'Узкое место сместилось: РМ-'+String(before.bottleneck.op).padStart(2,'0')+' → РМ-'+String(after.bottleneck.op).padStart(2,'0'),
        text:'Ускорение операции '+st.op+' не увеличило выпуск пропорционально: теперь поток ограничивает «'+after.bottleneck.name+'» ('+Math.round(after.bottleneck.eff)+' с). '+
          (nq && nq.queue > 0 ? 'Очередь +'+nq.queue+' шт./смену теперь копится перед РМ-'+String(after.bottleneck.op).padStart(2,'0')+'. ' : '')+
          'Выпуск: '+before.outputShift+' → '+after.outputShift+' шт./смену. Оптимизируйте следующий пост.' };
      notify('Улучшение применено · узкое место сместилось на РМ-'+String(after.bottleneck.op).padStart(2,'0'));
    } else if (after.cycle >= before.cycle - 0.5 && before.bottleneck && before.bottleneck.op !== st.op) {
      lastWarn = { title:'Выпуск ограничен другим постом',
        text:'Цикл линии остался '+Math.round(after.cycle)+' с (РМ-'+String(before.bottleneck.op).padStart(2,'0')+'). Экономия на операции '+st.op+' сократила НЗП, но не увеличила выпуск. Следующий шаг — оптимизация ограничителя.' };
      notify('Улучшение применено · цикл линии не изменился');
    } else {
      lastWarn = null;
      notify('Улучшение применено: −'+saved+' с · выпуск '+after.outputShift+' шт./смену');
    }
  },
  undo(stationId, key) {
    const r = (S.improvements||[]).find(x => x.stationId === stationId && x.key === key);
    if (!r) return;
    S.commit(s => {
      const st = s.stations.find(x => x.id === stationId);
      if (st) st.time = clamp(st.time + r.savedSec, 5, 300);
      s.improvements = s.improvements.filter(x => x !== r);
    }, 'station');
    lastWarn = null;
    notify('Улучшение «'+r.title+'» откатано · +'+r.savedSec+' с');
  },
  dismiss(){ lastWarn = null; renderWarn(); }
};

window.AppRender.optimization = function () {
  renderSummary(); renderWarn(); renderBA(); renderCatalog(); renderLedger();
};
window.App.refresh();
})();