// ------------------------------------------------------------------ scenarios
function clearAll() {
  while (drones.length) removeDrone(0);
}
function loadPreset(p) {
  clearAll();
  const set = (w, amb, crowd, router, ac, spoof = false) => {
    $("e-wind").value = w;
    $("e-amb").value = amb;
    $("e-crowd").value = crowd;
    $("e-router").checked = router;
    $("e-ac").checked = ac;
    $("e-spoof").checked = spoof;
    ["e-wind", "e-amb", "e-crowd"].forEach((id) => $(id).dispatchEvent(new Event("input")));
    env.router = router;
    env.ac = ac;
    env.spoof = spoof;
    pushEnv();
  };
  if (p === "approach") {
    set(0.1, -85, 0, true, false);
    viewR = 350;
    addDrone(1, { brg: 45, r: 320, tbrg: 45, tr: 25, spd: 6 });
    addDrone(2, { brg: 200, r: 150, mode: "hover", alt: 60 });
    addDrone(3, { brg: 120, r: 80, mode: "hover", alt: 20 });
  } else if (p === "fpv") {
    set(0.3, -82, 0, true, false);
    viewR = 250;
    const a = addDrone(5, { brg: 300, r: 60, mode: "orbit" });
    a.orbitR = 60;
    addDrone(4, { brg: 70, r: 200, tbrg: 70, tr: 90, spd: 14 });
  } else if (p === "park") {
    set(0.35, -75, 0.8, true, false);
    viewR = 600;
    addDrone(1, { brg: 330, r: 520, mode: "hover", alt: 80 });
    addDrone(2, { brg: 150, r: 450, tbrg: 150, tr: 300, spd: 5 });
  } else if (p === "night") {
    set(0, -92, 0, false, false);
    viewR = 400;
    addDrone(1, { brg: 260, r: 380, tbrg: 260, tr: 40, spd: 5, spl: 74 });
  } else if (p === "bt") {
    set(0.1, -85, 0.3, true, false);
    viewR = 500;
    addDrone(6, { brg: 300, r: 200, tbrg: 300, tr: 60, spd: 5 });
    addDrone(7, { brg: 60, r: 300, mode: "hover", alt: 60 });
    addDrone(8, { brg: 170, r: 120, mode: "hover", alt: 30 });
  } else if (p === "spoof") {
    set(0.1, -85, 0, true, false, true);
    viewR = 350;
    addDrone(1, { brg: 20, r: 250, tbrg: 20, tr: 60, spd: 5 });
  } else if (p === "empty") {
    set(0.1, -85, 0, true, false);
    viewR = 350;
  }
  select(-1);
}
