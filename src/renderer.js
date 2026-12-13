const fc = $("field"),
  fx = fc.getContext("2d");
let drag = -1;
function m2px(x, y) {
  const W = fc.width,
    s = W / 2 / viewR;
  return [W / 2 + x * s, W / 2 - y * s];
}
function px2m(px, py) {
  const W = fc.width,
    s = W / 2 / viewR;
  return [(px - W / 2) / s, (W / 2 - py) / s];
}
function evtM(e) {
  const r = fc.getBoundingClientRect();
  return px2m(((e.clientX - r.left) * fc.width) / r.width, ((e.clientY - r.top) * fc.height) / r.height);
}
fc.addEventListener("pointerdown", (e) => {
  if (!e.isPrimary) return;
  audioInit();
  const [mx, my] = evtM(e),
    tol = viewR * Math.max(0.04, 36 / fc.clientWidth);
  let hit = -1,
    best = 1e9;
  drones.forEach((d, i) => {
    const q = Math.hypot(d.x - mx, d.y - my);
    if (q < tol && q < best) {
      best = q;
      hit = i;
    }
  });
  if (hit >= 0) {
    select(hit);
    drag = hit;
    fc.setPointerCapture(e.pointerId);
  } else if (sel >= 0) {
    const d = drones[sel];
    d.tx = mx;
    d.ty = my;
    d.mode = "goto";
    logEvent(KINDS[d.kind].name + " · new destination");
  }
});
fc.addEventListener("pointermove", (e) => {
  if (!e.isPrimary || drag < 0 || !drones[drag]) return;
  const d = drones[drag];
  const [mx, my] = evtM(e);
  d.x = mx;
  d.y = my;
  d.vx = d.vy = 0;
  d.mode = "hover";
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  fc.addEventListener(event, () => (drag = -1));
fc.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    zoom(e.deltaY > 0 ? 1.25 : 0.8);
  },
  { passive: false },
);
function zoom(f) {
  viewR = Math.min(1600, Math.max(40, viewR * f));
}
$("zin").onclick = () => zoom(0.8);
$("zout").onclick = () => zoom(1.25);

function niceRings() {
  const steps = [10, 25, 50, 100, 250, 500, 1000];
  return steps.filter((s) => s < viewR * 0.98 && s > viewR * 0.08);
}
function drawField(info, now) {
  const W = fc.width;
  fx.clearRect(0, 0, W, W);
  fx.fillStyle = "#0b100d";
  fx.fillRect(0, 0, W, W);
  // terrain grid
  fx.strokeStyle = "#13201a";
  fx.lineWidth = 1;
  const g = viewR > 600 ? 100 : viewR > 200 ? 50 : 10;
  for (let v = -Math.ceil(viewR / g) * g; v <= viewR; v += g) {
    let [a] = m2px(v, 0);
    fx.beginPath();
    fx.moveTo(a, 0);
    fx.lineTo(a, W);
    fx.stroke();
    let [, b] = m2px(0, v);
    fx.beginPath();
    fx.moveTo(0, b);
    fx.lineTo(W, b);
    fx.stroke();
  }
  // house + AC unit + router
  const [hx, hy] = m2px(-12, 0);
  fx.fillStyle = "#26302a";
  fx.fillRect(hx - 10, hy - 14, 20, 28);
  if (env.ac) {
    fx.fillStyle = "#ffb74d";
    fx.font = "11px IBM Plex Mono, monospace";
    fx.fillText("AC", hx - 8, hy + 26);
  }
  if (env.router) {
    const [rx, ry] = m2px(-30, 25);
    fx.fillStyle = "#4fc3f7";
    fx.beginPath();
    fx.arc(rx, ry, 3, 0, 7);
    fx.fill();
    fx.fillStyle = "#4fc3f799";
    fx.font = "11px IBM Plex Mono, monospace";
    fx.fillText("router", rx + 6, ry + 4);
  }
  if (env.spoof) {
    const [qx, qy] = m2px(50, -50);
    fx.fillStyle = "#ff8a80";
    fx.fillRect(qx - 4, qy - 4, 8, 8);
    fx.font = "11px IBM Plex Mono, monospace";
    fx.fillText("spoofer: 40 fake IDs", qx + 8, qy + 4);
  }
  // range rings
  fx.font = "12px IBM Plex Mono, monospace";
  for (const r of niceRings()) {
    const s = W / 2 / viewR;
    fx.strokeStyle = "#24352c";
    fx.beginPath();
    fx.arc(W / 2, W / 2, r * s, 0, 7);
    fx.stroke();
    fx.fillStyle = "#4a6a58";
    fx.fillText(r + " m", W / 2 + 4, W / 2 - r * s - 4);
  }
  fx.fillStyle = "#6f8f7c";
  fx.fillText("N", W / 2 - 4, 16);
  // detector's acoustic bearing estimate
  if (info && info[1] >= 0) {
    const b = (info[1] * Math.PI) / 180,
      det = info[0] > 0;
    fx.strokeStyle = det ? "#ff5252" : "#ffb74d88";
    fx.lineWidth = det ? 3 : 2;
    fx.setLineDash(det ? [] : [6, 6]);
    fx.beginPath();
    fx.moveTo(W / 2, W / 2);
    fx.lineTo(W / 2 + Math.sin(b) * W, W / 2 - Math.cos(b) * W);
    fx.stroke();
    fx.setLineDash([]);
    const lx = W / 2 + Math.sin(b) * W * 0.18,
      ly = W / 2 - Math.cos(b) * W * 0.18;
    fx.fillStyle = det ? "#ff5252" : "#ffb74d";
    fx.font = "600 13px IBM Plex Mono, monospace";
    fx.fillText(
      (det ? "CONTACT " : "tone ") + Math.round(info[1]).toString().padStart(3, "0") + "°",
      lx + 8,
      ly,
    );
  }
  // the detector itself
  fx.save();
  fx.translate(W / 2, W / 2);
  const armPx = Math.max(6, (0.11 * W) / 2 / viewR);
  fx.strokeStyle = "#cfd8dc";
  fx.lineWidth = 2;
  fx.beginPath();
  fx.moveTo(-armPx, 0);
  fx.lineTo(armPx, 0);
  fx.moveTo(0, -armPx);
  fx.lineTo(0, armPx);
  fx.stroke();
  fx.fillStyle = "#cfd8dc";
  fx.beginPath();
  fx.arc(0, 0, 4, 0, 7);
  fx.fill();
  fx.restore();
  // drones
  drones.forEach((d, i) => {
    const K = KINDS[d.kind],
      [x, y] = m2px(d.x, d.y);
    if (d.kind <= 2 || d.kind >= 6) {
      // operator (Remote ID reports it; the DJI controller sits there)
      const [ox, oy] = m2px(d.opx, d.opy);
      fx.strokeStyle = K.c + "55";
      fx.setLineDash([3, 5]);
      fx.beginPath();
      fx.moveTo(ox, oy);
      fx.lineTo(x, y);
      fx.stroke();
      fx.setLineDash([]);
      fx.fillStyle = K.c + "aa";
      fx.beginPath();
      fx.arc(ox, oy, 3, 0, 7);
      fx.fill();
    }
    if (d.mode === "goto") {
      const [tx, ty] = m2px(d.tx, d.ty);
      fx.strokeStyle = K.c + "66";
      fx.beginPath();
      fx.moveTo(tx - 5, ty - 5);
      fx.lineTo(tx + 5, ty + 5);
      fx.moveTo(tx + 5, ty - 5);
      fx.lineTo(tx - 5, ty + 5);
      fx.stroke();
    }
    if (now >= d.pulse && now - d.pulse < 350) {
      const a = (now - d.pulse) / 350;
      fx.strokeStyle = `rgba(79,195,247,${1 - a})`;
      fx.lineWidth = 1.5;
      fx.beginPath();
      fx.arc(x, y, 8 + a * 18, 0, 7);
      fx.stroke();
    }
    fx.save();
    fx.translate(x, y);
    fx.rotate((d.hdg * Math.PI) / 180);
    fx.strokeStyle = K.c;
    fx.lineWidth = 2.2;
    fx.beginPath();
    fx.moveTo(-7, -7);
    fx.lineTo(7, 7);
    fx.moveTo(7, -7);
    fx.lineTo(-7, 7);
    fx.stroke();
    fx.fillStyle = K.c;
    for (const [a, b] of [
      [-7, -7],
      [7, 7],
      [7, -7],
      [-7, 7],
    ]) {
      fx.beginPath();
      fx.arc(a, b, 3.2, 0, 7);
      fx.fill();
    }
    fx.fillStyle = "#fff";
    fx.beginPath();
    fx.moveTo(0, -11);
    fx.lineTo(3, -6);
    fx.lineTo(-3, -6);
    fx.fill();
    fx.restore();
    if (i === sel) {
      fx.strokeStyle = "#f2a33a";
      fx.lineWidth = 2;
      fx.beginPath();
      fx.arc(x, y, 15, 0, 7);
      fx.stroke();
    }
    const r = Math.hypot(d.x, d.y);
    fx.fillStyle = "#dfe6ea";
    fx.font = "12px IBM Plex Mono, monospace";
    const label = K.name + "  " + r.toFixed(0) + " m  " + d.alt + " m up";
    fx.font = "18px IBM Plex Mono, monospace";
    const width = fx.measureText(label).width;
    fx.fillText(label, x + width + 22 > W ? x - width - 16 : x + 16, Math.max(20, y - 4));
  });
}

// ------------------------------------------------------------------ device screen + LEDs
const sc = $("screen"),
  sx = sc.getContext("2d"),
  img = sx.createImageData(320, 240),
  rgba = new Uint32Array(img.data.buffer);
const lut = new Uint32Array(65536);
for (let c = 0; c < 65536; c++) {
  const r = (((c >> 11) * 255) / 31) | 0,
    g = ((((c >> 5) & 63) * 255) / 63) | 0,
    b = (((c & 31) * 255) / 31) | 0;
  lut[c] = 0xff000000 | (b << 16) | (g << 8) | r;
}
function drawScreen() {
  const fb = new Uint16Array(mem.buffer, X.web_fb(), 320 * 240);
  for (let i = 0; i < fb.length; i++) rgba[i] = lut[fb[i]];
  sx.putImageData(img, 0, 0);
  const L = new Uint8Array(mem.buffer, X.web_leds(), 12),
    els = document.querySelectorAll(".led");
  for (let i = 0; i < 4; i++) {
    let r = L[i * 3],
      g = L[i * 3 + 1],
      b = L[i * 3 + 2];
    const m = Math.max(r, g, b),
      k = m ? Math.min(3, 200 / m) : 0; // what the eye sees, not the PWM value
    const R = Math.min(255, r * k),
      G = Math.min(255, g * k),
      B = Math.min(255, b * k),
      a = Math.min(1, m / 60);
    els[i].style.background = m ? `rgb(${R | 0},${G | 0},${B | 0})` : "#111";
    els[i].style.boxShadow = m
      ? `0 0 ${6 + 14 * a}px ${2 + 5 * a}px rgba(${R | 0},${G | 0},${B | 0},${0.25 + 0.6 * a})`
      : "inset 0 0 0 2px #0006";
    els[i].style.opacity = m ? (0.35 + 0.65 * a).toFixed(2) : 1;
  }
}

// ------------------------------------------------------------------ audio: buzzer, claps, mic monitor
