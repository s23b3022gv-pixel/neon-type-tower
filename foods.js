// ===== FOOD DEFINITIONS & DRAWING =====

const FOODS = [
  { id:'pudding',    name:'プリン',     color:'#f5c518', shine:'#ffe878', outline:'#c8960a', r:36, density:0.003, restitution:0.5, friction:0.4,  softness:0.8,  weight:3, score:100 },
  { id:'jelly',      name:'ゼリー',     color:'#60e8a0', shine:'#a0ffcc', outline:'#28b86a', r:30, density:0.001, restitution:0.75,friction:0.15, softness:0.95, weight:1, score:80  },
  { id:'tofu',       name:'豆腐',       color:'#eeead8', shine:'#fffef0', outline:'#b8b488', r:38, density:0.006, restitution:0.2, friction:0.7,  softness:0.45, weight:5, score:130 },
  { id:'mochi',      name:'餅',         color:'#fff0e8', shine:'#ffffff', outline:'#d4b090', r:34, density:0.008, restitution:0.3, friction:0.55, softness:0.6,  weight:6, score:160 },
  { id:'marshmallow',name:'マシュマロ', color:'#fff0fa', shine:'#ffffff', outline:'#f0c0e0', r:42, density:0.0004,restitution:0.85,friction:0.08, softness:1.0,  weight:0.5,score:60 },
  // special
  { id:'gold_pudding',   name:'金プリン',     color:'#ffd700', shine:'#fff0a0', outline:'#a07800', r:42, density:0.018, restitution:0.25,friction:0.45, softness:0.5,  weight:12, score:1200, special:'gold' },
  { id:'melt_pudding',   name:'とろプリン',   color:'#ff8c42', shine:'#ffcc88', outline:'#c05000', r:36, density:0.003, restitution:0.65,friction:0.1,  softness:0.95, weight:2,  score:350,  special:'melt', meltTime:7000 },
  { id:'hot_mochi',      name:'熱い餅🔥',     color:'#ff5500', shine:'#ff9966', outline:'#aa2200', r:34, density:0.008, restitution:0.4, friction:0.05, softness:0.7,  weight:5,  score:220,  special:'hot' },
];

// 食べ物のスポーン確率
function pickFoodType() {
  const r = Math.random();
  if (r < 0.04) return FOODS[5]; // 金プリン
  if (r < 0.09) return FOODS[6]; // とろプリン
  if (r < 0.14) return FOODS[7]; // 熱い餅
  // 通常5種
  const weights = [28, 22, 18, 18, 22];
  const total = weights.reduce((a,b)=>a+b,0);
  let acc = 0, rr = Math.random()*total;
  for (let i=0;i<5;i++) { acc+=weights[i]; if(rr<acc) return FOODS[i]; }
  return FOODS[0];
}

// ===== DRAWING =====
function drawFoodShape(c, ft, r, squashX, squashY, t, meltProg) {
  c.save();
  c.scale(squashX, squashY);

  // shadow
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = r * 0.5;
  c.shadowOffsetY = r * 0.18;

  const isSquare = (ft.id === 'tofu' || ft.id === 'mochi');

  if (isSquare) {
    const w = r * 1.6, h = r * 1.15;
    const meltW = w * (1 + meltProg * 0.7);
    const meltH = h * (1 - meltProg * 0.4);
    c.beginPath();
    c.roundRect(-meltW/2, -meltH/2, meltW, meltH, r * 0.3);
  } else {
    const rx = r * (1 + meltProg * 0.5);
    const ry = r * (1 - meltProg * 0.35);
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI*2);
  }

  const g = c.createRadialGradient(-r*0.25, -r*0.3, r*0.05, r*0.1, r*0.1, r*1.1);
  g.addColorStop(0, ft.shine);
  g.addColorStop(0.3, ft.color);
  g.addColorStop(1, ft.outline);
  c.fillStyle = g;
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.fill();
  c.shadowColor = 'transparent';
  c.strokeStyle = ft.outline;
  c.lineWidth = 2.5;
  c.stroke();

  // highlight
  c.beginPath();
  if (isSquare) {
    c.ellipse(-r*0.3, -r*0.35, r*0.35, r*0.2, -0.4, 0, Math.PI*2);
  } else {
    c.ellipse(-r*0.28, -r*0.3, r*0.22, r*0.14, -0.3, 0, Math.PI*2);
  }
  c.fillStyle = 'rgba(255,255,255,0.65)';
  c.fill();

  // type-specific details
  if (ft.id === 'pudding' || ft.id === 'gold_pudding' || ft.id === 'melt_pudding') {
    // カラメル層
    c.beginPath();
    c.ellipse(0, -r*0.52, r*0.48, r*0.18, 0, 0, Math.PI*2);
    const caramel = ft.id === 'gold_pudding' ? 'rgba(200,130,0,0.7)' : 'rgba(160,80,0,0.6)';
    c.fillStyle = caramel;
    c.fill();
  }
  if (ft.id === 'jelly') {
    // 透明感
    c.beginPath();
    c.arc(0, 0, r*0.95, 0, Math.PI*2);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fill();
  }
  if (ft.id === 'mochi') {
    // もちもち感 - 中心のくぼみ
    c.beginPath();
    c.arc(0, r*0.15, r*0.25, 0, Math.PI*2);
    c.fillStyle = 'rgba(200,150,100,0.3)';
    c.fill();
  }
  if (ft.id === 'marshmallow') {
    // グリッドライン
    ['rgba(255,200,230,0.5)', 'rgba(255,200,230,0.5)'].forEach((col,i)=>{
      c.beginPath();
      c.moveTo(-r, (i-0.5)*r*0.4);
      c.lineTo(r, (i-0.5)*r*0.4);
      c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
    });
  }
  if (ft.special === 'gold') {
    // キラキラ
    for (let i=0;i<5;i++) {
      const a = t*2 + i*Math.PI*0.4;
      const dist = r*0.65;
      c.beginPath();
      c.arc(Math.cos(a)*dist, Math.sin(a)*dist, 2+Math.sin(t*4+i)*1.5, 0, Math.PI*2);
      c.fillStyle='rgba(255,255,150,0.95)'; c.fill();
    }
  }
  if (ft.special === 'hot') {
    // 炎ゆらゆら
    c.beginPath();
    c.moveTo(-r*0.3, -r);
    c.quadraticCurveTo(-r*0.5, -r*1.35+Math.sin(t*6)*4, 0, -r*1.25+Math.cos(t*5)*4);
    c.quadraticCurveTo(r*0.4, -r*1.4+Math.sin(t*4)*3, r*0.5, -r*1.05);
    c.strokeStyle='rgba(255,160,0,0.85)'; c.lineWidth=3.5; c.stroke();
  }
  if (ft.special === 'melt' && meltProg > 0.3) {
    // 溶けてたれる演出
    const drips = 3;
    for (let i=0;i<drips;i++) {
      const dx = (i/drips - 0.5)*r*1.2;
      const dlen = r*(0.3+meltProg*0.7) * (0.6+Math.sin(t*2+i)*0.4);
      c.beginPath();
      c.moveTo(dx, r*0.7);
      c.quadraticCurveTo(dx+4, r*0.9+dlen*0.5, dx, r*0.9+dlen);
      c.strokeStyle=ft.color+'cc'; c.lineWidth=6+i*2; c.lineCap='round'; c.stroke();
    }
  }

  c.restore();
}

function drawFood(c, f, t) {
  c.save();
  c.translate(f.x, f.y);
  c.rotate(f.angle || 0);
  let mp = 0;
  if (f.type.special === 'melt' && f.meltStart) {
    mp = Math.min(1, (Date.now()-f.meltStart)/f.type.meltTime);
  }
  drawFoodShape(c, f.type, f.r, f.sx, f.sy, t, mp);
  c.restore();
}

// ミニプレビュー描画
function drawFoodPreview(c, ft, cx, cy, r, t) {
  c.save();
  c.translate(cx, cy);
  drawFoodShape(c, ft, r, 1, 1, t, 0);
  c.restore();
}
