// A setup describes starting conditions. Firmware state stays inside WebAssembly.
const droneFields = [
  "kind",
  "x",
  "y",
  "alt",
  "spd",
  "f0",
  "spl",
  "tx",
  "ty",
  "opx",
  "opy",
  "mode",
  "orbitR",
  "vx",
  "vy",
  "hdg",
  "v",
];
function setup() {
  return {
    version: 2,
    env: { ...env },
    viewR,
    speed,
    sound: $("e-sound").checked,
    mic: +$("e-mon").value,
    drones: drones.map((d) => Object.fromEntries(droneFields.map((k) => [k, d[k] ?? 0]))),
  };
}
function validate(data) {
  function check(ok) {
    if (!ok) throw Error("Unsupported setup");
  }
  const within = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
  check(data.version === 2 && Array.isArray(data.drones) && data.drones.length <= 8);
  check(within(data.viewR, 40, 1600) && [1, 2, 4, 8].includes(data.speed));
  check(typeof data.sound === "boolean" && [-1, 0, 1, 2, 3].includes(data.mic));
  for (const key of Object.keys(env)) {
    const value = data.env[key],
      el = $("e-" + key);
    check(el.type === "checkbox" ? typeof value === "boolean" : within(value, +el.min, +el.max));
  }
  for (const d of data.drones) {
    check(Number.isInteger(d.kind) && KINDS[d.kind]);
    check(["approach", "leave", "hover", "goto", "orbit"].includes(d.mode));
    for (const k of droneFields) {
      if (k === "mode") continue;
      const el = $("d-" + k);
      check(el ? within(d[k], +el.min, +el.max) : within(d[k], -10000, 10000));
    }
  }
  return data;
}
function applySetup(data) {
  clearAll();
  for (const k of Object.keys(env)) {
    const input = $("e-" + k);
    if (input.type === "checkbox") input.checked = data.env[k];
    else input.value = data.env[k];
    input.dispatchEvent(new Event(input.type === "checkbox" ? "change" : "input"));
  }
  viewR = data.viewR;
  document.querySelector('[data-s="' + data.speed + '"]').click();
  $("e-sound").checked = data.sound;
  $("e-mon").value = data.mic;
  for (const params of data.drones) {
    const d = addDrone(params.kind);
    for (const k of droneFields) d[k] = params[k];
  }
  select(-1);
}
function fromURL() {
  if (!location.hash.startsWith("#setup=")) return null;
  try {
    const encoded = location.hash.slice(7);
    if (encoded.length > 16000) throw Error();
    return validate(JSON.parse(atob(encoded)));
  } catch {
    notify("Could not load this setup. Opening Approach.");
    return null;
  }
}
$("share").onclick = async () => {
  const url = new URL(location.href);
  $("link").hidden = true;
  url.hash = "setup=" + btoa(JSON.stringify(setup()));
  if (url.protocol === "file:") {
    notify("Open the hosted app to share a public link.");
    return;
  }
  $("link").value = url.href;
  try {
    await navigator.clipboard.writeText(url.href);
    notify(
      ["localhost", "127.0.0.1"].includes(url.hostname)
        ? "Local setup link copied · works on this computer"
        : "Setup link copied",
    );
  } catch {
    $("link").hidden = false;
    $("link").select();
    notify("Copy the selected link");
  }
};

// Index keys carry titles so listing recordings never loads their frames.
let database;
function storage(action, key, value) {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("drone-watch-v2", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sessions");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database.then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(
          "sessions",
          ["get", "getAllKeys"].includes(action) ? "readonly" : "readwrite",
        );
        const store = tx.objectStore("sessions");
        const req =
          action === "put"
            ? store.put(value, key)
            : action === "getAllKeys"
              ? store.getAllKeys()
              : store[action](key);
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject(tx.error);
      }),
  );
}
async function saveSession(type, value) {
  const name = $("name").value.trim() || $("preset").selectedOptions[0].textContent;
  try {
    await storage("put", [Date.now(), type, name], value);
    $("name").value = "";
    notify(type + " saved");
    refreshLibrary();
  } catch {
    notify("Save failed. Check browser storage and free space.");
  }
}
$("save").onclick = () => saveSession("Setup", setup());
async function refreshLibrary() {
  const list = $("saved");
  try {
    const keys = await storage("getAllKeys");
    list.textContent = keys.length ? "" : "No saved sessions yet.";
    for (const key of keys.reverse()) {
      const [time, type, name] = key,
        row = document.createElement("div");
      row.className = "row";
      const title = document.createElement("span");
      title.className = "grow";
      title.textContent = type + " · " + name + " · " + new Date(time).toLocaleString();
      const open = document.createElement("button"),
        remove = document.createElement("button");
      open.textContent = type === "Setup" ? "Load" : "Replay";
      open.onclick = async () => {
        try {
          const data = await storage("get", key);
          if (type === "Setup") {
            validate(data);
            if (location.hash && location.protocol !== "file:")
              history.replaceState(null, "", location.pathname + location.search);
            await restart("custom", data);
            pane("device");
            window.scrollTo(0, 0);
          } else openReplay(data);
        } catch {
          notify("Could not load this session");
        }
      };
      remove.textContent = "Delete";
      remove.onclick = async () => {
        if (!confirm("Delete " + name + " from this browser?")) return;
        try {
          await storage("delete", key);
          refreshLibrary();
        } catch {
          notify("Could not remove session");
        }
      };
      row.append(title, open, remove);
      list.append(row);
    }
  } catch {
    list.textContent = "Local storage unavailable in this browser.";
  }
}

function composite() {
  const canvas = document.createElement("canvas");
  canvas.width = 1152;
  canvas.height = 604;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0d1218";
  ctx.fillRect(0, 0, 1152, 604);
  ctx.fillStyle = "#ffb044";
  ctx.font = "700 26px Saira Semi Condensed, sans-serif";
  ctx.fillText("DRONE WATCH   /   SIMULATED DATA", 24, 40);
  ctx.fillStyle = "#dce6ef";
  ctx.font = "18px IBM Plex Mono,monospace";
  ctx.fillText(
    $("preset").selectedOptions[0].textContent + "   ·   " + (simMs() / 1000).toFixed(1) + " s",
    700,
    40,
  );
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sc, 24, 66, 640, 480);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(fc, 685, 66, 444, 444);
  ctx.fillText(drones.length + " / 8 drones", 685, 544);
  all(".led").forEach((el, i) => {
    ctx.fillStyle = getComputedStyle(el).backgroundColor;
    ctx.beginPath();
    ctx.arc(280 + i * 38, 570, 9, 0, Math.PI * 2);
    ctx.fill();
  });
  return canvas;
}
$("shot").onclick = () => {
  const a = document.createElement("a");
  a.href = composite().toDataURL();
  a.download = "drone-watch-" + simMs() + ".png";
  a.click();
};
let frames = null,
  nextFrame = 0;
function captureFrame(now) {
  if (!frames || !running || now < nextFrame) return;
  frames.push(composite().toDataURL("image/webp", 0.88));
  nextFrame = now + 500;
  $("duration").textContent = (frames.length / 2).toFixed(1) + " / 60 s";
  if (frames.length === 120) stopRecording();
}
function stopRecording() {
  if (!frames) return;
  const clip = frames;
  frames = null;
  $("record").textContent = "● Record";
  $("duration").textContent = "Silent replay · 2 fps · up to 60 seconds";
  logEvent("Recording stopped");
  if (clip.length) saveSession("Recording", clip);
}
$("record").onclick = () => {
  if (frames) return stopRecording();
  if (!running) setRunning(true);
  frames = [];
  nextFrame = 0;
  $("record").textContent = "■ Stop & save";
  logEvent("Recording started");
  captureFrame(performance.now());
};
let replay = [],
  timer,
  resumeAfterReplay;
function seek(i) {
  $("seek").value = i;
  $("still").src = replay[i];
  $("position").textContent = (i / 2).toFixed(1) + " / " + (replay.length / 2).toFixed(1) + " s";
}
function pauseReplay() {
  clearInterval(timer);
  timer = null;
  $("play").textContent = "Play";
}
function openReplay(clip) {
  stopRecording();
  resumeAfterReplay = running;
  if (running) setRunning(false);
  replay = clip;
  $("seek").max = replay.length - 1;
  seek(0);
  $("player").showModal();
  $("play").click();
}
$("seek").oninput = () => {
  pauseReplay();
  seek(+$("seek").value);
};
$("play").onclick = () => {
  if (timer) return pauseReplay();
  if (+$("seek").value === replay.length - 1) seek(0);
  $("play").textContent = "Pause";
  timer = setInterval(() => {
    const next = +$("seek").value + 1;
    if (next < replay.length) seek(next);
    else pauseReplay();
  }, 500);
};
$("player").onclose = () => {
  pauseReplay();
  replay = [];
  $("still").removeAttribute("src");
  if (resumeAfterReplay) setRunning(true);
};
