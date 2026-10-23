# JANKOLOCK 3D REBUILD — SHARED SPEC (contract for all agents)

## Verdict from operator
The shipped 2D canvas game is REJECTED. Deadlock is a 3D third-person MOBA-shooter.
This rebuild must be unmistakably a 3D game the moment it loads: perspective camera
behind the hero, city geometry with height, real skybox, troopers marching in 3D lanes.

## Reference truth (from deadlock.wiki Mechanics + map guide, 2026-10-23)
- Map "Cursed Apple" style: slice of a Manhattan-like city, 3 lanes
  (YELLOW "Graft", BLUE "Midway", GREEN "Greenhedge" - parody names, zero Valve names)
- lane chain: Guardian -> Walker -> Base Guardian x2 -> Shrine x2 -> Patron
- Patron: damage once -> retreats + weakens; kill phase 2 to win
- Troopers: squads of 4, march down lane every 25s, candle-heads that burn shorter at low HP
- Souls: killed trooper drops a FLOATING orb (shootable to secure/deny: 50/50 split)
  and a GROUND orb (claim radius, walks to you). Souls = currency AND levels
- Items tiered 800 / 1600 / 3200 / 6400 souls, passives + some actives, shop accessible on retreat
- Heroes: 4 abilities each (1/2/3/4), plus weapon fire (LMB), melee (Q), parry (F)
- Movement: sprint, double jump, dash (Shift, stamina cost), slide (infinite ammo),
  mantle, ziplines along each lane, teleporter pair, air vents
- Jungle wedges between lanes: neutral camps, crates, cover for ganks
- Mid-Boss in a sewer/underpass near mid; kill = team-wide rejuvenator buff
- Comeback: losing team earns up to +26% souls from kills (matches real comeback math)
- Victory: destroy enemy Patron phase 2. Defeat: lose your own.
- Match length target 10-15 min single-boss mode; 1 player + 5 bots (3v3 team fight)

## IP SAFETY (NEVER violations)
- Zero Valve names: no Deadlock, no hero names (Abrams/Bebop/Viscous...), no Citadel.
- No copied Valve art, audio, text. All original office-supply-stationery parody theme.
- Provenance doc: cite the wiki pages used as mechanics references (URLs in repo doc).

## ALWAYS (no asking needed)
- Branch feat/jankolock-3d from origin/main (NOT from feat/jankolock - dead 2D)
- Work in own isolated worktree dir ~/TestRepoGame-jank3d (never touch other worktrees)
- three.js r186 from staging cache ~/.hermes/cache/tools/three-0.186.0 (NO npm install)
- df -B1 check before every asset write (<2,178,940,928 bytes required, floor 2,147,483,648)
- Use /usr/bin/chromium for headless QA, never auto-download browsers
- Screenshot every accept criteria (playwright, 1280x720), save to docs/maintenance/audits/jankolock-3d-qa/
- Commit per milestone, message starts "jank3d:"

## ASK FIRST
- Adding dependencies (npm packages forbidden without check)
- Any file outside Games/Jankolock3D/ or games.json catalog entry (entry id 240 rewrite)
- Any push (operator gate)

## NEVER
- Claim "renders as X" without a screenshot in the QA dir
- Commit >20MB files (GLB caps: models <8MB each, textures 1024x1024)
- Touch ~/TestRepoGame main worktree or other swarms' branches
- Delete anything outside your worktree

## ACCEPTANCE (falsifiable, checked by reviewer agent NOT builder)
A. Three lanes visible+walkable in 3D, color-coded, zipline rideable lane-length
B. Trooper wave: 4 bots spawn every 25s per team per lane, march, fight, drop orbs
C. Soul orbs: floating orb shootable (secure/deny), ground orb pickup radius works
D. Lane chain works end-to-end in a scripted 10-min sim: Guardian->Walker->Base->Shrines->Patron P1->P2
E. Hero: 4 abilities each firing distinct 3D FX, third-person cam, dash/double-jump/slide
F. Shop: buys at tiers, stats apply, active item effects work
G. Win condition triggers (Patron P2 death = victory screen; loss condition too)
H. Lobby: portrait relief GLB (~/photo3d/out/portrait_relief.glb) as Patron effigy in escape-room lobby
I. All screenshots in QA dir, none blank (pixel variance check), page loads at 200

## OUTPUT CONTRACT
- Each agent reports: files touched, LOC, screenshots captured, accept letters covered, blockers
- Reviewer agent (third pass) reads OTHER agent's code + screenshots and grades honestly
</think><tool_call>write_file<arg_key>content</arg_key><arg_value>JANKOLOCK 3D - WORLD TEAM
Read /tmp/jank3d-spec.md FIRST - it is the contract; obey ALWAYS/ASK/NEVER.

YOU BUILD ONLY THE MAP WORLD AND TRAVERSAL:
1. three.js scene: stylized Manhattan-parody slice. 3 lanes (yellow/blue/green),
   real height in geometry (buildings 10-30m, rooftops routeable), skybox gradient,
   directional light + ambient, fog for depth.
2. Lane chain structures placed per lane: Guardian, Walker, 2x Base Guardian,
   2x Shrines, Patron (per team). Approx real distances scaled: map ~900x900m.
3. Traversal: ziplines along each lane (station-to-station, hop on/off, ride speed
   3x walk), one teleporter pair, 2 air vents to rooftops, 1 rope climb (Bell Tower
   parody = "Staple Tower" with soul-crates on top that ring a bell sound on grab).
4. Jungle wedges: neutral camp x2 with breakable crates + cover rocks/hoaders.
   Mid-Boss sewer underpass below the mid bridge (dark, lore vibe).
5. Sunken Plaza parody: fog pit that drains stamina while inside.
6. Player collision: simple capsule vs AABB road/buildings; stairs slope geometry
   per lane Guardian area (real map has these).

ACCEPTANCE FOR YOU: A (3 lanes walkable, zipline rideable), plus geometry serving
later mechanics (spawn points exported as JSON to docs/jank3d-spawns.json).
Do NOT build gameplay/HUD/heroes - other teams do that. Your scene must load
standalone from Games/Jankolock3D/world.html with camera fly-through path
(WASD spectator) so QA can see everything.
Report files + screenshots + blockers honestly. No self-grading - the reviewer grades.
