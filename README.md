# Touchline
An 11-a-side football game for Android in a printed-poster style. Play the CPU at five levels, friends on the same Wi-Fi, or friends over the internet, with 1 to 5 people on each side.

- `npm install`: run this once after downloading the project
- `npm run dev`: play in a browser at http://localhost:5190, with a local internet server included
- `npm test`: rules, physics, CPU levels and online play
- `npm run apk`: builds `dist/Touchline.apk` (needs the Android SDK and Java)
- `npm run server`: the internet server on its own (`PORT` sets the port)

**Keys in a browser:** WASD or arrows to run, J pass or switch, K shoot or tackle, L through ball or contain, I long pass or slide, Shift sprint, Space skill (or call a teammate to press when defending), Q switch, P or Esc pause. Change any of them in Settings, Keyboard.

## Putting internet play online
1. Run `server/server.mjs` on a host near your players, behind `https`. It needs Node 22 and keeps no data. The `Dockerfile` builds it.
2. Build the app with its address: `TOUCHLINE_SERVER=wss://your.address npm run apk`

For a quick test, put any server's address in Settings, Internet server.

## Where things are
| Where | What it does |
|---|---|
| `src/sim/` | The football: ball, bodies, CPU, keepers, rules. No screen, sound or network |
| `src/net/` | Rooms, packing and smoothing for play with friends |
| `src/view/` | Drawing: footballers, grounds, camera, poster effect |
| `src/main.js`, `src/input.js`, `src/audio.js` | Menus and match screens, controls, sound |
| `server/` | The internet server |
| `android/` | The Android app: Wi-Fi hosting, controllers, vibration |
| `tools/bulk.mjs`, `tools/kid.mjs` | Play many matches fast, to tune the CPU and difficulty |

Control positions are in `src/layout.js`. CPU levels are the table at the top of `src/sim/ai.js`. Clubs are in `src/sim/teams.js`.

The APK is signed with a local test key (`android/test.keystore`). Keep that file, or updates will not install over the old version.

## Credits
All clubs, footballers and adverts are invented. All sounds are made in code. Fonts: Big Shoulders Display and Overpass (Open Font License). Three.js and ws (MIT).
