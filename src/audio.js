let actx = null,
  osc = null,
  og = null,
  monOn = false,
  monNext = 0,
  monHead = -1;
function audioInit() {
  if (actx) {
    if (actx.state === "suspended") actx.resume();
    return;
  }
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    osc = actx.createOscillator();
    osc.type = "square";
    og = actx.createGain();
    og.gain.value = 0;
    const lp = actx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 5000;
    osc.connect(lp).connect(og).connect(actx.destination);
    osc.start();
  } catch (e) {
    actx = null;
  }
}
function playTones(frameSimStart) {
  const n = X.web_tone_len();
  if (!n) return;
  const ev = new Uint32Array(mem.buffer, X.web_tone_ptr(), n).slice();
  X.web_tone_clear();
  if (!actx || !$("e-sound").checked) return;
  const t0 = actx.currentTime + 0.03;
  for (let i = 0; i < ev.length; i += 2) {
    const at = t0 + Math.max(0, (ev[i] - frameSimStart) / speed / 1000);
    if (ev[i + 1]) {
      osc.frequency.setValueAtTime(ev[i + 1], at);
      og.gain.setValueAtTime(0.06, at);
    } else og.gain.setValueAtTime(0, at);
  }
}
function clapSound() {
  if (!actx) return;
  const len = actx.sampleRate * 0.06,
    b = actx.createBuffer(1, len, actx.sampleRate),
    d = b.getChannelData(0);
  for (let i = 0; i < len; i++)
    d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (actx.sampleRate * 0.008)) * 0.5;
  const s = actx.createBufferSource();
  s.buffer = b;
  s.connect(actx.destination);
  s.start();
}
function pumpMonitor() {
  const head = X.web_mon_head();
  if (monHead < 0) {
    monHead = head;
    return;
  }
  let n = (head - monHead + 48000) % 48000;
  if (!n) return;
  const buf = new Float32Array(mem.buffer, X.web_mon_ptr(), 48000);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = buf[(monHead + i) % 48000];
  monHead = head;
  feedSpectrum(out);
  if (!monOn || !actx || speed !== 1 || !running) return;
  // the mics are quiet (-70 dBFS for a drone 30 m out): lift it to listening level, soft-clipped
  const ab = actx.createBuffer(1, n, 48000),
    ch = ab.getChannelData(0);
  for (let i = 0; i < n; i++) ch[i] = Math.tanh(out[i] * 400);
  const src = actx.createBufferSource();
  src.buffer = ab;
  src.connect(actx.destination);
  const t = Math.max(actx.currentTime + 0.08, monNext);
  src.start(t);
  monNext = t + n / 48000;
}

// spectrogram of the N mic (0..2 kHz), always running
const sp = $("spec"),
  spx = sp.getContext("2d");
let specBuf = new Float32Array(0),
  specCol = 0;
spx.fillStyle = "#050607";
spx.fillRect(0, 0, sp.width, sp.height);
function feedSpectrum(chunk) {
  const nb = new Float32Array(specBuf.length + chunk.length);
  nb.set(specBuf);
  nb.set(chunk, specBuf.length);
  specBuf = nb;
  while (specBuf.length >= 4096) {
    spectrumColumn(specBuf.subarray(0, 4096));
    specBuf = specBuf.slice(2400);
  }
}
function spectrumColumn(x) {
  const N = 4096,
    re = new Float32Array(N),
    im = new Float32Array(N);
  for (let i = 0; i < N; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
  for (let i = 1, j = 0; i < N; i++) {
    let b = N >> 1;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
    }
  }
  for (let len = 2; len <= N; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < N; i += len)
      for (let k = 0; k < len / 2; k++) {
        const c = Math.cos(a * k),
          s = Math.sin(a * k),
          ur = re[i + k],
          ui = im[i + k],
          vr = re[i + k + len / 2] * c - im[i + k + len / 2] * s,
          vi = re[i + k + len / 2] * s + im[i + k + len / 2] * c;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
      }
  }
  const H = sp.height,
    binHz = 48000 / N,
    maxBin = Math.floor(2000 / binHz);
  spx.drawImage(sp, -1, 0);
  for (let y = 0; y < H; y++) {
    const b = Math.floor((1 - y / H) * maxBin);
    const p = re[b] * re[b] + im[b] * im[b];
    const db = 10 * Math.log10(p + 1e-20) + 10; // relative
    const v = Math.max(0, Math.min(1, (db + 95) / 45));
    spx.fillStyle = `rgb(${Math.round(255 * Math.min(1, v * 1.6))},${Math.round(200 * v * v)},${Math.round(90 * (1 - v) * v * 3)})`;
    spx.fillRect(sp.width - 1, y, 1, 1);
  }
}
