/* Этап 2 — What-if:克隆ирование состояния в сценарии (Вариант А, Б...), защита AS-IS,
   сохранение в localStorage, сводная сравнительная таблица, финансы сценария. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;

function autoSaveIfDirty() {
  if (S.context.id && S.context.dirty) {
    const rec = S.scenarios.find(x => x.id === S.context.id);
    if (rec) { rec.data = C.clone(S); rec.updated = Date.now(); S.context.dirty = false; }
  }
}
function nextLetter() {
  const used = S.scenarios.map(x => x.name);
  for (const l of SCN_LETTERS) if (!used.includes('Вариант '+l)) return l;
  return String(S.scenarios.length+1);
}
function scenarioMetrics(data) {
  const d = data === S ? S.derived : C.computeDerived(data);
  const fin = window.AppFinance.compute(data);
  return { d, fin };
}

function renderBar() {
  const ctx = S.context;
  $('scnContext').innerHTML = esc(ctx.name)+(ctx.dirty?' <span class="tag warn">НЕ СОХРАНЁН</span>':' <span class="tag green">СОХРАНЁН</span>')+
    '<small>'+(ctx.id ? 'Сценарий · правки в 3D и оптимизации попадают сюда' : 'Базовый контекст · AS-IS защищён от перезаписи')+'</small>';
  $('scnSave').disabled = !ctx.id;
  $('scnDiscard').disabled = !ctx.id || !ctx.dirty;
  $('scnPills').innerHTML =
    '<span class="scn-pill'+(!ctx.id?' on':'')+'" onclick="AppScn.toAsIs()">🛡 AS-IS · базовый</span>'+
    S.scenarios.map(sc =>
      '<span class="scn-pill'+(ctx.id===sc.id?' on':'')+'" onclick="AppScn.activate(\''+sc.id+'\')">'+esc(sc.name)+
      '<button class="del" title="Удалить сценарий" onclick="event.stopPropagation();AppScn.remove(\''+sc.id+'\')">✕</button></span>').join('');
}
function renderCompare() {
  const rows = [];
  const push = (name, data, isCur) => {
    const { d, fin } = scenarioMetrics(data);
    const base = window.ASIS.cycle;
    const dp = base > 0 ? (d.cycle - base) / base * 100 : 0;
    const stationsCount = data.stations ? data.stations.length : d.ops.filter(o => o.eff != null).length;

    rows.push('<tr' + (isCur ? ' class="cur"' : '') + '><td class="name">' + esc(name) + (isCur ? ' ◂' : '') + '</td>' +
      '<td class="num"><b>' + Math.round(d.cycle) + '</b> <span style="color:' + (dp < 0 ? 'var(--green)' : dp > 0 ? 'var(--bad)' : 'var(--ink3)') + '">(' + (dp > 0 ? '+' : '') + dp.toFixed(0) + '%)</span></td>' +
      '<td class="num">' + d.routes.product.len.toFixed(1) + '</td><td class="num">' + stationsCount + '</td>' +
      '<td class="num">' + d.operatorsTotal + '</td>' +
      '<td class="num"' + (d.logistics && d.logistics.count !== (window.ASIS.logistics ? window.ASIS.logistics.count : 1) ? ' style="color:var(--amber);font-weight:800"' : '') + '>' + (d.logistics ? d.logistics.count : 1) + '</td>' +
      '<td class="num">' + fmt(fin.invest.total) + '</td>' +
      '<td class="num"><b>' + d.outputShift + '</b></td><td class="num">' + window.AppFinance.paybackText(fin.paybackMonths) + '</td></tr>');
  };
  push('AS-IS · базовый', window.ASIS_DATA, !S.context.id && !S.context.dirty);
  S.scenarios.forEach(sc => push(sc.name, sc.data, S.context.id === sc.id));
  if (S.context.id && S.context.dirty) push(S.context.name + ' · черновик', S, true);
  else if (!S.context.id && S.context.dirty) push('Рабочая копия AS-IS', S, true);
  $('scnCompare').innerHTML = rows.join('');
}

function renderFinance() {
  $('scnFinance').innerHTML = window.AppFinCards(window.AppFinance.compute(S));
}

window.AppScn = {
  create() {
    autoSaveIfDirty();
    const name = 'Вариант '+nextLetter();
    const rec = { id:'scn_'+Math.random().toString(36).slice(2,9), name, created:Date.now(), updated:Date.now(), data:C.clone(S) };
    S.scenarios.push(rec);
    S.context = { id:rec.id, name, dirty:false };
    window.AppCSV && null;
    try { localStorage.setItem('ventoC_scenarios_v4', JSON.stringify(S.scenarios)); } catch(e){}
    S.commit(s => {}, 'scenario');
    notify('Создан «'+name+'» — копия текущего состояния. Правьте в 3D и оптимизации.');
  },
  save() {
    if (!S.context.id) { notify('Сначала создайте сценарий'); return; }
    const rec = S.scenarios.find(x => x.id === S.context.id);
    if (!rec) return;
    rec.data = C.clone(S); rec.updated = Date.now();
    S.context.dirty = false;
    try { localStorage.setItem('ventoC_scenarios_v4', JSON.stringify(S.scenarios)); localStorage.setItem('ventoC_model_v4', JSON.stringify({ data:C.clone(S), context:S.context, ui:{ layout:S.ui.layout } })); } catch(e){}
    S.commit(s => {}, 'scenario');
    notify('Сценарий «'+rec.name+'» сохранён в localStorage');
  },
  activate(id) {
    if (S.context.id === id) return;
    autoSaveIfDirty();
    const rec = S.scenarios.find(x => x.id === id); if (!rec) return;
    window.AppLoadData(rec.data, { id:rec.id, name:rec.name, dirty:false });
    S.commit(s => {}, 'scenario');
    notify('Активирован «'+rec.name+'»');
  },
  toAsIs() {
    autoSaveIfDirty();
    window.AppLoadData(window.ASIS_DATA, { id:null, name:'AS-IS · базовый', dirty:false });
    S.commit(s => { s.ui.layout = 'current'; }, 'scenario');
    notify('Восстановлен защищённый AS-IS');
  },
  discard() {
    const rec = S.scenarios.find(x => x.id === S.context.id);
    if (!rec) return;
    window.AppLoadData(rec.data, { id:rec.id, name:rec.name, dirty:false });
    S.commit(s => {}, 'scenario');
    notify('Черновик откатан к сохранённому состоянию');
  },
  remove(id) {
    const i = S.scenarios.findIndex(x => x.id === id); if (i < 0) return;
    const rec = S.scenarios.splice(i,1)[0];
    if (S.context.id === id) S.context = { id:null, name:'Рабочая копия AS-IS', dirty:true };
    try { localStorage.setItem('ventoC_scenarios_v4', JSON.stringify(S.scenarios)); } catch(e){}
    S.commit(s => {}, 'scenario');
    notify('Сценарий «'+rec.name+'» удалён', 'Вернуть', () => {
      S.scenarios.splice(i,0,rec);
      try { localStorage.setItem('ventoC_scenarios_v4', JSON.stringify(S.scenarios)); } catch(e){}
      S.commit(s => {}, 'scenario');
    });
  },
  exportCSV() {
    const rows = [['Вариант','Цикл, с','Δ к AS-IS, %','Маршрут изделия, м','РМ','Операторы','Логисты','Инвестиции, ₽','Выпуск/план','Окупаемость']];
    const add = (name, data) => {
      const { d, fin } = scenarioMetrics(data);
      rows.push([name, Math.round(d.cycle), ((d.cycle-window.ASIS.cycle)/window.ASIS.cycle*100).toFixed(1),
        d.routes.product.len.toFixed(1), data.stations.length, d.operatorsTotal, (d.logistics ? d.logistics.count : 1), fin.invest.total, d.outputShift,
        window.AppFinance.paybackText(fin.paybackMonths)]);
    };
    add('AS-IS', window.ASIS_DATA);
    S.scenarios.forEach(sc => add(sc.name, sc.data));
    if (S.context.dirty) add(S.context.name+' (черновик)', S);
    window.AppCSV('VENTO-C_scenarii_sravnenie_DEMO.csv', rows);
    notify('Сравнение сценариев выгружено');
  }
};

$('scnNew').addEventListener('click', window.AppScn.create);
$('scnSave').addEventListener('click', window.AppScn.save);
$('scnAsIs').addEventListener('click', window.AppScn.toAsIs);
$('scnDiscard').addEventListener('click', window.AppScn.discard);
$('scnExport').addEventListener('click', window.AppScn.exportCSV);

window.AppRender.whatif = function () { renderBar(); renderCompare(); renderFinance(); };
window.App.refresh();
})();