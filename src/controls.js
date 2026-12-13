// ------------------------------------------------------------------ inputs to the unit
const PIN_K0 = 7,
  PIN_SW = 6;
function pin(p, down) {
  if (X) X.web_pin(p, down ? 0 : 1);
}
let knobAngle = 0;
function turn(dir) {
  if (!X) return;
  X.web_enc(dir);
  knobAngle += dir * 18;
  $("knobI").style.transform = `rotate(${knobAngle}deg)`;
}
function holdable(el, p, cls) {
  const dn = (e) => {
    e.preventDefault();
    el.classList.add("down");
    pin(p, true);
    audioInit();
  };
  const up = () => {
    el.classList.remove("down");
    pin(p, false);
  };
  el.addEventListener("pointerdown", dn);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointerleave", up);
  el.addEventListener("pointercancel", up);
}
holdable($("k0"), PIN_K0);
holdable($("psh"), PIN_SW);
$("knob").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  audioInit();
  const r = e.currentTarget.getBoundingClientRect(),
    x = (e.clientX - r.left) / r.width - 0.5,
    y = (e.clientY - r.top) / r.height - 0.5;
  if (Math.hypot(x, y) < 0.22) {
    e.currentTarget.classList.add("down");
    pin(PIN_SW, true);
    e.currentTarget.dataset.push = 1;
  } else turn(x > 0 ? 1 : -1);
});
const knobUp = (e) => {
  if (e.currentTarget.dataset.push === "1") {
    e.currentTarget.dataset.push = 0;
    e.currentTarget.classList.remove("down");
    pin(PIN_SW, false);
  }
};
$("knob").addEventListener("pointerup", knobUp);
$("knob").addEventListener("pointerleave", knobUp);
$("ccw").onclick = () => turn(-1);
$("cw").onclick = () => turn(1);
$("screen").addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    turn(e.deltaY > 0 ? 1 : -1);
  },
  { passive: false },
);
$("knob").addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    turn(e.deltaY > 0 ? 1 : -1);
  },
  { passive: false },
);
const keyDown = new Set();
$("screen").addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    turn(1);
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    turn(-1);
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (keyDown.has(e.key)) return;
    keyDown.add(e.key);
    audioInit();
    if (e.key === "Enter") {
      pin(PIN_SW, true);
      $("knob").classList.add("down");
    } else {
      pin(PIN_K0, true);
      $("k0").classList.add("down");
    }
  }
});
$("screen").addEventListener("keyup", (e) => {
  if (!keyDown.has(e.key)) return;
  keyDown.delete(e.key);
  if (e.key === "Enter") {
    pin(PIN_SW, false);
    $("knob").classList.remove("down");
  } else {
    pin(PIN_K0, false);
    $("k0").classList.remove("down");
  }
});
$("screen").addEventListener("pointerdown", () => $("screen").focus());
document.querySelectorAll("[data-clap]").forEach(
  (b) =>
    (b.onclick = () => {
      if (!X) return;
      audioInit();
      const a = +b.dataset.clap,
        w = (rnd(-6, 6) * Math.PI) / 180,
        ang = (a * Math.PI) / 2 + w;
      X.web_snap(0.6 * Math.sin(ang), 0.6 * Math.cos(ang), rnd(-0.04, 0.06));
      clapSound();
    }),
);

// serial
document.querySelectorAll(".tabs .btn").forEach(
  (b) =>
    (b.onclick = () => {
      tab = +b.dataset.t;
      document.querySelectorAll(".tabs .btn").forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      $("term").textContent = logs[tab];
      $("term").scrollTop = 1e9;
    }),
);
function sendSerial(s) {
  if (!X) return;
  for (const ch of s) X.web_serial(ch.charCodeAt(0));
}
$("ssend").onclick = () => {
  sendSerial($("sin").value);
  $("sin").value = "";
};
$("sin").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    sendSerial($("sin").value);
    $("sin").value = "";
  }
});
document.querySelectorAll("[data-key]").forEach((b) => (b.onclick = () => sendSerial(b.dataset.key)));
function pullLogs() {
  for (let w = 0; w < 6; w++) {
    const n = X.web_log_len(w);
    if (!n) continue;
    const s = td.decode(new Uint8Array(mem.buffer, X.web_log_ptr(w), n));
    X.web_log_clear(w);
    logs[w] += s;
    if (logs[w].length > 120000) logs[w] = logs[w].slice(-80000);
    if (w === tab) {
      const t = $("term"),
        atEnd = t.scrollTop + t.clientHeight >= t.scrollHeight - 30;
      t.textContent = logs[w];
      if ($("follow").checked || atEnd) t.scrollTop = t.scrollHeight;
    }
  }
}

// ------------------------------------------------------------------ run controls
$("run").onclick = () => setRunning(!running);
document.querySelectorAll("#speeds .btn").forEach(
  (b) =>
    (b.onclick = () => {
      speed = +b.dataset.s;
      logEvent("Speed ×" + speed);
      document
        .querySelectorAll("#speeds .btn")
        .forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    }),
);
// environment
function bindRange(id, out, fmt, set) {
  const el = $(id);
  const upd = () => {
    set(+el.value);
    $(out).textContent = fmt(+el.value);
    pushEnv();
  };
  el.addEventListener("input", upd);
  upd();
}
bindRange(
  "e-wind",
  "o-wind",
  (v) => (v < 0.05 ? "calm" : v < 0.25 ? "breeze" : v < 0.6 ? "windy" : "gusty"),
  (v) => (env.wind = v),
);
bindRange(
  "e-amb",
  "o-amb",
  (v) => v + " dBFS",
  (v) => (env.amb = v),
);
bindRange(
  "e-crowd",
  "o-crowd",
  (v) => (v === 0 ? "none" : Math.round(v * 25) + " /s"),
  (v) => (env.crowd = v),
);
bindRange(
  "e-batt",
  "o-batt",
  (v) => v.toFixed(2) + " V",
  (v) => (env.batt = v),
);
$("e-router").onchange = (e) => {
  env.router = e.target.checked;
  pushEnv();
};
$("e-ac").onchange = (e) => {
  env.ac = e.target.checked;
  pushEnv();
};
$("e-spoof").onchange = (e) => {
  env.spoof = e.target.checked;
  pushEnv();
};
bindRange(
  "e-chip",
  "o-chip",
  (v) => v + " °C",
  (v) => (env.chip = v),
);
$("e-mon").onchange = (e) => {
  const m = +e.target.value;
  if (X && m >= 0) X.web_mon_mic(m);
  audioInit();
  monOn = m >= 0;
  monNext = 0;
};

// add / select / inspector
document.querySelectorAll("[data-add]").forEach(
  (b) =>
    (b.onclick = () => {
      const d = addDrone(+b.dataset.add);
      if (d) {
        logEvent("Added " + KINDS[d.kind].name);
        if (matchMedia("(max-width:800px)").matches) $("add").click();
      }
    }),
);
function select(i) {
  sel = i;
  $("inspEmpty").hidden = i >= 0;
  $("inspBody").hidden = i < 0;
  if (i < 0) return;
  const d = drones[i];
  $("d-alt").value = d.alt;
  $("d-spd").value = d.spd;
  $("d-f0").value = Math.round(d.f0);
  $("d-spl").value = d.spl;
  inspOut();
}
function inspOut() {
  const d = drones[sel];
  if (!d) return;
  $("o-alt").textContent = d.alt + " m";
  $("o-spd").textContent = (+d.spd).toFixed(1) + " m/s";
  $("o-f0").textContent = Math.round(d.f0) + " Hz";
  $("o-spl").textContent = d.spl + " dB";
}
[
  ["d-alt", "alt"],
  ["d-spd", "spd"],
  ["d-f0", "f0"],
  ["d-spl", "spl"],
].forEach(([id, k]) =>
  $(id).addEventListener("input", (e) => {
    const d = drones[sel];
    if (d) {
      d[k] = +e.target.value;
      inspOut();
    }
  }),
);
document.querySelectorAll("[data-mode]").forEach(
  (b) =>
    (b.onclick = () => {
      const d = drones[sel];
      if (!d) return;
      d.mode = b.dataset.mode;
      logEvent(KINDS[d.kind].name + " · " + d.mode);
      d.orbitR = Math.hypot(d.x, d.y);
    }),
);
$("remove").onclick = () => {
  if (sel >= 0) {
    logEvent("Removed " + KINDS[drones[sel].kind].name);
    removeDrone(sel);
  }
};
function inspKv() {
  const d = drones[sel];
  if (!d || !X) return;
  const K = KINDS[d.kind],
    r = Math.hypot(d.x, d.y),
    brg = ((Math.atan2(d.x, d.y) * 180) / Math.PI + 360) % 360;
  let id = "";
  const p = X.web_drone_id(d.slot);
  const u8 = new Uint8Array(mem.buffer, p, 24);
  let n = 0;
  while (n < 24 && u8[n]) n++;
  id = td.decode(u8.slice(0, n));
  const m = new Uint8Array(mem.buffer, X.web_drone_mac(d.slot), 6);
  const mac = Array.from(m, (v) => v.toString(16).padStart(2, "0").toUpperCase()).join(":");
  const rows = [
    ["type", K.name],
    ["radio", K.rf],
    ["ID", id || "—"],
    [d.kind >= 6 ? "BT address" : "MAC", d.kind === 5 ? "—" : mac],
    ["range", `${r.toFixed(0)} m, bearing ${brg.toFixed(0)}°`],
    ["speed", `${d.v.toFixed(1)} m/s, heading ${d.hdg.toFixed(0)}°`],
    ["mode", d.mode],
    ["frames heard", d.kind === 5 ? "—" : String(X.web_drone_heard(d.slot))],
  ];
  $("inspKv").innerHTML = "";
  for (const [k, v] of rows) {
    const a = document.createElement("span");
    a.textContent = k;
    const b = document.createElement("span");
    b.textContent = v;
    $("inspKv").append(a, b);
  }
}

// ------------------------------------------------------------------ field map
