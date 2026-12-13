# Drone Watch field simulator

## 2.0.0 · December 12, 2026

The following milestones ship together in this release. The simulator version is independent of the board firmware versions.

### 2.0 · Offline use and playback

- Install the app from a supporting browser after the About panel reports **Ready offline**. A standalone HTML build also works without a server.
- Record the display, LEDs and field for up to 60 seconds. Replay the silent recording at two frames per second or drag the scrubber.
- Store named setups and recordings locally in IndexedDB. Clearing site data removes them.
- Split the original page into editable scripts, styles, local fonts and a checksum-verified WebAssembly file. Add Playwright checks and a release build.

### 1.2 · Showcase

- Take a four-step tour with optional browser narration or explore the hardware illustration.
- Use presentation mode, expand the device, export a PNG or share setup links from the hosted app.
- Review recent changes on the timeline. The Sessions panel saves the current field as new starting conditions.

### 1.1 · Reliability

- Enable standards mode, phone navigation and a sticky control bar.
- Keep the selected scenario visible, restore its initial conditions on reset and show the eight-drone limit.
- Release input on focus loss, carry fractional simulation time, suspend background stepping and avoid continuous paused redraws.
- Show a retry action when firmware loading fails.

### Firmware

The original S3 v32, C5 v8 and BLE v5 binary was extracted from commit 952514a. The build verifies the uncompressed binary against firmware/manifest.json.
