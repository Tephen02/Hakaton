/* SMARTFACTORY 3D — интерфейс цеха: камера, drag&drop по полу (raycast), коллизии,
   спагетти-маршруты, тепловая карта, панель поста, живая связь с AppState. */
(function () {
'use strict';
const F = window.F3D, M = F.M, S = window.AppState, G = window.AppGeom;
const $ = id => document.getElementById(id);
const escT = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const OPS = window.AppOps || {};
const view = $('shop3d'), stage = $('f3dStage'), canvas = $('f3dCanvas');
if (!view || !canvas) { console.error('3D-цех: в index.html не найдены #shop3d и/или #f3dCanvas — сцена не запущена'); return; }
const STATUS_COL = { ok:'#20a477', warn:'#e6a23c', bad:'#e45468', missing:'#9d8cff' };
const STATUS_TXT = { ok:'В норме', warn:'Высокая загрузка', bad:'Перегрузка', missing:'Нет поста' };
const LAYOUT_NAME = { current:'AS-IS', line:'Линия', u:'U-ячейка', custom:'Своя' };

let R, gbS, gbD, gbO, scene, atlasCv = document.createElement('canvas');
const dyn = new F.Mesh(24000);
let labelsOn = true, shadowsOn = true, tour = false, lastT = 0, labelEls = [];
let dirty = true, drag = null, hoverId = null, preview = null;
const cam = { yaw:0.62, pitch:0.62, dist:16, t:[0.5, 0.4, 0.4] };
let goal = null, lastVP = null, lastFrame = null;
const Lv = (() => { const l = [-0.36, 0.86, 0.42], n = Math.hypot(...l); return l.map(v => v/n); })();

/* ---------- панель управления ---------- */
stage.insertAdjacentHTML('beforeend', `
<div class="f3d-labels" id="f3dLabels"></div>
<div class="f3d-toolbar" id="f3dToolbar">
  <div class="f3d-group">
    <span class="f3d-group-t">1 · Сцена</span>
    <div class="f3d-seg" id="f3dLayouts">
      <button data-l="current" title="Планировка AS-IS по ТЗ">AS-IS</button><button data-l="line" title="Линейная планировка">Линия</button><button data-l="u" title="U-образная ячейка">U-ячейка</button>
    </div>
  </div>
  <div class="f3d-group">
    <span class="f3d-group-t">2 · Редактор</span>
    <label class="f3d-toggle" title="Перетаскивание постов по полу"><input type="checkbox" id="f3dEdit" checked>✥ Перенос</label>
    <button id="f3dAdd" title="Добавить параллельный пост">＋ РМ</button>
    <button id="f3dDel" class="f3d-danger" title="Удалить выбранный пост" disabled>🗑</button>
    <label class="f3d-slider" title="Длина цеха, м">L <input type="range" id="f3dLen" min="6" max="60" step="0.1" value="18.4"><b id="f3dLenV">18.4 м</b></label>
    <label class="f3d-slider" title="Ширина цеха, м">B <input type="range" id="f3dWid" min="4" max="30" step="0.05" value="6.15"><b id="f3dWidV">6.15 м</b></label>
  </div>
  <div class="f3d-group">
    <span class="f3d-group-t">3 · Слои</span>
    <label class="f3d-toggle" title="Маршрут изделия"><input type="checkbox" id="f3dProd" checked><span style="color:#26b6ff">━</span> Изделие</label>
    <label class="f3d-toggle" title="Маршрут логиста"><input type="checkbox" id="f3dLog" checked><span style="color:#ff9f43">━</span> Логист</label>
    <label class="f3d-toggle" title="Тепловая карта маршрутов"><input type="checkbox" id="f3dHeat">🌡 Тепловая</label>
  </div>
  <div class="f3d-group">
    <span class="f3d-group-t">4 · Вид</span>
    <select id="f3dCam" class="f3d-cam" title="Пресеты камеры">
      <option value="">Камера…</option>
      <option value="overview">Общий вид</option>
      <option value="top">Сверху</option>
      <option value="bottleneck">Узкое место</option>
      <option value="operator">Оператор</option>
    </select>
    <button id="f3dTour" title="Автоматический облёт сцены">▶ Автообзор</button>
    <button id="f3dLab" class="on" title="Подписи рабочих мест">Подписи</button>
    <button id="f3dShadow" class="on" title="Тени от оборудования">Тени</button>
    <button id="f3dDecor" class="on" title="Настенные баннеры, табло и ворота">Баннеры</button>
    <button id="f3dShot" title="Сохранить PNG-снимок сцены">⬇ Снимок</button>
  </div>
</div>
<div class="f3d-hud" id="f3dHud"></div>
<aside class="f3d-panel" id="f3dPanel" hidden></aside>
<div class="f3d-hint">ЛКМ по объекту — перенос · ЛКМ по полу — вращение · ПКМ / Shift — панорама · колесо — масштаб · клик — карточка</div>
<div class="f3d-fallback" id="f3dFallback" hidden><div><b>3D-режим недоступен</b><p>Не удалось инициализировать WebGL-рендерер. Технические детали — в консоли браузера (console.error). Остальные разделы работают как обычно.</p></div></div>`);

/* ---------- инициализация рендерера ---------- */
const fbEl = $('f3dFallback');
try {
  R = F.Renderer(canvas);
} catch (err) {
  console.error('3D-цех: ошибка инициализации WebGL', err);
  if (fbEl) {
    fbEl.hidden = false; fbEl.style.display = 'grid';
    const p = fbEl.querySelector('p');
    if (p) p.textContent = 'Не удалось создать WebGL-контекст: ' + (err && err.message ? err.message : String(err));
  }
  return;
}
// Рендерер создан — заглушка должна быть гарантированно скрыта (в т.ч. если CSS не переопределил [hidden]).
if (fbEl) { fbEl.hidden = true; fbEl.style.display = 'none'; }
gbS = R.makeBuffer(); gbD = R.makeBuffer(); gbO = R.makeBuffer();

/* ---------- размер холста: скрытая вкладка даёт clientWidth/Height = 0 ---------- */
function syncCanvasSize() {
  if (!R) return false;
  const ok = R.resize();
  if (ok) lastT = performance.now()/1000;
  return ok;
}
window.addEventListener('resize', () => { if (view.classList.contains('active')) syncCanvasSize(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) syncCanvasSize(); });

/* ---------- пересборка ---------- */
function rebuild() {
  scene = F.buildStatic(S, drag ? drag.obj.id : null);
  F.drawAtlas(atlasCv, S); R.setAtlas(atlasCv);
  R.upload(gbS, scene.mesh); R.upload(gbO, scene.over);
  buildLabels(); renderHud(); renderPanel(); syncControls();
}
S.subscribe((tag) => {
  if (tag === 'select') { renderPanel(); syncControls(); }
  else dirty = true;
});

/* ---------- подписи ---------- */
function effPos(o) { return drag && drag.obj.id === o.id ? [drag.x, drag.z] : [o.x, o.z]; }
function buildLabels() {
  const box = $('f3dLabels'); box.innerHTML = '';
  const items = [...S.stations.map(st => ({ o:st, wh:false })), ...S.warehouses.map(w => ({ o:w, wh:true }))];
  labelEls = items.map(({ o, wh }, i) => {
    const e = document.createElement('div');
    e.className = 'f3d-lab' + (wh ? ' wh' : '');
    if (wh) e.innerHTML = `<i style="background:#ffb020"></i><b>${o.short || o.name}</b>`;
    else {
      const st = S.derived.ops[o.op-1].status;
      e.innerHTML = `<i style="background:${STATUS_COL[st]}"></i><b>РМ-${o.code}</b><span>${Math.round(o.time/o.operators)} с</span>`;
    }
    e.title = wh ? o.name : `РМ-${o.code} · ${OPS.short(S, o.op)} · ${o.time} с`;
    e.onclick = () => select(o.id);
    box.appendChild(e);
    // складские таблички разносим по высоте, чтобы не слипались в обзорном виде
    return { e, o, wh, lift: wh ? (i % 2 ? 0.85 : 0.25) : 0 };
  });
}
function updateLabels(vp, w, h) {
  // Вид «сверху»: подписи компактные и центрируются на столе — не наезжают друг на друга и на линии маршрутов.
  // В остальных видах таблички приподняты над оборудованием (выше рабочего стандарта на 2.52 м).
  const topView = cam.pitch > 1.15;
  const lift = topView ? 0 : (cam.dist > 16 ? 0.5 : 0.2);
  const tb = $('f3dToolbar');
  const topLimit = (tb ? tb.offsetHeight : 0) + 6;   // не рисуем подписи под панелью инструментов
  labelEls.forEach(({ e, o, wh, lift: own }) => {
    const [x, z] = effPos(o);
    const p = M.project(vp, x, (wh ? 3.0 : 2.6) + lift + (own || 0), z);
    const sx = (p[0]*0.5 + 0.5)*w, sy = (-p[1]*0.5 + 0.5)*h;
    const ok = S.ui.labels && p[3] > 0 && Math.abs(p[0]) < 1.1 && Math.abs(p[1]) < 1.1 && sy > topLimit;
    e.style.display = ok ? '' : 'none';
    if (ok) e.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,${topView ? '-50%' : '-100%'})`;
    e.classList.toggle('sel', o.id === S.ui.selected);
    e.classList.toggle('compact', topView || cam.dist > 15);
  });
}

/* ---------- HUD ---------- */
function renderHud(routes) {
  const d = S.derived, r = routes || d.routes;
  const bn = d.bottleneck;
  let html =
    `<div class="row"><span class="dot" style="background:${S.ui.heatmap ? '#22c07a' : '#26b6ff'}"></span>Изделие: <b>${r.product.len.toFixed(1)} м</b> · <b>${Math.round(r.product.time)} с</b> <span class="tag calc">РАСЧЁТ</span></div>` +
    `<div class="row"><span class="dot" style="background:${S.ui.heatmap ? '#ffb020' : '#ff9f43'}"></span>Логист: <b>${r.log.len.toFixed(1)} м</b> · <b>${Math.round(d.logistics.cycle)} с</b> · <b>${d.logistics.count}</b> чел.<span class="hud-step"><button type="button" onclick="App.logistAdj(-1)" title="Меньше логистов">−</button><button type="button" onclick="App.logistAdj(1)" title="Больше логистов">+</button></span></div>` +
    `<div class="row"><span class="dot" style="background:${bn && bn.eff > S.economics.takt ? '#e45468' : '#20a477'}"></span>Узкое место: <b>${bn ? 'РМ-' + String(bn.op).padStart(2,'0') + ' · ' + Math.round(bn.eff) + ' с' : '—'}</b> · за план (${d.plan ? d.plan.minutes + ' мин' : '—'}) <b>${d.plan ? d.plan.real : d.outputShift}</b> ${OPS.unit(S)}</div>`;
  if (S.ui.heatmap) html += `<div class="f3d-legend"><span><span class="dot" style="background:#22c07a"></span>≤ ${S.economics.heatGreen} м · оптимально</span><span><span class="dot" style="background:#ffb020"></span>≤ ${S.economics.heatRed} м · средняя</span><span><span class="dot" style="background:#ff4d6a"></span>&gt; ${S.economics.heatRed} м · потери</span></div>`;
  if (drag) html += `<div class="drag ${drag.valid ? 'ok' : 'bad'}">${drag.valid ? '✓' : '✕'} ${drag.obj.code ? 'РМ-' + drag.obj.code : drag.obj.name} · X ${drag.x.toFixed(1)} / Z ${drag.z.toFixed(1)}${drag.valid ? '' : ' · ' + drag.reason}</div>`;
  $('f3dHud').innerHTML = html;
}

/* ---------- панель объекта ---------- */
function select(id) { S.commit(s => { s.ui.selected = s.ui.selected === id ? null : id; }, 'select'); }
function renderPanel() {
  const p = $('f3dPanel'), sel = S.ui.selected;
  if (!sel) { p.hidden = true; return; }
  const st = S.stations.find(x => x.id === sel);
  const wh = S.warehouses.find(x => x.id === sel);
  if (!st && !wh) { p.hidden = true; return; }
  p.hidden = false;
  if (st) {
    const info = S.derived.ops[st.op-1], status = info.status;
    const t = st.time/st.operators, dv = Math.round((info.eff || 0) - S.economics.takt);
    const def = OPS.def(S, st.op);
    const pl = (S.parts || []).filter((x, i) => (S.partOps || {})[i+1] === st.op);
    const u = OPS.unit(S);
    p.innerHTML = `<button class="x" onclick="F3D.select(null)">×</button>
      <div class="eb">РМ-${st.code} · Операция ${st.op} · ${st.operators} оп. · ${u}</div>
      <div class="fld"><label>Название операции</label>
        <input class="inl" value="${escT(def[1])}" onchange="App.setOpName(${st.op},this.value)"></div>
      <div class="fld"><label>Название рабочего места</label>
        <input class="inl" value="${escT(st.title || '')}" placeholder="РМ-${st.code}" onchange="App.setStationTitle('${st.id}',this.value)"></div>
      <span class="state ${status}">${STATUS_TXT[status]}</span> <span class="tag fact">ФАКТ</span>
      <div class="fld" style="margin-top:10px"><label>Описание операции</label>
        <textarea class="inl" rows="2" onchange="App.setOpDesc(${st.op},this.value)">${escT(def[3] || '')}</textarea></div>
      <div class="m3">
        <div><small>Эфф. время</small><b>${Math.round(t)} с</b></div>
        <div><small>Такт</small><b>${S.economics.takt} с</b></div>
        <div><small>Откл.</small><b style="color:${STATUS_COL[status]}">${dv > 0 ? '+' : ''}${dv} с</b></div>
      </div>
      <div class="pb"><i style="width:${Math.min(100, t/200*100)}%;background:${STATUS_COL[status]}"></i></div>
      <div class="fld"><label>Норматив операции, с · <b>${st.time}</b></label>
        <input type="range" min="10" max="300" step="1" value="${st.time}" oninput="F3D.setTime('${st.id}',this.value)"></div>
      <div class="fld"><label>Операторы</label>
        <span class="stepper"><button onclick="App.opAdj('${st.id}',-1)">−</button><b>${st.operators}</b><button onclick="App.opAdj('${st.id}',1)">+</button></span></div>
      <div class="two">
        <div class="fld"><label>X, м</label><input type="number" step="0.1" value="${st.x.toFixed(1)}" onchange="F3D.setPos('${st.id}',this.value,null,this)"></div>
        <div class="fld"><label>Z, м</label><input type="number" step="0.1" value="${st.z.toFixed(1)}" onchange="F3D.setPos('${st.id}',null,this.value,this)"></div>
      </div>
      <div class="fld"><label>Стоимость оборудования, ₽</label><input type="number" step="5000" value="${st.cost}" onchange="App.setCost('${st.id}',this.value)"></div>
      <div class="btnrow">
        <button class="btn sm" onclick="F3D.rotate('${st.id}')">⟳ Повернуть</button>
        <button class="btn sm" onclick="F3D.duplicate('${st.id}')">⧉ Параллельный пост</button>
      </div>
      <div class="btnrow">
        <button class="btn sm primary" style="flex:1" onclick="F3D.focus('${st.id}')">Приблизить</button>
        <button class="btn sm danger" onclick="F3D.remove('${st.id}')">🗑 Удалить</button>
      </div>
      ${pl.length ? `<small class="lbl">Детали операции (${pl.length})</small>
      <div class="chips">${pl.slice(0,8).map(x => `<span>${x}</span>`).join('')}${pl.length > 8 ? `<span>+${pl.length-8}</span>` : ''}</div>` : ''}`;
  } else {
    p.innerHTML = `<button class="x" onclick="F3D.select(null)">×</button>
      <div class="eb">Склад · логистика</div><h3>${wh.name}</h3>
      <span class="tag fact">ФАКТ</span>
      <p>Габарит ${wh.w.toFixed(1)} × ${wh.d.toFixed(1)} м. Перетаскивайте склад по полу — цикл логиста пересчитается автоматически.</p>
      <div class="two">
        <div class="fld"><label>X, м</label><input type="number" step="0.1" value="${wh.x.toFixed(1)}" onchange="F3D.setPos('${wh.id}',this.value,null,this)"></div>
        <div class="fld"><label>Z, м</label><input type="number" step="0.1" value="${wh.z.toFixed(1)}" onchange="F3D.setPos('${wh.id}',null,this.value,this)"></div>
      </div>
      <div class="fld"><label>Стоимость, ₽</label><input type="number" step="5000" value="${wh.cost}" onchange="F3D.setWhCost('${wh.id}',this.value)"></div>
      <button class="btn sm primary" style="width:100%" onclick="F3D.focus('${wh.id}')">Приблизить</button>`;
  }
}
function syncControls() {
  document.querySelectorAll('#f3dLayouts button').forEach(b => b.classList.toggle('on', b.dataset.l === S.ui.layout));
  $('f3dEdit').checked = S.ui.edit;
  $('f3dProd').checked = S.ui.showProduct;
  $('f3dLog').checked = S.ui.showLog;
  $('f3dHeat').checked = S.ui.heatmap;
  $('f3dLab').classList.toggle('on', S.ui.labels);
  $('f3dShadow').classList.toggle('on', S.ui.shadows);
  const dec = $('f3dDecor');
  if (dec) dec.classList.toggle('on', S.ui.decor !== false);
  $('f3dLen').value = S.hall.length; $('f3dLenV').textContent = S.hall.length + ' м';
  $('f3dWid').value = S.hall.width; $('f3dWidV').textContent = S.hall.width + ' м';
  $('f3dDel').disabled = !S.stations.find(x => x.id === S.ui.selected);
  $('f3dAdd').disabled = S.stations.length >= 12;
}

/* ---------- мутации объектов ---------- */
function findObj(id) { return S.stations.find(x => x.id === id) || S.warehouses.find(x => x.id === id); }
function addStation(op) {
  if (S.stations.length >= 12) { notify('Достигнут лимит 12 рабочих мест'); return; }
  const d = S.derived;
  const targetOp = op || (d.bottleneck ? d.bottleneck.op : 1);
  const near = S.stations.find(x => x.op === targetOp);
  const spot = G.findSpot(S, G.stW, G.stD, near ? near.x + 2.2 : 0, near ? near.z : 0);
  if (!spot) { notify('Нет допустимого места для нового РМ'); return; }
  const id = 'rm' + targetOp + '_' + Math.random().toString(36).slice(2,7);
  S.commit(s => {
    s.stations.push({ id, op:targetOp, x:spot.x, z:spot.z, a:near ? near.a : 0, w:G.stW, d:G.stD,
      time:OPS.def(S, targetOp)[2], operators:1, cost:near ? near.cost : 100000 });
    s.ui.selected = id; s.ui.layout = 'custom';
  }, 'geometry');
  notify('Добавлено РМ операции ' + targetOp + ' · расчёт обновлён');
}
function removeStation(id) {
  const st = S.stations.find(x => x.id === id); if (!st) return;
  const last = S.stations.filter(x => x.op === st.op).length === 1;
  const backup = JSON.parse(JSON.stringify(st));
  S.commit(s => { s.stations = s.stations.filter(x => x.id !== id); s.ui.selected = null; s.ui.layout = 'custom'; }, 'geometry');
  notify('РМ-' + st.code + ' удалён' + (last ? ' · операция ' + st.op + ' осталась без поста!' : ''), 'Вернуть', () => {
    S.commit(s => { s.stations.push(backup); s.ui.selected = backup.id; }, 'geometry');
  });
}

/* ---------- камера ---------- */
function eye() {
  const c = Math.cos(cam.pitch);
  return [cam.t[0] + cam.dist*c*Math.sin(cam.yaw), cam.t[1] + cam.dist*Math.sin(cam.pitch), cam.t[2] + cam.dist*c*Math.cos(cam.yaw)];
}
function fly(g) {
  goal = Object.assign({ yaw:cam.yaw, pitch:cam.pitch, dist:cam.dist, t:cam.t.slice() }, g);
  tour = false; $('f3dTour').classList.remove('on'); $('f3dTour').textContent = '▶ Автообзор';
}
function worstStation() {
  let b = null, bt = -1;
  S.stations.forEach(st => { const t = S.derived.ops[st.op-1].eff || 0; if (t > bt) { bt = t; b = st; } });
  return b;
}
const presets = {
  overview: () => fly({ yaw:0.62, pitch:0.62, dist:Math.max(13, S.hall.length*0.82), t:[0.5, 0.4, 0.4] }),
  top: () => fly({ yaw:0, pitch:1.5, dist:Math.max(22, S.hall.length*0.75), t:[0, 0, 0] }),
  bottleneck: () => { const w = worstStation(); if (w) { S.commit(s => { s.ui.selected = w.id; }, 'select'); F.focus(w.id); } },
  operator: () => { const w = S.stations.find(x => x.op === 5) || S.stations[0]; if (w) fly({ yaw:w.a, pitch:0.12, dist:5.2, t:[w.x + Math.sin(w.a)*1.4, 1.35, w.z + Math.cos(w.a)*1.4 - 0.2] }); }
};

/* ---------- raycasting по полу ---------- */
function unp(inv, nx, ny, nz) {
  const x = inv[0]*nx + inv[4]*ny + inv[8]*nz + inv[12];
  const y = inv[1]*nx + inv[5]*ny + inv[9]*nz + inv[13];
  const z = inv[2]*nx + inv[6]*ny + inv[10]*nz + inv[14];
  const w = inv[3]*nx + inv[7]*ny + inv[11]*nz + inv[15];
  return [x/w, y/w, z/w];
}
function floorHit(cx, cy) {
  if (!lastVP) return null;
  const r = canvas.getBoundingClientRect();
  const nx = (cx - r.left)/r.width*2 - 1, ny = 1 - (cy - r.top)/r.height*2;
  const inv = M.invert(lastVP); if (!inv) return null;
  const a = unp(inv, nx, ny, -1), b = unp(inv, nx, ny, 1);
  const dy = b[1] - a[1]; if (Math.abs(dy) < 1e-6) return null;
  const t = -a[1]/dy; if (t < 0 || t > 1) return null;
  return [a[0] + (b[0] - a[0])*t, a[2] + (b[2] - a[2])*t];
}
function hitObject(fp) {
  if (!fp) return null;
  const all = [...S.stations, ...S.warehouses];
  for (const o of all) {
    const f = G.footprint(o, o.x, o.z, o.a);
    if (Math.abs(fp[0] - f.x) < f.w/2 + 0.3 && Math.abs(fp[1] - f.z) < f.d/2 + 0.3) return o;
  }
  return null;
}
function previewRoutes() {
  const clone = JSON.parse(JSON.stringify({ hall:S.hall, stations:S.stations, warehouses:S.warehouses, economics:S.economics }));
  const o = [...clone.stations, ...clone.warehouses].find(x => x.id === drag.obj.id);
  if (o) { o.x = drag.x; o.z = drag.z; }
  return window.AppCalc.computeRoutes(clone);
}

/* ---------- ввод ---------- */
const ptrs = new Map(); let moved = 0, downAt = null;
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  // setPointerCapture может бросить (например, для указателя, который уже отпущен) —
  // без try/catch весь обработчик падал и вращение/перетаскивание не начинали работать.
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { console.warn('3D-цех: pointer capture недоступен', err); }
  ptrs.set(e.pointerId, { x:e.clientX, y:e.clientY, b:e.button, sh:e.shiftKey });
  moved = 0; downAt = { x:e.clientX, y:e.clientY };
  if (drag && ptrs.size > 1) { endDrag(false); return; }
  if (e.button === 0 && !e.shiftKey && S.ui.edit && ptrs.size === 1) {
    const fp = floorHit(e.clientX, e.clientY);
    const obj = hitObject(fp);
    if (obj) {
      drag = { obj, offX:obj.x - fp[0], offZ:obj.z - fp[1], x:obj.x, z:obj.z, valid:true, reason:'' };
      goal = null; dirty = true;
      canvas.style.cursor = 'grabbing';
      return;
    }
  }
  goal = null;
});
canvas.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) {
    if (S.ui.edit && !drag) {
      const obj = hitObject(floorHit(e.clientX, e.clientY));
      hoverId = obj ? obj.id : null;
      canvas.style.cursor = obj ? 'grab' : 'default';
    }
    return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  moved += Math.abs(dx) + Math.abs(dy);
  if (drag) {
    const fp = floorHit(e.clientX, e.clientY);
    if (fp) {
      drag.x = +(fp[0] + drag.offX).toFixed(2);
      drag.z = +(fp[1] + drag.offZ).toFixed(2);
      const v = G.validate(S, drag.obj, drag.x, drag.z, drag.obj.a);
      drag.valid = v.ok; drag.reason = v.reason || '';
      preview = previewRoutes();
      renderHud(preview);
    }
  } else if (ptrs.size === 2) {
    const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1];
    const d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y);
    cam.dist = Math.min(80, Math.max(2.2, cam.dist*d0/(d1 || 1)));
    pan(dx/2, dy/2);
  } else if (p.b === 2 || p.sh || p.b === 1) pan(dx, dy);
  else {
    cam.yaw -= dx*0.0055;
    cam.pitch = Math.min(1.52, Math.max(0.06, cam.pitch + dy*0.0055));
  }
  p.x = e.clientX; p.y = e.clientY;
});
function endDrag(commitPos) {
  if (!drag) return;
  const d = drag; drag = null; preview = null;
  canvas.style.cursor = 'default';
  if (commitPos && d.valid && (Math.abs(d.x - d.obj.x) > 0.01 || Math.abs(d.z - d.obj.z) > 0.01)) {
    S.commit(s => {
      const o = [...s.stations, ...s.warehouses].find(x => x.id === d.obj.id);
      if (o) { o.x = d.x; o.z = d.z; }
      s.ui.selected = d.obj.id;
      if (s.stations.find(x => x.id === d.obj.id)) s.ui.layout = 'custom';
    }, 'geometry');
  } else {
    if (commitPos && !d.valid) notify('Позиция отклонена: ' + d.reason);
    dirty = true;
  }
}
const up = e => {
  if (drag) { endDrag(true); ptrs.delete(e.pointerId); return; }
  if (ptrs.size === 1 && moved < 6 && downAt) {
    const r = canvas.getBoundingClientRect();
    pick(e.clientX - r.left, e.clientY - r.top);
  }
  ptrs.delete(e.pointerId);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', e => { if (drag) endDrag(false); ptrs.delete(e.pointerId); });
canvas.addEventListener('wheel', e => {
  e.preventDefault(); goal = null;
  cam.dist = Math.min(80, Math.max(2.2, cam.dist*Math.exp(e.deltaY*0.0012)));
}, { passive:false });
function pan(dx, dy) {
  const k = cam.dist*0.0014, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
  cam.t[0] += -dx*cy*k + dy*-sy*k; cam.t[2] += dx*sy*k + dy*-cy*k;
  cam.t[0] = Math.max(-S.hall.length/2 - 2, Math.min(S.hall.length/2 + 2, cam.t[0]));
  cam.t[2] = Math.max(-S.hall.width/2 - 3, Math.min(S.hall.width/2 + 3, cam.t[2]));
}
function pick(px, py) {
  if (!lastVP) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  let best = null, bd = 1e9;
  [...S.stations, ...S.warehouses].forEach(o => {
    const p = M.project(lastVP, o.x, 1.1, o.z); if (p[3] <= 0) return;
    const sx = (p[0]*0.5 + 0.5)*w, sy = (-p[1]*0.5 + 0.5)*h;
    const d = Math.hypot(sx - px, sy - py);
    const rad = Math.max(28, 120/p[3]*9);
    if (d < rad && d < bd) { bd = d; best = o; }
  });
  if (best) select(best.id);
}

/* ---------- кнопки ---------- */
const camSel = $('f3dCam');
if (camSel) camSel.onchange = () => {
  const fn = presets[camSel.value];
  if (fn) fn();
  camSel.value = '';                    // возвращаем плейсхолдер, чтобы любой пресет срабатывал повторно
};
document.querySelectorAll('#f3dLayouts button').forEach(b => b.onclick = () => {
  S.commit(s => { window.AppCalc; s.ui.layout = b.dataset.l; applyPresetPublic(s, b.dataset.l); }, 'geometry');
  notify('Планировка: ' + LAYOUT_NAME[b.dataset.l] + ' · маршруты пересчитаны');
});
function applyPresetPublic(s, layout) {
  const H = { x:s.hall.length/2, z:s.hall.width/2 };
  // Ряды и шаг подстраиваются под габариты цеха и размер стола из ТЗ
  const stW = G.stW || 1.2, stD = G.stD || 1.6;
  const gap = Math.max(stW + 0.7, Math.min(stW + 1.0, (s.hall.length - 4)/5));
  const gapU = Math.max(stW + 0.7, Math.min(stW + 0.9, (s.hall.length - 4)/5));
  const rowZ = Math.max(1.25, Math.min(2.9, H.z - stD/2 - 0.25));
  const seen = {};
  const POS = { left:[9,2,4,3,6], right:[10,7,5,1,8] };
  s.stations.forEach(st => {
    const k = seen[st.op] || 0; seen[st.op] = k + 1;
    let x, z, a;
    if (layout === 'line') { x = (st.op - 5.5)*gap; z = k ? Math.min(3.0 + (k-1)*2.3, H.z - 2.6) : -0.9; a = k ? Math.PI : 0; }
    else if (layout === 'u') {
      if (k) { x = Math.min(3*gapU + (k-1)*2.3, H.x - 2.6); z = 0; a = -Math.PI/2; }
      else if (st.op <= 5) { x = (st.op - 3)*gapU; z = -1.7; a = 0; }
      else { x = (7 - st.op)*gapU; z = 1.7; a = Math.PI; }
    } else {
      const li = POS.left.indexOf(st.op), ri = POS.right.indexOf(st.op);
      if (k) { x = Math.min(3*gap + (k-1)*gap, H.x - 2.6); z = rowZ; a = Math.PI; }
      else if (li >= 0) { x = (li - 2)*gap; z = -rowZ; a = 0; }
      else { x = (ri - 2)*gap; z = rowZ; a = Math.PI; }
    }
    st.x = +x.toFixed(2); st.z = +z.toFixed(2); st.a = a;
  });
  s.stations.forEach(st => {
    if (!G.validate(s, st, st.x, st.z, st.a).ok) {
      const p = G.findSpot(s, st.w, st.d, st.x, st.z);
      if (p) { st.x = p.x; st.z = p.z; }
    }
  });
}
$('f3dEdit').onchange = e => S.commit(s => { s.ui.edit = e.target.checked; }, 'ui');
$('f3dProd').onchange = e => S.commit(s => { s.ui.showProduct = e.target.checked; }, 'routes');
$('f3dLog').onchange = e => S.commit(s => { s.ui.showLog = e.target.checked; }, 'routes');
$('f3dHeat').onchange = e => S.commit(s => { s.ui.heatmap = e.target.checked; }, 'routes');
$('f3dAdd').onclick = () => addStation();
$('f3dDel').onclick = () => { if (S.ui.selected) removeStation(S.ui.selected); };
$('f3dLen').oninput = e => S.commit(s => { s.hall.length = +e.target.value; }, 'geometry');
$('f3dWid').oninput = e => S.commit(s => { s.hall.width = +e.target.value; }, 'geometry');
$('f3dTour').onclick = () => {
  tour = !tour; goal = null;
  $('f3dTour').classList.toggle('on', tour);
  $('f3dTour').textContent = tour ? '❚❚ Автообзор' : '▶ Автообзор';
  if (tour) { cam.pitch = 0.5; cam.dist = Math.max(15, S.hall.length*0.85); cam.t = [0, 0.6, 0]; }
};
$('f3dLab').onclick = () => S.commit(s => { s.ui.labels = !s.ui.labels; }, 'ui');
$('f3dShadow').onclick = () => S.commit(s => { s.ui.shadows = !s.ui.shadows; }, 'ui');
$('f3dDecor').onclick = () => S.commit(s => { s.ui.decor = s.ui.decor === false; }, 'ui');
$('f3dShot').onclick = () => {
  if (!lastFrame) return;
  R.draw(lastFrame);
  canvas.toBlob(b => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'SMARTFACTORY_' + S.product + '_3D_' + S.ui.layout + '.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    notify('Снимок сохранён');
  });
};

/* ---------- публичный API ---------- */
window.F3D = Object.assign(F, {
  focus(id) {
    const o = findObj(id); if (!o) return;
    fly({ yaw:(o.a || 0) + 0.55, pitch:0.3, dist:o.code ? 3.4 : 6, t:[o.x, 1.0, o.z] });
  },
  select(id) { S.commit(s => { s.ui.selected = id; }, 'select'); },
  show() { switchView('shop3d'); },
  setTime(id, v) { S.commit(s => { const st = s.stations.find(x => x.id === id); if (st) st.time = Math.max(10, +v || 10); }, 'station'); },
  setPos(id, x, z, input) {
    const o = findObj(id); if (!o) return;
    const nx = x == null ? o.x : +x, nz = z == null ? o.z : +z;
    const v = G.validate(S, o, nx, nz, o.a);
    if (!v.ok) { notify('Позиция отклонена: ' + v.reason); if (input) input.value = (x == null ? o.z : o.x).toFixed(1); return; }
    S.commit(s => { const t = [...s.stations, ...s.warehouses].find(q => q.id === id); t.x = +nx.toFixed(2); t.z = +nz.toFixed(2); s.ui.layout = 'custom'; }, 'geometry');
  },
  setWhCost(id, v) { S.commit(s => { const w = s.warehouses.find(x => x.id === id); if (w) w.cost = Math.max(0, +v || 0); }, 'station'); },
  rotate(id) {
    const o = findObj(id); if (!o) return;
    const na = ((o.a || 0) + Math.PI/2) % (Math.PI*2);
    const v = G.validate(S, o, o.x, o.z, na);
    if (!v.ok) { notify('Поворот невозможен: ' + v.reason); return; }
    S.commit(s => { const t = [...s.stations, ...s.warehouses].find(q => q.id === id); t.a = na; }, 'geometry');
  },
  duplicate(id) {
    const st = S.stations.find(x => x.id === id); if (!st) return;
    addStation(st.op);
  },
  remove:removeStation,
  add:addStation
});

/* ---------- цикл отрисовки ---------- */
function ring(m, x, z, r, col, pulse) {
  const pts = [];
  for (let i = 0; i <= 28; i++) { const a = i/28*Math.PI*2; pts.push([x + Math.cos(a)*r, z + Math.sin(a)*r]); }
  m.strip(pts, 0.1, 0.016, F.C(col).map(v => v*pulse), F.MAT.EMIT);
}
function footprintFrame(m, o, x, z, col) {
  const f = G.footprint(o, x, z, o.a);
  const x0 = f.x - f.w/2, x1 = f.x + f.w/2, z0 = f.z - f.d/2, z1 = f.z + f.d/2;
  m.strip([[x0,z0],[x1,z0],[x1,z1],[x0,z1],[x0,z0]], 0.12, 0.02, col, F.MAT.EMIT);
}
let frameErrors = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (!view.classList.contains('active') || !S.derived) return;
  try { drawFrame(now); }
  catch (err) { if (frameErrors++ < 5) console.error('3D-цех: ошибка при отрисовке кадра', err); }
}
function drawFrame(now) {
  const t = now/1000, dt = Math.min(0.1, t - lastT); lastT = t;
  if (dirty && !drag) { rebuild(); dirty = false; }
  if (drag && dirty) { rebuild(); dirty = false; }
  if (!scene) return;
  if (goal) {
    const k = 1 - Math.pow(0.0015, dt);
    let dy = goal.yaw - cam.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    cam.yaw += dy*k; cam.pitch += (goal.pitch - cam.pitch)*k; cam.dist += (goal.dist - cam.dist)*k;
    for (let i = 0; i < 3; i++) cam.t[i] += (goal.t[i] - cam.t[i])*k;
    if (Math.abs(dy) + Math.abs(goal.dist - cam.dist) < 0.01) goal = null;
  }
  if (tour) cam.yaw += dt*0.09;
  const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
  const e = eye();
  const proj = M.persp(0.82, w/h, 0.25, 190), vw = M.look(e, cam.t, [0, 1, 0]), vp = M.mul(proj, vw);
  const le = Lv.map(v => v*70);
  const lvp = M.mul(M.ortho(-32, 32, -32, 32, 10, 160), M.look(le, [0, 0, 0], [0, 1, 0]));
  dyn.reset();
  S.stations.forEach(st => {
    const pos = effPos(st);
    const drawSt = pos[0] === st.x && pos[1] === st.z ? st : Object.assign({}, st, { x:pos[0], z:pos[1] });
    const nOp = Math.min(2, st.operators);
    for (let k = 0; k < nOp; k++) F.drawOperator(dyn, drawSt, t, S, k);
    F.drawAndon(dyn, drawSt, t, S);
  });
  const routes = drag && preview ? preview : S.derived.routes;
  F.drawCart(dyn, routes.product, t);
  const pulse = 0.55 + 0.45*Math.sin(t*4);
  const worst = worstStation();
  if (worst && (S.derived.ops[worst.op-1].eff || 0) > S.economics.takt) {
    const [wx, wz] = effPos(worst);
    ring(dyn, wx + Math.sin(worst.a)*0.42, wz + Math.cos(worst.a)*0.42, 0.72, '#e45468', pulse);
  }
  if (S.ui.selected) {
    const o = findObj(S.ui.selected);
    if (o) { const [ox, oz] = effPos(o); ring(dyn, ox + Math.sin(o.a || 0)*0.42, oz + Math.cos(o.a || 0)*0.42, o.code ? 0.74 : Math.max(o.w, o.d)*0.55, '#3ec1ff', 0.7 + 0.3*pulse); }
  }
  if (hoverId && !drag && S.ui.edit) {
    const o = findObj(hoverId);
    if (o) footprintFrame(dyn, o, o.x, o.z, '#3ec1ff');
  }
  if (drag) {
    F.drawRoutes(dyn, S, preview);
    const ghost = Object.assign({}, drag.obj, { x:drag.x, z:drag.z });
    if (drag.obj.code) F.benchFor(dyn, ghost, S); else F.warehouseFor(dyn, ghost, S);
    footprintFrame(dyn, drag.obj, drag.x, drag.z, drag.valid ? '#22c07a' : '#ff4d6a');
    if (!drag.valid) {
      const f = G.footprint(drag.obj, drag.x, drag.z, drag.obj.a);
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([sx, sz]) =>
        dyn.cylAB(f.x + sx*f.w/2, 0.02, f.z + sz*f.d/2, f.x + sx*f.w/2, 1.1, f.z + sz*f.d/2, 0.03, '#ff4d6a', F.MAT.EMIT, 6));
    }
  }
  R.upload(gbD, dyn, true);
  lastVP = vp;
  lastFrame = { vp, lvp, cam:new Float32Array(e), L:new Float32Array(Lv), time:t,
    stat:gbS, dyn:gbD, over:cam.pitch < 0.36 ? gbO : null,
    bg:[0.05, 0.09, 0.14], exposure:1.0, shadows:S.ui.shadows };
  R.draw(lastFrame);
  updateLabels(vp, w, h);
}
rebuild(); dirty = false;
requestAnimationFrame(frame);
})();