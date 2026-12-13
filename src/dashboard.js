const all = (selector) => document.querySelectorAll(selector);
const glossary = {
  SNR: "Signal-to-noise ratio in decibels",
  HARM: "Harmonic score in decibels",
  "UART drops": "Messages lost on the serial link between boards",
  "mesh texts": "Simulated messages to the mesh radio",
};
let toastTimer;
function notify(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3000);
}
function logEvent(text) {
  const item = document.createElement("li"),
    time = document.createElement("time");
  time.textContent = (simMs() / 1000).toFixed(1) + " s";
  item.append(time, text);
  $("events").prepend(item);
  if ($("events").childElementCount > 120) $("events").lastChild.remove();
}
$("advanced").addEventListener("change", (e) => {
  if (!e.isTrusted || !e.target.id) return;
  const label = e.target.labels?.[0]?.textContent.trim();
  if (!label) return;
  const value = e.target.type === "checkbox" ? (e.target.checked ? "on" : "off") : e.target.value;
  logEvent(label + " · " + value);
});
$("e-sound").addEventListener("change", () => {
  if (!$("e-sound").checked) silence();
  else audioInit();
});
function capacity() {
  const full = drones.length >= 8;
  $("capacity").textContent = drones.length + "/8" + (full ? " · Field full" : "");
  all("[data-add]").forEach((b) => (b.disabled = full));
}
function setRunning(value) {
  running = value;
  last = performance.now();
  $("run").setAttribute("aria-pressed", String(value));
  $("run").textContent = value ? "Ⅱ Pause" : "▶ Run";
  if (!value) silence();
  logEvent(value ? "Resumed" : "Paused");
}
function silence() {
  if (og) {
    og.gain.cancelScheduledValues(0);
    og.gain.value = 0;
  }
}
function releaseInputs() {
  keyDown.clear();
  pin(PIN_SW, false);
  pin(PIN_K0, false);
  for (const id of ["knob", "psh", "k0"]) $(id).classList.remove("down");
  $("knob").dataset.push = "0";
  drag = -1;
}
sc.addEventListener("blur", releaseInputs);
window.addEventListener("blur", releaseInputs);
$("knob").addEventListener("pointercancel", knobUp);
for (const id of ["knob", "psh", "k0"]) {
  const button = $(id);
  const press = (e, down) => {
    if (!["Enter", " "].includes(e.key)) return;
    e.preventDefault();
    if (e.repeat) return;
    button.classList.toggle("down", down);
    pin(id === "k0" ? PIN_K0 : PIN_SW, down);
    if (down) audioInit();
  };
  button.onkeydown = (e) => press(e, true);
  button.onkeyup = (e) => press(e, false);
  button.onblur = releaseInputs;
}
document.addEventListener("visibilitychange", () => {
  last = performance.now();
  releaseInputs();
  if (document.hidden) {
    voice?.cancel();
    silence();
    pauseReplay();
    if (actx?.state === "running") actx.suspend();
  } else {
    if (actx?.state === "suspended") actx.resume();
    dirty = true;
  }
});
for (const event of [
  "click",
  "input",
  "change",
  "pointerdown",
  "wheel",
  "keydown",
  "keyup",
  "pointerup",
  "pointermove",
]) {
  document.addEventListener(
    event,
    () => {
      if (event !== "pointermove" || drag >= 0) dirty = true;
    },
    true,
  );
}
$("add").onclick = () => {
  $("picker").hidden = !$("picker").hidden;
  $("add").textContent = $("picker").hidden ? "＋ Add drone" : "Close list";
};
function mark(group, active) {
  all(group).forEach((b) => b.setAttribute("aria-pressed", String(b === active)));
}
function pane(name) {
  document.body.dataset.pane = name;
  mark("button[data-pane]", document.querySelector('button[data-pane="' + name + '"]'));
  if (name === "settings") $("advanced").open = true;
}
all("button[data-pane]").forEach(
  (b) =>
    (b.onclick = () => {
      endTour();
      pane(b.dataset.pane);
      window.scrollTo(0, 0);
    }),
);
function panel(name) {
  all("[data-panel]").forEach((b) => {
    const active = b.dataset.panel === name;
    b.setAttribute("aria-pressed", String(active));
    $(b.dataset.panel).hidden = !active;
  });
  if (name === "library") refreshLibrary();
}
all("[data-panel]").forEach((b) => (b.onclick = () => panel(b.dataset.panel)));
$("replays").onclick = () => panel("library");
pane("device");
panel("timeline");
function present(on) {
  endTour();
  document.body.classList.toggle("present", on);
  $("present").textContent = on ? "Exit" : "Present";
  if (on) {
    pane("device");
    window.scrollTo(0, 0);
  }
}
$("present").onclick = () => present(!document.body.classList.contains("present"));
function expand(on) {
  document.body.classList.toggle("expanded", on);
  $("full").textContent = on ? "Collapse" : "Expand ⤢";
}
$("full").onclick = async () => {
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.body.classList.contains("expanded")) return expand(false);
  try {
    await $("preview").requestFullscreen();
  } catch {
    expand(true);
  }
};
document.onfullscreenchange = () => expand(Boolean(document.fullscreenElement));
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || document.querySelector("dialog[open]")) return;
  if (document.body.classList.contains("expanded")) expand(false);
  else if (document.body.classList.contains("present")) present(false);
  else endTour();
});
const partNotes = [
  "The 320 × 240 display shows the firmware interface. The four lights beneath it mirror the unit’s LEDs.",
  "Turn the encoder to move through items. Push to select. Tap K0 to cycle screens or hold it to return home.",
  "The enclosure houses a custom carrier board and a cooling fan. This drawing groups parts by function and is not to scale.",
  "The main board runs the screen, buttons, lights, buzzer and microphone interface.",
  "The Wi-Fi board has its own firmware and serial console. Choose C5 USB in Console to see its output.",
  "The Bluetooth board also has its own firmware. Its serial output is under BLE USB in Console.",
];
all("[data-part]").forEach(
  (b) =>
    (b.onclick = () => {
      mark("[data-part]", b);
      $("description").textContent = partNotes[b.dataset.part];
    }),
);
all("[data-close]").forEach((b) => (b.onclick = () => b.closest("dialog").close()));
$("hardware").onclick = () => {
  endTour();
  document.querySelector("[data-part]").click();
  $("parts").showModal();
};
$("help").onclick = () => $("intro").showModal();
$("introClose").onclick = () => $("intro").close();
$("explore").onclick = () => {
  $("intro").close();
  $("hardware").click();
};
$("startTour").onclick = () => {
  $("intro").close();
  $("guide").click();
};
const steps = [
  [
    "device",
    "preview",
    "Device",
    "This is the firmware display. Tap the orange K0 button to change pages or hold it to return home. On a keyboard, focus the screen and use Space.",
  ],
  [
    "field",
    "map",
    "Field",
    "The map shows the simulated world. Select a colored drone to see its settings, then click a destination or drag it.",
  ],
  [
    "settings",
    "advanced",
    "Settings",
    "Change the wind or battery level here. Reset returns the entire scenario to its starting state.",
  ],
  [
    "console",
    "console",
    "Timeline",
    "Record a short visual replay here. Use Sessions to save a setup or copy a link. Console shows the boards’ text output.",
  ],
];
let step = -1,
  narrate = false;
const voice = window.speechSynthesis;
function speakStep() {
  if (voice && narrate) voice.speak(new SpeechSynthesisUtterance($("story").textContent));
}
$("speak").hidden = !voice;
function showStep(n) {
  voice?.cancel();
  document.querySelector(".highlight")?.classList.remove("highlight");
  step = n;
  const [tabName, target, title, description] = steps[n];
  pane(tabName);
  if (tabName === "console") panel("timeline");
  $("tour").hidden = false;
  $("step").textContent = n + 1 + " / 4 · " + title;
  $("story").textContent = description;
  speakStep();
  $("back").disabled = n === 0;
  $("next").textContent = n === 3 ? "Finish" : "Next";
  $(target).classList.add("highlight");
  mark(".brand nav button", $("guide"));
  // Keep the instructions close to the active panel on long pages.
  if (target === "map") $("map").prepend($("tour"));
  else $(target).before($("tour"));
  $("tour").style.scrollMarginTop = $("bar").offsetHeight + 16 + "px";
  $("tour").scrollIntoView();
}
function endTour() {
  if (step < 0) return;
  voice?.cancel();
  step = -1;
  narrate = false;
  $("speak").textContent = "Read aloud";
  $("tour").hidden = true;
  $("bar").after($("tour"));
  document.querySelector(".highlight")?.classList.remove("highlight");
  mark(".brand nav button", $("sandbox"));
}
$("guide").onclick = () => showStep(0);
$("sandbox").onclick = () => {
  endTour();
  pane("device");
  window.scrollTo(0, 0);
};
$("speak").onclick = () => {
  voice.cancel();
  narrate = !narrate;
  $("speak").textContent = narrate ? "Mute narration" : "Read aloud";
  speakStep();
};
$("next").onclick = () => (step === 3 ? $("sandbox").click() : showStep(step + 1));
$("back").onclick = () => showStep(step - 1);
$("end").onclick = endTour;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  $("install").hidden = false;
  $("install").onclick = () => {
    e.prompt();
    $("install").hidden = true;
  };
});
if (location.protocol === "file:") $("offline").textContent = "Standalone file · offline";
else if ("serviceWorker" in navigator) {
  navigator.serviceWorker
    .register("./sw.js")
    .then(() => navigator.serviceWorker.ready)
    .then(() => ($("offline").textContent = "Ready offline"))
    .catch(() => ($("offline").textContent = "Offline cache unavailable"));
} else $("offline").textContent = "Offline installation unavailable";
