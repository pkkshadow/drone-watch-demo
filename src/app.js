// ------------------------------------------------------------------ main loop
let last = performance.now(),
  infoArr = null,
  statAt = 0;
let carry = 0,
  dirty = true;
function frame(now) {
  requestAnimationFrame(frame);
  if (!X || document.hidden || (!running && !dirty)) {
    last = now;
    return;
  }
  dirty = false;
  const dtReal = Math.max(0, Math.min(100, now - last));
  last = now;
  const frameSimStart = simMs();
  if (running) {
    let budget = Math.min(250, dtReal * speed + carry);
    while (budget >= 1) {
      const chunk = Math.min(20, Math.floor(budget));
      for (let i = drones.length - 1; i >= 0; i--) if (!fly(drones[i], chunk / 1000)) removeDrone(i);
      pushDrones();
      X.web_step(chunk);
      budget -= chunk;
    }
    carry = budget;
  }
  for (const d of drones) {
    const h = X.web_drone_heard(d.slot);
    if (h > d.heard) {
      d.heard = h;
      d.pulse = now;
    }
  }
  infoArr = new Float32Array(mem.buffer, X.web_info(), 32).slice();
  drawScreen();
  playTones(frameSimStart);
  pumpMonitor();
  pullLogs();
  if (!running || now - statAt > 250) {
    statAt = now;
    $("clock").textContent = `t = ${(simMs() / 1000).toFixed(1)} s`;
    const i = infoArr,
      ch = i[6];
    $("ovl").textContent =
      `C5 on ch ${ch}${ch > 14 ? " (5 GHz)" : ""} · BLE scanning · mics ${i[7] ? "running" : "starting"}`;
    $("stat").innerHTML = "";
    const add = (k, v) => {
      const s = document.createElement("span");
      s.title = glossary[k] || "";
      s.textContent = k + " ";
      const b = document.createElement("b");
      b.textContent = v;
      s.append(b);
      $("stat").append(s);
    };
    add("acoustic", i[0] ? "CONTACT" : "listening");
    add("SNR", i[3].toFixed(1) + " dB");
    add("HARM", i[4].toFixed(1) + " dB");
    add("tone", i[5] > 0 ? i[5].toFixed(0) + " Hz" : "—");
    add("frames heard", String(i[9] | 0));
    add("UART drops", String(i[8] | 0));
    add("fan", i[19] ? "on" : "off");
    add("mesh texts", String(i[26] | 0));
    if (i[22]) add("ID flood", (i[23] | 0) + " dropped");
    if (i[25]) add("machines learned", String(i[25] | 0));
    if (sel >= 0) inspKv();
  }
  drawField(infoArr, now);
  captureFrame(now);
}

let initialSetup,
  starting = false;
async function restart(name, custom = null, reboot = false) {
  if (starting) return;
  starting = true;
  stopRecording();
  releaseInputs();
  silence();
  const theme = reboot && X ? new Float32Array(mem.buffer, X.web_info(), 32)[11] : 0;
  X = null;
  $("loader").close();
  $("loader").showModal();
  $("message").textContent = "Starting firmware…";
  $("retry").hidden = true;
  try {
    if (!reboot) {
      $("preset").value = name;
      if (custom) applySetup(custom);
      else {
        for (const id of ["e-batt", "e-chip"]) {
          $(id).value = $(id).defaultValue;
          $(id).dispatchEvent(new Event("input"));
        }
        $("e-mon").value = "-1";
        loadPreset(name);
      }
      initialSetup = setup();
    }
    await boot(theme);
    for (const d of drones) {
      d.heard = 0;
      d.pulse = -1000;
    }
    monOn = +$("e-mon").value >= 0;
    if (monOn) X.web_mon_mic(+$("e-mon").value);
    monNext = 0;
    knobAngle = 0;
    $("knobI").style.transform = "";
    specBuf = new Float32Array(0);
    spx.clearRect(0, 0, sp.width, sp.height);
    $("term").textContent = "";
    $("events").replaceChildren();
    $("link").hidden = true;
    capacity();
    carry = 0;
    dirty = true;
    last = performance.now();
    statAt = -Infinity;
    logEvent(reboot ? "Boards rebooted" : $("preset").selectedOptions[0].textContent + " loaded");
    $("loader").close();
  } catch (error) {
    X = null;
    wasmBytes = null;
    $("message").textContent = "Unable to start the firmware. " + error.message;
    $("retry").hidden = false;
    $("retry").onclick = () => restart(name, custom, reboot);
  } finally {
    starting = false;
  }
}
$("loader").oncancel = (e) => e.preventDefault();
$("preset").onchange = () => {
  if (location.hash && location.protocol !== "file:")
    history.replaceState(null, "", location.pathname + location.search);
  restart($("preset").value);
};
$("reset").onclick = () => restart($("preset").value, initialSetup);
$("reboot").onclick = () => restart($("preset").value, null, true);
window.addEventListener("hashchange", () => {
  const data = fromURL();
  if (location.hash.startsWith("#setup=")) restart(data ? "custom" : "approach", data);
});
const incoming = fromURL();
restart(incoming ? "custom" : "approach", incoming);
requestAnimationFrame(frame);
