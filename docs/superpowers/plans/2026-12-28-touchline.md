# Touchline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. The owner said "Approve, build it", so this runs natively, in one session. Tick steps as they pass.

**Goal:** An 11-a-side poster-style football game for Android: CPU, same Wi-Fi and internet play for up to 5 people a side.

**Architecture:** One pure-JavaScript match simulation (`src/sim`) runs at 60 steps a second on the phone, on a Wi-Fi host phone and on the Node server. A `Room` (`src/net/room.js`) wraps it with lobby and people, and speaks one protocol. The Three.js view and HTML menus draw "frames", and cannot tell a local match from a remote one.

**Tech stack:** JavaScript modules, Three.js 0.188, esbuild, `ws` (server only), `node --test`, Java + Android SDK tools without Gradle.

**Spec:** `docs/superpowers/specs/2026-12-28-touchline-design.md`

## Global constraints
- `src/sim` and `src/net/room.js` import nothing from the browser, Node or Android.
- Android 8+ (min SDK 26, target 35), landscape, APK 15 MB or less. CPU and Wi-Fi play need no internet.
- Invented names only. No personal details stored. Nothing deployed without the owner's yes.
- World units are metres: x along the pitch (-52.5 to 52.5), z across (-34 to 34, negative is the far side), y up. Step is 1/60 s.
- Levels are 0 to 4: Beginner, Amateur, Professional, Super, God. CPU teammates of people play at 2.
- 2, 4, 6 or 10 minute matches (4 default); idle restart 6 s; advantage 2 s; pause 30 s; room code 5 letters; nickname 12 letters; room closes after 10 quiet minutes.

## Shared shapes
- **Input:** `{mx, mz, b, sx, sz}`: stick in world axes (-1 to 1), `b` a bit mask, skill stick. Bits: `PASS 1, SHOOT 2, THROUGH 4, LONG 8, SPRINT 16, SKILL 32, SWITCH 64`.
- **Person:** `{id, side, name, aim}`; `aim` 0 none, 1 some, 2 full.
- **Match:** `new Match({clubs, minutes, rules, levels, mustWin, people, seed, ground})`; `step(inputs: Map<id, Input>)`; `events: []` drained by the caller.
- **Frame:** `frameOf(match)` gives `{phase, clock, half, score, ball, p[22], ctl, dead, ...}`. The view draws only this.
- **Room:** `new Room({send(id, msg)})`; `join, leave, onMessage(id, msg), tick(dt)`.

## Review focus
1. The host or server vanishes mid-match: say so and return to menus, never freeze.
2. A person drops out while taking a penalty or corner: the CPU takes it.
3. The app goes to the background mid-match, then returns: no fast-forward, no stuck button, no stuck sound.
4. Malformed, oversized or rapid messages reach the server: ignored or disconnected, other rooms unaffected.
5. A controller disconnects with a button held: input clears and touch buttons return.

## Tasks
### 1. Ball and kicks: `src/sim/{const,ball}.js`, `test/ball.test.js`
- [ ] Tests: a dropped ball bounces lower each time; a ground pass solved for 20 m stops within 1.5 m of its target speed; a lofted kick lands within 1 m; a shot solved for a top corner crosses within 0.3 m; a ball hits the post and stays out; spin curves the flight.
- [ ] Build `stepBall(ball, dt, wet)`, `solveGround`, `solveLoft`, `solveShot`.
### 2. Clubs: `src/sim/teams.js`, `test/teams.test.js`
- [ ] Tests: 12 clubs, 18 each, 2 keepers, eight stats from 1 to 99, unique names, stars 3 to 5, every special strength used, kits that clash resolve.
### 3. Match, movement, possession: `src/sim/{match,move,people}.js`, `test/match.test.js`
- [ ] Tests: goals count and restart; throw-in, corner and goal kick go to the right side; ends swap at half-time; a match ends on time; two people never share a footballer over a long random-input match; a held button does not carry over a change of possession; a pass moves control to its receiver.
### 4. CPU and keepers: `src/sim/{ai,keeper}.js`, `test/cpu.test.js`
- [ ] Tests: bulk matches average 2 to 5 goals, none stall for 20 s; each level beats the one two below it on points.
### 5. Referee: `src/sim/{referee,setpiece}.js`, `test/rules.test.js`
- [ ] Tests: offside given, and not given from throw-ins, corners, goal kicks, own half or level; slide from behind is a foul and a card; two yellows make a red and the side plays short; advantage plays and returns; box foul gives a penalty; shoot-out ends correctly; takers rotate; idle restart at 6 s; Friendly and No referee levels; subs happen at breaks.
### 6. Look: `src/view/*`, `src/{main,input,audio,ui}.js`, `src/game.css`
- [ ] Poster material, four grounds, footballers, camera, radar, HUD, programme-style menus, touch, keyboard, controllers, sound, practice prompts.
- [ ] Check in a browser by screenshot at phone size, and play a match.
### 7. Friends: `src/net/{protocol,room,client}.js`, `server/server.mjs`, `test/net.test.js`
- [ ] Tests: a frame survives packing within 2 cm; ten people play a match over real sockets with added delay; drop out and rejoin; captain handover; version mismatch refused; bad messages survive; pause limits; name filter; Wi-Fi code round-trips.
### 8. Android: `android/*`
- [ ] Activity, controller reading, Wi-Fi host with discovery, vibration, APK build. Install and check on the connected phone.
### 9. Review
- [ ] Full test run, playthrough of each mode, one fresh code review, fix what it finds.
