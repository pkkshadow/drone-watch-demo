# DRONE WATCH field simulator 2.0.0

**[Open the live demo](https://pkkshadow.github.io/drone-watch-demo/)**

Run the three boards’ firmware in your browser, explore a simulated field and record a session for playback. No hardware is required.

[User guide](GUIDE.md#try-it-in-a-browser) · [Release notes](CHANGELOG.md) · [Offline use](#offline-use)

![Drone Watch v2 dashboard showing the device display and interactive field side by side](img/simulator-v2.png)

## Quick start

Choose **Guided demo** for the four-step walkthrough. **Read aloud** uses the browser’s speech engine when available. **Explore hardware** opens an interactive illustration of the controls, case and boards. **Sandbox** opens the field for free play.

On a phone, switch between **Device**, **Field**, **Settings** and **Console**. On desktop, scroll below the device and map to find settings and the timeline. Select **?** to reopen the introduction.

| Action | Result |
| --- | --- |
| Reset | Restart the selected scenario, including its clock, starting positions and environment |
| Reboot | Keep the current field and display theme while restarting the boards |
| Present | Hide secondary panels for a demonstration. Exit with the same button or Escape |
| Expand | Enlarge the device preview |
| Snapshot | Download a PNG of the device and field |
| Timeline → Record | Capture a silent visual replay at two frames per second for up to one minute of active playback |
| Sessions → Save setup | Save current field conditions, speed and sound settings to this browser |
| Sessions → Copy setup link | Share starting conditions from a hosted copy of v2. The link contains the setup in its URL fragment |

Sessions use the browser’s local IndexedDB storage. Clearing site data removes them. A setup starts a fresh run, so random variation may change the results. Recordings preserve the rendered frames and include a scrubber. They cannot be resumed as live simulations.

### Offline use

On HTTPS or localhost, check **About** for **Ready offline** after the first load. Use **Install app** where offered, or the browser’s installation menu. Close older tabs to activate a new cached version. Narration availability depends on installed voices. External documentation links require an internet connection.

For a single-file copy, open [Simulator checks](https://github.com/pkkshadow/drone-watch-demo/actions/workflows/check.yml), select a successful run for main and download the **drone-watch-standalone** artifact while signed in. Unzip it and open the HTML file. You can also build it locally using the commands below. Save support for local files varies by browser. Public setup links require the hosted version.

### Development and releases

Use Node.js 22 or newer with npm. Run these commands from the repository root.

```sh
npm ci
npm run build
npm test
npm start
```

Open [the local simulator](http://127.0.0.1:4189/). The local tests use Chrome. CI installs Playwright Chromium. The tests start their own server if needed. During development, bypass the service worker in browser developer tools to see uncached edits.

- Edit the HTML, styles and scripts in place. The scripts share page state and run in the order listed in index.html.
- Run the build after edits. It verifies the [firmware manifest](firmware/manifest.json), regenerates sw.js and creates the standalone file at `dist/drone-watch-v2.0.0.html`. Include the regenerated worker with changes.
- Serve the repository root as a static site, including the fonts, firmware, icons, img, styles and src folders. The GitHub Actions workflow checks the worker, runs the browser suite and packages the HTML artifact. Publishing is separate.
- The fonts are local Latin subsets from Fontsource. Their licenses are in the fonts directory and included in the standalone file.

See the [release history](CHANGELOG.md).

![What DRONE WATCH does today: Remote ID over Wi-Fi and Bluetooth, hints for drones without Remote ID, and a 4-mic array that hears propellers](img/drone-watch-today.png)

DRONE WATCH is a homemade, listen-only drone detector. It never transmits anything; it only picks up what drones already put in the air:

- **Remote ID over Wi-Fi.** Most drones in the US must broadcast an ID, a position and the pilot's location. The detector reads it from Wi-Fi beacon and NAN frames, on 2.4 and 5 GHz.
- **Remote ID over Bluetooth.** A separate small board listens for Bluetooth Remote ID full time, including Bluetooth 5 Long Range.
- **Drones without Remote ID.** It flags radios whose hardware address belongs to a drone maker, and Wi-Fi networks with a drone's name. These show as hints, not contacts.
- **FPV video hints.** It notices 5.8 GHz Wi-Fi-style video links that don't belong to a nearby router.
- **Sound.** Four microphones on a cross-shaped arm hear propeller hum and give the direction it comes from.

This demo runs the device's real firmware in your browser. All three boards (the ESP32-S3 main board, the XIAO ESP32-C5 Wi-Fi scanner and the XIAO ESP32-C3 Bluetooth scanner) are compiled to WebAssembly. A simulated field of drones, Wi-Fi and Bluetooth traffic, wind and noise surrounds them.

<img src="img/screen-home.png" width="480" alt="The device's HOME screen with a Bluetooth and a Wi-Fi Remote ID contact, an acoustic contact, a DJI Bluetooth hint and an FPV hint">

## Where the project is now

*Hardware update from December 9, 2026 · Simulator update from December 12, 2026.*

**Working on the real device:**

- Three boards share the work:
  - an ESP32-S3 main board runs the screen, lights, buzzer and microphones;
  - a XIAO ESP32-C5 listens to Wi-Fi;
  - a XIAO ESP32-C3 listens to Bluetooth.
- Remote ID over Wi-Fi (beacon and NAN) and over Bluetooth (Bluetooth 4 and Bluetooth 5 Long Range), merged into one contact list of up to 24 drones.
- Hints for drones without Remote ID: drone-maker hardware addresses (checked against the official IEEE registry), drone Wi-Fi network names, and DJI gear seen over Bluetooth.
- The four-microphone array, with a compass bearing and a size guess. It now learns steady machine hums (air conditioners, fans) and ignores them.
- A "closing" alert when a drone's signal keeps getting stronger, and the distance from the pilot to the drone.
- **New this month:**
  - a security pass on all three boards: fake Remote ID floods, damaged data and stuck microphones can no longer hide real drones or put garbage on the screen (an **ID FLOOD** warning shows instead);
  - a fan that switches on when the box gets warm;
  - **mesh warnings:** short text alerts sent to a Meshtastic LoRa radio, one way only, so people further away get the warning.
- A custom carrier circuit board, and a shielded enclosure so the electronics don't drown out the radios.

The v2.0.0 simulator keeps the December 9 firmware versions (S3 v32, C5 v8 and BLE v5). The [changelog](CHANGELOG.md) lists the browser updates.

**Next up:**

1. **5.8 GHz FPV video detection.** Most FPV drones send analog or DJI digital video that a Wi-Fi radio can't see. A dedicated 5.8 GHz receiver with a custom antenna and band-pass filter is being designed and simulated for this.
2. **Field tests of the mesh warnings** with a solar-powered remote unit.
3. **Real-world range tests** against actual drones, with the results published here.

**Goal:** a field unit that costs under $500 to build.

## Help fund it

This is built and paid for by one person. If you'd like to help with parts, boards or test equipment, any amount helps. Reach out on X: [@Cephalon_Shade](https://x.com/Cephalon_Shade).

## Using the demo

1. Choose a scenario from the top bar or select **Add drone** above the map. There are Wi-Fi drones and Bluetooth drones.
2. Watch the unit on the left. Its screen, its four lights and its buzzer react as drones come into range. Turn your sound on to hear the buzzer.
3. Click a drone on the map to select it, then click anywhere on the map to send it there. You can also use **fly at me**, **orbit me** or **fly away**.
4. Click the unit's screen, then:
   - **Space** is the K0 button: next screen, or hold for HOME.
   - The **arrow keys** turn the knob.
   - **Enter** pushes the knob: open a contact, or push twice on AUDIO to start the array check.
5. Change wind, background noise, phones nearby, the neighbor's router and an air conditioner. Each one affects what the detector picks up.
6. Switch on the **Remote ID spoofer** to see how the unit copes with 40 fake drones, and open the **Mesh texts** tab to see the alerts it would send over Meshtastic.


## How the real device works

The **[user guide](GUIDE.md)** covers:

- Drones 101, for people who have never flown one
- Setting up outdoors and the microphone array check
- Every screen, light and sound
- What to do (and not do) when a drone shows up
- What the detector can't see, and troubleshooting

## How realistic is it?

**Real:**
- The firmware.
- Everything on the screen, the light patterns, the buzzer and the serial output come from the same code that runs on the hardware.

**Modeled:**
- **Remote ID and other Wi-Fi frames:** path loss, random fading and a receiver sensitivity limit. A frame only reaches the scanner if it is tuned to that channel at that moment.
- **Bluetooth adverts:** Bluetooth 4 and Bluetooth 5 Long Range Remote ID, DJI controllers and phone chatter, with path loss, fading and a receiver limit.
- **Sound for each microphone, sample by sample:**
  - propeller harmonics with Doppler and RPM wobble, and prop noise;
  - wind gusts, an air conditioner and hand claps;
  - each sound arriving with its true delay at each microphone.

**Not exact:**
- Detection ranges depend on these models.
- Treat them as a guide, not a promise for any particular site.

The map location is a field in central Kansas, chosen for the demo.

## License

Original Drone Watch code and documentation are licensed under [MITNC-1.0](LICENSE). The bundled fonts retain their [SIL Open Font License notices](fonts/). Third-party components retain their own licenses.
