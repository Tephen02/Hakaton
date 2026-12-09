/* Этап 2 — Генератор аналитического отчёта «AS-IS / выбранный сценарий», 10 разделов,
   мини-карты планировок SVG, печать / PDF (@media print скрывает меню). */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc;
const U = () => (window.AppOps ? window.AppOps.unit(S) : 'шт.');
let repSel = 'current';

function getData() {
  if (repSel === 'current') return { data:S, name:S.context.name+(S.context.dirty?' (черновик)':'') };
  const sc = S.scenarios.find(x => x.id === repSel);
  return sc ? { data:sc.data, name:sc.name } : { data:S, name:S.context.name };
}
function mapSVG(data, d, title) {
  const L = data.hall.length, W = data.hall.width;
  const sc = Math.min(300/L, 150/W), ox = (320-L*sc)/2, oy = (170-W*sc)/2;
  const X = x => ox+(x+L/2)*sc, Y = z => oy+(z+W/2)*sc;
  let s = '<svg viewBox="0 0 320 170" xmlns="http://www.w3.org/2000/svg">';
  s += '<rect x="'+ox+'" y="'+oy+'" width="'+(L*sc)+'" height="'+(W*sc)+'" fill="#eef3f8" stroke="#8fa4b8" stroke-width="1.5"/>';
  const poly = (pts, col, dash) => {
    if (pts.length < 2) return '';
    return '<polyline points="'+pts.map(p => X(p[0]).toFixed(1)+','+Y(p[1]).toFixed(1)).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="1.6"'+(dash?' stroke-dasharray="4 3"':'')+' opacity="0.85"/>';
  };
  s += poly(d.routes.log.pts, '#e6a23c', true);
  s += poly(d.routes.product.pts, '#1479bd', false);
  data.warehouses.forEach(w => {
    s += '<rect x="'+(X(w.x-w.w/2))+'" y="'+(Y(w.z-w.d/2))+'" width="'+(w.w*sc)+'" height="'+(w.d*sc)+'" fill="#f4c96b" stroke="#b07c1e" stroke-width="0.8"/>';
  });
  data.stations.forEach(st => {
    const o = d.ops[st.op-1];
    const col = o.status === 'bad' ? '#e45468' : o.status === 'warn' ? '#e6a23c' : '#2d91c6';
    s += '<rect x="'+(X(st.x-0.8))+'" y="'+(Y(st.z-0.45))+'" width="'+(1.6*sc)+'" height="'+(0.9*sc)+'" fill="'+col+'" rx="1.5"/>';
    s += '<text x="'+X(st.x)+'" y="'+(Y(st.z)+2.5)+'" font-size="6" fill="#fff" text-anchor="middle" font-family="Arial" font-weight="bold">'+st.op+'</text>';
  });
  s += '</svg>';
  return '<div class="rep-map"><h4>'+esc(title)+'</h4>'+s+'</div>';
}
function tbl(head, rows) {
  return '<table class="rep-tbl"><thead><tr>'+head.map(h => '<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r => '<tr>'+r.map(c => '<td'+(typeof c === 'number'?' class="num"':'')+'>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function build() {
  const { data, name } = getData();
  const after = data === S ? S.derived : C.computeDerived(data);
  const before = window.ASIS;
  const fin = window.AppFinance.compute(data);
  const dOps = after.ops.map((o,i) => {
    const a = before.ops[i];
    const av = a.eff==null?null:Math.round(a.eff), cv = o.eff==null?null:Math.round(o.eff);
    const dv = av!=null&&cv!=null ? cv-av : null;
    return [o.op+' · '+esc(o.name), av==null?'—':av, cv==null?'—':cv,
      dv==null?'—':'<span class="'+(dv<0?'good':dv>0?'badc':'')+'">'+(dv>0?'+':'')+dv+' с ('+(av?Math.round(dv/av*100):0)+'%)</span>',
      o.load==null?'—':Math.round(o.load)+'%'];
  });
  const improvements = data.improvements || [];
  const addedStations = data.stations.length - window.ASIS_DATA.stations.length;
  const opsDelta = after.operatorsTotal - before.operatorsTotal;
  const layoutChanged = data.stations.some(st => {
    const a = window.ASIS_DATA.stations.find(x => x.op === st.op);
    return a && (Math.abs(a.x-st.x) > 0.3 || Math.abs(a.z-st.z) > 0.3);
  });
  const solutions = [];
  improvements.forEach(r => solutions.push('Операция '+r.op+': «'+esc(r.title)+'» — −'+r.savedSec+' с, '+fmt(r.cost.equip+r.cost.install+r.cost.org)+' ₽'));
  if (addedStations > 0) solutions.push('Добавлено параллельных постов: '+addedStations);
  if (opsDelta > 0) solutions.push('Добавлено операторов: +'+opsDelta);
  if (layoutChanged) solutions.push('Изменена расстановка рабочих мест / складов (см. раздел 6)');
  if (!solutions.length) solutions.push('Изменений не применялось — сценарий идентичен AS-IS');
  const issues = before.issues.length ? before.issues : [{title:'Отклонений не обнаружено', desc:'Поток в пределах такта.'}];
  const routeRows = [
    ['Маршрут изделия, м', before.routes.product.len.toFixed(1), after.routes.product.len.toFixed(1)],
    ['Время перемещения изделия, с', Math.round(before.routes.product.time), Math.round(after.routes.product.time)],
    ['Цикл логиста, м', before.routes.log.len.toFixed(1), after.routes.log.len.toFixed(1)],
    ['Время логиста (1 чел.), с', Math.round(before.logistics ? before.logistics.baseCycle : before.routes.log.time), Math.round(after.logistics ? after.logistics.baseCycle : after.routes.log.time)],
    ['Цикл подвоза с учётом логистов, с', Math.round(before.logistics ? before.logistics.cycle : before.routes.log.time), Math.round(after.logistics ? after.logistics.cycle : after.routes.log.time)],
    ['Интервал подвоза к посту, с', Math.round(before.logistics ? before.logistics.wait : 0), Math.round(after.logistics ? after.logistics.wait : 0)],
    ['Логистов, чел.', (before.logistics ? before.logistics.count : 1), (after.logistics ? after.logistics.count : 1)],
    ['Оплата труда логистов, ₽/план', Math.round(before.econ.logistShiftCost || 0), Math.round(after.econ.logistShiftCost || 0)],
    ['Длинные участки (&gt;'+data.economics.heatRed+' м)', before.routes.product.segs.filter(x=>x.level==='bad').length+before.routes.log.segs.filter(x=>x.level==='bad').length, after.routes.product.segs.filter(x=>x.level==='bad').length+after.routes.log.segs.filter(x=>x.level==='bad').length]
  ].map(r => { const dv = +r[2]-+r[1]; return [r[0], r[1], r[2], '<span class="'+(dv<0?'good':dv>0?'badc':'')+'">'+(dv>0?'+':'')+(Math.abs(dv)<10?dv.toFixed(1):Math.round(dv))+'</span>']; });
  const outDp = before.outputShift ? (after.outputShift-before.outputShift)/before.outputShift*100 : 0;
  const routeDp = before.routes.product.len ? (after.routes.product.len-before.routes.product.len)/before.routes.product.len*100 : 0;
  const costDp = before.econ.unitCost ? (after.econ.unitCost-before.econ.unitCost)/before.econ.unitCost*100 : 0;
  const score = Math.round(outDp*0.5 - routeDp*0.2 - costDp*0.3);
  const verdictGood = fin.addOutput > 0 || fin.savingsPerUnit > 0;
  const now = new Date().toLocaleString('ru-RU');
  $('reportSheet').innerHTML =
  '<div class="rep-head"><div class="logo">SF</div><div><h2>Аналитический отчёт · до / после оптимизации</h2>'+
    '<div class="meta">Изделие: <b>'+esc(data.product)+'</b> · Базовый вариант: <b>AS-IS</b> · Сравниваемый: <b>'+esc(name)+'</b><br>Сформирован: '+now+' · SMARTFACTORY 3D · цифровой двойник участка</div></div>'+
    '<div class="stamp">DEMO · МОДЕЛЬНЫЕ ЗНАЧЕНИЯ</div></div>'+

  '<div class="rep-sec"><h3>1. Исходное состояние (AS-IS)</h3>'+
    '<div class="rep-kpis"><div><small>Рабочих мест</small><b>'+window.ASIS_DATA.stations.length+'</b></div><div><small>Операторов</small><b>'+before.operatorsTotal+'</b></div><div><small>Логистов</small><b>'+(before.logistics?before.logistics.count:1)+'</b></div><div><small>Цикл линии</small><b>'+Math.round(before.cycle)+' с</b></div><div><small>Выпуск / план</small><b>'+before.outputShift+' '+U()+'</b></div></div>'+
    '<p>Цех '+window.ASIS_DATA.hall.length+' × '+window.ASIS_DATA.hall.width+' м, такт '+window.ASIS_DATA.economics.takt+' с, план '+window.ASIS_DATA.economics.planQty+' изд. за '+window.ASIS_DATA.economics.planMinutes+' мин. Маршрут изделия '+before.routes.product.len.toFixed(1)+' м, цикл логиста '+before.routes.log.len.toFixed(1)+' м'+(before.logistics?(' (логистов: '+before.logistics.count+', интервал подвоза '+Math.round(before.logistics.wait)+' с)'):'')+'. Себестоимость обработки '+fmt(before.econ.unitCost)+' ₽/изд. (в т.ч. логистика '+fmt(before.econ.logistCost||0)+' ₽/изд.). Баланс линии '+Math.round(before.balance)+'%.</p></div>'+

  '<div class="rep-sec"><h3>2. Обнаруженные проблемы</h3>'+
    tbl(['Проблема','Описание'], issues.map(i => [esc(i.title), esc(i.desc)]))+'</div>'+

  '<div class="rep-sec"><h3>3. Предложенные решения</h3><ul style="padding-left:18px">'+solutions.map(x => '<li style="margin-bottom:5px">'+x+'</li>').join('')+'</ul></div>'+

  '<div class="rep-sec"><h3>4. Изменения времени по 10 операциям</h3>'+
    tbl(['Операция','AS-IS, с','После, с','Изменение','Загрузка'], dOps)+
    '<p>Цикл линии: <b>'+Math.round(before.cycle)+' → '+Math.round(after.cycle)+' с</b>. Выпуск за план: <b>'+before.outputShift+' → '+after.outputShift+' '+U()+'</b> Узкое место после: '+(after.bottleneck?'РМ-'+String(after.bottleneck.op).padStart(2,'0')+' ('+Math.round(after.bottleneck.eff)+' с)':'—')+'.</p></div>'+

  '<div class="rep-sec"><h3>5. Изменение логистических маршрутов</h3>'+
    tbl(['Показатель','AS-IS','После','Δ'], routeRows)+'</div>'+

  '<div class="rep-sec"><h3>6. Сравнение планировок</h3><div class="rep-maps">'+
    mapSVG(window.ASIS_DATA, before, 'AS-IS · базовая планировка')+
    mapSVG(data, after, esc(name)+' · сравниваемая планировка')+'</div>'+
    '<p style="margin-top:8px;font-size:11px;color:#5a6b7e">Синяя линия — маршрут изделия, пунктир — маршрут логиста, жёлтые блоки — склады. Красные посты — загрузка выше такта.</p></div>'+

  '<div class="rep-sec"><h3>7. Финансовые затраты</h3>'+
    tbl(['Статья','Сумма, ₽'], [
      ['Улучшения: оснастка / оборудование', fmt(fin.invest.ledgerTotal ? improvements.reduce((a,r)=>a+(r.cost.equip||0),0) : 0)],
      ['Улучшения: установка', fmt(improvements.reduce((a,r)=>a+(r.cost.install||0),0))],
      ['Улучшения: организация работ', fmt(improvements.reduce((a,r)=>a+(r.cost.org||0),0))],
      ['Новые посты: оборудование + установка (15%) + организация', fmt(fin.invest.stationTotal)],
      ['Оплата труда логистов за план (AS-IS → TO-BE)', fmt(Math.round(before.econ.logistShiftCost||0))+' → '+fmt(Math.round(after.econ.logistShiftCost||0))],
      ['<b>Итого инвестиции</b>', '<b>'+fmt(fin.invest.total)+'</b>']
    ])+'</div>'+

  '<div class="rep-sec"><h3>8. Ожидаемая экономия</h3>'+
    tbl(['Показатель','Значение'], [
      ['Экономия себестоимости на изделие', '<span class="'+(fin.savingsPerUnit>=0?'good':'badc')+'">'+(fin.savingsPerUnit>=0?'−':'+')+fmt(Math.abs(fin.savingsPerUnit))+' ₽</span> ('+fmt(before.econ.unitCost)+' → '+fmt(after.econ.unitCost)+')'],
      ['Логисты, чел.', (before.logistics?before.logistics.count:1)+' → '+(after.logistics?after.logistics.count:1)+' <span style="color:#5a6b7e">(интервал подвоза '+(before.logistics?Math.round(before.logistics.wait):0)+' → '+(after.logistics?Math.round(after.logistics.wait):0)+' с)</span>'],
      ['Логистика в себестоимости', fmt(before.econ.logistCost||0)+' → '+fmt(after.econ.logistCost||0)+' ₽/изд.'],
      ['Дополнительный выпуск', (fin.addOutput>=0?'+':'')+fin.addOutput+' '+U()+'/план'],
      ['Маржинальный эффект', fmt(fin.monthlyEffect)+' ₽/мес (22 плановых окна)'],
      ['Маржа за план', fmt(before.econ.marginShift)+' → '+fmt(after.econ.marginShift)+' ₽']
    ])+'</div>'+

  '<div class="rep-sec"><h3>9. Срок окупаемости</h3>'+
    '<p>Инвестиции <b>'+fmt(fin.invest.total)+' ₽</b> / месячный эффект <b>'+fmt(fin.monthlyEffect)+' ₽</b> = <b style="font-size:15px">'+window.AppFinance.paybackText(fin.paybackMonths)+'</b></p>'+
    '<p style="font-size:11px;color:#5a6b7e">Формула: инвестиции / (Δвыпуск × маржа + экономия себестоимости × выпуск) × 22 плановых окна. Значения модельные, требуют подтверждения фактическими данными.</p></div>'+

  '<div class="rep-sec"><h3>10. Итоговая эффективность</h3>'+
    '<div class="rep-kpis"><div><small>Выпуск</small><b>'+(outDp>=0?'+':'')+outDp.toFixed(0)+'%</b></div><div><small>Маршрут</small><b>'+(routeDp>=0?'+':'')+routeDp.toFixed(0)+'%</b></div><div><small>Себестоимость</small><b>'+(costDp>=0?'+':'')+costDp.toFixed(0)+'%</b></div><div><small>Индекс эффекта</small><b>'+score+'</b></div></div>'+
    '<div class="rep-verdict'+(verdictGood?'':' warn')+'">'+(verdictGood
      ? '✓ Сценарий «'+esc(name)+'» улучшает поток: выпуск '+(fin.addOutput>=0?'+':'')+fin.addOutput+' '+U()+'/план, окупаемость '+window.AppFinance.paybackText(fin.paybackMonths)+'. Рекомендуется пилотное внедрение с замером фактических времён.'
      : '⚠ Сценарий не даёт положительного эффекта относительно AS-IS. Требуется пересмотр: проверьте узкое место и комплектующие.')+'</div></div>'+

  '<div class="rep-foot">Отчёт сформирован прототипом цифрового двойника SMARTFACTORY VENTO-C. Все значения — расчётная модель на демонстрационных исходных данных (DEMO) и не являются телеметрией оборудования или бухгалтерским прогнозом. Перед внедрением подтвердите нормативы, планировку и экономику фактическими измерениями.</div>';
}

window.AppRep = {
  print(){ switchView('reports'); setTimeout(() => window.print(), 200); },
  csv(){
    const { data, name } = getData();
    const after = data === S ? S.derived : C.computeDerived(data);
    const fin = window.AppFinance.compute(data);
    const rows = [['Отчёт до/после · DEMO'],['Сценарий', name],[],
      ['Операция','AS-IS, с','После, с','Δ, с'],
      ...after.ops.map((o,i) => { const a = window.ASIS.ops[i];
        return [o.op+' '+o.name, a.eff==null?'—':Math.round(a.eff), o.eff==null?'—':Math.round(o.eff), (o.eff!=null&&a.eff!=null)?Math.round(o.eff-a.eff):'—']; }),[],
      ['Инвестиции, ₽', fin.invest.total],['Экономия, ₽/изд.', Math.round(fin.savingsPerUnit)],
      ['Логистов (AS-IS → TO-BE)', (fin.logistsBefore||1)+' → '+(fin.logistsAfter||1)],
      ['Оплата логистов, ₽/план', Math.round(fin.logistShiftDelta||0)],
      ['Логистика в себестоимости, ₽/изд.', Math.round(before.econ.logistCost||0)+' → '+Math.round(after.econ.logistCost||0)],
      ['Доп. выпуск, '+U()+'/план', fin.addOutput],['Эффект, ₽/мес', Math.round(fin.monthlyEffect)],
      ['Окупаемость', window.AppFinance.paybackText(fin.paybackMonths)]];
    window.AppCSV('VENTO-C_otchet_do_posle_DEMO.csv', rows);
    notify('Отчёт CSV выгружен');
  }
};

$('repPrint').addEventListener('click', window.AppRep.print);
$('repCsv').addEventListener('click', window.AppRep.csv);
$('repScenario').addEventListener('change', e => { repSel = e.target.value; build(); });

window.AppRender.report = function () {
  const sel = $('repScenario');
  const opts = '<option value="current">Текущая модель · '+esc(S.context.name)+'</option>'+
    S.scenarios.map(sc => '<option value="'+sc.id+'">'+esc(sc.name)+'</option>').join('');
  if (sel.innerHTML !== opts) { sel.innerHTML = opts; }
  if (repSel !== 'current' && !S.scenarios.find(x => x.id === repSel)) repSel = 'current';
  sel.value = repSel;
  build();
};
window.App.refresh();
})();