# DRONE WATCH field simulator

**[Open the live demo](https://pkkshadow.github.io/drone-watch-demo/)**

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

*Updated December 9, 2026.*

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

**In this browser demo:** the current firmware of all three boards (S3 v32, C5 v8, BLE v5). New in the demo: Bluetooth drones, a Remote ID spoofer to try, the fan, and a tab with the texts the unit sends to the mesh.

**Next up:**

1. **5.8 GHz FPV video detection.** Most FPV drones send analog or DJI digital video that a Wi-Fi radio can't see. A dedicated 5.8 GHz receiver with a custom antenna and band-pass filter is being designed and simulated for this.
2. **Field tests of the mesh warnings** with a solar-powered remote unit.
3. **Real-world range tests** against actual drones, with the results published here.

**Goal:** a field unit that costs under $500 to build.

## Help fund it

This is built and paid for by one person. If you'd like to help with parts, boards or test equipment, any amount helps. Reach out on X: [@Cephalon_Shade](https://x.com/Cephalon_Shade).

## Using the demo

1. Pick a scenario from **Load a scenario**, or add drones with the colored buttons above the map. There are Wi-Fi drones and Bluetooth drones.
2. Watch the unit on the left. Its screen, its four lights and its buzzer react as drones come into range. Turn your sound on to hear the buzzer.
3. Click a drone on the map to select it, then click anywhere on the map to send it there. You can also use **fly at me**, **orbit me** or **fly away**.
4. Click the unit's screen, then:
   - **Space** is the K0 button: next screen, or hold for HOME.
   - The **arrow keys** turn the knob.
   - **Enter** pushes the knob: open a contact, or push twice on AUDIO to start the array check.
5. Change wind, background noise, phones nearby, the neighbor's router and an air conditioner. Each one affects what the detector picks up.
6. Switch on the **Remote ID spoofer** to see how the unit copes with 40 fake drones, and open the **Mesh texts** tab to see the alerts it would send over Meshtastic.

It works on a phone too.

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
