/* Этап 2 — Прогнозирование: план / рабочее время / горизонт / операторы.
   Реальный выпуск, задержка на РМ, нехватка ресурсов, эффект добавления сотрудников. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;
const HORIZONS = { shift:{n:1,label:'смену'}, week:{n:5,label:'неделю (5 смен)'}, month:{n:22,label:'месяц (22 смены)'} };

function calc() {
  const plan = Math.max(1, +$('fcPlan').value || 100);
  const hours = clamp(+$('fcHours').value || 8, 1, 24);
  const hz = HORIZONS[$('fcHorizon').value] || HORIZONS.shift;
  const opsTarget = clamp(+$('fcOps').value || S.derived.operatorsTotal, 1, 48);
  const data = C.clone(S);
  C.distribute(data, opsTarget);
  const d = C.computeDerived(data);
  const secPerShift = hours*3600;
  const capPerShift = d.cycle > 0 ? Math.floor(secPerShift/d.cycle) : 0;
  const stockCap = d.stockLimit;
  const realPerShift = Math.min(capPerShift, stockCap);
  const realTotal = realPerShift*hz.n;
  const feasible = realTotal >= plan;
  const planPerShift = Math.ceil(plan/hz.n);
  const requiredCycle = secPerShift/Math.max(1, planPerShift);
  const bn = d.bottleneck;
  const lacking = [];
  if (!feasible) {
    if (bn && d.cycle > requiredCycle)
      lacking.push('Мощность: требуется цикл ≤ '+Math.round(requiredCycle)+' с, текущий '+Math.round(d.cycle)+' с на РМ-'+String(bn.op).padStart(2,'0')+'. Добавьте оператора или параллельный пост, примените улучшение операции '+bn.op+'.');
    d.stock.filter(x => x.kits < planPerShift).forEach(x =>
      lacking.push('Комплектующие операции '+x.op+': '+x.kits+' комплектов, нужно '+planPerShift+' на смену. Пополните на '+(planPerShift-x.kits)+'.')
    );
    if (opsTarget < S.derived.operatorsTotal)
      lacking.push('Операторов меньше текущего состава ('+S.derived.operatorsTotal+'): часть постов замедлена.');
    if (!lacking.length) lacking.push('План превышает мощность линии — увеличьте рабочее время или горизонт.');
  }
  const sens = [];
  const baseTotal = S.derived.operatorsTotal;
  for (let k=0; k<=3; k++) {
    const c2 = C.clone(S); C.distribute(c2, baseTotal+k);
    const d2 = C.computeDerived(c2);
    const out = Math.min(d2.cycle>0?Math.floor(secPerShift/d2.cycle):0, d2.stockLimit)*hz.n;
    sens.push({ ops:baseTotal+k, cycle:d2.cycle, out, delta:out-realTotal });
  }
  return { plan, hours, hz, opsTarget, d, capPerShift, stockCap, realPerShift, realTotal, feasible, planPerShift, requiredCycle, bn, lacking, sens, baseTotal };
}

function render() {
  $('fcOpsHint').textContent = 'Текущее число в модели: '+S.derived.operatorsTotal;
  const r = calc();
  const pct = Math.min(100, r.realTotal/r.plan*100);
  const stockNote = r.stockCap < r.capPerShift
    ? '<div class="issue bad" style="margin-top:10px"><h4>Комплектующие ограничивают выпуск</h4><p>Мощность линии '+r.capPerShift+' шт./смену, но запас комплектующих позволяет только '+r.stockCap+' шт./смену. Пополните запасы во вкладке «Аналитика → Контроль комплектующих».</p></div>' : '';
  $('fcOut').innerHTML =
    '<div class="verdict '+(r.feasible?'ok':'bad')+'">'+
      '<div class="vbig" style="color:'+(r.feasible?'var(--green)':'var(--bad)')+'">'+(r.feasible?'✓':'✕')+'</div>'+
      '<div style="flex:1;min-width:200px"><h4>'+(r.feasible?'Цех выполнит план':'Цех НЕ выполнит план')+' за '+r.hz.label+'</h4>'+
      '<p>Реальный выпуск: <b>'+r.realTotal+'</b> из '+r.plan+' изделий · недовыпуск '+Math.max(0, r.plan-r.realTotal)+' шт.</p></div>'+
      '<span class="tag calc">РАСЧЁТ</span></div>'+
    '<div class="progress" style="height:12px"><i style="width:'+pct+'%;'+(r.feasible?'':'background:linear-gradient(90deg,#a83246,var(--bad))')+'"></i></div>'+
    '<div class="fc-res">'+
      '<div><small>Реальный выпуск / '+r.hz.label+'</small><b>'+r.realTotal+' шт.</b></div>'+
      '<div><small>Мощность / смену</small><b>'+r.capPerShift+' шт.</b></div>'+
      '<div><small>Задержка на РМ</small><b style="color:'+(r.bn&&r.bn.eff>r.requiredCycle?'var(--bad)':'var(--green)')+'">'+(r.bn?'РМ-'+String(r.bn.op).padStart(2,'0')+' · '+Math.round(r.bn.eff)+' с':'—')+'</b></div>'+
      '<div><small>Требуемый цикл для плана</small><b>'+Math.round(r.requiredCycle)+' с</b></div>'+
    '</div>'+stockNote+
    (r.lacking.length ? '<b style="font-size:12px;color:var(--warn)">Каких ресурсов не хватает:</b><ul class="lack-list">'+r.lacking.map(x => '<li>'+esc(x)+'</li>').join('')+'</ul>' : '')+
    '<b style="font-size:12px">Эффект добавления сотрудников <span class="tag hypo">ГИПОТЕЗА</span></b>'+
    '<div style="overflow-x:auto"><table class="tbl" style="margin-top:8px"><thead><tr><th>Операторов</th><th>Цикл, с</th><th>Выпуск / '+r.hz.label+'</th><th>Δ к расчёту</th></tr></thead><tbody>'+
    r.sens.map(x => '<tr><td class="num">'+x.ops+(x.ops===r.baseTotal?' · текущий':'')+'</td><td class="num">'+Math.round(x.cycle)+'</td><td class="num"><b>'+x.out+'</b></td><td class="num" style="color:'+(x.delta>0?'var(--green)':x.delta<0?'var(--bad)':'var(--ink3)')+'">'+(x.delta>0?'+':'')+x.delta+'</td></tr>').join('')+
    '</tbody></table></div>'+
    '<p class="model-note">Операторы распределяются моделью на самые загруженные посты (до 4 на пост). Выпуск ограничен также запасом комплектующих. Значения модельные.</p>';
}

window.AppFc = {
  reset() {
    $('fcPlan').value = 100; $('fcHours').value = S.economics.shiftHours;
    $('fcHorizon').value = 'shift'; $('fcOps').value = S.derived.operatorsTotal;
    render();
  }
};
['fcPlan','fcHours','fcHorizon','fcOps'].forEach(id => $(id).addEventListener('input', render));
$('fcReset').addEventListener('click', AppFc.reset);
$('fcOps').value = S.derived.operatorsTotal;

window.AppRender.forecast = render;
window.App.refresh();
})();