# Touchline: game design

*"Touchline" is a working name, a sibling to Dustline. Items marked **(my call)** were chosen by Claude, not by you.*

## What it is and why

An 11-a-side football game for Android phones, in the printed-poster style of Dustline. It is for kids and casual players who want to pass some time and enjoy football, alone or with friends. It should play like a simple FIFA: quick to start, easy to control, with real football underneath.

**It works if** a child who has never seen it can start a match in under 30 seconds, pass and shoot without being taught, and want another match.

## Goals

- Play against the CPU offline, at five difficulty levels.
- Play with friends on the same Wi-Fi, with no internet needed.
- Play with friends over the internet with a room code.
- Any split of people from 1v1 to 5v5, including uneven ones such as 1v2.
- Football rules, with teams and players that feel different.
- Touch controls and Bluetooth controllers both work well.

## Not in the first version

iPhone, accounts, public matchmaking with strangers, chat, in-game purchases, adverts, transfers, career mode, leagues and tournaments, commentary, video replays from many angles, two players on one phone, Play Store release.

## It fails if

- It feels laggy or the ball feels random.
- It needs a tutorial to enjoy.
- Beginner still beats a small child.
- Referee stops interrupt the fun.
- It collects personal details from kids.

## Approaches considered

**Internet play**
1. **Our own small server runs the match. Picked.** Fair to everyone, survives people leaving, works on almost any network. Costs a small monthly fee once online.
2. One phone hosts, with Firebase or Supabase swapping room codes. Free to start, but the match dies with the host, and some mobile networks need a paid relay.
3. All movement through Firebase or Supabase. Dropped: the ball would visibly lag.

**Game technology (my call):** JavaScript, Three.js and a small Android app, as in Dustline. The poster look carries over and the match code can run on both the phone and the server. Unity or Godot would mean rebuilding the look.

## The match

- 11 a side on a full-size pitch. Every footballer without a person is moved by the CPU.
- A match is people versus people, people versus CPU, or any mix, with 1 to 5 people on each side.
- Each person controls one outfield footballer at a time. Two teammates can never control the same one. The keeper is automatic, except when aiming a goal kick or throw, and when facing a penalty.
- Control moves to the footballer receiving a pass, if nobody else on the team has them. When defending, Switch picks the best free footballer near the ball.
- Control also moves to a CPU teammate who wins the ball: the nearest person on that side takes over **(my call)**. It never moves off someone who is on the ball.
- When a teammate has the ball, a person can call for a pass, call for a through ball, make a run, or switch footballer **(my call)**. A CPU teammate usually obeys a call if the pass is on. A person sees a marker over the caller.
- **Length:** 2, 4, 6 or 10 real minutes in total, 4 by default **(my call)**. The clock shows 0 to 90, and stops for goals, fouls and other breaks so little time is lost.
- A draw stands by default. The host may choose "must have a winner", which goes straight to penalties, with no extra time **(my call)**.
- **Pausing:** offline, any time. With friends, each person gets one pause of up to 30 seconds **(my call)**.

### Sharing a side fairly (my call)

- **Restarts:** the nearest person takes throw-ins and goal kicks. Corners and free kicks rotate through the people on the side.
- **Penalties:** the person who was fouled takes it. If a CPU footballer was fouled, it goes to the next in rotation. Shoot-outs rotate through everyone before anyone goes twice.
- **Keeper:** facing penalties rotates the same way. With nobody on a side, the CPU does all of these.
- **Captain:** the first person on a side. The captain picks the club and controls the team sheet. If they leave, the next person becomes captain.
- **Team sheet with friends:** opened at any time without stopping play. Changes wait for the next break and then happen by themselves. Half-time lasts 20 seconds, or less if everyone is ready.

## Rules

| Rule | How it works |
|---|---|
| Kick-off, throw-in, goal kick, corner | Real rules. Restarts are ready within about 2 seconds. An idle person's restart is taken for them after 6 seconds |
| Offside | Real rule, judged when the ball is played. Shown with a line on the pitch. No offside from throw-ins, goal kicks or corners |
| Fouls | A tackle that hits the man before the ball. Late and from behind is worse |
| Advantage | Play goes on for up to 2 seconds if the fouled side keeps the ball |
| Cards | Yellow for reckless or repeated fouls, red for a dangerous one or for denying a clear chance. Two yellows make a red. A side with a red plays on short |
| Free kicks | Direct, with an automatic wall. Offside gives an indirect one |
| Penalties | Foul in the box. The taker aims and sets power, the keeper picks a dive |
| Substitutions | Up to 5 from a bench of 7, at any break. The CPU handles them unless the captain changes them **(my call)** |

Handball, injuries and the keeper's back-pass rule are left out **(my call)**: they are hard to read on a phone and feel unfair.

The match setup has three rules levels **(my call)**: **Full**, **Friendly** (no cards or offside) and **No referee** (no fouls either). Full is the default.

## Moves

| With the ball | Without the ball |
|---|---|
| Pass, long pass or cross, through ball | Switch player |
| Shoot: hold for power, stick for direction | Standing tackle, slide tackle |
| Sprint: uses stamina, looser ball control | Sprint |
| Skills | Hold off and jockey |

- **First-time play:** pressing Pass or Shoot before the ball arrives plays it first time. High balls become headers or volleys.
- **Skills:** one button plus the stick. Neutral is a step-over, forward a knock-on, sideways a drag or roulette, back a drag-back turn. Better dribblers do them faster and lose the ball less. A badly timed one loses the ball.
- **Corners, free kicks, long throws and penalties:** the stick moves a visible target, and holding the button sets power.
- **Aim help:** Full, Some or None, set per person. Full is the default, and picks the sensible teammate in roughly the direction pushed.

## Ball and body physics

- The ball moves in three dimensions, with gravity, air drag, bounce, rolling friction and curve from spin. It can hit posts, crossbar, net, footballers and keepers.
- Passes and shots are real kicks, not guided. The game works out the kick that would reach the target, then adds error from the footballer's stats, balance, pressure and tiredness. Defenders can intercept them.
- Dribbling is a series of touches, so the ball is loose between them and can be won.
- Footballers have weight, speed, turning and acceleration, and can shoulder each other.
- Keepers dive, catch, parry, rush out and can be beaten by good placement.

## Teams and footballers

- **Twelve made-up clubs (my call)**, each named after an invented place, with its own colours, badge, formation and style. No real clubs, players or badges.
- Clubs have a star rating from 3 to 5, and similar ones are suggested as opponents.
- **18 footballers per club:** 11 starters and 7 on the bench, with invented names and a range of skin tones, hair and builds.
- **Eight stats, 1 to 99:** pace, passing, shooting, dribbling, tackling, strength, stamina, keeping. Each stat must change something you can feel.
- **One strength for some,** shown as an icon: Rocket Shot, Sprinter, Playmaker, Wall, Magnet Feet, High Jumper, Free-Kick Ace, Cat Reflexes.
- Four formations: 4-4-2, 4-3-3, 4-2-3-1, 3-5-2. Three styles: attack, balanced, defend. Both can be changed at a break.
- If both kits look alike, the away side wears its second kit.

## CPU levels

| Level | Feels like |
|---|---|
| Beginner | Slow to react, rarely tackles, leaves space, misses often. A small child can win |
| Amateur | Passes sensibly but gives you time |
| Professional | Keeps shape, presses and counter-attacks. An even match for a regular player |
| Super | Quick, reads passes, uses skills and through balls |
| God | Almost no mistakes. Beating it is something to boast about |

Levels change reaction time, decision quality, accuracy, pressing and teamwork. The CPU never gets faster footballers than its stats allow, or steers the ball **(my call)**. CPU teammates on a person's side play at Professional level.

## Controls

**Touch:** a floating thumb stick on the left. On the right, four main buttons, Sprint and Skill. Labels change with the moment:

| Button | You have the ball | A teammate has it | They have it, or it is loose |
|---|---|---|---|
| A | Pass | Call for pass | Switch |
| B | Shoot | Switch | Tackle |
| C | Through ball | Call for through ball | Hold off |
| D | Long pass / cross | Make a run | Slide tackle |
| Sprint | Sprint | Sprint | Sprint |
| Skill | Skill, with the stick | Hidden | Hidden |

**When a pass is on its way to you**, you count as having the ball, so Pass and Shoot play it first time. After the ball changes hands, a button already held is ignored until pressed again, so a late Shoot never becomes a tackle **(my call)**.

Buttons can be made larger and swapped left to right. They sit clear of notches.

**Controller:**

| Action | Xbox | PlayStation |
|---|---|---|
| Button A | A | Cross |
| Button B | B | Circle |
| Button D | X | Square |
| Button C | Y | Triangle |
| Sprint | RT | R2 |
| Switch player, any time you are off the ball | LB | L1 |
| Skill | Right stick | Right stick |
| Pause | Menu | Options |

Any standard Android controller works, can be plugged in or removed mid-match, and can drive every menu. Buttons can be remapped. Touch buttons hide while a controller is in use, and prompts show the right symbols.

## Playing with friends

**Shared by Wi-Fi and internet**
- No accounts. A person picks a nickname from generated word pairs or types one, up to 12 letters, with a basic word filter.
- The room creator sets length, rules, CPU level and the "must have a winner" choice. In the lobby, everyone picks a side, then each captain picks the club. The creator starts the match. Empty sides are played by the CPU.
- Anyone who drops out is replaced by the CPU and has the rest of the match to rejoin.
- Rematch keeps the room together.

**Same Wi-Fi**
- One phone hosts and runs the match. Others see it listed by name and tap to join, with a short code as a fallback for networks that hide phones from each other.
- It works on a phone's hotspot too, and never needs the internet.
- If the host leaves, the match ends for all, with a clear message. If the host's screen goes off, the match pauses for up to 30 seconds.

**Internet**
- A 5-letter room code. The server runs the match.
- Rooms close after 10 quiet minutes. Nothing about people is stored.
- The app says plainly when the server cannot be reached, and offers Wi-Fi or CPU play.
- App and host versions must match. If not, the app says which needs updating.

**How it stays quick:** the host or server has the final say. Each phone shows its own footballer's movement at once and corrects gently, and everyone else slightly in the past, smoothly. Target: good play at up to 120 ms delay, playable at 200 ms, with a warning icon beyond that.

## Look, sound and feel

- **Poster look from Dustline:** hard ink shadows, halftone dots, paper grain, strong flat colours. The effect is copied into this project, not shared, so neither game can break the other.
- **Footballers:** chunky low-poly figures with big readable shapes, kit colours and shirt numbers. They run, turn, kick, tackle, dive, head, throw and celebrate with animation made in code.
- **Camera:** side-on and raised, following the ball, closer than FIFA so footballers read on a phone. Your footballer has a ring in your colour and a name. Off-screen ones get an edge arrow.
- **Four settings (my call):** a sunny day ground, a floodlit night, a rainy one with a slicker ball, and a dusty town ground. Crowds are simple and colourful.
- **Menus:** a printed match programme, as Dustline's is a folding map. Same fonts and ink colours.
- **Goals:** net ripple, crowd roar, big poster lettering and a short replay from one angle that can be skipped **(my call)**. In friends matches, a replay skips when everyone taps.
- **Sound:** kick, post, whistle, crowd that swells near goal, menu music. Made in code or from public-domain recordings, with sources listed.
- **Vibration:** hard tackles, shots and goals, in the phone or controller where supported.

## Screens

1. Home: Play CPU, Play Friends, Controls and Settings.
2. Play CPU: your club, their club, level, then kick off. Last choices are remembered, so a repeat match is two taps.
3. Play Friends: Same Wi-Fi or Internet, then Create or Join, then the lobby.
4. Team sheet: line-up, formation, style, footballer stats.
5. Match: score, clock, radar, controls.
6. Half-time and full-time: score, scorers, shots, possession, Rematch.

A first launch goes straight to Home. The first match shows short prompts as each moment comes up, and a 60-second practice is there for anyone who wants it **(my call)**. English only for now.

## Limits to respect

- Android 8 or newer, landscape. Dustline's build method: no Gradle, a signed APK. App about 15 MB or less.
- Steady 60 frames a second on a mid-range phone and never under 30 on a weak one, with quality settings.
- CPU and Wi-Fi play work with no internet.
- The match code has no link to screen, sound or Android, so the phone, server and tests all run the same code and iPhone can follow later.
- The server runs in one container and can be tested on this Mac. Nothing is put online, and no account or payment is made, without your yes.

## Build order

Each step ends with something you can play.

1. **Football you can play:** pitch, ball, 22 footballers, touch and keyboard, one CPU level, goals and throw-ins, corners, goal kicks.
2. **A full match:** all rules, penalties, skills, set pieces, all five levels, all clubs.
3. **On your phone:** APK, controllers, menus, sound, practice, all settings and grounds.
4. **Same Wi-Fi.**
5. **Internet,** tested on this Mac first, then put online once you choose a host.

## How we will know it works

- Automatic checks for each rule, for ball flight, and for control never being shared by two people.
- CPU-only matches run fast in bulk: higher levels must beat lower ones, scores should average 2 to 5 goals a match, and none may get stuck.
- Friends matches tested with added delay, lost connections and all ten people, using simulated players.
- Speed and controls checked on a real phone. Bluetooth controllers and Wi-Fi play with several phones need your devices.

## Left to the builder

Exact physics and CPU numbers, how updates are packed and smoothed, file layout, names of clubs and footballers, art details, and how the APK finds other phones and reads controllers.
