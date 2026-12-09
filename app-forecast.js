/* Этап 2 — Прогнозирование: план «N изделий за M минут», горизонт, операторы.
   Реальный выпуск, задержка на РМ, нехватка ресурсов, эффект добавления сотрудников. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;
const U = () => (window.AppOps ? window.AppOps.unit(S) : 'шт.');
const HORIZONS = { shift:{n:1,label:'заданное время плана'}, week:{n:5,label:'неделю (5 планов)'}, month:{n:22,label:'месяц (22 плана)'} };

function calc() {
  const plan = Math.max(1, Math.round(+$('fcPlan').value || S.economics.planQty));
  const minutes = clamp(+$('fcHours').value || S.economics.planMinutes, 1, 1440);
  const hz = HORIZONS[$('fcHorizon').value] || HORIZONS.shift;
  const opsTarget = clamp(+$('fcOps').value || S.derived.operatorsTotal, 1, 48);
  const data = C.clone(S);
  C.distribute(data, opsTarget);
  const d = C.computeDerived(data);
  const secPerPlan = minutes*60;
  const capPerPlan = d.cycle > 0 ? Math.floor(secPerPlan/d.cycle) : 0;   // мощность по узкому месту
  const stockCap = d.stockLimit;
  const realPerPlan = Math.min(capPerPlan, stockCap);
  const realTotal = realPerPlan*hz.n;
  const feasible = realTotal >= plan;
  const planPerRun = Math.ceil(plan/hz.n);
  const requiredCycle = secPerPlan/Math.max(1, planPerRun);             // нужный цикл, чтобы уложиться
  const requiredTakt = secPerPlan/plan;                                  // целевой такт = минуты*60 / изделия
  const minutesForPlan = d.cycle > 0 ? planPerRun*d.cycle/60 : 0;        // сколько минут нужно на весь план
  const bn = d.bottleneck;
  const lacking = [];
  if (!feasible) {
    if (bn && d.cycle > requiredCycle)
      lacking.push('Мощность: требуется такт ≤ '+Math.round(requiredCycle)+' с, текущий цикл '+Math.round(d.cycle)+' с на РМ-'+String(bn.op).padStart(2,'0')+'. На весь план нужно '+minutesForPlan.toFixed(1)+' мин. Добавьте оператора или параллельный пост, примените улучшение операции '+bn.op+'.');
    d.stock.filter(x => x.kits < planPerRun).forEach(x =>
      lacking.push('Комплектующие операции '+x.op+': '+x.kits+' комплектов, нужно '+planPerRun+' на план. Пополните на '+(planPerRun-x.kits)+'.')
    );
    if (opsTarget < S.derived.operatorsTotal)
      lacking.push('Операторов меньше текущего состава ('+S.derived.operatorsTotal+'): часть постов замедлена.');
    if (!lacking.length) lacking.push('План превышает мощность линии — увеличьте время плана или горизонт.');
  }
  const sens = [];
  const baseTotal = S.derived.operatorsTotal;
  for (let k=0; k<=3; k++) {
    const c2 = C.clone(S); C.distribute(c2, baseTotal+k);
    const d2 = C.computeDerived(c2);
    const out = Math.min(d2.cycle>0?Math.floor(secPerPlan/d2.cycle):0, d2.stockLimit)*hz.n;
    sens.push({ ops:baseTotal+k, cycle:d2.cycle, out, delta:out-realTotal });
  }
  return { plan, minutes, hz, opsTarget, d, secPerPlan, capPerPlan, stockCap, realPerPlan, realTotal,
    feasible, planPerRun, requiredCycle, requiredTakt, minutesForPlan, bn, lacking, sens, baseTotal };
}

function render() {
  $('fcOpsHint').textContent = 'Текущее число в модели: '+S.derived.operatorsTotal;
  const r = calc();
  const pct = Math.min(100, r.realTotal/r.plan*100);
  const stockNote = r.stockCap < r.capPerPlan
    ? '<div class="issue bad" style="margin-top:10px"><h4>Комплектующие ограничивают выпуск</h4><p>Мощность линии '+r.capPerPlan+' '+U()+' за '+r.minutes+' мин, но запас комплектующих позволяет только '+r.stockCap+' '+U()+' Пополните запасы во вкладке «Аналитика → Контроль комплектующих».</p></div>' : '';
  $('fcOut').innerHTML =
    '<div class="verdict '+(r.feasible?'ok':'bad')+'">'+
      '<div class="vbig" style="color:'+(r.feasible?'var(--green)':'var(--bad)')+'">'+(r.feasible?'✓':'✕')+'</div>'+
      '<div style="flex:1;min-width:200px"><h4>'+(r.feasible?'Цех выполнит план':'Цех НЕ выполнит план')+': '+r.plan+' '+U()+' за '+r.minutes+' мин</h4>'+
      '<p>Реальный выпуск: <b>'+r.realTotal+'</b> из '+r.plan+' '+U()+' · недовыпуск '+Math.max(0, r.plan-r.realTotal)+' '+U()+' · на весь план нужно <b>'+r.minutesForPlan.toFixed(1)+'</b> мин</p></div>'+
      '<span class="tag calc">РАСЧЁТ</span></div>'+
    '<div class="progress" style="height:12px"><i style="width:'+pct+'%;'+(r.feasible?'':'background:linear-gradient(90deg,#a83246,var(--bad))')+'"></i></div>'+
    '<div class="fc-res">'+
      '<div><small>Реальный выпуск / '+r.minutes+' мин</small><b>'+r.realTotal+' '+U()+'</b></div>'+
      '<div><small>Мощность за '+r.minutes+' мин</small><b>'+r.capPerPlan+' '+U()+'</b></div>'+
      '<div><small>Задержка на РМ</small><b style="color:'+(r.bn&&r.bn.eff>r.requiredCycle?'var(--bad)':'var(--green)')+'">'+(r.bn?'РМ-'+String(r.bn.op).padStart(2,'0')+' · '+Math.round(r.bn.eff)+' с':'—')+'</b></div>'+
      '<div><small>Нужный такт для плана</small><b>'+Math.round(r.requiredTakt)+' с</b></div>'+
    '</div>'+stockNote+
    (r.lacking.length ? '<b style="font-size:12px;color:var(--warn)">Каких ресурсов не хватает:</b><ul class="lack-list">'+r.lacking.map(x => '<li>'+esc(x)+'</li>').join('')+'</ul>' : '')+
    '<b style="font-size:12px">Эффект добавления сотрудников <span class="tag hypo">ГИПОТЕЗА</span></b>'+
    '<div style="overflow-x:auto"><table class="tbl" style="margin-top:8px"><thead><tr><th>Операторов</th><th>Цикл, с</th><th>Выпуск / '+r.minutes+' мин</th><th>Δ к расчёту</th></tr></thead><tbody>'+
    r.sens.map(x => '<tr><td class="num">'+x.ops+(x.ops===r.baseTotal?' · текущий':'')+'</td><td class="num">'+Math.round(x.cycle)+'</td><td class="num"><b>'+x.out+'</b></td><td class="num" style="color:'+(x.delta>0?'var(--green)':x.delta<0?'var(--bad)':'var(--ink3)')+'">'+(x.delta>0?'+':'')+x.delta+'</td></tr>').join('')+
    '</tbody></table></div>'+
    '<p class="model-note">Операторы распределяются моделью на самые загруженные посты (до 4 на пост). Выпуск ограничен также запасом комплектующих. Значения модельные.</p>';
}

window.AppFc = {
  reset() {
    $('fcPlan').value = S.economics.planQty;
    $('fcHours').value = S.economics.planMinutes;
    $('fcHorizon').value = 'shift'; $('fcOps').value = S.derived.operatorsTotal;
    render();
  }
};
['fcPlan','fcHours','fcHorizon','fcOps'].forEach(id => $(id).addEventListener('input', render));
$('fcReset').addEventListener('click', window.AppFc.reset);
$('fcPlan').value = S.economics.planQty;
$('fcHours').value = S.economics.planMinutes;
$('fcOps').value = S.derived.operatorsTotal;

window.AppRender.forecast = render;
window.App.refresh();
})();