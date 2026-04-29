// ===== MAIN GAME =====
// roundRect polyfill
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function(x,y,w,h,r){
    r=Math.min(r,w/2,h/2);
    this.moveTo(x+r,y);
    this.lineTo(x+w-r,y);this.arcTo(x+w,y,x+w,y+r,r);
    this.lineTo(x+w,y+h-r);this.arcTo(x+w,y+h,x+w-r,y+h,r);
    this.lineTo(x+r,y+h);this.arcTo(x,y+h,x,y+h-r,r);
    this.lineTo(x,y+r);this.arcTo(x,y,x+r,y,r);
    this.closePath(); return this;
  };
}
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nctx = nextCanvas.getContext('2d');
const container = document.getElementById('game-container');

let W=480, H=860, mouseX=240, gameState='start', score=0, bestScore=0;
let currentFood=null, nextFoodType=null, stackedFoods=[], fallingFoods=[];
let wobbleT=0, dangerLevel=0, isCollapsing=false;
const GROUND_Y = () => H - 55;
const PLATFORM_H = 55;

// ===== RESIZE =====
function resize() {
  W = container.clientWidth;
  H = container.clientHeight;
  canvas.width = W;
  canvas.height = H;
}

// ===== PARTICLES =====
const particles = [];
function spawnParticles(x, y, color, n) {
  for (let i=0;i<n;i++) {
    const a = Math.random()*Math.PI*2;
    const spd = 2+Math.random()*6;
    particles.push({ x, y, vx:Math.cos(a)*spd, vy:Math.sin(a)*spd-3, r:3+Math.random()*5, color, life:1 });
  }
}

function spawnScorePopup(x, y, text, special) {
  particles.push({ popup:true, x, y, vy:-1.8, text, special, life:1 });
}

// ===== FOOD FACTORY =====
function makeFood(ft, x, y) {
  return {
    type:ft, r:ft.r, x, y, vy:0, vx:0,
    angle:0, angleV:0,
    sx:1, sy:1,    // squash scale
    wobble:0, wobbleV:0,
    stacked:false, settling:false, slippery:0,
    meltStart: ft.special==='melt' ? null : undefined,
    spawnTime: Date.now()
  };
}

// ===== SPAWN =====
function spawnCurrent() {
  const ft = nextFoodType || pickFoodType();
  currentFood = makeFood(ft, mouseX, -ft.r - 10);
  if (ft.special === 'melt') currentFood.meltStart = Date.now();
  nextFoodType = pickFoodType();
  drawNextPreview();
}

function drawNextPreview() {
  nctx.clearRect(0, 0, 80, 80);
  if (nextFoodType) drawFoodPreview(nctx, nextFoodType, 40, 40, nextFoodType.r*0.65, wobbleT);
}

// ===== STACK =====
function landFood(food) {
  food.stacked = true;
  food.vx = 0; food.vy = 0;
  food.wobble = food.type.softness * 0.5;
  food.wobbleV = (Math.random()-0.5)*0.08;
  if (food.type.special==='melt') food.meltStart = food.meltStart || Date.now();

  stackedFoods.push(food);
  playSound('land');
  setTimeout(()=>playSound('muni'), 80);
  setTimeout(()=>playSound('puru'), 160);
  spawnParticles(food.x, food.y, food.type.color, 14);

  const heightBonus = stackedFoods.length * 40;
  const pts = food.type.score + heightBonus;
  score += pts;
  document.getElementById('score').innerText = score;
  spawnScorePopup(food.x, food.y - food.r, '+'+pts, !!food.type.special);
  if (food.type.special) { playSound('special'); showMsg('✨ '+food.type.name+'！'); }

  // 熱い餅効果
  if (food.type.special==='hot') {
    showMsg('🔥 熱い！周りが滑りやすくなった！');
    stackedFoods.forEach(f=>{ if(f!==food) f.slippery = Math.min(1, (f.slippery||0)+0.6); });
  }

  updateHeightUI();
}

// ===== COLLISION =====
function checkCurrentCollision() {
  if (!currentFood || currentFood.stacked) return;
  const f = currentFood;

  // 地面落下 → ゲームオーバー
  if (f.y + f.r >= GROUND_Y() && stackedFoods.length === 0) {
    f.y = GROUND_Y() - f.r;
    landFood(f); currentFood = null;
    setTimeout(()=>{ if(gameState==='playing') spawnCurrent(); }, 600);
    return;
  }
  if (f.y > H + 50) { triggerGameOver('食べ物が落ちた！😱'); return; }

  // 積まれた食べ物との衝突
  for (let i=stackedFoods.length-1; i>=0; i--) {
    const s = stackedFoods[i];
    const dx=f.x-s.x, dy=f.y-s.y;
    const dist=Math.sqrt(dx*dx+dy*dy);
    const minD=(f.r+s.r)*0.85;
    if (dist < minD && f.vy > 0) {
      // 接触時のむにっ効果
      const impact = Math.min(1, f.vy / 12);
      f.sy = Math.max(0.6, 1 - impact*0.4);
      f.sx = Math.min(1.4, 1 + impact*0.2);
      s.wobble += impact * 0.3 * s.type.softness;
      s.wobbleV += (dx>0?0.05:-0.05) * impact;
      // 下のものを潰す（重さに応じた変形）
      const crushRatio = f.type.density / (s.type.density || 0.001);
      s.sy = Math.max(0.7, s.sy - crushRatio*0.04*s.type.softness);
      // 着地確定
      f.y = s.y - Math.sqrt(Math.max(0, minD*minD-dx*dx));
      landFood(f); currentFood = null;
      setTimeout(()=>{ if(gameState==='playing') spawnCurrent(); }, 600);
      return;
    }
  }

  // 地面プラットフォーム
  if (f.y + f.r >= GROUND_Y()) {
    f.y = GROUND_Y() - f.r;
    landFood(f); currentFood = null;
    setTimeout(()=>{ if(gameState==='playing') spawnCurrent(); }, 600);
  }
}

// ===== STABILITY =====
function checkStability() {
  if (stackedFoods.length < 2) {
    dangerLevel=0;
    document.getElementById('warning-container').classList.add('hidden');
    return;
  }

  // 最上部の食べ物の横ずれを確認
  let maxLean = 0;
  for (let i=1; i<stackedFoods.length; i++) {
    const lean = Math.abs(stackedFoods[i].x - stackedFoods[0].x);
    maxLean = Math.max(maxLean, lean);
  }
  const threshold = 60 + stackedFoods.length * 8;
  dangerLevel = Math.max(0, Math.min(1, (maxLean - threshold*0.4) / (threshold*0.6)));

  document.getElementById('warning-container').classList.toggle('hidden', dangerLevel < 0.5);

  if (dangerLevel >= 1) { triggerCollapse('バランス崩壊！💥'); return; }

  // とろプリン溶解チェック
  stackedFoods.forEach(f => {
    if (f.type.special==='melt' && f.meltStart) {
      const prog = (Date.now()-f.meltStart)/f.type.meltTime;
      if (prog >= 1) triggerCollapse('とろプリンが溶けた！🫠');
    }
  });
}

// ===== COLLAPSE =====
function triggerCollapse(reason) {
  if (isCollapsing) return;
  isCollapsing = true;
  playSound('gusha');
  showMsg('💥 ぐしゃっ！');
  stackedFoods.forEach((f,i) => {
    setTimeout(()=>{
      f.stacked = false;
      f.vx = (Math.random()-0.5)*18 + i*0.8;
      f.vy = -(Math.random()*8+3);
      f.angleV = (Math.random()-0.5)*0.25;
      f.wobble = 0.8; f.wobbleV = (Math.random()-0.5)*0.2;
      spawnParticles(f.x, f.y, f.type.color, 6);
      fallingFoods.push(f);
    }, i*60);
  });
  stackedFoods = [];
  if (currentFood) { currentFood=null; }
  setTimeout(()=>triggerGameOver(reason), 1400);
}

function triggerGameOver(reason) {
  if (gameState==='gameover') return;
  gameState = 'gameover';
  if (score>bestScore) bestScore=score;
  document.getElementById('warning-container').classList.add('hidden');
  document.getElementById('final-score').innerText = score;
  document.getElementById('best-score').innerText = bestScore;
  document.getElementById('gameover-reason').innerText = reason||'崩壊！';
  document.getElementById('game-over-screen').classList.remove('hidden');
}

// ===== PHYSICS UPDATE =====
function updateFoodWobble(f) {
  const soft = f.type.softness;
  // バネ復元
  f.wobbleV += -f.wobble * (0.18 - soft*0.06);
  f.wobbleV *= (0.86 + soft*0.05);
  f.wobble  += f.wobbleV;
  // 永続微振動（止まらない）
  f.wobble  += Math.sin(wobbleT*2.8+f.x*0.03)*0.006*soft;

  // スクワッシュ&ストレッチ
  const tgtSX = 1 + f.wobble*0.28*soft;
  const tgtSY = 1 - f.wobble*0.22*soft;
  f.sx += (tgtSX-f.sx)*0.22;
  f.sy += (tgtSY-f.sy)*0.22;

  // 角度
  if (f.stacked) {
    f.angleV *= 0.9;
    f.angle  += f.angleV;
    f.angle  += Math.sin(wobbleT*1.8+f.y*0.02)*0.003*soft;
  } else {
    f.angle  += f.angleV;
    f.angleV *= 0.96;
  }
}

function updateStackedPhysics() {
  for (let i=0; i<stackedFoods.length; i++) {
    const f = stackedFoods[i];
    updateFoodWobble(f);

    // 横方向ドリフト（重い食べ物 → 下を押しつぶし、軽い食べ物 → 揺れやすい）
    const slip = f.slippery || 0;
    const frictionCoef = f.type.friction * (1 - slip*0.8);
    if (i > 0) {
      const below = stackedFoods[i-1];
      // 上の食べ物が横にはみ出す（柔らかいほど顕著）
      const driftForce = (f.x - below.x) * 0.04 * (1 + slip + f.type.softness*0.3);
      f.vx = (f.vx||0)*0.88 + driftForce*0.15;
      // 下の食べ物を揺らす
      below.wobbleV += (f.x-below.x)*0.0008*(f.type.density/below.type.density||1);
    } else {
      f.vx = (f.vx||0)*(0.75-frictionCoef*0.1);
    }
    f.x += f.vx;
    // 壁バウンド
    const m=f.r*0.5;
    if(f.x<m){f.x=m;f.vx=Math.abs(f.vx)*0.4;f.wobbleV+=0.1;}
    if(f.x>W-m){f.x=W-m;f.vx=-Math.abs(f.vx)*0.4;f.wobbleV+=0.1;}
  }
}

// ===== DRAW =====
const STARS = Array.from({length:30},()=>({x:Math.random()*500,y:Math.random()*800,r:Math.random()*1.5+0.3,p:Math.random()*Math.PI*2}));

function drawBG() {
  const g=ctx.createLinearGradient(0,0,0,H);
  g.addColorStop(0,'#080318'); g.addColorStop(0.5,'#12063a'); g.addColorStop(1,'#200850');
  ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  // stars
  STARS.forEach(s=>{
    const bright=0.4+Math.sin(wobbleT*0.9+s.p)*0.4;
    ctx.beginPath(); ctx.arc(s.x/500*W, s.y/800*H, s.r, 0, Math.PI*2);
    ctx.fillStyle=`rgba(255,255,255,${bright})`; ctx.fill();
  });
  // danger vignette
  if (dangerLevel>0.3) {
    const dv=ctx.createRadialGradient(W/2,H/2,H*0.25,W/2,H/2,H*0.75);
    dv.addColorStop(0,'transparent');
    dv.addColorStop(1,`rgba(255,0,0,${dangerLevel*0.28})`);
    ctx.fillStyle=dv; ctx.fillRect(0,0,W,H);
  }
}

function drawPlatform() {
  const py=GROUND_Y(), ph=PLATFORM_H;
  const g=ctx.createLinearGradient(0,py,0,H);
  g.addColorStop(0,'#2a0a55'); g.addColorStop(1,'#100328');
  ctx.fillStyle=g; ctx.fillRect(0,py,W,ph);
  // top glow line
  ctx.beginPath(); ctx.moveTo(0,py); ctx.lineTo(W,py);
  ctx.strokeStyle=`rgba(180,80,255,${0.5+Math.sin(wobbleT*2)*0.2})`; ctx.lineWidth=3; ctx.stroke();
  // grid
  ctx.strokeStyle='rgba(150,60,220,0.18)'; ctx.lineWidth=1;
  for(let x=0;x<W;x+=35){
    ctx.beginPath(); ctx.moveTo(x,py); ctx.lineTo(x,H); ctx.stroke();
  }
  // heightBar
  if (stackedFoods.length>0) {
    const topY=Math.min(...stackedFoods.map(f=>f.y-f.r));
    const barH=py-topY;
    const bg=ctx.createLinearGradient(0,topY,0,py);
    bg.addColorStop(0,'rgba(100,255,180,0.08)'); bg.addColorStop(1,'rgba(100,255,180,0)');
    ctx.fillStyle=bg; ctx.fillRect(0,topY,W,barH);
    // dashed line
    ctx.setLineDash([6,8]); ctx.strokeStyle='rgba(100,255,180,0.3)'; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(0,topY); ctx.lineTo(W,topY); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawParticles() {
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.life -= 0.025;
    if(p.popup){
      p.y+=p.vy; p.vy+=0.05;
      ctx.globalAlpha=p.life;
      ctx.font=`${p.special?'bold 24px':'bold 20px'} 'Zen Maru Gothic',sans-serif`;
      ctx.fillStyle=p.special?'#ff80d0':'#ffd580';
      ctx.textAlign='center';
      ctx.shadowColor=p.special?'rgba(255,100,200,0.8)':'rgba(255,200,80,0.8)';
      ctx.shadowBlur=12;
      ctx.fillText(p.text,p.x,p.y);
      ctx.shadowBlur=0; ctx.globalAlpha=1;
    } else {
      p.x+=p.vx; p.y+=p.vy; p.vy+=0.18;
      ctx.globalAlpha=p.life;
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r*p.life,0,Math.PI*2);
      ctx.fillStyle=p.color; ctx.fill(); ctx.globalAlpha=1;
    }
    if(p.life<=0) particles.splice(i,1);
  }
}

// ===== UI =====
function updateHeightUI() {
  if(!stackedFoods.length){ document.getElementById('height-display').innerText='0m'; return; }
  const topY=Math.min(...stackedFoods.map(f=>f.y-f.r));
  const h=Math.max(0,Math.floor((GROUND_Y()-topY)/8));
  document.getElementById('height-display').innerText=h+'m';
}

let msgTimer;
function showMsg(text) {
  const m=document.getElementById('message-container');
  m.innerText=text; m.classList.remove('hidden');
  m.style.animation='none'; void m.offsetHeight;
  m.style.animation='popIn 0.8s ease-out forwards';
  clearTimeout(msgTimer);
  msgTimer=setTimeout(()=>m.classList.add('hidden'),1800);
}

// ===== MAIN LOOP =====
function gameLoop() {
  if(gameState!=='playing')return;
  wobbleT += 0.016;

  ctx.clearRect(0,0,W,H);
  drawBG();
  drawPlatform();

  // 落下中
  if(currentFood&&!currentFood.stacked){
    currentFood.vx+=(mouseX-currentFood.x)*0.14;
    currentFood.vx*=0.76;
    currentFood.x+=currentFood.vx;
    currentFood.vy+=0.45;
    currentFood.y+=currentFood.vy;
    currentFood.wobbleV+=currentFood.vx*0.018;
    updateFoodWobble(currentFood);
    checkCurrentCollision();
    if(currentFood)drawFood(ctx, currentFood, wobbleT);
  }

  updateStackedPhysics();
  checkStability();

  // 積まれた食べ物を下から描画
  stackedFoods.forEach(f=>drawFood(ctx,f,wobbleT));

  // 崩壊中の食べ物
  fallingFoods=fallingFoods.filter(f=>{
    f.vy+=0.55; f.x+=f.vx; f.y+=f.vy;
    f.vx*=0.97;
    updateFoodWobble(f);
    drawFood(ctx,f,wobbleT);
    return f.y<H+100;
  });

  drawParticles();
  drawNextPreview();
  updateHeightUI();
  requestAnimationFrame(gameLoop);
}

// ===== GAME CONTROL =====
function startGame() {
  initAudio();
  gameState='playing'; score=0; dangerLevel=0; isCollapsing=false;
  stackedFoods=[]; fallingFoods=[]; particles.length=0;
  currentFood=null; nextFoodType=null;
  document.getElementById('score').innerText='0';
  document.getElementById('height-display').innerText='0m';
  document.getElementById('warning-container').classList.add('hidden');
  document.getElementById('message-container').classList.add('hidden');
  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('game-over-screen').classList.add('hidden');
  spawnCurrent();
  requestAnimationFrame(gameLoop);
}

function init() {
  resize();
  window.addEventListener('resize', resize);

  const move = e => {
    const r=container.getBoundingClientRect();
    const cx=e.touches?e.touches[0].clientX:e.clientX;
    mouseX=Math.max(50,Math.min(W-50, cx-r.left));
  };
  container.addEventListener('mousemove', move);
  container.addEventListener('touchmove', e=>{e.preventDefault();move(e);},{passive:false});

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('restart-btn').addEventListener('click', ()=>{
    isCollapsing=false; fallingFoods=[]; startGame();
  });
}

window.addEventListener('load', init);
