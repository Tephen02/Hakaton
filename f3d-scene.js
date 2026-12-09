/* SMARTFACTORY 3D — сцена цеха из AppState: столы, склады, спагетти-маршруты, тепловая карта. */
(function () {
'use strict';
const F = window.F3D, MAT = F.MAT, Mesh = F.Mesh;
const STATUS_COL = { ok:'#20a477', warn:'#e6a23c', bad:'#e45468', missing:'#9d8cff' };
const HEAT_COL = { ok:'#22c07a', warn:'#ffb020', bad:'#ff4d6a' };
const PROD_COL = '#26b6ff', LOG_COL = '#ff9f43';

const opInfo = (s, op) => s.derived.ops[op-1];
const stStatus = (s, st) => opInfo(s, st.op).status;
const stEff = (s, st) => opInfo(s, st.op).eff;

/* Название текущего производства/сценария — для баннера, инфоцентра и напольных надписей */
function prodName(s) {
  const pn = s.productName && String(s.productName).trim();
  const ctx = s.context && s.context.name ? String(s.context.name) : '';
  return pn || ctx || s.product || 'Производство';
}
function bannerText(s) {
  const name = prodName(s);
  const ctx = s.context && s.context.name ? String(s.context.name) : '';
  return ctx && ctx !== name ? name + ' · ' + ctx : name;
}
F.prodName = prodName;
F.bannerText = bannerText;
/* Названия/описания операций — из состояния (универсальный конструктор), с откатом на демо */
function opNameS(s, op) { return (s && s.opDefs && s.opDefs[op-1] && s.opDefs[op-1][1]) || (ops[op-1] && ops[op-1][1]) || ('Операция ' + op); }
function opShortS(s, op) { return (s && s.opNames && s.opNames[op]) || opNameS(s, op); }
function opDescS(s, op) { return (s && s.opDefs && s.opDefs[op-1] && s.opDefs[op-1][3]) || (ops[op-1] && ops[op-1][3]) || ''; }
/* Подгонка размера шрифта под ширину блока атласа */
function fitFont(g, text, maxW, base, weight, min) {
  let fs = base;
  g.font = `${weight} ${fs}px Segoe UI, Arial, sans-serif`;
  while (fs > (min || 12) && g.measureText(text).width > maxW) {
    fs -= 2;
    g.font = `${weight} ${fs}px Segoe UI, Arial, sans-serif`;
  }
  return fs;
}

/* ---------- атлас текстур ---------- */
const AT = 2048;
const rect = (x, y, w, h) => [x/AT, y/AT, (x+w)/AT, (y+h)/AT];
const R_PLATE = i => rect((i%8)*256, Math.floor(i/8)*128, 256, 128);
const R_SCREEN = i => rect((i%8)*256, 768 + Math.floor(i/8)*128, 256, 128);
const R_BOARD = rect(0, 256, 1024, 512), R_BANNER = rect(1024, 256, 1024, 256);
const R_FLOOR = i => rect(1024 + (i%2)*512, 512 + Math.floor(i/2)*128, 512, 128);
const R_SIGN = i => rect(i*256, 1024, 256, 256);
F.R_PLATE = R_PLATE; F.R_SCREEN = R_SCREEN; F.R_BOARD = R_BOARD; F.R_FLOOR = R_FLOOR; F.R_SIGN = R_SIGN;

function wrap(ctx, text, x, y, w, lh) {
  const words = text.split(' '); let line = '';
  for (const wd of words) {
    const t = line + wd + ' ';
    if (ctx.measureText(t).width > w && line) { ctx.fillText(line, x, y); line = wd + ' '; y += lh; }
    else line = t;
  }
  ctx.fillText(line, x, y); return y;
}
F.drawAtlas = function (cv, s) {
  cv.width = AT; cv.height = AT;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, AT, AT);
  const FONT = 'Segoe UI, Arial, sans-serif';
  const takt = s.economics.takt;
  s.stations.forEach((st, i) => {
    const info = opInfo(s, st.op), status = info.status;
    const t = st.time/st.operators;
    const x = (i%8)*256, y = Math.floor(i/8)*128;
    g.fillStyle = '#0f2a43'; g.fillRect(x, y, 256, 128);
    g.fillStyle = STATUS_COL[status]; g.fillRect(x, y, 14, 128);
    g.fillStyle = '#fff'; g.font = `800 46px ${FONT}`; g.textBaseline = 'alphabetic';
    g.fillText('РМ ' + st.code, x + 30, y + 56);
    g.font = `600 16px ${FONT}`; g.fillStyle = '#9fc4e0';
    g.fillText(opShortS(s, st.op), x + 30, y + 82);
    g.fillStyle = STATUS_COL[status]; g.font = `800 26px ${FONT}`; g.fillText(Math.round(t) + ' с', x + 30, y + 114);
    g.fillStyle = '#e8f1f8'; g.font = `600 15px ${FONT}`;
    g.fillText('такт ' + takt + ' с · ' + st.operators + ' оп.', x + 110, y + 112);
    const sx = (i%8)*256, sy = 768 + Math.floor(i/8)*128;
    g.fillStyle = '#0b1622'; g.fillRect(sx, sy, 256, 128);
    g.fillStyle = '#1479bd'; g.fillRect(sx, sy, 256, 24);
    g.fillStyle = '#fff'; g.font = `700 15px ${FONT}`;
    g.fillText('РАБОЧИЙ СТАНДАРТ · ОП. ' + st.op, sx + 8, sy + 17);
    g.fillStyle = '#cfe3f3'; g.font = `600 13px ${FONT}`;
    wrap(g, opDescS(s, st.op), sx + 8, sy + 44, 240, 15);
    g.fillStyle = '#26384c'; g.fillRect(sx + 8, sy + 92, 240, 10);
    g.fillStyle = STATUS_COL[status]; g.fillRect(sx + 8, sy + 92, Math.min(240, 240*t/200), 10);
    g.fillStyle = '#fff'; g.font = `700 14px ${FONT}`;
    g.fillText(Math.round(t) + ' / ' + takt + ' с', sx + 8, sy + 120);
  });
  s.warehouses.forEach((w, k) => {
    const i = s.stations.length + k;
    const x = (i%8)*256, y = Math.floor(i/8)*128;
    g.fillStyle = '#2a2210'; g.fillRect(x, y, 256, 128);
    g.fillStyle = '#ffb020'; g.fillRect(x, y, 14, 128);
    g.fillStyle = '#ffb020'; g.font = `800 22px ${FONT}`; g.fillText('СКЛАД', x + 30, y + 36);
    g.fillStyle = '#fff'; g.font = `700 19px ${FONT}`;
    wrap(g, w.name, x + 30, y + 66, 210, 23);
    g.fillStyle = '#c9b98a'; g.font = `600 14px ${FONT}`;
    g.fillText(w.w.toFixed(1) + ' × ' + w.d.toFixed(1) + ' м', x + 30, y + 116);
  });
  // инфоцентр
  const d = s.derived, bx = 0, by = 256;
  g.fillStyle = '#0c1a2a'; g.fillRect(bx, by, 1024, 512);
  g.fillStyle = '#1479bd'; g.fillRect(bx, by, 1024, 64);
  g.fillStyle = '#fff'; fitFont(g, 'ИНФОЦЕНТР · ' + prodName(s).toUpperCase(), 952, 34, '800', 17);
  g.fillText('ИНФОЦЕНТР · ' + prodName(s).toUpperCase(), bx + 28, by + 43);
  const planQty = Math.max(1, Math.round((s.economics.planQty || 10)));
  const planMin = s.economics.planMinutes || 20;
  const planOut = (d.plan && d.plan.real != null) ? d.plan.real : d.outputShift;
  const tiles = [
    ['БЕЗОПАСНОСТЬ','0','несчастных случаев','#20a477'],
    ['КАЧЕСТВО','98%','годных изделий','#2d91c6'],
    ['ИСПОЛНЕНИЕ ЗАКАЗА', planOut + ' / ' + planQty + ' ' + (s.unit || 'шт.'), 'расчётный выпуск за ' + planMin + ' мин', planOut >= planQty ? '#20a477' : '#e6a23c'],
    ['ЗАТРАТЫ · НЗП', String(d.econ.wip), 'единиц в потоке', '#e6a23c'],
    ['КУЛЬТУРА','4','предложения улучшений','#48a8d4']
  ];
  tiles.forEach((t, i) => {
    const x = bx + 24 + i*198, y = by + 92;
    g.fillStyle = '#13283d'; g.fillRect(x, y, 186, 190);
    g.fillStyle = t[3]; g.fillRect(x, y, 186, 8);
    g.fillStyle = '#9fb8cc'; g.font = `700 17px ${FONT}`; g.fillText(t[0], x + 14, y + 42);
    g.fillStyle = '#fff'; g.font = `800 52px ${FONT}`; g.fillText(t[1], x + 14, y + 112);
    g.fillStyle = '#9fb8cc'; g.font = `600 15px ${FONT}`; wrap(g, t[2], x + 14, y + 150, 160, 18);
  });
  g.fillStyle = '#13283d'; g.fillRect(bx + 24, by + 304, 976, 180);
  g.fillStyle = '#9fb8cc'; g.font = `700 17px ${FONT}`;
  g.fillText('ЗАГРУЗКА ОПЕРАЦИЙ, с (целевой такт ' + takt + ' с)', bx + 40, by + 334);
  d.ops.forEach(o => {
    const t = o.eff || 0, x = bx + 44 + (o.op-1)*94, h = t/200*110;
    g.fillStyle = o.status === 'bad' ? '#e45468' : o.status === 'warn' ? '#e6a23c' : o.status === 'missing' ? '#9d8cff' : '#2d91c6';
    g.fillRect(x, by + 472 - h, 60, Math.max(3, h));
    g.fillStyle = '#fff'; g.font = `700 15px ${FONT}`; g.fillText(String(o.op), x + 24, by + 476);
  });
  g.strokeStyle = '#e6edf3'; g.setLineDash([8, 6]); g.lineWidth = 2;
  const ty = by + 472 - takt/200*110;
  g.beginPath(); g.moveTo(bx + 36, ty); g.lineTo(bx + 990, ty); g.stroke(); g.setLineDash([]);
  // баннер
  const gr = g.createLinearGradient(1024, 256, 2048, 512);
  gr.addColorStop(0, '#0f3a5f'); gr.addColorStop(1, '#0b2236');
  g.fillStyle = gr; g.fillRect(1024, 256, 1024, 256);
  g.fillStyle = '#2995d1'; g.fillRect(1064, 306, 110, 110);
  g.fillStyle = '#fff'; g.font = `900 64px ${FONT}`; g.fillText('SF', 1086, 380);
  g.font = `800 78px ${FONT}`; g.fillText('SMARTFACTORY 3D', 1210, 360);
  g.fillStyle = '#9fc4e0';
  const bTxt = bannerText(s);
  fitFont(g, bTxt, 806, 34, '600', 14);
  g.fillText(bTxt, 1214, 418);
  g.fillStyle = '#e6a23c'; g.fillRect(1064, 456, 884, 6);
  // надписи на полу
  const floorTxt = ['ПРИЁМКА МАТЕРИАЛОВ','КОМПЛЕКТОВАНИЕ','ГОТОВАЯ ПРОДУКЦИЯ',('УЧАСТОК · ' + (s.product || prodName(s))).toUpperCase()];
  floorTxt.forEach((t, i) => {
    const x = 1024 + (i%2)*512, y = 512 + Math.floor(i/2)*128;
    g.clearRect(x, y, 512, 128);
    g.fillStyle = '#f2c230'; g.fillRect(x, y, 512, 128);
    g.fillStyle = '#1b1b1b'; g.fillRect(x + 6, y + 6, 500, 116);
    g.fillStyle = '#f2c230'; let fs = 46; g.font = `800 ${fs}px ${FONT}`;
    while (g.measureText(t).width > 470 && fs > 20) { fs -= 2; g.font = `800 ${fs}px ${FONT}`; }
    g.textAlign = 'center'; g.fillText(t, x + 256, y + 64 + fs*0.35); g.textAlign = 'left';
  });
  // знаки безопасности
  const signs = [['#1e9e5a','→','ВЫХОД'],['#c4412e','F',''],['#2d6db5','+','АПТЕЧКА'],['#e6b800','⚠','']];
  signs.forEach((sg, i) => {
    g.fillStyle = sg[0]; g.fillRect(i*256, 1024, 256, 256);
    g.fillStyle = '#fff'; g.font = `800 120px ${FONT}`; g.textAlign = 'center';
    g.fillText(sg[1], i*256 + 128, 1024 + 150);
    g.font = `700 36px ${FONT}`; g.fillText(sg[2], i*256 + 128, 1024 + 225); g.textAlign = 'left';
  });
};

/* ---------- псевдослучайные числа ---------- */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s*1664525 + 1013904223) >>> 0)/4294967296); }
F.rng = rng;

/* ---------- рабочий стол ---------- */
const FRAME = '#5f6b77', TOP = '#cba776', EDGE = '#20272e';
function housing(m, x, y, z, s) {
  s = s || 1;
  m.cyl(x, y, z, 0.075*s, 0.05*s, '#a9b2bb', MAT.METAL, 16);
  m.cyl(x, y + 0.05*s, z, 0.07*s, 0.025*s, '#8892a0', MAT.METAL, 16, 0.045*s);
  m.cyl(x + 0.05*s, y + 0.02*s, z, 0.012*s, 0.07*s, '#c8a64b', MAT.METAL, 8);
}
function bolts(m, x, y, z, n, col) {
  for (let i = 0; i < n; i++) m.cyl(x + (i%3)*0.03, y, z + Math.floor(i/3)*0.03, 0.009, 0.03, col || '#c3cad1', MAT.METAL, 6);
}
function bench(m, st, s) {
  const op = st.op, cell = st.cell;
  m.push(st.x, st.z, st.a);
  // Габариты стола по ТЗ: 1000 × 700 мм (модель нарисована 1.6 × 0.8 м)
  m.scale(0.62, 0.88);
  m.box(0, 0.90, 0, 1.6, 0.04, 0.8, EDGE, MAT.PAINT, { top:TOP, mt:MAT.WOOD });
  [[-0.74,-0.34],[0.74,-0.34],[-0.74,0.34],[0.74,0.34]].forEach(([x, z]) => {
    m.box(x, 0.03, z, 0.05, 0.87, 0.05, FRAME, MAT.PAINT);
    m.cyl(x, 0, z, 0.035, 0.03, '#15191d', MAT.PLASTIC, 8);
  });
  m.box(0, 0.80, -0.34, 1.5, 0.05, 0.03, FRAME, MAT.PAINT); m.box(0, 0.80, 0.34, 1.5, 0.05, 0.03, FRAME, MAT.PAINT);
  m.box(-0.74, 0.80, 0, 0.03, 0.05, 0.7, FRAME, MAT.PAINT); m.box(0.74, 0.80, 0, 0.03, 0.05, 0.7, FRAME, MAT.PAINT);
  m.box(0, 0.22, 0, 1.46, 0.025, 0.7, '#8a949e', MAT.PAINT, { top:'#b4bcc3' });
  m.box(0.50, 0.30, 0, 0.44, 0.50, 0.68, '#c3cbd3', MAT.PAINT);
  for (let i = 0; i < 3; i++) {
    m.box(0.50, 0.33 + i*0.16, 0.341, 0.40, 0.003, 0.002, '#20272e', 0, { noBack:true });
    m.box(0.50, 0.40 + i*0.16, 0.346, 0.14, 0.014, 0.012, '#4a5560', MAT.METAL);
  }
  m.box(-0.2, 0.94, 0.05, 1.0, 0.004, 0.56, '#2f7a5a', MAT.ESD);
  [-0.78, 0.78].forEach(x => m.box(x, 0.94, -0.36, 0.045, 1.62, 0.045, FRAME, MAT.PAINT));
  m.box(0, 1.66, -0.36, 1.6, 0.05, 0.05, FRAME, MAT.PAINT);
  m.box(0, 1.08, -0.385, 1.52, 0.58, 0.012, '#9aa5b0', MAT.PAINT, { front:'#a8b2bc', mf:MAT.PEG });
  const cols = ['#d6402b','#e6a23c','#2d91c6','#20a477','#d6402b','#2d91c6'];
  for (let i = 0; i < 6; i++) {
    const x = -0.62 + i*0.1;
    m.cylAB(x, 1.5, -0.37, x, 1.4, -0.365, 0.012, cols[i], MAT.PLASTIC, 6);
    m.cylAB(x, 1.4, -0.365, x, 1.29, -0.365, 0.004, '#c3cad1', MAT.METAL, 5);
  }
  m.box(0.12, 1.30, -0.365, 0.05, 0.16, 0.012, '#3d4650', MAT.METAL);
  m.box(0.30, 1.28, -0.365, 0.04, 0.18, 0.012, '#d6402b', MAT.PLASTIC);
  m.box(0, 1.00, -0.31, 1.52, 0.02, 0.15, FRAME, MAT.PAINT);
  const binC = ['#1f6fb5','#8d99a6','#e2b01e','#1f6fb5','#8d99a6'], R = rng(op*7 + cell);
  for (let i = 0; i < 5; i++) {
    const x = -0.6 + i*0.3;
    m.box(x, 1.02, -0.30, 0.27, 0.13, 0.17, binC[i], MAT.PLASTIC);
    m.box(x, 1.147, -0.30, 0.24, 0.002, 0.14, '#1a2027', 0);
    for (let k = 0; k < 7; k++) m.cyl(x - 0.08 + R()*0.16, 1.148, -0.34 + R()*0.08, 0.011, 0.014 + R()*0.012, k%3 ? '#c3cad1' : '#c8a64b', MAT.METAL, 6);
  }
  m.box(0, 1.74, -0.24, 1.36, 0.03, 0.16, '#c7d0d8', MAT.PAINT);
  m.box(0, 1.735, -0.24, 1.28, 0.006, 0.11, '#ffffff', MAT.EMIT);
  m.cylAB(0.72, 0.95, -0.34, 0.72, 1.46, -0.34, 0.016, '#59636e', MAT.METAL, 8);
  m.cylAB(0.72, 1.46, -0.34, 0.55, 1.46, -0.14, 0.014, '#59636e', MAT.METAL, 8);
  m.box(0.55, 1.28, -0.13, 0.52, 0.32, 0.03, '#12171c', MAT.PLASTIC);
  m.tex([0.30,1.295,-0.1145],[0.80,1.295,-0.1145],[0.80,1.585,-0.1145],[0.30,1.585,-0.1145], R_SCREEN(cell), MAT.SCREEN);
  [-0.78, 0.78].forEach(x => m.box(x, 1.66, -0.36, 0.04, 0.9, 0.04, FRAME, MAT.PAINT));
  m.tex([-0.6,1.92,-0.335],[0.6,1.92,-0.335],[0.6,2.52,-0.335],[-0.6,2.52,-0.335], R_PLATE(cell), MAT.SIGN);
  m.tex([0.6,1.92,-0.395],[-0.6,1.92,-0.395],[-0.6,2.52,-0.395],[0.6,2.52,-0.395], R_PLATE(cell), MAT.SIGN);
  m.box(0, 1.915, -0.365, 1.2, 0.01, 0.06, FRAME, MAT.PAINT);
  m.box(0, 2.52, -0.365, 1.2, 0.01, 0.06, FRAME, MAT.PAINT);
  const y = 0.944;
  if (op === 1) { housing(m, -0.1, y, 0); housing(m, 0.12, y, 0.1, 0.9); m.cyl(0.3, y, 0.05, 0.06, 0.02, '#8892a0', MAT.METAL, 14); }
  else if (op === 2) { for (let i = 0; i < 4; i++) m.cyl(-0.1, y + i*0.012, 0, 0.07, 0.01, i%2 ? '#222222' : '#b4bcc3', i%2 ? MAT.PLASTIC : MAT.METAL, 16); housing(m, 0.18, y, 0.1); }
  else if (op === 3) { for (let i = 0; i < 3; i++) m.cylAB(-0.2 + i*0.12, y + 0.012, 0, -0.2 + i*0.12, y + 0.07, 0, 0.016, '#d0d6dc', MAT.METAL, 8); m.cyl(0.2, y, 0.05, 0.04, 0.03, '#c8a64b', MAT.METAL, 12); }
  else if (op === 4) { housing(m, -0.05, y, 0.05); m.cyl(0.2, y, 0, 0.05, 0.02, '#c8a64b', MAT.METAL, 14); m.cyl(0.3, y, 0.1, 0.035, 0.03, '#c8a64b', MAT.METAL, 14); }
  else if (op === 5) { for (let i = 0; i < 3; i++) m.cyl(-0.12, y + i*0.006, 0.02, 0.08, 0.005, '#ecebe6', MAT.PLASTIC, 18); m.cyl(0.18, y, 0.08, 0.06, 0.02, '#8892a0', MAT.METAL, 14); }
  else if (op === 6) { m.cyl(-0.1, y, 0, 0.06, 0.05, '#c3cad1', MAT.METAL, 8); bolts(m, 0.12, y, 0, 5, '#9aa3ab'); }
  else if (op === 7) { housing(m, -0.05, y, 0.03, 1.15); m.cylAB(0.25, y + 0.012, 0.05, 0.25, y + 0.1, 0.05, 0.025, '#d0d6dc', MAT.METAL, 8); }
  else if (op === 8) {
    m.box(-0.05, y, 0.03, 0.34, 0.035, 0.28, '#2b343d', MAT.PAINT); housing(m, -0.05, y + 0.035, 0.03);
    for (let i = 0; i < 6; i++) { const a = i/6*Math.PI*2; m.cyl(-0.05 + Math.cos(a)*0.055, y + 0.085, 0.03 + Math.sin(a)*0.055, 0.007, 0.012, '#c3cad1', MAT.METAL, 6); }
    m.box(0.32, y, 0.1, 0.2, 0.03, 0.16, '#d6402b', MAT.PLASTIC); bolts(m, 0.27, y + 0.03, 0.08, 6);
    m.cylAB(0.2, 1.64, -0.36, 0.1, 1.2, 0.1, 0.004, '#202020', MAT.METAL, 4);
    m.cylAB(0.1, 1.2, 0.1, 0.1, 1.04, 0.1, 0.022, '#e6a23c', MAT.PLASTIC, 10);
    m.cylAB(0.1, 1.04, 0.1, 0.08, 0.96, 0.1, 0.01, '#9aa3ab', MAT.METAL, 8);
  }
  else if (op === 9) { for (let i = 0; i < 3; i++) m.cyl(-0.2 + i*0.1, y, 0, 0.017, 0.06, '#c8a64b', MAT.METAL, 8); m.cylAB(0.05, y + 0.02, 0.15, 0.3, y + 0.02, 0.15, 0.015, '#b57a38', MAT.METAL, 8); housing(m, 0.2, y, -0.05); }
  else if (op === 10) {
    housing(m, -0.2, y, 0.05); m.cyl(0.1, y, 0.05, 0.05, 0.03, '#2b343d', MAT.PLASTIC, 16);
    m.cyl(0.1, y + 0.03, 0.05, 0.042, 0.003, '#f2f2f2', MAT.PLASTIC, 16);
    m.cylAB(0.1, y + 0.034, 0.05, 0.12, y + 0.034, 0.02, 0.003, '#d6402b', 0, 4);
    m.box(0.32, y, 0.15, 0.14, 0.07, 0.11, '#20a477', MAT.PLASTIC);
    m.box(0.32, y, -0.02, 0.14, 0.07, 0.11, '#c4412e', MAT.PLASTIC);
  }
  const status = stStatus(s, st);
  const wn = op === 10 ? 1 : status === 'bad' ? 5 : status === 'warn' ? 3 : 1;
  for (let i = 0; i < wn; i++) {
    m.box(-0.58, 0.94 + i*0.055, 0.1, 0.34, 0.05, 0.26, i%2 ? '#1f6fb5' : '#8d99a6', MAT.PLASTIC, { r:(i%3 - 1)*0.04 });
    housing(m, -0.58, 0.994 + i*0.055, 0.1, 0.7);
  }
  m.box(0, 0.001, 0.80, 0.95, 0.022, 0.70, '#23282e', MAT.RUBBER);
  [[0,0.46],[0,1.14]].forEach(([x, z]) => m.box(x, 0.0225, z, 0.95, 0.002, 0.03, '#e6b800', 0));
  m.box(-0.46, 0.0225, 0.8, 0.03, 0.002, 0.7, '#e6b800', 0);
  m.box(0.46, 0.0225, 0.8, 0.03, 0.002, 0.7, '#e6b800', 0);
  m.pop();
  m.pop();
}
F.benchFor = bench;

/* ---------- склады ---------- */
function warehouse(m, w, s) {
  const cell = w.cell, R = rng(w.id.length*31 + Math.round(w.x*7));
  m.push(w.x, w.z, w.a || 0);
  if (w.kind === 'components') {
    for (let lv = 0; lv < 3; lv++) {
      m.box(0, 0.5 + lv*0.62, 0, w.w - 0.2, 0.04, w.d - 0.3, '#8a949e', MAT.PAINT);
      const n = Math.max(4, Math.floor((w.w - 0.4)/0.4));
      for (let k = 0; k < n; k++)
        m.box(-(w.w - 0.6)/2 + k*((w.w - 0.6)/(n - 1)), 0.54 + lv*0.62, 0, 0.34, 0.2, w.d - 0.5,
          ['#1f6fb5','#8d99a6','#e2b01e','#1f6fb5'][k%4], MAT.PLASTIC);
    }
    [-(w.w/2 - 0.08), w.w/2 - 0.08].forEach(x => [-(w.d/2 - 0.08), w.d/2 - 0.08].forEach(z =>
      m.box(x, 0, z, 0.06, 2.15, 0.06, '#1b5fa8', MAT.PAINT)));
    m.box(0, 2.15, 0, w.w, 0.04, w.d, '#1b5fa8', MAT.PAINT);
  } else if (w.kind === 'kitting') {
    m.box(0, 0.78, 0, w.w - 0.2, 0.05, w.d - 0.2, '#8a949e', MAT.PAINT, { top:'#cba776', mt:MAT.WOOD });
    [-(w.w/2 - 0.15), w.w/2 - 0.15].forEach(x => [-(w.d/2 - 0.15), w.d/2 - 0.15].forEach(z =>
      m.box(x, 0, z, 0.06, 0.78, 0.06, FRAME, MAT.PAINT)));
    for (let k = 0; k < 4; k++)
      m.box(-w.w/2 + 0.45 + k*(w.w - 0.9)/3, 0.83, 0, 0.4, 0.22, w.d - 0.5, k%2 ? '#c19a6b' : '#1f6fb5', k%2 ? MAT.CARD : MAT.PLASTIC);
    m.box(0, 0.2, 0, w.w - 0.4, 0.16, w.d - 0.4, '#b88b55', MAT.PALLET);
  } else {
    const px = w.w/4, pz = w.d/4;
    [[-px,-pz],[px,-pz],[-px,pz],[px,pz]].forEach(([x, z], i) => {
      m.box(x, 0, z, w.w/2 - 0.12, 0.14, w.d/2 - 0.12, '#b88b55', MAT.PALLET);
      const h = 0.6 + (i%2)*0.3;
      m.box(x, 0.14, z, w.w/2 - 0.18, h, w.d/2 - 0.18, '#c19a6b', MAT.CARD);
      m.box(x, 0.14, z, w.w/2 - 0.14, h, w.d/2 - 0.14, '#e9f1f7', MAT.PLASTIC, { noTop:true });
    });
  }
  const sw = Math.min(2.2, w.w), y0 = 2.3;
  m.box(-sw/2, y0 - 0.02, 0, sw + 0.06, 0.66, 0.03, '#20272e', MAT.PLASTIC);
  m.tex([-sw/2,y0,0.02],[sw/2,y0,0.02],[sw/2,y0 + 0.62,0.02],[-sw/2,y0 + 0.62,0.02], R_PLATE(cell), MAT.SIGN);
  m.tex([sw/2,y0,-0.02],[-sw/2,y0,-0.02],[-sw/2,y0 + 0.62,-0.02],[sw/2,y0 + 0.62,-0.02], R_PLATE(cell), MAT.SIGN);
  m.cylAB(-sw/2, 0, 0, -sw/2, y0, 0, 0.02, '#59636e', MAT.METAL, 6);
  m.cylAB(sw/2, 0, 0, sw/2, y0, 0, 0.02, '#59636e', MAT.METAL, 6);
  m.pop();
}
F.warehouseFor = warehouse;

/* ---------- окружение ---------- */
function pallet(m, x, z, a, load, R, h) {
  m.push(x, z, a);
  m.box(0, 0, 0, 1.2, 0.14, 0.8, '#b88b55', MAT.PALLET);
  m.box(0, 0.14, 0, 1.2, 0.02, 0.8, '#a67c49', MAT.PALLET);
  if (load === 'cartons') {
    const rows = 2 + Math.floor(R()*3);
    for (let r = 0; r < rows; r++) for (let k = 0; k < 2; k++)
      m.box(-0.3 + k*0.6, 0.16 + r*0.26, 0, 0.58, 0.25, 0.76, k ? '#c19a6b' : '#b88f5d', MAT.CARD, { r:(R() - .5)*0.03 });
  } else if (load === 'wrapped') {
    m.box(0, 0.16, 0, 1.16, h || 1.1, 0.76, '#c19a6b', MAT.CARD);
    m.box(0, 0.16, 0, 1.19, h || 1.1, 0.79, '#e9f1f7', MAT.PLASTIC, { noTop:true });
    m.box(0, 0.16 + (h || 1.1)*0.55, 0.396, 0.34, 0.2, 0.003, '#ffffff', MAT.PLASTIC);
  } else {
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++)
      m.box(-0.3 + k*0.6, 0.16 + r*0.22, 0, 0.56, 0.21, 0.4, k ? '#1f6fb5' : '#8d99a6', MAT.PLASTIC);
  }
  m.pop();
}
F.pallet = pallet;
function racks(m, x0, z, R) {
  const bays = 3, bw = 2.7;
  for (let k = 0; k <= bays; k++) {
    const x = x0 + k*bw;
    [-0.45, 0.45].forEach(dz => {
      m.box(x, 0, z + dz, 0.08, 4.7, 0.07, '#1b5fa8', MAT.PAINT);
      m.box(x, 0, z + dz, 0.18, 0.04, 0.16, '#15477c', MAT.PAINT);
    });
  }
  [0.2, 1.75, 3.3].forEach(y => {
    for (let k = 0; k < bays; k++)
      [-0.45, 0.45].forEach(dz => m.box(x0 + k*bw + bw/2, y, z + dz, bw - 0.08, 0.12, 0.06, '#e5671c', MAT.PAINT));
  });
  [0.32, 1.87, 3.42].forEach(y => {
    for (let k = 0; k < bays; k++) for (let p = 0; p < 2; p++) if (R() > 0.12) {
      m.push(0, 0, 0, y);
      pallet(m, x0 + k*bw + 0.7 + p*1.3, z, 0, ['cartons','wrapped','crates'][Math.floor(R()*3)], R, 0.95);
      m.pop();
    }
  });
}
function column(m, x, z, withExt) {
  m.box(x, 0, z, 0.36, 8, 0.36, '#3b556d', MAT.PAINT);
  m.box(x, 0, z, 0.55, 0.03, 0.55, '#2a3b4b', MAT.PAINT);
  m.box(x, 0.03, z, 0.46, 0.95, 0.46, '#e0b020', MAT.PAINT);
  [0.25, 0.55, 0.85].forEach(h => m.box(x, h, z, 0.47, 0.1, 0.47, '#1b1b1b', MAT.PAINT, { noTop:true, noBot:true }));
  if (withExt) {
    m.cyl(x, 1.3, z + 0.22, 0.06, 0.34, '#c4412e', MAT.PAINT, 12);
    m.box(x, 1.3, z + 0.205, 0.14, 0.4, 0.01, '#f2f2f2', MAT.PLASTIC);
    m.cyl(x, 1.64, z + 0.22, 0.02, 0.05, '#222222', MAT.METAL, 8);
  }
}

/* ---------- маршруты (спагетти + тепловая карта) ---------- */
function drawRoutes(m, s, routesOverride) {
  const r = routesOverride || s.derived.routes;
  const heat = s.ui.heatmap;
  // линии подняты над разметкой пола (0.006) и ковриками (0.023) — читаются и не мерцают (z-fighting)
  if (s.ui.showLog && r.log.pts.length > 1) {
    if (heat) r.log.segs.forEach(sg => m.strip(sg.pts, 0.24, 0.028, HEAT_COL[sg.level], MAT.ROUTE));
    else m.strip(r.log.pts, 0.24, 0.028, LOG_COL, MAT.ROUTE);
  }
  if (s.ui.showProduct && r.product.pts.length > 1) {
    if (heat) r.product.segs.forEach(sg => m.strip(sg.pts, 0.44, 0.030, HEAT_COL[sg.level], MAT.ROUTE));
    else m.strip(r.product.pts, 0.44, 0.030, PROD_COL, MAT.ROUTE);
    (r.product.branches || []).forEach(b => m.strip(b.pts, 0.20, 0.030, heat ? '#22c07a' : '#7fe0a0', MAT.ROUTE));
  }
}
F.drawRoutes = drawRoutes;

/* ---------- статическая сцена ---------- */
F.buildStatic = function (s, excludeId) {
  const m = new Mesh(80000), over = new Mesh(9000), R = rng(42);
  const H = { x:s.hall.length/2, z:s.hall.width/2, h:s.hall.height };
  s.stations.forEach((st, i) => st.cell = i);
  s.warehouses.forEach((w, i) => w.cell = s.stations.length + i);

  m.flat(0, 0, 400, 400, -0.04, '#0d1722', MAT.PAINT);
  m.flat(0, 0, H.x*2, H.z*2, 0, '#767f87', MAT.FLOOR);
  const wallC = '#dfe5ea', dark = '#34495e';
  const W = (p0, p1, p2, p3, c, mt) => m.quad(p0, p1, p2, p3, F.C(c), mt, [[0,0],[1,0],[1,1],[0,1]]);
  W([-H.x,0,-H.z],[H.x,0,-H.z],[H.x,1.5,-H.z],[-H.x,1.5,-H.z], dark, MAT.PAINT);
  W([-H.x,1.5,-H.z],[H.x,1.5,-H.z],[H.x,H.h,-H.z],[-H.x,H.h,-H.z], wallC, MAT.WALL);
  W([H.x,0,H.z],[-H.x,0,H.z],[-H.x,1.5,H.z],[H.x,1.5,H.z], dark, MAT.PAINT);
  W([H.x,1.5,H.z],[-H.x,1.5,H.z],[-H.x,H.h,H.z],[H.x,H.h,H.z], wallC, MAT.WALL);
  W([-H.x,0,H.z],[-H.x,0,-H.z],[-H.x,1.5,-H.z],[-H.x,1.5,H.z], dark, MAT.PAINT);
  W([-H.x,1.5,H.z],[-H.x,1.5,-H.z],[-H.x,H.h,-H.z],[-H.x,H.h,H.z], wallC, MAT.WALL);
  W([H.x,0,-H.z],[H.x,0,H.z],[H.x,1.5,H.z],[H.x,1.5,-H.z], dark, MAT.PAINT);
  W([H.x,1.5,-H.z],[H.x,1.5,H.z],[H.x,H.h,H.z],[H.x,H.h,-H.z], wallC, MAT.WALL);
  m.quad([-H.x,0,-H.z+0.01],[H.x,0,-H.z+0.01],[H.x,0.12,-H.z+0.01],[-H.x,0.12,-H.z+0.01], F.C('#e0b020'), MAT.PAINT);

  /* ---------- настенный декор: баннер, табло, ворота, знаки ----------
     Всё привязано к габаритам цеха L × B × H и отключается тумблером «Баннеры». */
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const decor = !(s.ui && s.ui.decor === false);
  const hh = Math.max(3, +H.h || 8);
  const obst = window.AppGeom.staticObstacles(s.hall);

  // настенное табло со сводкой — у правого торца задней стены
  const brdW = cl(H.x*0.6, 2.6, 7), brdH = brdW*0.48;
  const brdX = H.x - 1.0 - brdW/2, brdY = Math.max(2.0, hh*0.26);
  const brdX0 = brdX - brdW/2, brdX1 = brdX + brdW/2, brdTop = brdY + brdH;
  // главный баннер: пропорционален длине стены (с резервом под табло), формат ~4:1,
  // прижат к потолку и не опускается ниже табличек РМ (2.52 м)
  const freeW = H.x*2 - 2.4 - brdW - 0.8;
  const bW = Math.min(cl(H.x*1.1, 6, 14), Math.max(3.5, freeW));
  const bCx = -H.x + 1.2 + bW/2;
  const bTop = hh - 0.25, bBot = Math.max(2.62, bTop - bW/4);
  const bX0 = bCx - bW/2, bX1 = bCx + bW/2;
  // роллетные ворота — вписываем в торцевую стену по ширине помещения
  const gateObs = obst.find(r => r.kind === 'gate');
  const gw = cl(H.z*1.2, 2.2, 4.4), gh = Math.min(4.4, hh*0.78);
  const gz = gateObs ? gateObs.z : -H.z + 0.45 + gw/2;
  const signS = 0.7, signY = Math.max(1.9, Math.min(2.6, hh - 1.4));
  // окна: держим в «свободных» зонах стены и масштабируем по высоте
  const winY0 = Math.min(hh*0.72, hh - 1.0), winY1 = Math.min(hh*0.92, hh - 0.2);
  const nWin = Math.floor((H.x*2 - 2)/3.3);
  for (let i = 0; i < nWin; i++) {
    const x = -H.x + 1 + i*3.3;
    const hitBanner = decor && x + 3.0 > bX0 && x < bX1 && bTop > winY0 && bBot < winY1;
    const hitBoard = decor && x + 3.0 > brdX0 && x < brdX1 && brdTop > winY0 && brdY < winY1;
    if (hitBanner || hitBoard) continue;
    m.quad([x,winY0,-H.z+0.03],[x+3.0,winY0,-H.z+0.03],[x+3.0,winY1,-H.z+0.03],[x,winY1,-H.z+0.03], F.C('#ffffff'), MAT.GLASS, [[0,0],[1,0],[1,1],[0,1]]);
  }
  const nWinZ = Math.floor((H.z*2 - 2)/3.3);
  for (let i = 0; i < nWinZ; i++) {
    const z = -H.z + 1 + i*3.3;
    m.quad([-H.x+0.03,winY0,z+3.0],[-H.x+0.03,winY0,z],[-H.x+0.03,winY1,z],[-H.x+0.03,winY1,z+3.0], F.C('#ffffff'), MAT.GLASS, [[0,0],[1,0],[1,1],[0,1]]);
    const gateHit = decor && z + 3.0 > gz - gw/2 && z < gz + gw/2 && gh > winY0;   // ворота доходят до окна
    if (!gateHit) m.quad([H.x-0.03,winY0,z],[H.x-0.03,winY0,z+3.0],[H.x-0.03,winY1,z+3.0],[H.x-0.03,winY1,z], F.C('#ffffff'), MAT.GLASS, [[0,0],[1,0],[1,1],[0,1]]);
  }

  if (decor) {
    // роллетные ворота с ламелями (число ламелей — от высоты)
    m.quad([H.x-0.03,0,gz-gw/2],[H.x-0.03,0,gz+gw/2],[H.x-0.03,gh,gz+gw/2],[H.x-0.03,gh,gz-gw/2], F.C('#7f8c99'), MAT.PAINT);
    const slats = Math.max(6, Math.round(gh/0.31));
    for (let i = 1; i < slats; i++) {
      const y = i*gh/slats;
      m.quad([H.x-0.04,y,gz-gw/2],[H.x-0.04,y,gz+gw/2],[H.x-0.04,y+0.02,gz+gw/2],[H.x-0.04,y+0.02,gz-gw/2], F.C('#5f6c78'), MAT.PAINT);
    }
    m.quad([H.x-0.04,0.02,gz-gw/2],[H.x-0.04,0.02,gz+gw/2],[H.x-0.04,0.10,gz+gw/2],[H.x-0.04,0.10,gz-gw/2], F.C('#e0b020'), MAT.PAINT);
    // главный баннер (текст — из AppState, см. drawAtlas)
    m.tex([bX0,bBot,-H.z+0.04],[bX1,bBot,-H.z+0.04],[bX1,bTop,-H.z+0.04],[bX0,bTop,-H.z+0.04], R_BANNER, MAT.SIGN);
    // настенное табло
    m.box(brdX, brdY - 0.16, -H.z+0.08, brdW + 0.3, brdH + 0.3, 0.1, '#10151a', MAT.PLASTIC);
    m.tex([brdX0,brdY,-H.z+0.135],[brdX1,brdY,-H.z+0.135],[brdX1,brdTop,-H.z+0.135],[brdX0,brdTop,-H.z+0.135], R_BOARD, MAT.SCREEN);
    // знаки безопасности: выход, аптечка, предупреждение у ворот
    m.tex([-H.x+1.0,signY,-H.z+0.04],[-H.x+1.0+signS,signY,-H.z+0.04],[-H.x+1.0+signS,signY+signS,-H.z+0.04],[-H.x+1.0,signY+signS,-H.z+0.04], R_SIGN(0), MAT.SIGN);
    const sg2 = brdX0 - 0.55 - signS;
    m.tex([sg2,signY,-H.z+0.04],[sg2+signS,signY,-H.z+0.04],[sg2+signS,signY+signS,-H.z+0.04],[sg2,signY+signS,-H.z+0.04], R_SIGN(2), MAT.SIGN);
    const sg3 = gz + gw/2 + 0.55;
    m.tex([H.x-0.04,signY,sg3],[H.x-0.04,signY,sg3+signS],[H.x-0.04,signY+signS,sg3+signS],[H.x-0.04,signY+signS,sg3], R_SIGN(3), MAT.SIGN);
  }

  obst.forEach((r, i) => {
    if (r.kind === 'column') column(m, r.x, r.z, i%2 === 0);
    else if (r.kind === 'rack') racks(m, r.x - r.w/2 + 0.2, r.z, rng(5));
    else if (r.kind === 'receiving') {
      [[-0.8,-1.7,'cartons'],[0.7,-1.6,'wrapped'],[-0.8,0.3,'crates'],[0.7,0.5,'cartons'],[-0.1,1.9,'wrapped']]
        .forEach(p => pallet(m, r.x + p[0], r.z + p[1], 0.05, p[2], R, 1.1));
      m.push(r.x + 2.4, r.z + 0.4, 0.6);
      m.box(0, 0.05, 0, 0.55, 0.1, 1.5, '#c0392b', MAT.PAINT);
      m.cylAB(0, 0.1, 0.75, 0, 1.1, 0.95, 0.018, '#2b2f33', MAT.METAL, 8);
      m.cylAB(-0.1, 1.1, 0.95, 0.1, 1.1, 0.95, 0.02, '#2b2f33', MAT.PLASTIC, 8);
      m.pop();
    }
  });

  const narrow = H.z < 6;
  const FT = (cx, cz, w, d, i) => m.tex([cx-w/2,0.006,cz+d/2],[cx+w/2,0.006,cz+d/2],[cx+w/2,0.006,cz-d/2],[cx-w/2,0.006,cz-d/2], R_FLOOR(i), MAT.SIGN);
  if (!narrow) {
    FT(-H.x + 3.4, H.z - 1.6, 4.0, 1.0, 0);
    FT(-H.x + 9.5, -H.z + 4.6, 4.0, 1.0, 1);
    FT(H.x - 4.5, H.z - 3.2, 4.0, 1.0, 2);
  }
  // В узком цехе по ТЗ (6.15 × 18.4 м) пол занят проходом и складами:
  // напольные надписи не рисуем, чтобы не уезжали под стеллажи — информация на столах и в подписях.

  const visible = s.stations.filter(st => st.id !== excludeId);
  if (visible.length) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    visible.forEach(st => { x0 = Math.min(x0, st.x); x1 = Math.max(x1, st.x); z0 = Math.min(z0, st.z); z1 = Math.max(z1, st.z); });
    x0 = Math.max(-H.x + 0.4, x0 - 2.4); x1 = Math.min(H.x - 0.4, x1 + 2.4);
    z0 = Math.max(-H.z + 0.4, z0 - 2.0); z1 = Math.min(H.z - 0.4, z1 + 2.0);
    m.flat((x0+x1)/2, (z0+z1)/2, x1-x0, z1-z0, 0.003, '#4b7ea3', MAT.FLOOR);
    const ln = (ax, az, bx, bz) => m.strip([[ax,az],[bx,bz]], 0.1, 0.007, '#e6b800', MAT.PAINT);
    ln(x0, z0, x1, z0); ln(x0, z1, x1, z1); ln(x0, z0, x0, z1); ln(x1, z0, x1, z1);
    if (!narrow) FT((x0+x1)/2, Math.min(z1 + 0.85, H.z - 0.7), 5.0, 1.25, 3);
  }
  if (!narrow) {
    m.strip([[-H.x+0.5,H.z-2.25],[H.x-0.5,H.z-2.25]], 0.1, 0.006, '#ffffff', MAT.PAINT);
    m.strip([[-H.x+0.5,H.z-0.55],[H.x-0.5,H.z-0.55]], 0.1, 0.006, '#ffffff', MAT.PAINT);
    for (let x = -H.x + 1; x < H.x - 1; x += 2.0) m.strip([[x,H.z-1.4],[x+0.9,H.z-1.4]], 0.08, 0.006, '#e6b800', MAT.PAINT);
  } else {
    // осевая разметка прохода
    m.strip([[-H.x+0.6,0],[H.x-0.6,0]], 0.06, 0.006, '#e6b800', MAT.PAINT);
  }

  s.warehouses.forEach(w => { if (w.id !== excludeId) warehouse(m, w, s); });
  visible.forEach(st => bench(m, st, s));
  if (!excludeId) drawRoutes(m, s, null);

  [-0.75,-0.25,0.25,0.75].forEach(f => over.box(Math.round(f*H.x), 7.55, 0, 0.2, 0.3, H.z*2, '#31475b', MAT.PAINT));
  [-H.z+2.8, H.z-2.8].forEach(z => over.box(0, 7.55, z, H.x*2, 0.4, 0.3, '#31475b', MAT.PAINT));
  for (let x = -H.x + 2; x <= H.x - 2; x += 6) for (let z = -H.z + 5; z <= H.z - 5; z += 6) {
    over.cylAB(x - 0.5, 7.55, z, x - 0.5, 6.1, z, 0.008, '#222222', MAT.METAL, 4);
    over.cylAB(x + 0.5, 7.55, z, x + 0.5, 6.1, z, 0.008, '#222222', MAT.METAL, 4);
    over.box(x, 5.95, z, 1.5, 0.12, 0.36, '#c7d0d8', MAT.PAINT);
    over.box(x, 5.945, z, 1.4, 0.006, 0.28, '#ffffff', MAT.EMIT);
  }
  over.cylAB(-H.x, 6.9, -H.z+0.8, H.x, 6.9, -H.z+0.8, 0.1, '#c4412e', MAT.PAINT, 12);
  over.cylAB(-H.x, 6.9, H.z-0.8, H.x, 6.9, H.z-0.8, 0.08, '#2d6db5', MAT.PAINT, 12);
  over.box(0, 6.3, -H.z+1.7, H.x*2 - 2, 0.6, 0.8, '#aeb7bf', MAT.METAL);
  return { mesh:m, over, H, obstacles:obst };
};

/* ---------- динамика ---------- */
const SKIN = ['#e0b394','#c98f6b','#f0c8a8','#a8704c'], HAIR = ['#2b1d14','#4b3320','#1a1a1a','#6b4a2b','#8a8a8a'];
function arm(m, sx, sy, sz, hx, hy, hz, side, coat) {
  const L = 0.27;
  { let ddx = hx-sx, ddy = hy-sy, ddz = hz-sz; const dd = Math.hypot(ddx, ddy, ddz), mxr = 2*L*0.96;
    if (dd > mxr) { const f = mxr/dd; hx = sx + ddx*f; hy = sy + ddy*f; hz = sz + ddz*f; } }
  const mx = (sx+hx)/2, my = (sy+hy)/2, mz = (sz+hz)/2;
  let dx = hx-sx, dy = hy-sy, dz = hz-sz; const d = Math.hypot(dx, dy, dz) || 1e-6; dx /= d; dy /= d; dz /= d;
  let bx = side*0.7, by = -1, bz = 0.35; const dot = bx*dx + by*dy + bz*dz; bx -= dx*dot; by -= dy*dot; bz -= dz*dot;
  const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
  const h = Math.sqrt(Math.max(0, L*L - d*d/4));
  const ex = mx + bx*h, ey = my + by*h, ez = mz + bz*h;
  m.cylAB(sx, sy, sz, ex, ey, ez, 0.05, coat, MAT.FABRIC, 8, 0.043, false);
  m.cylAB(ex, ey, ez, hx, hy, hz, 0.043, coat, MAT.FABRIC, 8, 0.036, false);
  m.sph(ex, ey, ez, 0.045, coat, MAT.FABRIC, 6);
  m.sph(hx, hy, hz, 0.04, '#e9eef2', MAT.PLASTIC, 6);
}
F.drawOperator = function (m, st, t, s, k) {
  k = k || 0;
  const seed = st.op*13 + k*5 + (st.cell || 0);
  const info = opInfo(s, st.op);
  const tm = st.time/st.operators, sp = 0.9 + tm/200*1.6;
  const skin = SKIN[seed%4], hair = HAIR[seed%5];
  const coat = info.status === 'bad' ? '#cfd9e6' : '#d6dee8', pants = '#2a3441';
  const kk = t*sp + seed, sway = Math.sin(t*0.7 + seed)*0.01;
  m.push(st.x, st.z, st.a);
  if (k) m.push(k*0.55, 0, 0);
  const oz = 0.68 + sway;
  [-0.1, 0.1].forEach(x => {
    m.box(x, 0.022, oz - 0.04, 0.1, 0.07, 0.27, '#1a1d21', MAT.PLASTIC);
    m.cylAB(x, 0.09, oz, x*1.05, 0.92, oz, 0.062, pants, MAT.FABRIC, 8, 0.075, false);
  });
  m.box(0, 0.88, oz, 0.38, 0.3, 0.22, pants, MAT.FABRIC);
  m.box(0, 1.1, oz, 0.38, 0.38, 0.22, coat, MAT.FABRIC);
  m.box(0, 1.4, oz, 0.44, 0.1, 0.22, coat, MAT.FABRIC);
  m.box(0, 1.3, oz - 0.112, 0.1, 0.04, 0.004, STATUS_COL[info.status], MAT.PLASTIC);
  m.cylAB(0, 1.46, oz, 0, 1.55, oz - 0.02, 0.05, skin, MAT.PLASTIC, 8, 0.045, false);
  m.sph(0, 1.64, oz - 0.04, 0.105, skin, MAT.PLASTIC, 10, 1.1);
  m.sph(0, 1.665, oz - 0.02, 0.112, hair, MAT.FABRIC, 10, 1.0);
  m.box(0, 1.64, oz - 0.14, 0.17, 0.035, 0.012, '#9fd4f2', MAT.PLASTIC);
  const a1 = Math.sin(kk*1.6), a2 = Math.cos(kk*1.3);
  const tgtL = [-0.28 + 0.10*a1, 0.99 + 0.04*Math.abs(a2), 0.22 + 0.08*a2], binL = [-0.30, 1.12, -0.18];
  const tgtR = [0.22 + 0.10*a2, 0.99 + 0.04*Math.abs(a1), 0.24 + 0.08*a1], binR = [0.2, 1.16, -0.2];
  const mix = (a, b, w) => a.map((v, i) => v + (b[i] - v)*w);
  const wL = Math.pow(Math.max(0, Math.sin(kk*0.25)), 6), wR = Math.pow(Math.max(0, Math.sin(kk*0.25 + 2.2)), 6);
  const hl = mix(tgtL, binL, wL), hr = mix(tgtR, binR, wR);
  arm(m, -0.23, 1.38, oz, hl[0], hl[1], hl[2], -1, coat);
  arm(m, 0.23, 1.38, oz, hr[0], hr[1], hr[2], 1, coat);
  if (k) m.pop();
  m.pop();
};
F.drawAndon = function (m, st, t, s) {
  const status = opInfo(s, st.op).status;
  m.push(st.x, st.z, st.a);
  const blink = status === 'bad' ? (Math.sin(t*6) > 0 ? 1 : 0.15) : 1;
  const ax = -0.40, az = -0.24;
  m.cyl(ax, 0.94, az, 0.011, 0.40, '#2b2f33', MAT.METAL, 6);
  [['#e45468', status === 'bad'],['#e6a23c', status === 'warn'],['#20a477', status === 'ok']].forEach(([c, on], i) => {
    const col = on ? F.C(c).map(v => v*blink) : F.C(c).map(v => v*0.22);
    m.cyl(ax, 1.34 + (2 - i)*0.042, az, 0.03, 0.042, col, on ? MAT.EMIT : MAT.PLASTIC, 10);
  });
  m.pop();
};
F.drawCart = function (m, route, t) {
  const pts = route.pts; if (!pts || pts.length < 2 || route.len < 0.1) return;
  const tot = route.len, v = 0.9, cyc = tot/v + 6, ph = t%(2*cyc), fwd = ph < cyc, u = fwd ? ph : ph - cyc;
  let dist = Math.min(tot, Math.max(0, (u - 1.5)*v)); if (!fwd) dist = tot - dist;
  let acc = 0, x = pts[0][0], z = pts[0][1], ang = 0;
  for (let i = 1; i < pts.length; i++) {
    const L = Math.hypot(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]);
    if (dist <= acc + L || i === pts.length - 1) {
      const f = L ? Math.min(1, (dist - acc)/L) : 0;
      x = pts[i-1][0] + (pts[i][0] - pts[i-1][0])*f; z = pts[i-1][1] + (pts[i][1] - pts[i-1][1])*f;
      ang = Math.atan2(pts[i][0] - pts[i-1][0], pts[i][1] - pts[i-1][1]); break;
    }
    acc += L;
  }
  m.push(x, z, ang);
  m.box(0, 0.12, 0, 0.55, 0.03, 0.9, '#2d6db5', MAT.PAINT);
  m.box(0, 0.6, 0, 0.55, 0.03, 0.9, '#8a949e', MAT.PAINT);
  [[-0.26,-0.43],[0.26,-0.43],[-0.26,0.43],[0.26,0.43]].forEach(([a, b]) => {
    m.box(a, 0.12, b, 0.03, 0.8, 0.03, '#59636e', MAT.METAL);
    m.cylAB(a - 0.02, 0.07, b, a + 0.02, 0.07, b, 0.07, '#111111', MAT.RUBBER, 10);
  });
  m.cylAB(-0.26, 0.92, 0.43, 0.26, 0.92, 0.43, 0.014, '#59636e', MAT.METAL, 8);
  if (fwd) { housing(m, 0, 0.63, 0.1, 1.0); housing(m, 0, 0.15, -0.1, 1.0); m.box(0, 0.63, -0.18, 0.3, 0.06, 0.22, '#1f6fb5', MAT.PLASTIC); }
  m.pop();
};
F.HEAT_COL = HEAT_COL; F.PROD_COL = PROD_COL; F.LOG_COL = LOG_COL;
})();