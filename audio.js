// ===== AUDIO SYSTEM =====
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
  if (!audioCtx) audioCtx = new AudioCtx();
}

function playSound(type) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.connect(g); g.connect(audioCtx.destination);
  const t = audioCtx.currentTime;

  if (type === 'muni') {
    // むにっ - 柔らかく潰れる音
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.18);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.22);
    o.start(t); o.stop(t + 0.25);
  } else if (type === 'puru') {
    // ぷるっ - 弾む音
    o.type = 'sine';
    o.frequency.setValueAtTime(380, t);
    o.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    g.gain.setValueAtTime(0.4, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.28);
    o.start(t); o.stop(t + 0.3);
    // 倍音追加
    const o2 = audioCtx.createOscillator(), g2 = audioCtx.createGain();
    o2.connect(g2); g2.connect(audioCtx.destination);
    o2.type = 'sine';
    o2.frequency.setValueAtTime(600, t);
    o2.frequency.exponentialRampToValueAtTime(300, t + 0.1);
    g2.gain.setValueAtTime(0.2, t);
    g2.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
    o2.start(t); o2.stop(t + 0.2);
  } else if (type === 'gusha') {
    // ぐしゃっ - 崩壊音
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(35, t + 0.5);
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.55);
    o.start(t); o.stop(t + 0.6);
    // ノイズ的な追加
    const o3 = audioCtx.createOscillator(), g3 = audioCtx.createGain();
    o3.connect(g3); g3.connect(audioCtx.destination);
    o3.type = 'square';
    o3.frequency.setValueAtTime(80, t);
    o3.frequency.exponentialRampToValueAtTime(20, t + 0.4);
    g3.gain.setValueAtTime(0.4, t);
    g3.gain.exponentialRampToValueAtTime(0.01, t + 0.45);
    o3.start(t); o3.stop(t + 0.5);
  } else if (type === 'land') {
    // ポトッ - 着地音
    o.type = 'triangle';
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.12);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.01, t + 0.18);
    o.start(t); o.stop(t + 0.2);
  } else if (type === 'special') {
    // 特殊食べ物獲得音
    [600, 800, 1000, 1200].forEach((freq, i) => {
      const oi = audioCtx.createOscillator(), gi = audioCtx.createGain();
      oi.connect(gi); gi.connect(audioCtx.destination);
      oi.type = 'sine'; oi.frequency.value = freq;
      gi.gain.setValueAtTime(0, t + i * 0.08);
      gi.gain.linearRampToValueAtTime(0.4, t + i * 0.08 + 0.04);
      gi.gain.exponentialRampToValueAtTime(0.01, t + i * 0.08 + 0.2);
      oi.start(t + i * 0.08); oi.stop(t + i * 0.08 + 0.25);
    });
    return;
  }
}
