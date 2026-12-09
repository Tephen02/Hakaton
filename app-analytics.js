/* Этап 2 — Аналитика: управленческое объяснение узкого места, контроль очередей,
   балансировка операторов, контроль комплектующих, финансовый блок. */
(function () {
'use strict';
const S = window.AppState, C = window.AppCalc, G = window.AppGeom;
const OPS = window.AppOps || {};
const U = () => (OPS.unit ? OPS.unit(S) : 'шт.');

function bottleneckStation() {
  const bn = S.derived.bottleneck;
  return bn ? S.stations.find(st => st.op === bn.op) : null;
}
function suggest() {
  const d = S.derived, bn = d.bottleneck, out = [];
  if (!bn) return out;
  const stBn = bottleneckStation();
  if (stBn && stBn.operators < 4) {
    const p = C.predict(s => { s.stations.find(x => x.id === stBn.id).operators++; });
    out.push({ type:'add', to:stBn.id, title:'+1 оператор на РМ-'+stBn.code,
      desc:'Цикл линии '+Math.round(d.cycle)+' → '+Math.round(p.cycle)+' с · выпуск '+d.outputShift+' → '+p.outputShift+' '+U()+'/план', p });
  }
  const donor = S.stations.filter(x => x.operators > 1 && x.op !== bn.op)
    .sort((a,b) => (d.ops[a.op-1].eff||0)-(d.ops[b.op-1].eff||0))[0];
  if (donor && stBn) {
    const p = C.predict(s => { s.stations.find(x => x.id === donor.id).operators--; s.stations.find(x => x.id === stBn.id).operators++; });
    out.push({ type:'transfer', from:donor.id, to:stBn.id, title:'Перевести оператора РМ-'+donor.code+' → РМ-'+stBn.code,
      desc:'Без найма: цикл '+Math.round(d.cycle)+' → '+Math.round(p.cycle)+' с · выпуск '+p.outputShift+' '+U()+'/план', p });
  }
  if (S.stations.length < 12 && stBn) {
    const p = C.predict(s => {
      const st = s.stations.find(x => x.id === stBn.id);
      const spot = G.findSpot(s, st.w, st.d, st.x+2.4, st.z);
      if (spot) s.stations.push({ id:'rm'+st.op+'_'+Math.random().toString(36).slice(2,7), op:st.op, x:spot.x, z:spot.z, a:st.a, w:st.w, d:st.d, time:st.time, operators:st.operators, cost:st.cost });
    });
    out.push({ type:'parallel', to:stBn.id, title:'Параллельный пост операции '+bn.op,
      desc:'Инвестиции ≈ '+fmt(Math.round(stBn.cost*1.15+25000))+' ₽ · цикл '+Math.round(d.cycle)+' → '+Math.round(p.cycle)+' с · выпуск '+p.outputShift+' '+U()+'/план', p });
  }
  return out;
}

function renderBnHero() {
  const d = S.derived, bn = d.bottleneck, el = $('bnHero');
  if (!bn) { el.innerHTML = '<div class="bn-hero ok"><h3>Нет активных постов</h3><p class="sub">Добавьте рабочие места в 3D-цехе.</p></div>'; return; }
  const over = bn.eff > S.economics.takt;
  const q = d.queues.find(x => x.op === bn.op);
  const queueTxt = q && q.queue > 0
    ? 'Перед РМ-'+String(bn.op).padStart(2,'0')+' накапливается <b style="color:var(--bad)">+'+q.queue+' '+U()+' за план</b>: поступает '+q.arrival+', обрабатывается '+q.cap+'. Незавершённое производство замораживает оборотные средства и скрывает дефекты.'
    : 'Очередь перед постом не растёт при текущем темпе запуска ('+d.launch+' '+U()+'/план), но резерв мощности минимален.';
  const recs = suggest();
  const best = recs[0];
  el.innerHTML = '<div class="bn-hero'+(over?'':' ok')+'">'+
    '<div class="bn-top">'+
      '<div><span class="lbl">Пост-ограничитель</span><span class="big" style="color:'+(over?'var(--bad)':'var(--green)')+'">РМ-'+String(bn.op).padStart(2,'0')+'</span></div>'+
      '<div><span class="lbl">Время цикла</span><span class="big">'+Math.round(bn.eff)+' с</span></div>'+
      '<div><span class="lbl">Загрузка к такту '+S.economics.takt+' с</span><span class="big" style="color:'+(over?'var(--bad)':'var(--green)')+'">'+Math.round(bn.load)+'%</span></div>'+
      '<div><span class="lbl">Операция</span><b style="font-size:14px">'+esc(bn.name)+'</b><br><span class="tag calc">РАСЧЁТ</span></div>'+
    '</div>'+
    '<div class="bn-explain">'+
      '<div><h5>Почему это проблема</h5>'+queueTxt+' Выпуск всей линии ограничен '+d.outputShift+' '+U()+'/план независимо от скорости остальных постов.</div>'+
      '<div><h5>Что можно сделать</h5><div class="act">'+
        '<button class="btn sm" onclick="App.go(\'optimization\')">⚡ Каталог улучшений операции '+bn.op+'</button>'+
        (best ? '<button class="btn sm primary" onclick="AppAn.apply(\''+best.type+'\',\''+(best.from||'')+'\',\''+best.to+'\')">'+esc(best.title)+'</button>' : '')+
        '<button class="btn sm ghost" onclick="App.focusStation(\''+(bottleneckStation()?bottleneckStation().id:'')+'\')">⬢ Показать пост в 3D</button>'+
      '</div></div>'+
      '<div><h5>Какой будет результат <span class="tag hypo">ГИПОТЕЗА</span></h5>'+
        (best ? esc(best.desc)+'. После применения узкое место может сместиться — проверьте таблицу «До / После» в оптимизации.' : 'Доступных быстрых действий нет — используйте каталог улучшений.')+
      '</div>'+
    '</div></div>';
}

function renderQueues() {
  const d = S.derived;
  $('queueFlow').innerHTML = d.ops.map(o => {
    const q = d.queues.find(x => x.op === o.op);
    const st = S.stations.find(s => s.op === o.op);
    const n = q ? q.queue : 0;
    const bars = Math.min(8, Math.ceil(n/10));
    const cls = q ? (q.level === 'bad' ? 'hot' : q.level === 'warn' ? 'warm' : '') : '';
    return '<div class="qnode" onclick="'+(st?'App.focusStation(\''+st.id+'\')':'')+'">'+
      '<span class="qcount '+(q?q.level:'ok')+'">'+(n>0?'+'+n+' '+U():'0')+'</span>'+
      '<div class="qstack '+cls+'">'+'<i></i>'.repeat(bars)+'</div>'+
      '<span class="qop '+(o.status==='bad'?'bad':o.status==='warn'?'warn':'')+'">РМ-'+String(o.op).padStart(2,'0')+'</span>'+
      '<span class="qeff">'+(o.eff==null?'—':Math.round(o.eff)+' с · '+Math.round(o.load)+'%')+'</span></div>';
  }).join('');
  const top = d.queues.filter(q => q.queue > 0).sort((a,b) => b.queue-a.queue).slice(0,3);
  $('queueList').innerHTML = top.length
    ? top.map(q => '<div class="issue '+q.level+'"><h4>Очередь перед РМ-'+String(q.op).padStart(2,'0')+': +'+q.queue+' '+U()+'/план</h4><p>Пост получает '+q.arrival+' '+U()+' за план, пропускает '+q.cap+'. Разница оседает в НЗП. Решение: ускорить операцию, добавить пост или снизить темп запуска до '+q.cap+' '+U()+'/план.</p></div>').join('')
    : '<p style="color:var(--green);font-size:12.5px">✓ Накопления НЗП перед постами не обнаружено при текущем темпе запуска.</p>';
}

function renderBalance() {
  const d = S.derived, recs = suggest().filter(r => r.type !== 'parallel');
  $('balPanel').innerHTML = '<div class="bal-grid"><div>'+
    '<span class="lbl" style="font-size:10px;letter-spacing:.14em;color:var(--ink3);text-transform:uppercase">Баланс линии</span>'+
    '<div class="bal-big" style="color:'+(d.balance<50?'var(--bad)':d.balance<75?'var(--warn)':'var(--green)')+'">'+Math.round(d.balance)+'%</div>'+
    '<p style="font-size:11.5px;color:var(--ink2);margin:8px 0 14px;line-height:1.5">Σ времён / (число операций × цикл). 100% — идеальная равномерность. Всего операторов: <b>'+d.operatorsTotal+'</b>.</p>'+
    recs.map(r => '<div class="rec-card"><div class="sp"><b>'+esc(r.title)+'</b><small>'+esc(r.desc)+'</small></div><button class="btn sm primary" onclick="AppAn.apply(\''+r.type+'\',\''+(r.from||'')+'\',\''+r.to+'\')">Применить</button></div>').join('')+
    '</div><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>РМ</th><th>Операторы</th><th>Эфф. время</th><th>Загрузка</th><th>Статус</th></tr></thead><tbody>'+
    S.stations.map(st => { const o = d.ops[st.op-1];
      return '<tr><td><b>РМ-'+st.code+'</b></td><td><span class="stepper"><button onclick="App.opAdj(\''+st.id+'\',-1)">−</button><b>'+st.operators+'</b><button onclick="App.opAdj(\''+st.id+'\',1)">+</button></span></td>'+
        '<td class="num">'+Math.round(o.eff||0)+' с</td><td class="num" style="color:'+(o.load>100?'var(--bad)':o.load>80?'var(--warn)':'var(--green)')+'">'+Math.round(o.load||0)+'%</td>'+
        '<td><span class="state '+o.status+'">'+STATUS_TXT[o.status]+'</span></td></tr>'; }).join('')+
    '</tbody></table></div></div>';
}

function renderStock() {
  const d = S.derived;
  $('stockGrid').innerHTML = d.stock.map(x => {
    const col = x.status === 'bad' ? 'var(--bad)' : x.status === 'warn' ? 'var(--warn)' : 'var(--green)';
    const st = S.stations.find(s => s.op === x.op);
    const pl = (S.parts || []).filter((p, i) => (S.partOps || {})[i+1] === x.op).length;
    return '<div class="stock-card" style="--sc:'+col+'"><h4>РМ-'+String(x.op).padStart(2,'0')+' · '+esc(OPS.short(S, x.op))+'</h4>'+
      '<div class="kits">'+x.kits+' <small>комплектов</small></div>'+
      '<div class="progress"><i style="width:'+Math.min(100,x.cov)+'%;background:'+col+'"></i></div>'+
      '<p>Покрытие потребности плана: <b style="color:'+col+'">'+Math.round(x.cov)+'%</b> ('+x.need+' '+OPS.unit(S)+')'+(pl?' · '+pl+' позиций спецификации':'')+
      (x.status==='bad'?'<br><b style="color:var(--bad)">⚠ Нехватка: выпуск остановится на '+x.kits+' '+U()+'</b>':'')+'</p>'+
      '<button class="btn sm'+(x.status==='bad'?' primary':'')+'" style="width:100%" onclick="App.restock('+x.op+',60)">＋ Пополнить на 60</button></div>';
  }).join('');
}

window.AppAn = {
  apply(type, from, to) {
    if (type === 'add') {
      S.commit(s => { const st = s.stations.find(x => x.id === to); if (st && st.operators < 4) st.operators++; }, 'station');
      notify('Оператор добавлен · линия пересчитана');
    } else if (type === 'transfer') {
      S.commit(s => { const a = s.stations.find(x => x.id === from), b = s.stations.find(x => x.id === to);
        if (a && b && a.operators > 1) { a.operators--; b.operators = Math.min(4, b.operators+1); } }, 'station');
      notify('Оператор переведён · проверьте новое узкое место');
    } else if (type === 'parallel') {
      const st = S.stations.find(x => x.id === to); if (!st) return;
      if (S.stations.length >= 12) { notify('Достигнут лимит 12 рабочих мест'); return; }
      const spot = G.findSpot(S, st.w, st.d, st.x+2.4, st.z);
      if (!spot) { notify('Нет допустимого места для параллельного поста'); return; }
      S.commit(s => { s.stations.push({ id:'rm'+st.op+'_'+Math.random().toString(36).slice(2,7), op:st.op, x:spot.x, z:spot.z, a:st.a, w:st.w, d:st.d, time:st.time, operators:st.operators, cost:st.cost }); s.ui.layout = 'custom'; }, 'geometry');
      notify('Параллельный пост добавлен · инвестиции учтены в финансах');
    }
  }
};

function renderLogistics() {
  const el = $('logPanel'), d = S.derived, lg = d.logistics;
  if (!el || !lg) return;
  const K = 0.78, planMin = d.plan ? d.plan.minutes : 20, planReal = d.plan ? d.plan.real : 0;
  const nextCycle = lg.baseCycle/(1 + lg.count*K);              // эффект ещё одного логиста
  const gain = lg.cycle > 0 ? (1 - nextCycle/lg.cycle)*100 : 0;
  const addCost = lg.rate*planMin/60;                            // оплата за плановое окно
  const addUnit = planReal > 0 ? addCost/planReal : addCost;
  const col = lg.limit ? 'var(--bad)' : 'var(--green)';
  el.innerHTML =
    '<div class="planbar">' +
      '<span class="t">Логисты</span>' +
      '<span class="stepper"><button type="button" onclick="App.logistAdj(-1)">−</button><b id="logistValAn">' + lg.count + '</b><button type="button" onclick="App.logistAdj(1)">+</button></span>' +
      '<span class="tag calc">цикл подвоза ' + Math.round(lg.cycle) + ' с</span>' +
      '<span class="hint">ставка ' + fmt(lg.rate) + ' ₽/час · оплата за план ' + fmt(Math.round(lg.shiftCost)) + ' ₽</span>' +
    '</div>' +
    '<div class="fc-res">' +
      '<div><small>Цикл подвоза (1 логист)</small><b>' + Math.round(lg.baseCycle) + ' с</b></div>' +
      '<div><small>Цикл подвоза сейчас</small><b style="color:var(--cyan)">' + Math.round(lg.cycle) + ' с</b></div>' +
      '<div><small>Интервал подвоза к посту</small><b style="color:' + col + '">' + Math.round(lg.wait) + ' с</b></div>' +
      '<div><small>Логистика в себестоимости</small><b>' + fmt(lg.unitCost) + ' ₽/изд.</b></div>' +
    '</div>' +
    '<ul class="lack-list"><li>' + (lg.limit
      ? 'Подвоз ограничивает поток: интервал ' + Math.round(lg.wait) + ' с больше цикла постов ' + Math.round(d.bottleneck ? d.bottleneck.eff : 0) + ' с. Ещё один логист сократит цикл подвоза на ' + Math.round(gain) + '% (до ' + Math.round(nextCycle) + ' с) за +' + fmt(Math.round(addCost)) + ' ₽/план.'
      : 'Подвоз не ограничивает поток: ' + Math.round(lg.wait) + ' с на пост при цикле линии ' + Math.round(d.cycle) + ' с. Ещё один логист даст −' + Math.round(gain) + '% цикла подвоза, но +' + fmt(Math.round(addCost)) + ' ₽/план (+' + fmt(Math.round(addUnit)) + ' ₽/изд.).') +
    '</li></ul>';
}

window.AppRender.analyticsExtra = function () {
  renderBnHero(); renderQueues(); renderBalance(); renderStock(); renderLogistics();
  if (window.AppPlan) { const el = $('anPlan'); if (el) el.innerHTML = window.AppPlan.summary(); }
  $('finAnalytics').innerHTML = window.AppFinCards(window.AppFinance.compute(S));
};
window.App.refresh();
})();