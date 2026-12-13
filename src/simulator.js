// ------------------------------------------------------------------ wasm boot
let X = null,
  mem = null;
const td = new TextDecoder();
function makeWasi() {
  const dv = () => new DataView(mem.buffer);
  const w = {
    fd_write(fd, iov, n, nw) {
      let t = 0;
      for (let i = 0; i < n; i++) t += dv().getUint32(iov + 8 * i + 4, true);
      dv().setUint32(nw, t, true);
      return 0;
    },
    fd_close: () => 0,
    fd_seek: () => 0,
    fd_read: () => 0,
    fd_fdstat_get: () => 0,
    environ_get: () => 0,
    environ_sizes_get(a, b) {
      dv().setUint32(a, 0, true);
      dv().setUint32(b, 0, true);
      return 0;
    },
    clock_time_get(id, p, out) {
      dv().setBigUint64(out, BigInt(Math.round(performance.now() * 1e6)), true);
      return 0;
    },
    random_get(p, n) {
      const u = new Uint8Array(mem.buffer, p, n);
      crypto.getRandomValues(u);
      return 0;
    },
    proc_exit(c) {
      throw new Error("exit " + c);
    },
  };
  return new Proxy(w, { get: (t, k) => t[k] || (() => 52) });
}
let wasmBytes = null;
async function loadBytes() {
  if (wasmBytes) return wasmBytes;
  if (window.embeddedFirmware) {
    wasmBytes = Uint8Array.from(atob(window.embeddedFirmware), (c) => c.charCodeAt(0));
  } else {
    const response = await fetch("firmware/simulator.wasm");
    if (!response.ok) throw Error("Firmware download failed");
    wasmBytes = await response.arrayBuffer();
  }
  return wasmBytes;
}
async function boot(theme) {
  const { instance } = await WebAssembly.instantiate(await loadBytes(), {
    wasi_snapshot_preview1: makeWasi(),
    env: { now_us: () => performance.now() * 1000 },
  });
  X = instance.exports;
  mem = X.memory;
  if (X._initialize) X._initialize();
  X.web_boot(theme | 0);
  for (const d of drones) d.slotKind = -1; // push every drone again
  pushEnv();
  logs = ["", "", "", "", "", ""];
  monHead = -1;
}

// ------------------------------------------------------------------ state
const KINDS = {
  1: {
    name: "Mavic-class",
    rf: "Wi-Fi beacon Remote ID, ch 6",
    c: "#4fc3f7",
    f0: 168,
    spl: 78,
    alt: 40,
    spd: 8,
  },
  2: {
    name: "Autel-class",
    rf: "Wi-Fi NAN Remote ID, ch 6",
    c: "#81d4fa",
    f0: 205,
    spl: 76,
    alt: 50,
    spd: 7,
  },
  3: {
    name: "Spark-class",
    rf: "own Wi-Fi AP on ch 1, no Remote ID",
    c: "#ce93d8",
    f0: 330,
    spl: 70,
    alt: 25,
    spd: 6,
  },
  4: {
    name: "Wi-Fi FPV",
    rf: "wfb-ng video, 5.8 GHz ch 157",
    c: "#f48fb1",
    f0: 470,
    spl: 82,
    alt: 15,
    spd: 16,
  },
  5: {
    name: "Analog FPV",
    rf: "analog video: no Wi-Fi to hear",
    c: "#ffcc80",
    f0: 520,
    spl: 82,
    alt: 12,
    spd: 18,
  },
  6: {
    name: "BT add-on",
    rf: "Bluetooth 4 Remote ID (add-on module)",
    c: "#a5d6a7",
    f0: 260,
    spl: 74,
    alt: 40,
    spd: 7,
  },
  7: {
    name: "BT5 LR",
    rf: "Bluetooth 5 Long Range Remote ID",
    c: "#66bb6a",
    f0: 190,
    spl: 77,
    alt: 60,
    spd: 8,
  },
  8: {
    name: "DJI + RC",
    rf: "no Remote ID; its controller talks Bluetooth (at the pilot)",
    c: "#fff176",
    f0: 300,
    spl: 72,
    alt: 30,
    spd: 6,
  },
};
let drones = []; // {slot, kind, x, y, alt, spd, f0, spl, mode, tx, ty, opx, opy, hdg, v, heard, pulse, slotKind}
let sel = -1;
let running = true,
  speed = 1,
  viewR = 350,
  logs = ["", "", "", "", "", ""],
  tab = 0;
const env = { wind: 0.1, amb: -85, crowd: 0, router: true, ac: false, batt: 3.9, spoof: false, chip: 42 };
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);

function freeSlot() {
  for (let s = 0; s < 8; s++) if (!drones.some((d) => d.slot === s)) return s;
  return -1;
}
function addDrone(kind, opts = {}) {
  const slot = freeSlot();
  if (slot < 0) return null;
  const K = KINDS[kind],
    b = opts.brg ?? rnd(0, 360),
    r = opts.r ?? Math.min(viewR * 0.85, 320);
  const x = r * Math.sin((b * Math.PI) / 180),
    y = r * Math.cos((b * Math.PI) / 180);
  const d = {
    slot,
    kind,
    x,
    y,
    alt: opts.alt ?? K.alt,
    spd: opts.spd ?? K.spd,
    f0: opts.f0 ?? K.f0 * rnd(0.93, 1.07),
    spl: opts.spl ?? K.spl,
    mode: opts.mode ?? "goto",
    tx: 0,
    ty: 0,
    opx: x * 1.06 + rnd(-15, 15),
    opy: y * 1.06 + rnd(-15, 15),
    hdg: 0,
    v: 0,
    heard: 0,
    pulse: 0,
    slotKind: -1,
  };
  if (d.mode === "goto") {
    const tb = opts.tbrg ?? rnd(0, 360),
      tr = opts.tr ?? rnd(30, 110);
    d.tx = tr * Math.sin((tb * Math.PI) / 180);
    d.ty = tr * Math.cos((tb * Math.PI) / 180);
  }
  if (opts.tx !== undefined) {
    d.tx = opts.tx;
    d.ty = opts.ty;
  }
  drones.push(d);
  capacity();
  select(drones.length - 1);
  return d;
}
function removeDrone(i) {
  const d = drones[i];
  if (!d) return;
  if (X) X.web_drone(d.slot, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  drones.splice(i, 1);
  capacity();
  select(-1);
}

// flight model: accelerate toward the commanded velocity, heading follows travel
function fly(d, dt) {
  let vx = 0,
    vy = 0;
  const r = Math.hypot(d.x, d.y);
  if (d.mode === "goto" || d.mode === "approach") {
    if (d.mode === "approach") {
      const k = Math.max(r, 1);
      d.tx = (d.x / k) * 20;
      d.ty = (d.y / k) * 20;
    }
    const dx = d.tx - d.x,
      dy = d.ty - d.y,
      L = Math.hypot(dx, dy);
    const v = Math.min(d.spd, L * 0.5);
    if (L > 0.5) {
      vx = (dx / L) * v;
      vy = (dy / L) * v;
    } else d.mode = "hover";
  } else if (d.mode === "orbit") {
    const k = Math.max(r, 1);
    vx = (d.y / k) * d.spd;
    vy = (-d.x / k) * d.spd; // clockwise round the detector
    vx += (-d.x / k) * (r - (d.orbitR || r)) * 0.1;
    vy += (-d.y / k) * (r - (d.orbitR || r)) * 0.1;
  } else if (d.mode === "leave") {
    const k = Math.max(r, 1);
    vx = (d.x / k) * d.spd;
    vy = (d.y / k) * d.spd;
  }
  // a hovering quad still drifts a little in the breeze
  const now = simMs() / 1000;
  vx += Math.sin(now * 0.3 + d.slot) * 0.25;
  vy += Math.cos(now * 0.23 + d.slot * 2) * 0.25;
  d.vx = (d.vx || 0) + (vx - (d.vx || 0)) * Math.min(1, dt * 1.5);
  d.vy = (d.vy || 0) + (vy - (d.vy || 0)) * Math.min(1, dt * 1.5);
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.v = Math.hypot(d.vx, d.vy);
  if (d.v > 0.6) d.hdg = ((Math.atan2(d.vx, d.vy) * 180) / Math.PI + 360) % 360;
  if (d.mode === "leave" && r > 2500) return false;
  return true;
}
function pushDrones() {
  for (const d of drones) {
    // throttle and tone rise a little with speed, like a real airframe
    const f0 = d.f0 * (1 + Math.min(d.v, 20) * 0.006),
      spl = d.spl + Math.min(d.v, 20) * 0.12;
    X.web_drone(d.slot, d.kind, d.x, d.y, d.alt, d.v, d.hdg, f0, spl, d.opx, d.opy);
  }
}
function pushEnv() {
  if (!X) return;
  X.web_env(env.wind, env.amb, env.ac ? 1 : 0, env.router ? 1 : 0, env.crowd);
  X.web_batt(Math.round(env.batt * 500));
  X.web_chip(env.chip);
  X.web_spoof(env.spoof ? 1 : 0, 50, -50);
}
const simMs = () => (X ? X.web_time_ms() : 0);
