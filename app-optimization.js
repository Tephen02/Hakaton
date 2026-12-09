/* Этап 3 — Универсальный конструктор улучшений:
   3 Lean-категории на любое рабочее место + «свои решения» пользователя.
   Работает одинаково для сборки техники, пищевого производства, упаковки и т. п. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;

/* Универсальные категории Lean — название операции подставляется автоматически */
const CATS = [
  { id:'org', type:'Организационное решение', share:0.15,
    title:() => 'Оптимизация последовательности действий оператора',
    desc: op => '«' + op + '»: действия выстроены в оптимальном порядке — меньше перехватов, возвратов и лишних движений.' },
  { id:'tech', type:'Технологическое решение', share:0.25,
    title:() => 'Внедрение оснастки и ускорение режима',
    desc: op => '«' + op + '»: приспособление или оснастка и ускоренный режим узла — короче ручные подгонки и контрольные промеры.' },
  { id:'log', type:'Логистическое решение', share:0.10,
    title:() => 'Оптимизация подачи сырья и материалов к посту',
    desc: op => '«' + op + '»: материалы и комплектующие подаются подготовленными и в зоне досягаемости — без поиска и лишней ходьбы.' }
];
function catCost(st, cat) {
  const base = Math.max(0, +st.cost || 0);
  if (cat.id === 'org')  return { equip:0, install:0, org:Math.round(Math.max(6000, base*0.04)) };
  if (cat.id === 'tech') return { equip:Math.round(base*0.35), install:Math.round(base*0.05), org:5000 };
  return { equip:Math.round(base*0.08), install:Math.round(base*0.02), org:3000 };
}
let lastWarn = null;
const unit = () => (window.AppOps ? window.AppOps.unit(S) : 'шт.');
const opNm = op => (window.AppOps ? window.AppOps.name(S, op) : ('Операция ' + op));
const stNm = st => st.title || ('РМ-' + (st.code || String(st.op).padStart(2, '0')));
function costTotal(c){ return (c.equip||0)+(c.install||0)+(c.org||0); }
function applied(stationId, key){ return (S.improvements||[]).find(r => r.stationId === stationId && r.key === key); }

/* ---------- сводка и сравнение ---------- */
function renderSummary() {
  const d = S.derived, fin = window.AppFinance.compute(S);
  $('optSummary').textContent = 'цикл '+Math.round(d.cycle)+' с · выпуск '+d.plan.real+' '+unit()+' за план · применено '+S.improvements.length+' · инвестиции '+fmt(fin.invest.ledgerTotal)+' ₽';
}
function renderWarn() {
  const el = $('optShiftWarn');
  if (!el) return;
  if (!lastWarn) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="shift-warn"><div><h4>⚠ '+esc(lastWarn.title)+'</h4><p>'+esc(lastWarn.text)+'</p></div><button class="x" onclick="AppOpt.dismiss()">×</button></div>';
}
function renderBA() {
  const d = S.derived;
  const rows = d.ops.map(o => {
    const a = window.ASIS.ops[o.op-1];
    const av = a && a.eff == null ? null : (a ? Math.round(a.eff) : null);
    const cv = o.eff == null ? null : Math.round(o.eff);
    const dv = av != null && cv != null ? cv-av : null;
    return '<tr><td><b>'+o.op+' · '+esc(o.name)+'</b></td><td class="num">'+(av==null?'—':av)+'</td><td class="num"><b>'+(cv==null?'—':cv)+'</b></td>'+
      '<td class="delta" style="color:'+(dv==null?'var(--ink3)':dv<0?'var(--green)':dv>0?'var(--bad)':'var(--ink3)')+'">'+(dv==null?'—':(dv>0?'+':'')+dv)+'</td>'+
      '<td class="num">'+(o.load==null?'—':Math.round(o.load)+'%')+'</td><td><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></td></tr>';
  }).join('');
  const tot = (label, a, b, un, lower) => {
    const dv = b-a, good = lower ? dv<0 : dv>0;
    return '<tr class="total"><td>'+label+'</td><td class="num">'+a+' '+un+'</td><td class="num">'+b+' '+un+'</td><td class="delta" style="color:'+(Math.abs(dv)<0.05?'var(--ink3)':good?'var(--green)':'var(--bad)')+'">'+(dv>0?'+':'')+(Math.abs(dv)<10?dv.toFixed(1):Math.round(dv))+'</td><td colspan="2"></td></tr>';
  };
  $('optBA').innerHTML = rows +
    tot('Цикл линии', Math.round(window.ASIS.cycle), Math.round(d.cycle), 'с', true) +
    tot('Выпуск за план', window.ASIS.plan.real, d.plan.real, unit(), false) +
    tot('Маршрут продукции', +window.ASIS.routes.product.len.toFixed(1), +d.routes.product.len.toFixed(1), 'м', true) +
    tot('Себестоимость', Math.round(window.ASIS.econ.unitCost), Math.round(d.econ.unitCost), '₽', true);
}

/* ---------- каталог: 3 универсальные категории на каждое РМ ---------- */
function variantsFor(st) {
  return CATS.map(cat => {
    const saved = Math.max(1, Math.round(st.time*cat.share));
    const newTime = Math.max(5, st.time - saved);
    const cost = catCost(st, cat);
    return { key:'cat-'+cat.id, cat, saved, newTime, cost, costSum:costTotal(cost) };
  });
}
function renderCatalog() {
  const d = S.derived;
  $('optCatalog').innerHTML = S.stations.map(st => {
    const o = d.ops[st.op-1], name = opNm(st.op);
    const variants = variantsFor(st).map(v => {
      const isApplied = !!applied(st.id, v.key);
      const coef = v.costSum > 0 ? v.saved/v.costSum*10000 : 999;
      const p = C.predict(s => { const t = s.stations.find(x => x.id === st.id); t.time = v.newTime; });
      return Object.assign({}, v, { isApplied, coef, cycle:p.cycle, out:p.plan.real });
    });
    const free = variants.filter(v => !v.isApplied);
    const bestCoef = free.length ? Math.max.apply(null, free.map(v => v.coef)) : null;
    const tag = o.status === 'bad' ? 'red' : o.status === 'warn' ? 'warn' : 'green';
    const custom = (S.improvements||[]).filter(r => r.stationId === st.id && r.custom);
    return '<div class="opt-group" id="optg-'+st.id+'">'+
      '<div class="opt-ghead" onclick="App.focusStation(\''+st.id+'\')"><h4>РМ-'+st.code+'</h4><span class="opname">'+esc(name)+'</span><span class="sp"></span>'+
      '<span class="tag '+tag+'">'+Math.round(o.load||0)+'%</span><span class="t">'+st.time+' с</span><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></div>'+
      (st.title ? '<div class="opt-sub">Рабочее место: '+esc(st.title)+'</div>' : '')+
      '<div class="vgrid">'+variants.map(v => {
        const best = !v.isApplied && bestCoef != null && Math.abs(v.coef-bestCoef) < 1e-9;
        return '<div class="vcard'+(best?' best':'')+(v.isApplied?' applied':'')+'">'+
          '<span class="coef" title="Экономия секунд на 10 000 ₽ затрат">Кэф '+v.coef.toFixed(1)+'</span>'+
          '<span class="vtype">'+v.cat.type+(best?' <span class="best-badge">★ ВЫГОДНЫЙ</span>':'')+'</span>'+
          '<h5>'+esc(v.cat.title(name))+'</h5><div class="vdesc">'+esc(v.cat.desc(name))+'</div>'+
          '<div class="vnums">'+
            '<div><small>Экономия</small><b class="good">−'+v.saved+' с (−'+Math.round(v.cat.share*100)+'%)</b></div>'+
            '<div><small>Новое время</small><b>'+v.newTime+' с</b></div>'+
            '<div><small>Внедрение</small><b>'+fmt(v.costSum)+' ₽</b></div>'+
            '<div><small>Цикл линии</small><b>'+Math.round(v.cycle)+' с</b></div>'+
          '</div>'+
          '<div class="vcycle">оснастка '+fmt(v.cost.equip)+' · установка '+fmt(v.cost.install)+' · организация '+fmt(v.cost.org)+' ₽</div>'+
          (v.isApplied
            ? '<button class="btn sm" style="width:100%" onclick="AppOpt.undo(\''+st.id+'\',\''+v.key+'\')">✓ Применено · откатить</button>'
            : '<button class="btn sm '+(best?'amber':'primary')+'" style="width:100%" onclick="AppOpt.apply(\''+st.id+'\',\''+v.key+'\')">Применить · выпуск '+v.out+' '+unit()+'</button>')+
        '</div>';
      }).join('')+'</div>'+
      (custom.length ? '<div class="opt-custom-list">'+custom.map(r =>
        '<span class="opt-tag">✚ '+esc(r.title)+' · −'+r.savedSec+' с · '+fmt(costTotal(r.cost))+' ₽'+
        '<button class="x" title="Откатить" onclick="event.stopPropagation();AppOpt.undo(\''+r.stationId+'\',\''+r.key+'\')">×</button></span>').join('')+'</div>' : '')+
    '</div>';
  }).join('');
}
/* выпадающий список рабочих мест в форме «своё решение» */
function renderCustom() {
  const sel = $('custStation'); if (!sel) return;
  const sig = S.stations.map(st => st.id + ':' + (st.title||'') + ':' + st.op).join('|');
  if (sel.dataset.sig !== sig) {
    const prev = sel.value;
    sel.innerHTML = S.stations.map(st => '<option value="'+st.id+'">'+esc(stNm(st)+' · '+opNm(st.op))+'</option>').join('');
    if (prev && S.stations.find(x => x.id === prev)) sel.value = prev;
    sel.dataset.sig = sig;
  }
}
function renderLedger() {
  const el = $('optLedger'); if (!el) return;
  if (!S.improvements.length) { el.innerHTML = '<p style="color:var(--ink3);font-size:12.5px">Улучшения ещё не применялись. Выберите вариант в каталоге выше или добавьте своё решение.</p>'; return; }
  el.innerHTML = S.improvements.map(r =>
    '<div class="ledger-row"><div><b>'+esc(r.title)+'</b><small>'+(r.custom?'СВОЁ РЕШЕНИЕ':'Lean-категория')+' · операция '+r.op+' · −'+r.savedSec+' с · '+fmt(costTotal(r.cost))+' ₽ · '+new Date(r.ts).toLocaleString('ru-RU')+'</small></div><span class="sp"></span>'+
    '<span class="tag calc">УЧТЕНО В ФИНАНСАХ</span><button class="btn sm danger" onclick="AppOpt.undo(\''+r.stationId+'\',\''+r.key+'\')">Откатить</button></div>').join('');
}



/* ---------- применение / откат / свои решения ---------- */
function shiftWarn(before, after, st, saved) {
  if (before.bottleneck && after.bottleneck && after.bottleneck.op !== before.bottleneck.op) {
    const nq = after.queues.find(q => q.op === after.bottleneck.op);
    lastWarn = { title:'Узкое место сместилось: РМ-'+String(before.bottleneck.op).padStart(2,'0')+' → РМ-'+String(after.bottleneck.op).padStart(2,'0'),
      text:'Ускорение операции '+st.op+' не увеличило выпуск пропорционально: теперь поток ограничивает «'+after.bottleneck.name+'» ('+Math.round(after.bottleneck.eff)+' с). '+
        (nq && nq.queue > 0 ? 'Очередь +'+nq.queue+' '+unit()+' за план копится перед РМ-'+String(after.bottleneck.op).padStart(2,'0')+'. ' : '')+
        'Выпуск: '+before.plan.real+' → '+after.plan.real+' '+unit()+' за план. Оптимизируйте следующий пост.' };
    notify('Улучшение применено · узкое место сместилось на РМ-'+String(after.bottleneck.op).padStart(2,'0'));
  } else if (after.cycle >= before.cycle - 0.5 && before.bottleneck && before.bottleneck.op !== st.op) {
    lastWarn = { title:'Выпуск ограничен другим постом',
      text:'Цикл линии остался '+Math.round(after.cycle)+' с (РМ-'+String(before.bottleneck.op).padStart(2,'0')+'). Экономия '+saved+' с на операции '+st.op+' сократила НЗП, но не увеличила выпуск. Следующий шаг — оптимизация ограничителя.' };
    notify('Улучшение применено · цикл линии не изменился');
  } else {
    lastWarn = null;
    notify('Улучшение применено: −'+saved+' с · выпуск '+after.plan.real+' '+unit()+' за план');
  }
}
window.AppOpt = {
  apply(stationId, key) {
    const st = S.stations.find(x => x.id === stationId); if (!st) return;
    const cat = CATS.find(c => key === 'cat-'+c.id); if (!cat) return;
    if (applied(stationId, key)) return;
    const before = S.derived;
    const saved = Math.max(1, Math.round(st.time*cat.share));
    const after = C.predict(s => { const t = s.stations.find(x => x.id === stationId); t.time = Math.max(5, t.time - saved); });
    S.commit(s => {
      const t = s.stations.find(x => x.id === stationId);
      const old = t.time; t.time = Math.max(5, t.time - saved);
      s.improvements.push({ id:'imp_'+Math.random().toString(36).slice(2,8), key, op:st.op, stationId,
        title:cat.title(opNm(st.op)), savedSec:old-t.time, cost:catCost(st, cat), ts:Date.now() });
    }, 'station');
    shiftWarn(before, after, st, saved);
  },
  addCustom() {
    const selEl = $('custStation'), st = selEl ? S.stations.find(x => x.id === selEl.value) : null;
    if (!st) { notify('Выберите рабочее место'); return; }
    const title = String(($('custTitle') && $('custTitle').value) || '').trim().slice(0, 90);
    const sec = Math.round(+($('custSec') && $('custSec').value) || 0);
    const cost = Math.max(0, Math.round(+($('custCost') && $('custCost').value) || 0));
    if (!title) { notify('Укажите название улучшения'); return; }
    if (sec < 1) { notify('Экономия должна быть не меньше 1 секунды'); return; }
    const saved = Math.min(sec, Math.max(0, st.time - 5));
    if (saved < 1) { notify('Время поста уже минимально'); return; }
    const key = 'custom-' + Date.now().toString(36);
    const before = S.derived;
    const after = C.predict(s => { const t = s.stations.find(x => x.id === st.id); t.time = Math.max(5, t.time - saved); });
    S.commit(s => {
      const t = s.stations.find(x => x.id === st.id);
      const old = t.time; t.time = Math.max(5, t.time - saved);
      s.improvements.push({ id:'imp_'+Math.random().toString(36).slice(2,8), key, op:st.op, stationId:st.id,
        title, savedSec:old-t.time, cost:{ equip:cost, install:0, org:0 }, custom:true, ts:Date.now() });
    }, 'station');
    if ($('custTitle')) $('custTitle').value = '';
    notify('Своё решение добавлено: «'+title+'» · −'+saved+' с · '+fmt(cost)+' ₽');
    shiftWarn(before, after, st, saved);
  },
  undo(stationId, key) {
    const r = (S.improvements||[]).find(x => x.stationId === stationId && x.key === key);
    if (!r) return;
    S.commit(s => {
      const st = s.stations.find(x => x.id === stationId);
      if (st) st.time = clamp(st.time + r.savedSec, 1, 3600);
      s.improvements = s.improvements.filter(x => x !== r);
    }, 'station');
    lastWarn = null;
    notify('Улучшение «'+r.title+'» откатано · +'+r.savedSec+' с');
  },
  dismiss(){ lastWarn = null; renderWarn(); }
};

window.AppRender.optimization = function () {
  renderSummary(); renderWarn(); renderBA(); renderCatalog(); renderCustom(); renderLedger();
  const el = $('optHint');
  if (el) el.textContent = CATS.map(c => c.type + ' · −' + Math.round(c.share*100) + '%').join(' · ');
};
window.App.refresh();
})();
