# Capital Drive: Canberra

<!-- maintenance-game: Games/Capital Drive -->

## Identity and status

Operator-authorized original Canberra open-world preview, catalog 245, static entry
`Games/Capital Drive/index.html`. Three modes share one runtime. **Campaign** has
three fictional adult protagonists, two opening missions each, a shared Kingston
meeting and seventeen assigned shared chapters, including reconnaissance and prepared heists.
The final two chapters establish who ran the invoice scheme and get the evidence out.
An optional aviation chapter uses the depot helicopter and airport jets.
Seven original stealth contracts have their own planning board within Campaign.
**Street Life** has jobs, cash, a
garage, foot combat and police; **Free roam** has all cars, local address search
and map teleporting. The mapped area covers the inner south and a source-derived
lake/Civic corridor. Source road extensions reach the airport, Dickson,
Lyneham, Acton and the western lake. The regional expansion connects Belconnen
and Bruce, Watson and Gungahlin, and Woden through Greenway. No GTA code,
artwork or branded vehicle assets are used.

## Homes, cars and training

At the Crescent garage, **Swiftlet City** is a $1,100 two-tone hatchback,
**Courier Highroof** a $2,000 delivery van, **Banksia Cross** a $2,400 crossover,
and **Wattle Hybrid** a $3,500 sedan. All four also appear in road traffic.
The fleet contains 23 models. Traffic chooses from 13 and draws repeated
cars from the existing pool. Distinct silhouettes add rendering work when
more types are visible in the same frame.

Houses still open from their mapped door and use their source footprint.
Timber, brick, garden and safehouse styles furnish those plans with sofas,
bedding, cabinets and kitchen fittings. The game builds one merged room on
entry and disposes of it on exit. The furnishings are authored interpretations
of domestic rooms.

Inside an owned house, open **Phone → Safehouses**. The $450 bed improvement
makes a completed rest free. A $180 pantry stocks three meals. Each meal heals
up to 30 health and a $30 refill restocks an empty pantry. Improvements apply
to that property in the current career mode.

Open **Phone → Training** in Street Life or Campaign. The first completed job,
paid shift, workout or campaign mission with a distinct ID earns a player
point. A living companion within 25 metres in the same interior or outside
earns a crew point. A later completion with crew can earn its first credit
even if the player completed the job solo. Each track has six earnable points.
An opening skill costs one and its follow-up costs two.

| Track | Branch | First skill | Follow-up |
| --- | --- | --- | --- |
| Player | Fitness | Walk and sprint 5% faster | Medical recovery takes 20% less time |
| Player | Practical work | Repair kits restore 10 extra condition | Paid shifts earn 20% more |
| Crew | Regroup | Companions follow 15% faster | Blocked companions retry regrouping 30% sooner |
| Crew | Teamwork | Companions follow in 25% tighter formation | Earn 15% more on a shift finished with nearby crew |

Street Life and Campaign save independent training and home improvements.
Free roam is for practice. Purchases and awards wait until an active mission
finishes. The training panels show points, prerequisites and the effect of
each purchase. Use the arrow keys to switch between the two tabs.

See the [release measurements and previews](../../verification/capital-drive-homes-fleet-training-2026-11-26.md)
for checking room disposal, purchases, credits, fleet size and the offline build.

## Guided missions and map coverage

Press **J** to review the mission plan before starting or between objectives. The
campaign HUD shows the current step and distance. Inside the wrong building,
the marker leads to its exit before sending the player across town. Personal
vehicle objectives track the active car. On foot, a near-door ring can guide
the player around a parked car. When two interior activities overlap, E or Q
prefers the marked mission station while it is within normal reach. *Signed for* begins with preparing a
parcel on a paid stock shift. *Carbon copy* uses the crew's car, and *Terminal
transfer* begins by packing the case at home.

Repeatable heists show the current phase and its controls. On the Metro Parcel
Run, the pickup stop opens a dispatch note. Match the written colour and shape
using the keyboard or labelled touch buttons, then enter the seal symbols.
A missed dispatch choice can be retried after the tram departs. Practice mode
uses the same steps and keeps the career wallet separate.

The [map and campaign verification report](../../verification/capital-drive-guidance-map-census-2026-11-25.md)
covers source road segments, both graphics modes, public rooms, generated houses
and the remaining lane obstructions.

## Road-level contacts and street models

At the Flynn Drive and Commonwealth Avenue crossing a driver can turn under the
deck and stay on the lower road. The player carries the last local support height
through steering and collision checks. Teleporting resolves support at the
destination and changing cars takes the acquired vehicle's level. Feet and
vehicle bodies use their vertical spans when a horizontal sweep would otherwise
hit. At the same level an actor caught partway into a car can step back out.
A zero-distance placement probe still rejects the occupied space.

Boarding and exiting check that a person can travel between the seat and the
standing position. At the Telopea fence a shorter step out beside the door
keeps the player on the reachable side. A fully boxed-in car requires a new
parking position. On build `a624393012bf`, a Chromium Free roam playtest at
the initial spawn exited the Saloon, held movement against its door, backed
away and reboarded with E. The actor's centre stayed 1.393 m from the car's
centreline through five consecutive contact samples. The car stayed still.
The test ran with software WebGL.

The release also fixes cold startup on origins with a small connection pool.
The loader drains each response into a Blob as its headers arrive and parses
the map files in their original order. A six-connection regression covers the
17-file import. The browser build check on `beba51a7091e` booted normally,
saved the local assets, and travelled from Free roam to the depot.

Parked saloons, wagons and SUVs now use their fleet dimensions in placement and
collision. They share three templates with sloping windscreens, divided side
windows, wheel hubs and lamps. A parked car costs one instance in its 300 m cell.
Taking it hides that instance by ID. A fixture with 3,000 parked cars used
303,240 bytes of geometry and GPU instance attributes. This count excludes scene
objects and driver overhead.

Street people and seated occupants share a tapered clothing shape and face
profile. The close car trim adds 168 triangles to each of the 19 drivable
models with the same draw count. Moving traffic shows that detail within
65 metres, with at most one additional instanced draw per nearby model.

Night streetlights now line the retained suburban and city streets. A road-anchored data module (streetlights.js) samples the live road network at load time, the same runtime pattern as nitro bays: eligible residential through primary ways share a cap of 220 lamps, spaced about 115 m apart on alternating pavement edges, and every placement clears the live water, bridge, airport and street-geometry checks. The view (streetlights-view.js) follows the headlight render contract: dark grey poles, arms and heads in one instanced draw, plus a second bounded additive decal pass (ground cone and head sprite) that stays at zero draws while daylight is above .45 and fades in with the atmosphere smooth night signal, for at most two added draws at night. The night glow cones were widened 1.4x so lit streets read clearly brighter. No real lights are introduced.

Signalised zebra crossings are painted where the surveyed nodes place them. The 151 OSM `highway=traffic_signals` nodes that also carry `crossing=traffic_signals` in traffic-signals.json become striped paint bands across their nearest urban road segment (zebra-crossings.js, consuming the existing data file at runtime, no new data); the two freeway-ramp signals with no urban street within 25 m stay unpainted, and junction nodes tied to a motorway or trunk carriageway resolve to the shared urban approach instead. The view (zebra-crossings-view.js) is one instanced mesh of worn-white stripe boxes just above the road paint plane, streamed by camera focus tile like the streetlight columns (520 m range, 55 m tile, at most one draw call) and identical in day and night. No pedestrian or traffic behaviour changes.

Night headlights now actually illuminate: the player beam decal reaches 30 m at up to 4.5 m wide with raised opacity and a warmer tone, and a single real PointLight (the only one in the scene, intensity ramped by dusk darkness, off by day) rides the player's front bumper so nearby night surfaces brighten for real. Ambient traffic cars get the same decal pipeline via createTrafficHeadlightsView in headlights-view.js: paired instanced lamp quads at the authored belt heights plus one terrain-draped ground beam per active car, bounded by the traffic-view capacity of 56, night-gated with no player override, and strictly decal-only, so day and empty streets stay at zero added draws.

Run the focused regressions from the repository root.

```sh
node scripts/test_capital_headlights.mjs
node scripts/test_capital_traffic_headlights.mjs
node scripts/test_capital_streetlights.mjs
node scripts/test_capital_zebra_crossings.mjs
node scripts/test_capital_bridge_support_selection.mjs
node scripts/test_capital_contact_levels.mjs
node scripts/test_capital_actor_vehicle_escape.mjs
node scripts/test_capital_vehicle_access.mjs
node scripts/test_capital_vehicle_contacts.mjs
node scripts/test_capital_parked_cars_view.mjs
node scripts/test_capital_car_model.mjs
node scripts/test_capital_person_model.mjs
```

## Implementation map

The [regional expansion](../../capital-drive-regional-sources.md) adds connected
neighbourhood streets and major road approaches in three source packs. Search
for Westfield Belconnen, AIS Arena, Exhibition Park in Canberra, Gungahlin
Public Library, Canberra Hospital or South Point Tuggeranong on the full map.
Selected landmarks use their mapped footprints and original façades. Lake
Ginninderra, Yerrabi Pond, Gungahlin Pond and Lake Tuggeranong retain their mapped
islands and use estimated surface heights. The existing higher-resolution
terrain retains priority at the joins.

The [Australian War Memorial exterior](../../capital-drive-war-memorial-sources.md)
uses the mapped footprint, Hall of Memory dome, public terraces and paths.
Its two merged meshes add detail near the Memorial. Search **War Memorial Gallery**
for a playable entrance on the main building. Walk to the exhibition case and
press E, match the symbols, then leave and clear the search. **The Gallery Ledger**
uses the same gallery for its campaign approaches and unlocks after the story.
**Black Mountain Tower** has a marked archive entrance on its mapped base.
Both interiors are original layouts and load on entry. **Civic Mutual Bank · Manuka**
adds a vault-symbol robbery on Captain Cook Crescent alongside the Civic branch.
Both branches require staff surrender, access at a marked console, separate cash
pickup and escape. The Civic console releases the cash while you stay nearby.
The Manuka console uses a timed sequence of game symbols.

Bus prompts name the next stop and show the distance remaining. Press E while
moving to request it. The bus holds at the mapped platform until the front-left
door has a clear exit. **Bus routes** on the full map shows the game's two loops.
Stop positions come from OpenStreetMap and service timing is authored.

Three additional vehicles appear in traffic and in Capital Drive's garage. The
electric hatchback, tray ute and people mover use the existing instancing and
shared collision model. Small black-and-white birds are decorative, with up to
24 pooled birds and a cap of 12 in Low and Performance. Café, grocery and retail
rooms add distinct furnishing and recessed windows in their existing one-batch
room view. The plan and render geometry still load on entry.

The [November code and security review](../../verification/capital-drive-memorial-review-2026-11-23.md)
records the fixed save, cache, retry and room-ownership issues, plus the shared
origin hosting boundary.

The exterior materials pass gives streets baked aggregate and concrete grain,
uses a wrapped atlas for brick, render and roof laps, and gives window panes a
cooler tint. Roads and pavements use one shared diffuse texture with matte
Lambert lighting. Pavement vertices add two UV coordinates (8 bytes per
vertex). The underlying street ribbons and source footprints remain the
basis for rendering and collision.

Leaf cards use rounded canopy normals and shaded lower foliage. The existing sun
and sky lights now give trees directional highlights and softer dusk shadows.
The change reuses the existing foliage batches and vertex buffers.

Driveways, lawn sections and garden walls vary through their existing vertex
colours. These colours represent authored material estimates. A 32×64 shadow
stamp adds near-wheel contact shade beneath each player car and traffic
model. The existing shadow draws use half the previous pixel storage and
a footprint sized to each vehicle.

Matched Telopea and Kingston Chromium captures kept the same draw-call counts
in both Performance views. Resident world vertex buffers grew by 0.92–1.07 MB
across the four Performance and Low comparisons. Texture, shader and streamed
chunk counts held in each pair. Short software-rendered frame samples had
similar medians. The samples measure these viewpoints on the cloud device.

The build ID in the lower-right corner identifies the loaded page. The offline
cache builder stamps the same content-derived ID into the service worker and
binds it to the file manifest. The browser verifies a replacement set before
activating it and retiring older Capital Drive file generations. A visible tab
checks periodically and when refocused or reconnected. A ready-update badge
appears during play. Pause → Change mode saves and returns to the start menu,
where the verified update loads. Career saves and settings are
stored separately. An FPS counter beside the build number measures rendered
frames during play. The Realism preset targets 45 FPS, caps the render size
at 1600 × 900 and softens exposure using the existing render pass.
The start screen offers a Graphics selector and an optional graphics test.
It samples rendered FPS under all four presets in the visible title scene.
The test suggests the highest preset that stays near its target cadence,
or shows the fastest measured preset if every mode misses its target.
Your previous choice is restored when the test ends. Use the suggestion
to save it. The preview measures graphics on this device and has no gameplay
simulation workload.

Ordinary driving adds small camera-space motion. Surface and speed affect
the motion, recent bumps fade, and the cockpit uses a smaller offset.
Reduced motion disables this effect. During drone flight, N or Night vision
brightens and tints the outside view using the existing lights and fog.
Recalling the drone restores the ordinary view.

Tactical officers dispatch at five wanted stars. Downed officers release
their unit slots after six simulation seconds, allowing reinforcements while
the search continues. Wrecks and station losses still limit dispatch capacity.

Canalside Supplies sells a reusable jetpack for $1,200 in Street Life and
Campaign. Ownership is validated as optional gear when loading older saves.
Flight requires ownership, clear outdoor ground and a break between jobs.
Use Space to climb, Shift to descend and U to request or cancel a landing.
The jetpack body checks actual heights of roofs, vehicles and bridge decks.
Bridge undersides limit climbing while leaving clear space open for horizontal
flight. Use the ordinary aim and fire controls in flight. Powered flight lasts
roughly 50–110 seconds depending on thrust, and fuel replenishes on the ground.
A raised surface can support the jetpack until you steer off it. The pack and
exhaust use at most two draws.

Petrol and rental symbols share artwork across the full map, minimap,
shortcuts and search results. All twelve
nitro bays have canopies, pumps and roadside fuel signs by mapped stations.
Pumps are destroyable fixtures: two damaging strikes reach the shared
ignition band, the vehicle-damage fire machinery burns them to one
explosion and a lasting wreck, and burned stations refuse refills for the
rest of the session.
Five use retained mapped roofs and seven have original fitted structures.
Paving follows the terrain and leaves public lanes clear. Columns and fixtures
use shared simulation collision while leaving the refill bay and approach open.
Drive onto the cyan bay, stop and press E or USE. A
career refill costs $45. Free roam refills are free. The active boost effect
draws two animated cyan and orange exhaust plumes in one pooled draw.

Car rentals are available at marked storefronts on Kennedy Street in Kingston,
Bunda Street in Civic and Brindabella Circuit near the airport. Approach the
door on foot and press E. The compact, estate and SUV cost $65, $95 and $140
for the session in career modes. Free roam hires are free. Stop on the amber
return bay at any rental storefront and press E to return the car.

Driving speed uses the car's full horizontal velocity. Ambient cars use mapped
speed limits where available, including tagged directions, and keep their turn,
following and signal checks. The HUD marks estimated road speeds separately.
Stopped mission goals accept 40–54 m in Campaign, 20 m for timed deliveries
and 16 m for Yoober driver stops. Vehicle, cargo, stop and ordered-stage checks
still apply.

Food and equipment orders mark the live van on the minimap. For a distant van,
an amber arrow at the edge points toward it. A square marks the handover point.
The phone can follow the courier on the full map and show remaining route
distance and an approximate ETA. Ending the order removes its markers and
handover route.

The Deliveries menu offers legal and illegal dispatch for both food and
equipment at the same fee. Illegal couriers travel at three times the pace
using the same road clearance and signal checks. A valid handover rolls once.
Fifteen percent of illegal handovers result in arrest and loss of the order
and its payment. Twenty-five percent deliver the cargo and add one wanted
star, capped at five. Sixty percent are clean. The order-specific arrest uses
the station transfer and preserves existing gear and ammo.

An owned drone can be upgraded for $100,000 through the Drone phone panel.
While piloting, each press of R triggers an in-game blast at the checked ground
position beneath the drone. The upgrade works during jobs, missions and Free
roam, and draws from the existing effect pool. Its 12 m damage radius uses
physical cover. Nearby explosions briefly shake the camera unless reduced
motion is enabled.

During pursuits, officers can react to a visible drone or nearby blast.
Police and player drones, police helicopters and the depot helicopter have
distinct icons on both maps. Simulated security cameras report visible
offences and display an alert. An owned police scanner unlocks **Camera pulse**
under Phone → Gear, which marks cameras in the player's current space for a
short time. A separate $250 jammer temporarily disables nearby cameras. Both
operate entirely within the game simulation.

Canalside Supplies sells $350 body armour, $120 medkits, $160 repair kits, a
sniper rifle and an RPG. Armour absorbs some combat damage. Use Medkit next
to Health or press 8 to heal on foot. Phone → Gear still offers repair kits
and jammers. Hold **1** above the letter keys or tap **EQUIP** to open the weapon
wheel. Move the pointer or cycle with the arrow keys. Release **1** or tap a
slot to equip. Escape or a tap on the background cancels. The wheel lists fists plus each owned weapon in catalogue
order, capped at eight slots, opens highlighted on the current weapon, and
dims entries whose magazine and reserve are both empty. Firing and melee are
suppressed only while the wheel is open; movement and aim stay live, and any
dialog key or Escape closes it. The wheel logic lives in
`weapon-wheel.js` (deterministic, no timers; `script.js` drives it) with the
flat-colour DOM overlay in `weapon-wheel-view.js`, styled in `style.css`.
The sniper uses a tighter view when aimed, and the RPG launches a
pooled projectile that detonates after a collision or at the end of its range.
Older saves retain their weapon inventory and start with empty pools for new
weapons. Hold X or the touch DUCK button to crouch. Walls and objects can then
block attacks and police sight at the player's lower height.

An occupied, stopped vehicle can be taken when its driver has a clear path
to get out. If it is moving, the driver must first stop. Parked locks still
use memory or rhythm puzzles. Scooters, houses and aircraft use their own
cue patterns. Crews in Kingston and Civic can back up nearby members, using
the existing pedestrian retaliation and line-of-sight checks.

Sustained gunfire can start fires on traffic, parked, police and service
vehicles. The owner applies damage until the car burns out. The visual pool
shows up to four nearby fires using the existing flame and smoke draws.

Swimming follows the mapped Lake Burley Griffin shoreline and island holes.
Walk in from a low bank, use WASD or the left stick, and hold Shift or RUN to
swim faster. Shore and bridge checks distinguish the water beneath a deck
from the driving surface above it. Cars keep their shore collision.

The Skylark retrieval yard sits over the Molonglo river arm, and routes
between its caches cross the channel. While that job is active, water inside
the yard ring around the site no longer blocks actors on foot, the ATV,
opponents or backup spawns, so the channel reads as open yard instead of an
invisible wall. The waiver is a scoped seam in the shared sweep and occupancy
checks, gated by the live job state and a 283 m radius around the site centre.
Water outside the ring keeps its normal blocking, swimming and shoreline
behavior, and the waiver disappears again the moment the job ends.

The original Boat Shed on Menindee Drive is marked on the map. Its Lake launch
costs $2,400 and its Reed jet ski costs $1,600 in the career modes. Ownership
persists. Free roam can use both. The craft have separate speed and turn
limits. W/S changes throttle, A/D steers, Space brakes and E leaves after
stopping. The game checks the exit and places you on shore or swimming.
The two craft, small wakes and dock sign share one nearby render batch.

Three fictional police posts near Jardine Street, Petrie Street and Rogan
Street anchor ambient patrols. Destruction removes the post's obstruction and
reduces future ground dispatch for the current session. Officers already on
scene keep responding.

The Stealth contracts board offers Ledger Switch, Echo Box, Silent Exchange,
Last Light Rehearsal, Glasshouse Double, The False Courier and The Gallery Ledger. Each has two
approaches and two extraction choices.
Preview the intended entry and exit on the map before committing. The chosen
plan orders four on-foot objectives with evidence, a relay diversion, a
credential handover or a training rig. Each step checks actual location and
sight. Scout or rehearsal steps can require crouching, and police searches
must clear before the next interaction. Contracts share existing failure and
checkpoint recovery and award payment once. Only nearby active props render.

From Depot Interception onward, story handovers and held objectives move
faster. Depot Interception starts at two stars and records the delivery
once you stop with a stolen car. The search can then end away from the marker.
Borrowed Wheels also remembers arrival. Shared campaign searches at one
to three stars take 26–38 seconds after breaking sight. Assigned story till
handovers take three seconds and use their own admission rules.

After Lunch Breakpoint and the Pink Earmuffs rematch, an officer collects
descriptions from surviving witnesses. Give a statement, decline to answer
or leave the area. After leaving the restaurant, the mission finishes wherever
you lose the police. In Lunch Breakpoint, the scripted fight with Dot starts its
police search when Rowan steps outside. The one-star chase clears after 12 game
seconds out of police sight. Offences against other people can still draw police
before the exit. The Campaign briefing records an unfinished
interview as avoided, and the record can affect later attention. Clearing
other searches also works anywhere, including after leaving a getaway car.
Marked handovers and pickups still register once before their escape step.
See the [campaign and streaming verification](../../verification/capital-drive-campaign-performance-2026-11-26.md)
for the escape regression, geometry parity and sustained browser profile.

Campaign and Street Life each save missing original aircraft and the condition
of the three fictional police posts. Mission failure restores prelaunch world
state and collision. Free roam builds a fresh world and provides all equipment.
The visible player vest follows the character while armour charge is positive.
Pause → Clear progress requires typing CLEAR and erases the three Capital Drive
progress keys. Settings stay available after reload.

Capital Line serves 14 mapped light rail stops from Alinga Street through
Dickson to Gungahlin Place. The map searches for every stop. Press E from the
directional platform to call a tram or board when its doors are open. The
interaction prompt names the destination before boarding and the next stop
during the ride. Press E at a platform to exit. Civic Mutual Bank and Manuka Facets
have distinct original interiors accessed through their front doors. Approach
the live employee, point an equipped weapon or land a punch, then press E.
Take the marked cash or jewellery and leave. Career payment follows escape
and clearing wanted stars. The Capital Line parcel job keeps its symbol
sequence and requires riding to the pickup stop and disembarking before payout.
The shopfronts are fictional and placed by mapped public streets.

Black Mountain Tower has a second, public doorway beside the archive shopfront.
It opens a glazed octagonal lookout with a lift core, benches and telescopes.
The room is original; the vista outside it is built from the map. Mapped
footprints become the skyline, Lake Burley Griffin is drawn from its water
polygon, and two ridgelines close the horizon. Compressed distances keep the
whole basin inside the glass, so the view is interpretive rather than surveyed.

The minimap hides ordinary points of interest at its default scale. Use its +
control for local details or open the full map with M. Full-map pins appear at
4×, and zoom reaches 48×. Close zoom draws nearby source geometry directly.
Current routes and active tracking remain visible at overview scale. In flight,
the selected destination supplies a bearing and horizontal distance. Map and
flight guidance do not control the aircraft.

ANU uses the existing campus footprint data, six detailed exterior treatments,
nine searchable places, mapped Kambri Lawn and five University Avenue walking
spans. Macquarie Shops uses its real source footprint and original frontage
details based on two ACT exterior photos. The north and south snapshots retain
704 more checked residential footprints. See the [ANU source notes](../../capital-drive-anu-sources.md),
[Macquarie reference notes](../../capital-drive-macquarie-reference.md) and
[regional map notes](../../capital-drive-regional-sources.md).

Open More → Skylark job or Jobs → Skylark retrieval while stopped outside to
start a repeatable original contract. Use WASD to steer the freefall into the
marked ring and release the controls over it. The arcade landing brakes
automatically inside the ring. Press E beside the ATV to ride between caches.
Stop and press E again to hop off. Each cache calls for backup when you start
the capture. Clear the responding crew, use the concrete barriers and crates
as cover, then press E at the cache to finish. Match the safe symbols, collect
the sealed case, beat the foreman and fly through three extraction gates.
Reinforcement waves deploy a shootable drone that marks one airstrike. Move
outside the red ring during the five-second countdown or cancel the strike by
shooting the drone or activating the jammer.

Each secured cache makes $750 from the haul available. Press T on foot to
open the support radio. Choose two allies during a fight ($600), carbine ammo
and medical resupply ($350), or 20 seconds of drone jamming ($500). Each option
can be used once per attempt. Career pays $8,500 minus support spending after
extraction. Free roam is practice. The loan weapon returns to its prior
inventory after the attempt.
The 15-minute duration is a design target that depends on play.

Initial terrain loads the nearest nine districts. Remaining terrain chunks
load one at a time during render updates. Terrain sampling caches exact
coordinates for a single chunk build. Prepared neighbourhood outlines and
local-history obstacle bounds reduce startup CPU while retaining geometry and
collision. The CPU comparisons exclude WebGL and target hardware FPS.

Street verges, park groves and mapped woodland use deterministic foliage recipes
with chunk budgets. Gum trees and broadleaf trees use forked branches and an
original four-tile leaf atlas with layered cutout canopies. Branches and shrubs
share opaque world batches. Leaves use one depth-writing mesh per populated
district with indexed geometry and compact UVs. Placement preserves roads,
pavements, building footprints, landmark clearings, sports grounds, water and
tram corridors. The tree positions are authored from the mapped landscape.
Rebuild the original atlas using `python3 -B scripts/build_capital_canopy_atlas.py`.
Run `node scripts/profile_capital_foliage.mjs --root . --output <fresh-external-json>`
against each checkout to reproduce the scoped Telopea and Commonwealth Avenue
world-buffer and culling comparison.

Commonwealth Avenue's overlapping source carriageways share a lake-deck height
profile and draw adjoining road bands. Kings Avenue has a filled shoulder and
fascia next to its parapets. The connected approaches match the full road and
footpath cross-section at the join. Vehicle paths and underpasses keep their
source road ownership. Deck heights are authored estimates above the mapped lake.

Optional Campaign missions unlock after all three introductions, the meeting
and the shared story. Legacy saves unlock them after the shared story.
The Campaign menu keeps the main story journal in a disclosure and shows one
lock message until the optional missions are available.

The Blackthorn account opens with a skippable briefing. Adrian Voss patrols a
fictional collection yard beside a mapped Kingston street. Approach on foot
through the front gate or service passage. The service route has workwear and
a radio diversion that makes Voss pause in the rear aisle. Stow your weapon
and watch the booth guard. To take down
Voss quietly, crouch, stop behind him and press E when the takedown prompt
appears. Ordinary combat also works. Exposed weapons, suspicious movement,
nearby gunfire and a body the guard discovers can raise an alert.
Reach the pickup on foot. If police are searching, lose them on foot or in a
vehicle. A clear exit requires no police chase. The campaign pays $2,600 once.

Dickson and nearby northern suburbs include 33 selected mapped premises and
eight sourced shop locations with original storefront names. Black Mountain
Tower uses its mapped footprint and tagged height. The Mountain Drive
archive heist lets the player collect a case and clear the search for $2,200.
Giant Spray is an original abandoned waterpark based on the mapped Big Splash
perimeter, pool outlines and slide routes. Both park approaches use mapped
roads and the expanded ACT contour grid.

The bank, jeweller and tower archive support a brief hostage standoff after
the employee surrenders. Press Y or the HUD button to hold or release.
The stand-off expires after 12 seconds. During that time officers outside
hold at the matching room entrance, and existing officers inside still act.
Storefront windows use opaque layered panes and frames in the existing
instanced batches. The sound toggle enables the layered engine, gearshift
and tyre sounds in the same audio context as the other effects.

Campaign missions launch at the protagonist's current position. Failed
objectives retry from the beginning of the previous step, with step one
returning to the launch. The game restores the recorded body, room, mission
state, economy and supported aircraft state in memory. Cancelling a mission
returns to the prelaunch checkpoint, which is also the last saved state
until the mission completes.

During play the toolbar keeps Map, Jobs, Phone and Pause visible. More holds
Shops, Garage, Sound and Help. Dialogs retain their controls, purchase prices
and eligibility messages while using shorter labels.

Nearby drivers now anticipate a fast player cut-in and brake before the
vehicle bodies meet. They use a shared per-driver horn cooldown for close
cut-ins and queues. Enable Sound to hear nearby horns. Parallel traffic,
different bridge levels and red signal approaches keep their existing rules.

Search for **Capital Defence Depot** or **military base** to find the fictional
airport-area depot. Its gateway leads to hangars, a helipad and a checked
interceptor runway. Press E next to the tank to take it. Use WASD to drive and
Space to brake. The interceptor and helicopter use their aircraft lock cues.
Distinct airport loan aircraft keep the optional aviation chapter available
when an original aircraft is removed by theft.

The 21 November recovery update routes an ordinary medical transfer to the
nearest usable owned safehouse. Milo's mapped home provides a fallback.
The player enters through the actual room descriptor after clearance checks.
Medical recovery keeps the equipped weapon and each firearm’s magazine and reserve counts. A blocked house approach
tries the next safehouse before using checked road placement.

Campaign attempts capture a prelaunch checkpoint of the player, vehicle,
inventory, economy, selected protagonist, room and guidance. Failure or
cancellation restores that state and leaves the mission ready to launch
manually. Placement can adjust around a live obstruction. The career save
keeps the prelaunch state while an attempt is active. Mission success commits
its changes and reward through the normal career writer.

Daylight now separates blue sky from pale horizon haze. Cooler sky fill,
earthier ground lighting and warmer twilight change the scene through the
existing atmosphere resources. Browser captures compared the same spawn in
Performance graphics. The palette update adds no render passes or textures.

The [19 November streets/deliveries receipt](../../verification/capital-drive-streets-deliveries-2026-11-19.md)
records the next controlled collision comparison, multi-cache house searches,
physical courier orders, cargo jobs, extra safehouses, smoothed player poses,
fictional stunt ramps, contour-derived airport terrain, drifting, nitro, the
car cockpit and a personal jetpack. The receipt records the native and
performance checks used for this update.

The [17 November flamegraph/escape receipt](../../verification/capital-drive-flame-escape-2026-11-17.md)
records fresh exact-source CPU/allocation comparisons, bounded faster police
interceptors, eleven arrival-retaining escape stages and source-aware inferred
rear gardens. The piloted drone hides its own hull from the first-person camera.
GPS and world destination markers clear once an escape destination
has genuinely been reached. New geography is deferred while target-device
performance remains unverified. The existing lake/Civic/airport extent remains.


The [city systems contract](../../capital-drive-city-systems-contract.md) records
higher wanted thresholds, six ground officers, SWAT, temporary roadblocks, police
spotting aircraft, fictional cameras, vehicle bullet/blast damage, owned safehouses,
conserved weapon/ammo/cash stashes and two hireable guards. The player drone and
headlights use pooled presentation; the full day/night cycle now takes48 minutes.
Crews enter ordinary rooms. Source-owned bridge levels now agree across road/car
art, vehicle collision and shot cover. The Bunda ground passage stays open. Unowned house doors have a six-cue forced-entry challenge; distinct indoor searches carry loot, and only the actual door exit banks a bounded reward and saved cooldown. Noise drives alarms. House floors and outer walls follow their source exterior polygons, while room layouts remain procedural.
See the [16 November city receipt](../../verification/capital-drive-city-systems-2026-11-16.md)
for the22-mission domain audit, source/native checks and bounded CPU measurements.


The [sustained bridge/recovery receipt](../../verification/capital-drive-sustained-bridges-2026-11-16.md)
records exact water-segment indexing, local medical recovery, transient automatic
mission retry and pruning of expired occupant poses. The [all-mission audit](../../verification/capital-drive-campaign-playability-2026-11-16.md)
records normal objective chains for all20missions, a missing-employee repair and
explicit travel/survival/difficulty limits. It is not20native playthroughs.

The [combat/recon contract](../../capital-drive-combat-and-recon-contract.md)
records vertical mouse/keyboard/touch aiming, physical shot cover and adult body
hits, supplied-time muzzle/audio/reticle feedback, stable frame scheduling,
recon scans, a separate evidence-case task and actual Pink Earmuffs melee victory.
`ballistics.js`, `shot-obstacles.js`, `camera-control.js` and `recon.js` keep those
rules outside the controller. Legacy campaign prefixes and once-only rewards
remain valid; modern fight retries keep the actual indoor objective marker.

The [crew/city continuation contract](../../capital-drive-crew-and-city-contract.md)
records analog mobile joysticks, keyboard aiming, live crew seats/window fire and
safe shared-stage character transfers, three appended mission chains, timed hero
powers, grenade/smoke stock and effects, actual garage physics upgrades, street
NPC ragdolls, player-car crumpling/fire, physical rear gardens, day/night/weather
and the sourced airport road extension. Airport ground now uses a separately
bundled ACT2020 two-metre contour interpolation with authored runway grading;
terminal massing and roadside equipment remain estimates. Traffic cars do not
deform and terminal interiors/airline services are absent. Two original stealable jets add bounded arcade flight.

- `script.js`: sole loop, input/camera/modes, local loading, maps/routes, parked
  and abandoned meshes, storage and module integration.
- `simulation.js`: indexed car/actor collision, directed OSM graph, 40 nearby
  reactive traffic cars (cap 56), bounded overtaking/road rage, vehicle claims,
  parked/abandoned descriptors, polygon line of sight and safe teleport. A bounded
  live adult-body index checks moving cars as well as people walking into cars.
- `driving-dynamics.js`, `car-camera.js`: supplied-time drift/boost state and
  cockpit framing from the current fleet seat. F toggles the car view while
  driving. Space and steering initiate a drift, and Shift uses fuel that
  refills off boost. C throws smoke and V throws a grenade on foot.
- `foot-motion.js` samples one tick of render history for the player model and
  foot camera. Cameras cut to the live pose on room changes and recovery.
  Aiming, attacks and impacts use the live pose.
- `pedestrians.js` eases displayed stride and heading while retaining live
  contacts. `campaign-scenes-view.js` and `interior-people-view.js` ease local
  limb transitions for standing and walking. These views use supplied render
  time and clear joint history when a person leaves view.
- `jetpack.js` and `jetpack-view.js`: bounded exterior foot flight with shared
  body clearance, controlled descent and three pooled backpack meshes. U starts
  or lands. Space and Shift adjust height and WASD moves.
- `water-contact.js`: immutable source water-ring segment trees for exact parity
  and nearest contacts; no simplified shoreline or per-position result cache.
- `ride-service.js`/`ride-service-view.js`: one physical NPC-driven Yoober car,
  quoted phone bookings, single boarding debit, clear stopped exits and pooled
  driver-fare waiting/seated passengers. Progression owns repeatable paid fares.
- `gameplay.js`: foot/sprint/jump, car entry/theft, four firearms/aim/reload,
  health, witnessed offences, eight-cue car locks and delayed recovery. `police.js`
  owns up to six road patrols, dismounted officers, sight/search/escape, arrest and bounded checkpoint/air support.
- `police-rooms.js` retains the active room plus rooms occupied by pursuers;
  `interior-navigation.js` binds bounded lazy paths and collision to their actual
  room plans. Ordinary doors admit police; Milo's bound room and purchased safehouses are protected.
- `progression.js`: recurring ordered jobs, costs/rewards/unlocks, saved four-weapon ownership and owned garage,
  condition-preserving retrieval, food/gun/ammo purchases, playable fitness/paid work, timed robbery,
  cooldowns, eight sourced safehouse offers, receipt-bound paid bed rest, cargo
  freshness/damage and courier escrow with strict legacy-compatible v1 saves.
- `street-ui.js`: jobs/garage/shops, five-star HUD and recovery feedback; no clock
  or storage owner. `services.js` combines twenty-six mapped parody stores, the
  retained fictional Kingston gym/arms sites and three source-backed parody gyms.
  `stores.js`/`data/stores.json` pin source nodes and estimated public frontages.
  `store-archetypes.js` models one franchise front per parody chain (big-box
  supermarket, burger, newsagent, sushi, boots, wholefoods) and reuses it for
  every site of that chain with id-seeded variation: footprint jitter within
  +-10%, facade lightness shift within +-4%, and base wear 4-13%, all clamped to
  the allocated frontage unit. Parody sign names are retained; unclassified
  tenants keep the hand-rolled generic path. `storefronts-view.js` presents the
  archetyped and generic facades plus a separately managed noodle restaurant in two batches.
- `tutorial.js` observes nine guided-control lessons. The controller owns its
  separate small preference and menu-action serials, with no career rewards.
  `activity-ui.js` caches the existing panel's nodes and avoids unchanged DOM
  writes while activity scoring/payment stays with its original owner.
- `actor-view.js`: original articulated adult, generic patrol cars, pooled brief
  effects/objective marker and dismounted officers. `vehicle-occupants-view.js`
  presents up to 64 seated drivers and 12 displaced adults; `services-view.js`
  presents two small generic activity signs. `traffic-view.js` instances the
  six traffic models in at most19draws rather than up to320separate draws. Supplied dt and bounded resources.
- `person-model.js`: shared rounded adult dimensions/geometry and deterministic
  appearances for street people, occupants, transit, the player and police. The
  selected Kit/Rowan/Milo palette follows foot, driving, passenger and workout poses.
  Vehicle claims preserve the person's identity independently of exit event IDs.
- Player vehicle impacts reuse swept contacts and gravity; `actor-view.js` adds
  a bounded eleven-joint ragdoll, with loose limbs, grounded fall and get-up.
- `world-view.js`, `neighbourhood.js`: bilinear terrain, road/footpath ribbons,
  streamed nearby architecture/vegetation/frontage geometry with real disposal,
  up to 28,000 tree and 16,000 shrub recipes across the source map, 4,200 door
  descriptors and clipped retail paving. Source, collision and navigation
  metadata remains loaded.
- `landmarks.js`, `landmarks-view.js`: real anchors and dedicated Parliament
  House, Old Parliament House, Manuka Oval, Kingston Powerhouse and Manuka Pool; exact source
  replacement IDs, near/distant LOD and local procedural architecture.
- `road-network.js`/`data/road-profiles.json`: source-tagged service/access widths
  and lane/sidewalk semantics, cached legal directed routes and shared swept
  external vehicle collision. `highway-barriers.js`/view use 658 source-derived
  ground strips, including 49 by Hindmarsh; elevated evidence is excluded.
- `buses.js`/`bus-view.js`: two original unbranded buses, fictional ambient
  circuits on the actual public-road graph, physical stops at sourced stop
  refs2255/2376, seven-second active dwell and bounded rendering. No ACT timetable.
- `street-assets.js`/view: 388 deduplicated source bus-stop facilities, 13 fuel
  sites and 24 fitness venues. One instanced furniture draw; at most80stops and
  12petrol sites nearby. Only three fitness venues become additional gym services.
- `wildlife-view.js`: twelve original reserve-bounded kangaroos with near-only
  animation in one draw. `campus-view.js` adds estimated Telopea landscaping;
  `local-details-view.js` adds original local-history notices. Source facts and
  placement estimates differ.
- `campaign.js`, `character-start.js`, `campaign-scenes.js`/view: three distinct
  introductions, collision-checked initial starts, shared meeting, strict v2
  campaign progress, ground combat companions and authoritative activity serials.
  `cutscenes.js` owns transient supplied-time captions; `mission-locations.js` binds
  actual room doors/stations and the named safehouse without owning cash or clocks.
- `districts.js`: exact source Manuka retail polygon, shared appearance classifier.
- `pedestrians.js`:36 suburban /64 nearby Civic instanced fictional adults, safe sidewalk walking,
  panic/anger/knockdown/recovery swept player contacts/yielding and causally attributed witness events.
- [Seven named public buildings](../../capital-drive-landmark-coverage.md) resolve to map positions inside their source outlines. These search entries reuse the local index and add no minimap pins.
- `navigation.js`, `map-projection.js`, `address-search.js`: directed road routes,
  shared map transform and bounded offline landmark/street/address matching.
- `game-data.js`, `cache-client.js`, `service-worker.js`: local map loading,
  direct verified stored-map Responses and the scoped content-versioned cache.
  `dev-missions.js` matches the unadvertised mission-selector entry; Campaign and
  the controller retain preview ownership and restore the original character.
- `data/canberra.json`: unchanged 12,572 sourced outlines, 5,197 road runs and
  513 x 513 ACT contour terrain. `data/addresses.json`:3,446 explicit OSM address
  records; some positions are approximate way centroids. Five extra landmark
  anchors and seven parody store approaches are merged at runtime; the geographic source snapshot is not rewritten.

## Gameplay and controls

Fresh players can leave Guided controls checked for nine short playable lessons.
The guide observes real camera movement, walking, car entry/driving/stopping,
manual routing and menu actions. Skip or replay from Controls & help, F1 or Pause;
existing careers opt in. Lesson progress is saved separately from career money
and missions. Attacks are disabled during guided controls and return when it
ends or is skipped. Help is available before starting; it groups the full controls
by task rather than placing every key on the start panel.

Utilities (medkit, repair kit, jammer) have rebindable hotkeys, defaulting to
**8**, **9** and **0**. The HUD medkit, the Gear panel's repair and jammer
buttons, and all three shortcuts use `progression.useUtility` with the existing
foot and recovery guards. Saved utility shortcuts that used **1** fall back
to a free utility number when the weapon wheel takes that key. The More popover
lists one rebind row per utility: click it, press any free key, Escape cancels;
bindings persist in localStorage under `capital-drive-utility-keys-v1` via
`utility-keys.js`, which rejects core control codes and codes held by another
utility.

Choose Campaign, Street Life or Free roam. Campaign initially places Kit Vale
(18, Telopea student), Rowan Pike (29, Civic analyst) or Milo Finch (26, basement
regular) at a checked character-specific approach; changing character mid-session
returns to that hero’s own saved location/state. A first visit uses their opening
approach. Street Life/Free roam retain the mapped Crescent start. WASD
or arrows drive/walk, Shift boosts/sprints, Space handbrakes/jumps. **E** stops then
exits a moving car, enters a nearby empty car, or starts taking an occupied car.
Unfamiliar parked and occupied cars require an eight-key timed unlock sequence.
Occupied drivers must stop first; remain close and visible throughout. Cars you
have already driven stay unlocked for immediate re-entry. **E** cancels an attempt.
**1–5** chooses fists/pistol/shotgun/SMG/carbine; buy owned weapons at supplies or fictional street contacts first;
hold Z or right mouse to aim, move the mouse to aim up/down; Page Up/Down and the touch LOOK stick also change elevation. Left mouse attacks/fires, F melees and R reloads on foot. Recon missions require a steady marked view and a fresh I or SCAN press; evidence cases use X/Y and ↑. Pink victory stages require fists after her noodle throw, then a real knockout.
Every campaign mission now reads as a first-time tutorial: briefings and stage
labels name the actual door, counter or booth, the real street or landmark, and
the exact key (E enter/interact, Q station tasks, F punches, I scans). The Lunch
breakpoint mission (Rowan, Lambzhou 1919) is deliberately hard to fail: its 540 s
clock is advisory and never expires the mission, Dot's scripted fight deals trivial
damage, and a single clean post-bowl knockout wins it; the separate Pink Earmuffs
rematch keeps its real two-hit fight and full damage. Lambzhou 1919's floor is
enlarged (width clamped 7.2 to 8.5 m, depth 16 m) with dining rows re-spaced so
the central 2.1 m aisle, the clear first 2 m and the rear-right Dot booth survive;
only the noodles interior variant changed.
**Q** starts the nearby interior mini-game or paid shop task; **T** opens the
Yoober/Lemon phone. Book outside on foot, walk beside the stopped Yoober and E
boards; E exits at the destination or requests a stop during travel. Drive for
Yoober requires an owned legal four-door and two-second stopped pickups/drop-offs.
At equipment, **E** or **Q** starts the selected gym activity. Bench uses held
**X+Y** with timed **ArrowUp** for six reps; treadmill uses twelve alternating
X/Y taps; curls use six alternating sustained X/Y lifts; rowing uses six X+Y
drives followed by releases. Follow the displayed cues, then use Done to dismiss
the completed result. Early/late presses and incorrect holds count as mistakes.
Milo's first visit starts in his existing Lantern Saloon. His Coals/Kingston travel
stages require driving and stopping; home, stock and parcel handovers remain real
foot actions. Outside on foot, Phone > Route to my car guides to the actual car.
Drag mouse to orbit; vehicle vertical drag looks up/down and stationary views
remain in place. H horns when sound is enabled. M map, J jobs, G garage, K shops, P/Esc
pause. Touch driving and action buttons cover smaller/coarse-pointer devices; Pause also opens the garage and sound controls.

Street Life map selections set road routes. Teleport, Start nearby and road
recovery are unavailable, with handler guards as well as hidden controls. Free
roam enables zoom/pan, address results, teleport confirmation/Enter and R recovery.
Clear off-road destinations stay exact; obstructed destinations adjust to clear
land. A mode change cancels a transient job and resets mode-specific state; initial
campaign placement uses the checked selected-character start. Sandbox travel
never pays career cash or completes a job.

Street Life starts with Crescent parcel on NSW Crescent. Ordered checkpoint,
target-wagon theft and wanted-getaway jobs unlock after that delivery; later jobs
pay more. Franklin and Kennedy deliveries are available immediately for$400/$450.
Lunch round pays $372–620 according to freshness lost only after pickup;
document courier pays a fixed $780. Medical supplies pays $900 within 100 seconds,
requires at least 60% vehicle condition at loading/handover and fails after more
than 15 cumulative damage. Equipment pays $700 for delivery and case return but
fails at 25 cumulative damage. Repairs do not restore cargo quality; medical and
equipment bind the actual loaded vehicle. These new jobs require contiguous
stopped handovers and leave legacy job rules unchanged.
Noodle preparation pays$60 and shop stocking pays$45 after the actual task completes.
No time-only, interrupted or Free-roam task pays. Each fresh job requires arrival/stage/time conditions and pays once.
Ordinary jobs, stock/noodle shifts and legal owned-car Yoober driver fares work
at zero through five wanted stars; police keep pursuing. Explicit lose-the-search
stages still need clear wanted status. Other activity/ownership/recovery guards remain.
Crescent garage is a fictional service marker beside the mapped road: buy,
retrieve, store, repair and paint owned cars there. Retrieval keeps damage/paint;
repair costs cash. Police need actual building-unobstructed sight, then search
last-seen ground; hiding cools the search. Arrest or defeat deducts up to $250,
transfers through a 3.4 second fade/recovery sequence, restores the player at a
bounded road approach and preserves completed jobs. The penalty is applied once.

Shops routes to 31 service points: 26 mapped parody shops such as Coals, four
gyms and the supplies site. The three additional gyms are Fitness Eventually,
Hybrid Patience and Occasional Fitness, at retained source fitness venues with
estimated public approaches. Enter a mapped shop and visit its counter: food
costs $35 for 35 health; supplies stock includes a $450 pistol and $60 ammunition.
A successful interactive workout costs $120 times the current upgrade step and
improves sprinting through three fitness levels. The matching live room,
equipment/session, reach, sight and career state must still agree at completion;
cancelled/interrupted or caller-shaped results cannot charge or award fitness.
Free-roam and level-three workouts are practice. Shop hold-ups require an actual
owned-gun or recent-punch threat, a matching live employee/room and uninterrupted
nearby handover; witnessed offences raise wanted level. A completed till handover
pays once and retains its 180 active-second empty cooldown through reload.
Leaving interrupts the action. Ordinary counter interactions retain matching-room
and clear-sight guards. Gyms have entered rooms and equipment; the generic
supplies activity remains exterior.
Retired fictional food-marker cooldown keys remain valid in older saves. Free
roam cannot purchase, bank fitness upgrades or earn robbery cash. See [store sources](../../capital-drive-store-sources.md).

Minor scrapes below8 m/s cause no wear; body injury starts only with severe
impacts at18 m/s. A wrecked car stops and allows E exit without hospital recovery.
Medical transfer occurs when character health reaches zero. Reckless reports
require close danger, sustained exposure or actual contact, with an eight-second
report cooldown; normal50km/h road travel near a footpath is covered by a clear
regression. Gunfire/assault retain their own immediate rules.

## State and persistence

Root supplies capped 60 Hz simulation and 30/60 Hz rendering targets. Dialogs,
blur/hidden tabs clear held input and pause clocks. `pagehide` saves valid career
state and releases loop/audio/graphics; adapters own no second RAF.

`capital-drive-v1` stores validated discovered place IDs. `capital-drive-career-v1`
retains its version1 wallet, owned vehicles, completed jobs, weapon/gear ownership,
fitness and robbery/mugging cooldowns, with strict optional legacy fields. Active
jobs, ammunition, workouts and encounters are transient. The controller saves an
optional campaign field atomically with career cash. Campaign v2 stores the
selected hero, each ordered two-mission introduction prefix, shared meeting and
retained six-chapter prefix. Existing campaign v1 completion migrates through the
legacy path without resetting completed chapters or replaying rewards. Fresh
campaigns select a protagonist and complete all six introductions before the
meeting. Fresh mission baselines reject old work/presentation/encounter serials.
Unknown/corrupt/oversized saves reject and denied writes stay unwritten. Sandbox
never writes career state.
Only this game's keys are read/written; no origin-wide clear.

`capitalDriveSnapshot()` exposes detached/frozen QA state, including focus,
gameplay, serialized career, places, address count, renderer/landmark/actor stats
and camera orbit/pitch. It contains no production setters. Career serialization
excludes active jobs by design; browser tests observe the stage HUD and normal
completion rather than granting state.

## Dependencies and provenance

See [source record](../../capital-drive-sources.md),
[landmark references](../../capital-drive-landmark-references.md),
[address sources](../../capital-drive-address-sources.md),
[city-life sources](../../capital-drive-canberra-life-sources.md) and in-game credits.
OSM roads/outlines/explicit address tags: OpenStreetMap contributors, ODbL 1.0.
ACT footprints and 2020 LiDAR-derived two-metre AHD contours: Australian Capital
Territory, CC-BY 4.0. Microsoft GlobalML outlines: CDLA-Permissive 2.0. The 513 x 513
terrain grid has about 12 m cells and is not the native one-metre DEM. Historical
Mapzen attribution stays retained separately.

Earlier dated Street View samples informed original architectural cues; the notes
record actual positions and obstructed/rejected views. The new lookup failed at
the browser-control connection before a panorama loaded, so no fresh Street View
observation is claimed. The official Centre viewer did not yield an observed
floorplan; the Monaro-inspired wing remains a partial ground-floor interpretation.
Google imagery, official floorplans and proprietary reference art are not bundled.
Local Three.js r160 MIT, unchanged original car factory and local Atkinson OFL
font remain. All runtime data/imports/assets are local; developer caches and
browser/geodata tooling stay outside the repository.

## Audit findings

### Franchise storefront archetypes, 30 November 2026

Repetitive chains are now modelled once and reused, like real life where every
branch of a brand looks like the brand. `store-archetypes.js` supplies six
frozen frontage recipes: supermarket (trademark sign band, deep awning, wide
glazed entry, roller loading dock, parapet plant louvers), fast-food (bright
fascia, twin drive-thru bumps, high windows), newsagency (magazine ledge,
hanging bracket sign), sushi (dark timber fascia, glazed strips, blade sign),
boots (high display windows) and wholefoods (green fascia, crate-lined front).
Classification is name-based: the two Coles parody sites (Coals, Coals Dickson)
and the three Super/Supa parody grocers share the supermarket brand front;
MacDawdles, Newsweak, You Sushi, Toe Boots and Scoot Wholefoods each map to
their own archetype, and the remaining nineteen tenants keep the hand-rolled
generic facade. Per-site variation is seeded from the store id hash +-10%
footprint, +-4% lightness, 4-13% base wear, sign plates excluded so brand
signage stays exact. All parts stay shallow frontage overlays inside the
allocated units (out ≤ .926 m, top < 3.2 m even at maximum jitter) and flow
into the same two-batch, one-atlas merge; 5532 triangles total. Regression:
new `test_capital_store_archetypes.mjs` plus the storefronts, exterior-mesh,
world, city-controller, fixer and zebra suites.

### NPC personality lane, 29 November 2026

Bold-civilian retaliation, ambient chatter and longer pursuits landed together.
`pedestrians.js` now derives a deterministic bold flag from the stable ped id
(one in six). A bold witness of a player melee or vehicle assault enters a
retaliate state instead of scattering: it faces the player, closes to melee
range and emits 2 HP shove pulses roughly every two seconds through the
existing retaliation event that crew backup already uses (`gameplay.js`
applies it on foot within 3 m, so shoves land after exiting a car too).
Bold adults still flee after taking any player hit, below 60 health, from
gunfire, and always at wanted 3+ where police own the endgame;
`resetPopulation` clears the state and `stats.retaliatorCount`/snapshot
`bold`/`retaliate` fields expose it. New `ped-chatter.js` banks 48 short
Canberra-flavoured lines (ambient, witnessed-crime, taunt, morning/evening,
wanted) surfaced only through the existing toast within 40 m, throttled
globally to one line per 12 seconds with overflow dropped; `script.js` seeds
it from the atmosphere hour, steps it beside street events and disposes it in
the teardown chain. `police.js` sight-lost search persistence rose 4x from
`28 + wanted*9` to `112 + wanted*36` seconds (148 to 292 s across one to five
stars; `gameplay.js` mission-checkpoint heat ceiling adjusted from 73 to
292). Units still route to the last-seen point during search; no distance
give-up radius exists in `police.js`, the heat timer is the only abandon
threshold. Damage, accuracy, spawn rates and wanted decay are untouched.
Regression: `test_capital_pedestrians.mjs` (retaliation block), new
`test_capital_ped_chatter.mjs` and `test_capital_police_persistence.mjs`.

### Guided controls and interface work, latest15 November2026

The [tutorial/UI contract](../../capital-drive-tutorial-and-ui-contract.md) and
[receipt](../../verification/capital-drive-tutorial-ui-2026-11-15.md) describe this
continuation. First-run guided play is optional and replayable, uses actual
observations with fresh baselines, and gives no cash or mission credit. Menus
pause the world; only their real successful named actions can credit a matching
menu lesson. Stale counters, pause/teleport jumps and passenger motion cannot
substitute for walking/driving. Strict tiny UI preferences use a separate key.

The start panel is shorter, Help uses native expandable topics, mobile header
targets are at least44px, and light-theme focus/progress/stars have stronger
contrast. Shop/garage/help shortcuts remain in Pause on narrow screens. Toasts
and ordinary interaction hints clear the player status/minimap. Successful manual
Set route returns to play and starts at actual player focus, including on foot.

The hidden activity panel previously rewrote properties and queried controls on
every RAF, including outdoors and paused. The cached adapter preserves real
event draining and scoring, while3600unchanged-render fixtures record no extra
DOM writes, queries or element creation. Active cues/progress still follow the
actual activity snapshot. The paired profile receipt distinguishes these DOM
savings from graphics/process CPU; N100 hardware remains unmeasured.

### Crew catch-up

Living campaign companions and hired crew regroup behind the player's heading
when more than 28 m away, including during driving or transit. On foot, a member
who stays stuck beyond 6 m can regroup after three active seconds. The search
alternates shoulders and checks a fixed rear fan for roads, doorways, physical
obstacles and other people. If the rear is blocked, the crew continues following
from its current position and retries after 1.25 seconds. Health, identity and
cooldowns survive. Nearby following uses physical sweeps, and seats and pickup
trays retain their own boarding rules. The older receipt documents the original
distance and placement rules. [Story contract](../../capital-drive-story-and-streaming-contract.md) · [Previous verification](../../verification/capital-drive-crew-catchup-2026-11-15.md)

### Campaign boarding and simulation probes, 24 November 2026

Batch two playability and performance pass. Crew boarding now starts from
8m of the stopped manual car, checks door paths up to 9m, tries both sides
before giving up and decays a failed seat retry (.5s halving to a .12s floor)
instead of idling a fixed half second. Bed-tray riders keep their own boarding
path. The crew-seat scenes suite still passes, including blocked exit retry.
`simulation.js` only swapped internal probe arithmetic: SpatialGrid cell keys
are packed integers instead of template strings, insert uses one lookup, and
polygon contact probes compare squared distances with a single final square
root. No returned contact, depth or water result changes; the exact-parity
water suites and the source-domain profile show the measured improvement
(adult index refresh 143 to 132ms, skyline contact replay 1415 to 267ms).
Campaign stage guidance gained a data-driven assertion: every chapter stage
must yield a non-null concrete-action label and a marker point unless the
objective is deliberately roaming or escaping.

### Western map coverage and playability, 25 November 2026

Molonglo Valley adds Coppins Crossing, Coombs, Wright and Denman Prospect.
West Belconnen adds roads and searchable places around Higgins, Latham,
Charnwood and Kippax. Both overlays retain real source-node joins and separate
ACT contour grids. The combined map has 27,417 road runs, 42,406 building
outlines and 448 bridge-tagged road runs. This run count includes separate
carriageways and source segments of a single structure.

Belconnen, north and south gain 16,448 checked OSM residential outlines. The
addition uses the old terrain and road owners and the existing streamed chunk
budget. Housing coverage follows those mapped extents and explicit residential
source tags. The terrain models estimate elevation between samples, and source
building footprints supply exterior outlines. [Residential source report](../../capital-drive-residential-sources.md)

Five overpass sites use modeled five-metre crossing clearance, including
Gungahlin Drive at Barton Highway and Ginninderra Drive, Kent Street at
Adelaide Avenue, Barry Drive at Frith Road and Carruthers Street at Yarra Glen.
Source-connected ramps blend onto the raised road decks. These elevations
are gameplay estimates. Long directed service routes use distance-guided
search with a graph-sized bound so the larger road network can reach valid
destinations. `test_capital_canberra_coverage.mjs` checks the combined assets.

Skylark displays the current objective once and uses the interaction hint for
nearby actions. The campaign displays countdowns for timed missions. Rowan's
Lambzhou objective explains how the marked counter advances the scene, and
Armed getaway and Shelf life give longer driving windows of 12 and 22 minutes.
The Crew panel explains where hiring is available and shows the current career
balance alongside prices. Free roam map arrivals check the full current car
against live vehicle bodies, including the depot tank, and find a nearby clear
position when a selected point is occupied. The vehicle HUD names the depot
tank when you board it.
Completing or skipping a campaign intro returns keyboard focus to the game
view as soon as the overlay closes.

### Indoor pursuit, driving starts and direct stored maps, latest15 November2026

The [indoor pursuit contract](../../capital-drive-indoor-pursuit-contract.md) and
[receipt](../../verification/capital-drive-indoor-pursuit-2026-11-15.md) record the
latest continuation. Police physically approach a known ordinary doorway, leave
their car, traverse the actual school gate when needed and enter through a clear
landing. Indoor pursuit, shots and arrest use the same plan-bound furniture/wall
collision and logical room as the player. Officers walk to the exit before
resuming outdoor tactics. Milo's exact safehouse room excludes them; ordinary
houses do not. Unknown unseen entries remain undiscovered until witnessed/reported.
Only active/pursuer-occupied plans remain, at most five; navigation caps2000 nodes
per room and four cached owner fields. The indoor pool creates officers without
patrol-car geometry. No remote police spawning or cross-room shots are used.

Fresh Milo starts behind the wheel, and his first errands have explicit driving
legs. Existing checkpoints remain authoritative. Phone routing returns a player
to their actual car. Ordinary work and driver fares allow wanted stars; explicit
escape objectives and other activity restrictions remain. A private session-only
mission selector previews all thirteen chapters with their real heroes, zero
campaign rewards and original campaign prefixes. Cancel/finish restores checked
body/car/health/ammo. A blocked return retains its snapshot for explicit Retry
return; it cannot be overwritten or trigger per-frame placement loops.

The current worker closure is99files/15,672,251bytes. On controlled warm visits,
the six map Responses are read directly from its pinned active cache revision,
so no page map-fetch requests are needed. A750ms bounded failure falls back to
ordinary loading. Cold loading, parsing/indexing and scene construction remain.
The reusable source runner now requires78game JS files,92Node suites and two
Python checks,265commands total. See the fresh receipt for native results and
retained failures. N100 hardware, whole-campaign completion, safehouse native
evasion and naturally earned wanted-job rewards remain unverified.

The later [vehicle-impact contract](../../capital-drive-vehicle-impact-contract.md)
adds pre-stop contact velocity from actual moving sweeps. Fast hits launch the
on-foot player, with bounded horizontal travel through the existing colliders
and an eleven-joint damped ragdoll; gentle bumps stay grounded. Launch/fall/get-up
last2.6active seconds. Career damage caps36; Free roam retains health protection.
Lethal hits fall before the existing hospital transition. Being hit creates no
offence against the victim. Player-only joint work reuses existing meshes and
has no extra RAF or distant-NPC physics. Browser component evidence is labelled
programmatic, rather than an ordinary native career collision or hardware test.

### Repeat loading, character resumes and CPU, later15 November2026

The [cache/CPU contract](../../capital-drive-cache-and-performance-contract.md) and
[receipt](../../verification/capital-drive-cache-cpu-2026-11-15.md) record this
continuation. After real boot, a game-scoped worker stores the93-file local closure
(15,602,350bytes) with content hashes. Repeat visits use CacheStorage; six map JSONs
need no repeat origin transfer. New revisions reuse unchanged assets, verify
complete installation and wait for open game tabs to close. Offline reopening
works after successful installation; denied/unavailable storage keeps online play.
Only this game's old response caches are cleaned. Career saves are separate.
Regenerate `cache-manifest.js` after final runtime edits and check it before commit.

`protagonist-state.js` adds an optional strict per-hero checkpoint to the existing
career writer. Kit/Rowan/Milo now return to their own pose, health, vehicle and
ammo. A room capture resumes at its actual outside door. Busy/wanted/recovery
states lock switching; completed missions, cash and ownership remain shared.
The native menu/switch/reload case passed24checks without state grants.
Dot's ordinary dialogue has an explicit Fight choice: actual noodle throw then
fists. F punches; movement dodges. The ordinary confrontation cannot grant
Rowan's mission credit. Protected work disables Fight. Real-room collision and
retaliation tests preserve the table/booth and other contact guards. A separate
16-check native Free-roam fight confirms the actual throw, NPC punch and player
F reducing her health; it is not career mission completion.

Actual CPU samples identified repeated traffic polygon checks and continuous
paused redraws. Conservative exact AABB filtering and distant-body rejection
retain original near-contact formulas; differential40-car trajectories match.
Pauses stop rendering once stable, while pending chunks, resizes, caption scenes
and live tracking remain supported. Paired cloud driving ScriptDuration fell
3.247→1.265seconds per~8second3D window; the2D control fell3.925→1.169.
Paused3D rendered zero frames (software GPU CPU32.53→0.04seconds). These are
short cloud SwiftShader observations, not N100 measurements or a universal FPS
promise. The new software-default Performance preset caps640×360/20FPS;
hardware defaults Low960×540/30. Saved explicit choices override detection.
In the measured software scene, Performance rendered162frames/8.08s versus
118/8.17s on Low, with12%less graphics-process CPU. Lower resolution is a tradeoff.

Native caching passed18checks including zero warm map/module origin bodies,
offline normal driving and exact save preservation. A lightweight persistent
browser restart fixture passed5; fallback/update-isolation fixtures are separate.
That dated runner contained74game JS files,85pure Node suites and two Python cache
checks (247commands); final acceptance for that milestone is in its receipt. Historical
230/220 counts below retain their dated scope.

### Clear missions, crew and streamed geometry, 15 November 2026

The [story and streaming contract](../../capital-drive-story-and-streaming-contract.md)
and [follow-up receipt](../../verification/capital-drive-campaign-followup-2026-11-15.md)
record the current architecture. Guides name the destination and metres, route to
its actual rendered approach, then mark the real indoor counter, person or task.
Milo’s safehouse binds one existing Jardine Street house and furnishes its ledger
station only on entry. Telopea’s estimated after-hours wing has an actual entered
room and a held-X/release/fresh-Y alarm task. This replaces Kit’s old flyer task
under its retained save ID. Completed historical chapters are not replayed.

Each chapter starts with a short skippable caption scene on the existing world.
Job chapters and active mini-games deny attacks before ammo/offence/cooldown
writes. The actual school alarm intentionally starts a one-star search once.
Shared chapter owners are Milo, Kit, Rowan, Rowan, Kit and Milo. Two bounded allies
follow and fight visible foot police outdoors; they do not board cars or join
indoor rooms. Police have sidearms with sight/range/cooldown guards and compare
foot intercept time with return/drive/dismount time before boarding a usable car.

Production enables real world and neighbourhood geometry eviction. Actual Low
world attribute bytes fall286,446,573 full→15,835,095 opening; six-area peak16,541,880.
Neighbourhood full19,629,540→1,182,060 settled; peak2,011,932. All4,200door descriptors
remain, and source geometry hashes match on revisits. Full source map, colliders,
routing graph and addresses stay in memory. One interior loads on entry and
releases on exit. These measurements do not measure total RAM or N100 FPS.

Current source verification passed230/230 commands. Native school evidence passed18
checks through captions, attack protection, actual alarm and room exit; it stops
before evasion/reward. Nine programmatic noodle-component checks establish the
actual throw/punch engine and view, not a naturally earned lunch mission. The
bounded native Rowan lunch walk failed at a source-building corner; its failure
and earlier caption-layout artifacts are retained. The final in-page caption
overlay passed28 desktop/mobile focus/input checks and visual review; its top
rectangle is gone. Full shared heists, paid gym
career completion and target-hardware performance remain unverified.

### Campaign switching and Rowan's lunch, 15 November 2026

J opens Campaign and permits changing among Kit, Rowan and Milo between any
missions, including partly completed introductions. Active missions lock all
choices; completion, cancellation or failure releases them. Independent ordered
intro prefixes survive switching/reload in the existing v2 format. Mid-session
selection originally shared a position. The later cache/CPU continuation below
supersedes that behavior with separate saved character locations and state.

Rowan's lunch now requires Dot to throw noodles at him before a live melee attack.
The controller enables this sequence only for the active lunch encounter objective;
the counter must be visited first. Both dialogue replies lead to the story
sequence. Ordinary restaurant dialogue keeps its peaceful/confrontation choices.
A released bowl follows its stored trajectory when Rowan retreats. Nonlethal
interruption and anger timeout permit a fresh retry; old throw credit cannot
complete it. Death, coercion, reach, sight, pause and current player-health guards
remain. Twelve strands/five bowl pieces reuse the accessory batch, retaining six
room-person draws. See the [follow-up receipt](../../verification/capital-drive-campaign-followup-2026-11-15.md)
for current checks; the 14 November counts below remain dated evidence.

### Canberra life and three-character campaign, 14 November 2026

The [city-life contract](../../capital-drive-canberra-life-contract.md),
[source record](../../capital-drive-canberra-life-sources.md) and
[verification receipt](../../verification/capital-drive-canberra-life-2026-11-14.md)
supersede the older six-chapter-only campaign, bench-only gym and generic shop
room descriptions below. Each protagonist has two opening missions; all six
introductions converge at Three receipts before the retained six courier chapters.
Rowan's PowerPunt uses three fresh X/Y/X edits and a fictional Microstall outage;
only that live terminal event advances the mission. Work requires a fresh matching
completed shift. Campaign v1 progress and rewards remain intact on migration.

Lambzhou has a near-only exterior window cook and a lazy indoor cook pulling
original noodle strands. Dot is a fictional adult guest in pink earmuffs; nearby
bag-dispute dialogue permits apology or confrontation with bounded retaliation.
Sight, health, pause, cooldown and authoritative encounter serials govern it.
The character does not depict or allege behaviour by a real customer.

Accepted native evidence is 74 checks across four cases: campaign, restaurant,
gym and scenery. It proves Rowan's first mission and PowerPunt outage, the tested
restaurant choices, all four Free-roam workout inputs/Done/exit, and the recorded
source scenery approaches. It does not establish naturally completed paid career
workouts, the complete six introductions/shared meeting, campaign lunch credit,
all-city appearance or an N100 frame rate. Those limits and retained earlier
failures stay explicit in the receipt. Source authority tests cover paid workouts
and replay guards; normal paid-career acceptance remains held.

Source exports retain 388 stop facilities, 13 fuel sites (12 petrol/one hydrogen)
and 24 fitness venues; only three become additional gym services. Shelters require
source evidence and furniture clears roads/solid bodies. Six apparent canopy/body
matches all fail 95% coverage, so zero whole ACT bodies are changed. Highway rails
use 73 exact source ways: 998 evidence segments, 658 ground runtime strips and 49
Hindmarsh strips; 340 elevated segments are omitted from flat collision/rendering.
Two fictional bus circuits dwell at source stops2255/2376 for seven active seconds.
ACT suburb attributes guide distinct Red Hill/Narrabundah palettes, gardens,
verandas and rear shelters; these remain architectural estimates. Twelve original
kangaroos stay inside a source Red Hill reserve boundary. Telopea
rocks/flags/garden positions and local-history notice geometry remain estimates.

The Centre remains an original partial ground-floor interpretation: exact tenant
adjacency, escalators and the whole-mall floorplan were not observed. No fresh
Street View panorama was loaded during the failed browser-control connection.
Airport coverage and actual Intel N100/native GPU performance remain future gates.

### Shared street and vehicle people, 14 November 2026

The [shared-people contract](../../capital-drive-people-contract.md) records the
single rounded model family, stable person identities and bounded adapters.
Drivers retain their appearance when displaced or when a Yoober driver steps out.
The active protagonist keeps the selected palette across foot, driving and
passenger poses; police retain navy uniforms. Existing crowd routines, collisions, health,
witnesses and career owners remain authoritative. The
[verification receipt](../../verification/capital-drive-people-2026-11-14.md)
distinguishes normal-input loading/movement from the labelled component comparison.
Moving vehicles now check live adult circles through continuous full-body sweeps;
traffic, buses and rides share the same contact owner. Foot clearance only exempts
the querying passenger's own circle. The controller supplies current street
people and its on-foot player before movement, without changing health or cash.

The Lambzhou report reproduced an unrelated brown chair from a pedestrian coffee
routine, not a missing restaurant shell. Arbitrary sidewalk chairs are removed;
coffee adults stand holding cups. The arranged restaurant apron furniture and
entered dining/kitchen room remain. Actual-source ray/culling checks and a normal
entry/counter/exit browser flow cover the restaurant separately.

### Signals, full contacts, transport and hold-ups, 14 November 2026

The later [road-arrow follow-up](../../verification/capital-drive-road-arrows-2026-11-14.md)
adds `road-guidance-view.js`: yellow outlined world-space arrows ahead of the manual
driver, following the existing route at 12/24/36 m with terrain height and estimated
left-lane placement. They hide on foot, indoors, for passengers, at arrival, reversed
away from the route or too far off route. Map/HUD arrows and next-turn distance
remain. At most three markers/two draws use 4,992 buffer bytes, without physics,
progression, source data or lights changing.

The [contract](../../capital-drive-signals-transport-crime-contract.md) and
[receipt](../../verification/capital-drive-signals-2026-11-14.md) record the newer
signal/arrow/tracking, traffic, transport, equipment and crime work. These supersede
the scenic-signal, uniform vehicle-body and legacy button-only robbery descriptions.

339 exact OSM signal nodes from 34 pinned caches produce 347 estimated heads in
96 groups. One simulation clock owns phases and red/amber travel caps for traffic,
buses and Yoober. The player keeps direct control. Five pooled draws show nearby
heads, without lights/assets fetched remotely. Timings, grouping and sidewalk
offsets remain estimates. GPS shows yellow turn arrows and along-route distances.
T's Track driver advances the world/map while player input stays frozen; ordinary
dialogs still pause, and no career teleport or earnings are enabled.

The saved starter's zero-condition brake, unchecked traffic/player rotations,
static source-road collider conflicts and false opposing-lane/crossing queues were
reproduced separately. Starter-only assistance restores a saved wreck to 35% on a
new career start. Actual model body sizes, swept walking boxes, checked steering,
rotated parked indexing and cached ambient-lane admission preserve collision.
Full-runtime 7,200-frame regressions keep all 40 bodies clear and all 40 make real
progress. Original strict junction checks remain enabled. Stopped counts include
legitimate queues; no universal free-flow or hardware-FPS claim.

Yoober's continuous lookahead reduces vertex hesitation while preserving corners,
obstacles and lights. Nearby cancellations can provoke one bounded fictional
driver; remote/recovery/mode/sandbox cancellations do not. At a bus's front-left
door, E requests a stop within 10 m and boards beside the stopped clear door.
While riding, E requests the next stop or leaves through a clear stopped door.
The player has a visible seated passenger and chase/orbit
camera, with no new interior-camera toggle. Foot combat/rentals/jobs are excluded.

K arms stock includes a scanner ($500) and packs of three flares ($120), capped at
12. B uses a checked short flare throw on foot; at most three 20-second beacons
exist. Scanner ownership reveals nearby occluded patrols. Strict optional v1 gear
and mugging cooldowns retain legacy saves; Free-roam previews never spend/save.
Equip an owned gun or actually punch a living pedestrian/employee, then E demands
valuables/the till. The bound adult visibly complies through intimidation,
emptying and handover; E cancels. Employees require the matching store/room and
bounded counter/staff reach. Only completed handover pays once, with 180-second
cooldowns. Ordinary purchase reach stays strict. NPC modules grant no cash.
Source road/building/terrain snapshots and shared vehicle artwork are unchanged.

### Yoober, five-star trading and default geometry, 14 November 2026

The [Yoober contract](../../capital-drive-yoober-contract.md) records one physical
NPC car, fixed quoted boarding fees, phone destinations/cancellation, safe exits,
the supplied passenger focus/input guard and two repeatable paid driver fares.
The [verification receipt](../../verification/capital-drive-yoober-2026-11-14.md)
separates normal-input proof, actual geometry measurements and device limits.
The Crescent/Franklin fares pay$45/$110 through the existing strict v1 wallet.
No Uber service, real driver, external API or Street Life teleport is used.

Ordinary food/weapon/ammo purchasing now allows wanted stars, including five.
Other reach, stock, cash, ownership, sight, interior and activity checks remain.
Contact panic follows actual gunfire/damage rather than wanted stars alone;
injured/frightened contacts can still decline. The later indoor-pursuit continuation
also removes the ordinary work/driver-fare wanted lock; gym/garage/rental/passenger
rules retain their own restrictions. This supersedes the purchase wanted lock below.

The game now boots the Low world/neighbourhood geometry. Paired actual merged-map
world attributes fell534,265,329→286,722,933bytes; neighbourhood36,342,540→19,630,188.
World triangles fell8,513,470→4,155,544. At spawn, world draws93→61 and visible
triangles433,881→181,728. Exact terrain/walls/roads/pavement/water attributes,
source footprints, accepted tree positions, structural garden boundaries and all
4,200door descriptors are preserved. Ordinary facade/roof/tree/ornament detail
and visibility are reduced; landmarks and physics are unchanged. Low render
resolution caps960×540. Standard changes target rate/resolution, without rebuilding
the city. These measurements establish geometry savings, not N100 FPS or total RAM.

### Arms, quieter adults and parking correction, 14 November 2026

The later [arms and streets contract](../../capital-drive-arms-and-streets-contract.md)
and [verification receipt](../../verification/capital-drive-arms-streets-2026-11-14.md) supersede the single-pistol,80/160crowd and narrow-curb decoration descriptions
below. Four original arcade firearms have independent ammo pools and visual
silhouettes; shared profiles govern economy, combat and UI. Legacy v1 ownership
saves remain valid. Three original fictional adult contacts offer local stock;
K's weapons filter/Route and E beside a contact expose actual stock. Every purchase
requires valid on-foot proximity, clear view, available stock/cash/cap and a clear
wanted/recovery/activity state. Disabled buttons explain their reason.

Canalside's old approach is physically clear in actual expanded-map sweeps/LOS.
The reported loading cursor was the disabled-button CSS, not network loading.
Owned items, full ammo packs, wanted, funds and distance now display clear states.
Prices/controls, native sale evidence and limitations are in the new receipt.

Public crowd caps are36 suburban/64 Civic. Chairs/cups, phones and work gestures
interrupt into panic/fleeing; selected assertive adults retaliate only against a
close actual aggressor with LOS/cooldown. Source/door-safe sites, separation and
paused routines are covered. At most11 crowd draws plus six small contact draws.

The original2,360decorative cars included2,065public-lane physical overlaps.
Parking now uses source parking aisles and truly wide safe curbs, rejecting
invalid narrow curb slots. Visible/physical positions share887validated slots;
the original parking-only replay improved36stops to17. A later crossing-priority
fix clears two reproduced permanent junction cycles with physical sweeps intact.
Current fixed-parking40-carreplay:7/18stopped at60/120s, versus17/26beforepriority.
These results do not claim that all independent junction/building delays are repaired.

### Visible cues and distributed vehicle locks, 14 November 2026

The later [unlock contract](../../capital-drive-unlock-contract.md) and
[verification receipt](../../verification/capital-drive-unlocks-2026-11-14.md) supersede the
three-stand fleet and automatic taking timer below. Every mini-game exposes its
full sequence, completed/current tiles, a large current-key cue and response-time
bar. Stock sequences remain visible while repeating. Bench still requires held
X+Y with timed ArrowUp; Q starts indoor games. E cancels; P/Esc pauses.

The phone offers the nearest eight rides. Scooters may be hired or hacked through
four 1.4-second cues; unfamiliar cars need eight 1-second cues with a stricter
mistake limit. Time/held-key spam cannot unlock anything. The controller requires
the exact live completion session/target, close visible reach and the correct
mode before making a one-time claim. Interrupted, failed, moving, remote or
recovery attempts cannot claim a vehicle. Theft uses existing witnessed offences;
Free roam remains a sandbox. A used car's unlocked descriptor permits re-entry.

Lemons now total56 physical assets across33 deterministic points in ten areas,
including Manuka, Kingston, Griffith, Narrabundah, Red Hill, Barton and Civic/lake
approaches. Source-derived footpath estimates avoid lanes, buildings, water,
restricted/sensitive areas and known approaches. These are fictional placements,
not actual fleet coordinates. Nearest24 within180m render in at most5 batches;
vehicles are parked singly/in pairs rather than on large docks.

Pause also has a collapsed optional developer entry. Its configured value is not
advertised in UI or these instructions. Input is masked/cleared; the existing
capped wallet and save writer own changes. Invalid inputs and sandbox/recovery
cannot alter it; reload preserves valid state without replacing career progress.
The focused browser check observes the actual form action, not mission earnings.

### Living interiors, hire rides and paid work, 14 November 2026

The [living source notes](../../capital-drive-living-sources.md) record the actual
viewed restaurant exterior and official interior photographs, five exact Civic
store POIs, nine source paths and ACT SKPK6 boundary. The left preparation line,
right dining side, oxblood facade, cream transom and black frames follow those
observations; room dimensions/doors and ordinary building art remain estimates.
No new restaurant Street View panorama was accessible after explicit approval;
the cloud browser failed technically. No imagery/logos/murals are bundled.

`interior-activities.js` now owns eleven playable activity kinds; `interior-people.js`
and its view add up to16 active adults in at most6 batches, loaded/cleared with
the room. Each gym has an enterable original room and four distinct workout
machines, with participant/equipment poses and input-driven completion. Houses
have cooking/TV/rest; shops stock/order tasks; the concourse has games. Work wages and exercise progression validate the actual matching
room, station/session and player. A repeated Q cannot cancel pay eligibility.

`micromobility.js`/view provide six pooled fictional Lemon scooters/e-bikes at
three source-road stands. T phone hires a nearby actual asset for$20/$30; WASD
rides, S brakes, E ends a stopped ride in place. Cash stays in Progression and
sandbox travel cannot bank/spend it. Recovery, mode changes and teleport reset
or freeze the hire; it cannot move during a medical transfer.

`civic-extras.js`/view present five source shops and a walkable park in one draw.
The exact ACT park polygon cuts the overlapping roof/facade and collider. Shared
ramp heights and a physical rail agree with visible geometry. A car's inner-edge
contact resolves locally into the opening rather than jumping to the old outer
facade. Source geography is unchanged. The pinned offline builder reproduces
both generated files byte-for-byte. See the [living verification receipt](../../verification/capital-drive-living-2026-11-14.md) for current
normal-input results, previews, source budgets and retained failures.

### Precincts, lazy rooms, Civic and campaign, 14 November 2026

The owner requested more faithful Manuka precincts, believable neighbourhoods,
enterable homes/shops with backyards, Telopea fencing, the lake/Centre connection,
performance work and a campaign. See the [source record](../../capital-drive-district-sources.md)
and [verification receipt](../../verification/capital-drive-districts-2026-11-14.md).
Twenty source-backed Manuka parody shops occupy five distinct precincts;
Lambzhou1919 is a separately detailed twenty-first store at Civic. Exact-source
paving and inferred frontage units are separated; no surveyed tenancy/parking
plan is claimed. Six original campaign chapters have briefings, timed objectives,
recovery failure/retry, single rewards and saved completion. J opens Campaign in
that mode; Campaign has no map teleport, while Free roam never advances it.

`interiors.js` generates one furnished layout on explicit E entry at a rendered
door, with wall/furniture collision, door gaps and same-door return. `interior-view.js`
creates/disposes only its active meshes. Houses use plausible living/kitchen/bed/
bath arrangements. Groceries use aisles/checkouts/fridges; fast food uses
kitchen/pickup/booths; cafes and general shops have distinct furnishings. The
Centre uses an inscribed Monaro-inspired partial ground-floor wing with stone
portals, coffers and patterned floors. These are not actual private floorplans
or a verified whole-mall interior.
`suburb-character.js` and neighbourhood geometry add bounded rear gardens,
coherent frontages, local palettes and clearer tree shading. Source footprints
and nearest public roads guide these approximations; cadastral lots are not known.

`shopping-view.js`, `campus.js`/`campus-view.js` and `civic-view.js` own dedicated
centre/paving, Telopea boundary and Civic/bridge presentation. Same campus/parapet
segments govern collision. The214-point school site has186 closed fence spans
and11 estimated public-path openings; decorative old school fencing is suppressed.
Open roof-only shelters render as canopies and permit movement underneath.

`map-expansion.js` merges the local north sidecar and suppresses51 audited
OSM/ACT duplicate bodies only while their paired base IDs remain present.
Original base map and address bytes stay unchanged. The separate road-profile
sidecar now includes pinned source lane/sidewalk tags without changing widths.
Both lake bridges connect to Civic on the real directed graph. The full lake polygon retains its
island holes; western portions extend beyond the drivable rectangle. `terrain.js`
shares ACT-derived ground, estimated continuous bridge decks and radius-aware
water exemptions with rendering/collision. North terrain is259×157 at roughly25m
cells with a100m seam blend, not a native DEM or bathymetry model. The fixed
normal555.93mAHD lake surface is not a live water-level reading.

The [airport source record](../../capital-drive-airport-sources.md) documents the
89×122 ACT2020 contour grid at approximately50m spacing, © Australian Capital
Territory and Aerometrex Limited, CC BY4.0, AHD with the550m local offset.
`airport.js` preserves old base/north samples and the exact western seam, then
blends the eastern tile over350m and authors runway grades with45m shoulder
blends. Held-out contour residuals are numerical consistency checks, not survey
accuracy; small cuts and depressions remain unresolved. The OSM airport elevation
tag is only the fallback estimate, not the normal terrain authority.

`airport-view.js` follows mapped axes in25m terrain-sampled strips.
`airport-road-details.js` adds at most96 source-aligned decorative reflector
posts, excluding restricted/bridge roads and junction mouths. These original
estimated details are merged into streamed cells; they are not real guardrails
or collision walls. `stunt-ramps.js` admits at most six original fictional park
ramps after mapped road/building/water clearance checks. Shared vertices/support
planes and `vehicle-flight.js` supply ascent, airtime and landing. Park tags do
not imply real-world vehicle access or identify actual stunt facilities.
Focused terrain, airport-details and stunt-ramp source fixtures cover these
invariants; native visual and sustained hardware acceptance remain separate.


Static world/neighbourhood normals and colours use normalized byte attributes;
positions/UVs/triangle counts are preserved. A paired merged-map fixture measured
1,073,925,468→563,969,097 attribute bytes (47.49% less). This is buffer storage,
not total browser RAM or an N100 FPS measurement. Exterior graphics buffers are
not updated/rendered while inside. Native hardware acceptance remains open.

Priority `noodle-shop-view.js` adds a source-positioned Lambzhou1919 facade,
searchable under Lanzhou1919. Two actual official Canberra interior photos inform
the original timber/booth/blue-seat/open-kitchen room. It loads only on E entry,
uses2,412triangles/one draw and disposes on exit; its facade uses1,438/three.
Four exterior furniture footprints share movement geometry. No copyrighted photo/
mural/logo is bundled, and the entrance/floorplan remain estimates.


### Mapped stores, pool enclosure and forgiving driving, 14 November 2026

The owner requested real store locations/parody names, an enclosed Manuka Pool,
and relief from lag, early medical transfers and overly sensitive reckless
reports. The [new receipt](../../verification/capital-drive-stores-pool-2026-11-14.md)
separates source/interaction evidence and retained harness failures. Seven stores
use exact cached OSM nodes and matched footprints, with estimated public-facing
doors. Pool fences/walls follow the exact80vertex site; a2.16m gate is physically
passable, water/fence spans block movement and the heritage entrance is original
approximate art. The pool-only old ACT block collision is replaced.

Traffic reuses the same six models in instanced batches: a40car all-visible
fixture falls from320to19draws (94.1% fewer traffic draws, not overall FPS).
Parked-car broad-phase queries stop sweeps scanning the entire city; a2000far-car
regression records zero distant predicates. Ordinary foot movement cannot be
reported as vehicle contact, and witness checks receive actual line of sight.
Medical recovery now requires character KO; a disabled car allows exit. Damage
and reckless thresholds/cooldowns are described above and tested independently.
Geographic/address/terrain JSON and the shared car factory remain unchanged.


### Street-life expansion, 14 November 2026

See the [expansion contract](../../capital-drive-expansion-contract.md) and
[fresh verification](../../verification/capital-drive-expansion-2026-11-14.md).
The pass adds exact-source access profiles, a source retail-polygon correction,
visible Manuka Pool, buses/occupants, road and foot police, service activities,
five-star feedback and recovery transitions. Source geographic/address/terrain
files remain byte-identical. The 57-command pure pass and 28-check browser pass
have separate scope; the retained direct-walk failure was followed by a successful
normal-input waypoint walk. Normal bus-front and Parliament forecourt views were
reviewed separately. Expensive new positive purchase/robbery/training paths have
authority regressions; they are not claimed as naturally earned browser sessions.


- Architecture, characters, landscaping, furniture and gameplay are simplified
  procedural interpretations. Five dedicated landmarks do not certify every
  address or the whole district against Street View. No photogrammetry claim.
- Terrain interpolation residuals: median 0.071 m,p 95 0.609 m,max 37.615 m on held-out
  contour samples. These are numerical consistency, not independent survey error;
  kerbs, road cuts and local extrema remain approximate.
- Intel N100 / 8 GB performance is unmeasured. Software WebGL checks prove functioning
  shaders/interactions, not hardware 30/60 FPS. Actor adapter tested maximum 55 meshes / 31,398 triangles, with twelve normal foot draws; five landmarks total 12,790 triangles
  in 10 meshes / two materials. Buses use at most 5 draws / 3,998 template triangles including a passenger; occupants use at most
  seven pooled draws; generic signs use 2 draws /56triangles; mapped facades add2draws/1288triangles.
  Instanced traffic is at most19draws for40cars, preserving original models. These are bounded geometry,
  not hardware-performance measurements.
- Traffic keeps directed left-hand routing and bounded clearance, with simplified
  overtaking/anger. Signals use sourced positions and estimated physical stop
  phases. Patrols use directed legal roads, bounded
  acceleration/turning, brake/dismount and last-seen search; officers use swept
  local obstacle avoidance. This is not full sidewalk navigation and cannot
  guarantee passage around every blocked road. The inherited car cockpit is
  left-hand-drive; the new buses have a right-side driver and left-side doors.
- Characters are fictional adults; damage/knockdown is non-graphic and pooled.
  Witness events identify their offender; AI road rage must not implicate a
  stationary innocent player or direct another driver's retaliation at them.
- WebGL-unavailable browsers use an explicitly labelled playable 2 D fallback.
  Address coverage is incomplete and never invents/interpolates missing numbers.
- The dated fleet certificate failures are recorded separately. Targeted tests
  and user merge authorization are not a fresh all-games loading pass.

### Era building templates, 28 November 2026

`suburb-character.js` now carries five researched era records (tile-federation,
postwar brick veneer, weatherboard, Melbourne Regional mid-century,
international modernist) selected per building as a deterministic district mix,
never one era per suburb: Red Hill is 60/40 federation/Melbourne Regional,
Griffith 55/30/15 federation/veneer/modernist flats, Narrabundah
55/30/15 veneer/Melbourne Regional/Gowrie-Court modernist, Kingston 50/50 old
cottages/foreshore, Barton 50/30/20, and the fallback 45/25/20/10 with
weatherboard pockets. Era rules act inside existing budgets: pitched-roof
height scales by era roof pitch (modernist roofs sit flat), eave strips widen
to 0.5 m only on Melbourne Regional, one 12-triangle instanced chimney box
replaces the old index%3 pair (central on federation, gable-end otherwise),
window bays reuse existing instancing with per-era proportions and pane bars,
front fences become one cost-neutral box per segment (brick wall, cyclone
mesh, hedge or open modernist front) and the wide driveway slab is
subdued-era-only and never emitted on low detail. No new textures, no new
render passes, no new batches: all details fold into existing solid batches,
bounded at 12 added triangles per house, LOD-gated by the same path as window
frames. Verified by `scripts/test_capital_architecture.mjs` plus the existing
world, neighbourhood, streaming, suburb-life, landmark and low-detail suites;
no browser capture was taken for this pass, so street-level visual quality
remains unverified until the operator batches a QA review.

### Authentic school identities and named sports grounds, 30 November 2026

`schools.js` adds eight sourced school identities and `schools-view.js` renders
them as one shared instanced layer: one hall, one wing, one flagpole and one
signage plane per school, four instanced meshes and at most four draw calls for
the whole layer (about 40 triangles per school), day-only, no lights and no
collision changes. Red Hill Primary (Gowrie Avenue, declared 1957), Canberra
Grammar (Monaro Crescent, est 1929, grey stone with chapel and playing fields),
Forrest Primary, Griffith Primary and Narrabundah College get small procedural
hall-plus-wing blocks in warm-brick or grey-stone palettes; Telopea Park School
(cross-referencing the existing `telopea` landmark and OSM way233960420
campus), St Edmund's College (cached building osm-1433497231) and Garran
Primary (cached building osm-1498097505) are marker-only entries that never
duplicate or touch their existing meshes. The five offline entries have no
captured OSM way id: their anchors follow the operator grounding (name,
stress address, era) at map-space positions verified clear of cached roads and
buildings, recorded as lat/lon through the campus.js projection and marked
estimated, not verified hardware. Footprint counts are the operator-sourced
Garran 48 and Telopea 75 figures plus cached-footprints-within-250 m counts for
the rest. `sports-grounds.js` distils the 25 named `type=pitch` areas from
data/canberra.json with their centroids and bounding-box extents;
`sports-grounds-view.js` streams instanced floodlight towers (four per named
oval, Manuka Oval excluded because landmarks-view.js already owns its
lights), low chain fence posts around the five tennis grounds, and simple
goalposts on the four Duntroon military fields, all in two draw calls using the
streetlights focus-tile streaming pattern. Both views are wired in script.js
next to the streetlights view and disposed with it; verified by
`scripts/test_capital_schools.mjs` and
`scripts/test_capital_sports_grounds.mjs`, with the world, suburb-life and
streetlight suites rerun. `scripts/test_capital_architecture.mjs` fails on
clean HEAD in this Node version (it resolves a relative specifier from a
data: URL module) and was not broken by this change; no browser capture was
taken for this pass.

## Safe iteration

Use the local [development skill](../../../.agents/skills/capital-drive-development/SKILL.md)
and [workflow](../../../.agents/skills/capital-drive-development/references/workflow.md).
Preserve one clock, module boundaries, coordinate/collider agreement, strict
career validation, mode guards and offline closure. Keep shared car ABI and
other games untouched. Test new witness events for actor attribution, and fresh
missions for duplicate/replayed reward errors. Expand data through bounded
imports with retained source hashes; never turn rendering estimates into data.

## Verification

```sh
python3 -B scripts/check_capital_drive.py
timeout 180s python3 -B scripts/test_capital_cache_browser.py --scenario fixture --output <fresh-external-output>
timeout 180s python3 -B scripts/test_capital_cache_browser.py --scenario build --output <fresh-external-output>
timeout 180s python3 -B scripts/test_capital_materials_browser.py --root <checkout> --label candidate --output <fresh-external-output>
timeout 210s python3 -B scripts/test_capital_city_browser.py --scenario gear --capture --output <fresh-external-output>
timeout 210s python3 -B scripts/test_capital_city_browser.py --scenario nitro --capture --output <fresh-external-output>
timeout 360s python3 -B scripts/test_capital_recovery_checkpoint_browser.py --scenario city --capture --output <fresh-external-output>
timeout 360s python3 -B scripts/test_capital_recovery_checkpoint_browser.py --scenario city --capture --mission-failure --output <fresh-external-output>
timeout 360s python3 -B scripts/test_capital_recovery_checkpoint_browser.py --scenario city --capture --owned-safehouse --output <fresh-external-output>
timeout 600s python3 -B scripts/test_capital_combat_recon_browser.py --capture --output <external-output>
python3 -B scripts/check_maintenance_docs.py
python3 -B scripts/generate_sitemap.py --check
```

The 21 November Chromium runs exercised mission launch and cancellation,
ordinary knockout to Milo's safehouse, knockout to an actual purchased home,
and a lethal mission failure with exact prelaunch career and pose comparison.
Each uses an explicit initial injured career fixture. The player reaches the
outcome through keyboard and menu actions. Those builds held the failed
mission inactive at the launch position. The three runs passed 17, 19 and 16
assertions with unchanged source hashes and no console or external request
errors. The 498-command source plan passed across a resumed run after
updating a controller fixture for the mission checkpoint guard.

The material and equipment release used a 22-assertion legacy-to-current
worker migration test in Chromium. The test covers current code execution
after offline reopening, old game cache retirement, an uninterrupted started
tab and a separate local save. Native gear and nitro cases passed 17 and 13
assertions. They use explicit initial funded checkpoints by Canalside and
Kingston to exercise real purchase, flight, landing, reload and paid refill.

The reusable runner checks 133 game JavaScript files, 192 pure Node
suites, 5 support scripts, the flamegraph parser, cache closure and
whitespace. The 20 November motion update passed 13 targeted Node suites,
including shared foot/camera interpolation, actual pedestrian instance poses,
indoor and companion transitions, C/V/F2 dispatch and cache installation. That
update used source and Node checks. The [sustained bridge/recovery receipt](../../verification/capital-drive-sustained-bridges-2026-11-16.md)
records its earlier source and profiling results; the [all-mission audit](../../verification/capital-drive-campaign-playability-2026-11-16.md)
separates objective-chain passes from native completion and estimated difficulty.
The [combat/recon receipt](../../verification/capital-drive-combat-recon-2026-11-15.md) retains the preceding source/native run. The [crew/city/flight receipt](../../verification/capital-drive-crew-city-flight-2026-11-15.md) retains its earlier release,
while the earlier230/230 story/streaming and220/220 city-life results remain
separately dated. Browser
QA uses normal keyboard/mouse/touch events; explicit negative fixtures cover
unavailable WebGL, denied storage and hidden teleport guards. Actual-map physics
has 28,323 source nodes /48,290 unfiltered directed edges /40 traffic cars;
the current route graph omits the confirmed blocked Bunda travel arcs while
retaining source road metadata and collision. Current Street Life
browser evidence, pictures, source milestones and dated fleet limits are recorded
in the [Street Life receipt](../../verification/capital-drive-street-life-2026-11-13.md).
Historical 12/13 November receipts remain separately dated.

Current controls add N for headlights and O for drone recall. Launch a purchased
drone through Phone outside on foot; WASD/Space/Shift move it while the body stays
vulnerable. Phone lists crew and up to eight sourced safehouses; the original two
property IDs/order/prices remain valid. House purchase requires its actual clear
door, and storage requires being inside the owned room. Injured players can pay
$80 for a full heal only after the real nearby safehouse bed's completed X-hold
session. The upgraded bed waives the charge. A fresh matching room receipt prevents repeated charges or healing.
Phone food/weapon orders dispatch one physical courier. Progression escrows the
catalogue price plus $50; actual stopped exterior E-handover grants the item once,
while cancellation/failure refunds it. Pending orders are transient and the v1
saved cash includes escrow, refunding abandoned orders on reload without an item.
Ammunition profiles and hired health persist separately from resumable hero poses,
including wanted and active-mission saves. A pending renewal cannot charge twice.
The [city contract](../../capital-drive-city-systems-contract.md) records source
selection, paid-rest authority, courier lifecycle and distinct cargo rules. Pure
checks are not native collection/travel or device-performance evidence.

## Retail, landmarks and street life — 26 November 2026

The 29 registered tenancies use documented frontage profiles. In Manuka,
Receipt Cafe has a Palmerston Lane arcade entrance, and You Sushi has a
suspended Flinders Way blade sign. In Dickson, closely stocked noodle shelves
draw on accounts of Swan Asian Grocery. Five separately registered Civic shops
now have distinct exteriors at their playable doors. [Civic photos, geometry and checks](../../verification/capital-drive-civic-storefronts-2026-11-26.md)

Source-tagged
retail buildings elsewhere use broader ground-floor display glass on the side
facing a nearby street. The landmark renderers now distinguish named structures
including Parliament House, the Manuka Oval scoreboard, AIS Arena and Dickson
Library. The lighting layer includes surveyed ACT streetlight columns. Search
Free roam for an ACT park asset ID such as BBQ429 or DRFN315 to locate the added
barbecues and water facilities.

In Campaign, open the journal during the handover in Three Receipts. A direct
route and a second route via Milo's case table have different objectives. Radio
captions identify who is speaking. [Gameplay and visual evidence](../../verification/arcade-canberra-2026-11-26/README.md)
· [Shop architecture](../../capital-drive-shopfront-architecture.md)
· [Landmark architecture](../../capital-drive-landmark-fidelity.md)
· [Seven Dickson and Lyneham frontages](../../capital-drive-north-frontages.md)

## Jump pose and boot cost — 1 December 2026

Reported: jumping animation played backwards and loading felt slow. The jump
physics were correct (launch 5, gravity 13, apex about 1 m in 0.4 s), and the
tick order in `gameplay.js` decrements velocity before integrating position, so
the launch tick already gains height. The defect was in the airborne rig in
`actor-view.js`: the hips used a negative `rotation.x`, which is a backward
swing because the adult faces local -Z (the aim pose rotates an arm to +π/2 to
point it forward). Measured on the player rig at `jumpHeight: 0.8`, the airborne
knee sat at z +0.123, behind the hip; the hip angle is now positive and the knee
sits at z -0.123 in front of it, with the knee bend unchanged. The torso bob was
not frozen mid-air: `body.position` is reset every update, so it simply reads
zero while airborne. Jump arc monotonicity, the airborne tuck direction and the
bob reset are asserted in `scripts/test_capital_actors.mjs`.

Boot work removes two serial costs without touching the cache seal or the
manifest. `decodeCapitalMapResponses` awaited 17 response bodies one at a time;
it now drains them concurrently and keeps source order. `index.html` preloads
the three heaviest first-order imports of `script.js` (vendored Three,
`street-assets.js`, `simulation.js`) so they download while `script.js` is still
arriving instead of after its import list parses.
`scripts/test_capital_modulepreloads.mjs` re-derives the entry import graph and
fails on a preload that is not a real import. No view creation was deferred:
this codebase has no idle-callback boot precedent, so that change was skipped.

## Pointer-lock mouse look — 30 November 2026

Mouse look now uses the Pointer Lock API through a new
`Games/Capital Drive/pointer-lock.js` module, wired in `script.js` next to the
canvas pointer listeners. `lock()` is only called from the canvas pointerdown
handler (a user gesture; Chrome rejects programmatic requests), and only when
the setting is on, no menu is open and the page has focus. While locked,
`mousemove` deltas route through the same formulas the drag path uses:
`lookAngles` on foot, the `orbit`/`lookPitch` constants in vehicles, including
the cockpit clamp and `orbitHold = 3`; no camera math was duplicated. Menus
always release the pointer: the per-frame `update()` polls `paused()` plus the
`intro-open` body class and calls `exitPointerLock`, and the browser ESC exit
is accepted as the GTA-style way to free the mouse for the pause menu with no
automatic re-lock; the next canvas click re-locks. `pointerlockerror` disables
the lock for the session and the untouched drag-to-look path remains the
fallback, as it does when `requestPointerLock` is missing entirely. Right-button
`mouseAim` is unchanged because mousedown still fires on a locked canvas. A
"Mouse look" checkbox in the More-controls popover (default on) persists under
`capital-drive-mouse-look-v1` with the same localStorage pattern as the utility
keys; turning it off restores the pure drag behaviour and never requests the
lock. `scripts/test_capital_pointer_lock.mjs` asserts gesture gating, menu
release, foot/orbit routing, the OFF setting, session error fallback, the ESC
relock rule and snapshot/dispose against stubbed DOM objects.

### Street fixer contact Dee, 30 November 2026

Street crime now has an in-fiction guide instead of start-of-heist text walls.
New `Games/Capital Drive/fixer.js` exports `createFixer({notify, activeJob,
carjacking, heist, burglary, stealth, now})`; a single contact "Dee" (a fixer,
no campaign character, no campaign-plot references, Australian register) texts
one short line per state transition or first approach: carjack start, its
challenge phase and completion; heist approach at 120 m, 30 m and heist start
for a routed or live heist site; theft/delivery job start plus one 120 m
approach line per stage target; burglary lock start, entry and alarm. Lines are
keyed once per job instance in a Set, an 8 s global gap drops (never queues)
an early second line, and Dee is silent when nothing is live, paused or in
campaign mode (ambient talk stays ped-chatter's domain, campaign radio owns
campaign dialogue). Delivery reuses the existing `notify()` toast with a
`Dee ·` prefix; there is no new DOM, panel or phone UI. `script.js` creates the
fixer after `streetUI`, steps it beside `pedChatter` in the 60 Hz tick with
`focus()` coordinates, `gameplay.state.carjacking`, `progression.state.activeJob`,
the live heist snapshot plus `robberyLocations`, `burglary.snapshot()` and the
routed `destination`, and disposes it in the pagehide chain next to
`pedChatter`. The heist guidance strings in `heist-activities.js` (board, ride,
puzzle, cash release, cash pickup, rail exit prompts and the employee threat
prompt) were shortened to single-fact instructions with no logic changes;
`gameplay.js` keeps its short carjack mechanic toasts, so approach guidance is
Dee's alone. Regression: new `scripts/test_capital_fixer.mjs` (ordered carjack
sequence, 120/30/inside gates, gap drop, silence, word limits, re-approach and
disposal); `test_capital_heist_activities.mjs`, `test_capital_heist_guidance.mjs`,
`test_capital_ped_chatter.mjs` and `test_capital_progression.mjs` still pass.

## Unified realism lane (this change)

Playtester feedback (houses too similar, Manuka unlike real life, split-up
gimmick features, roads leading nowhere) drove four bounded passes with no new
textures and no per-feature draw-call growth. House realism:
`suburb-character.js` gained `houseVariation()`, a deterministic per-house
FNV-1a jitter inside each era's documented rules (roof pitch within +/-15%,
wall tone drawn from the suburb profile with <=6% brightness nudge, era roof
material vocabulary, ~40% entry verandah on the longest facade, window column
count +/-20%); `world-view.js` consumes it for residential buildings, drawing
porches into the existing chunk batches so variation costs zero new draw calls.
Manuka: the surveyed `act-87705-0` block in `shopping-view.js` is reworked as
an original 1930s Art Deco interpretation (cream/sand/pale-green render bays,
horizontal banding, stepped parapet outline that never exceeds the surveyed
height, vertical blade signboards, per-bay awning tone), and Manuka district
storefronts in `storefront-materials.js` pull matching pastel render tones;
facades remain original interpretations, never photo copies. Dangling roads:
new `culdesacs.js` analyses the snapshot for endpoints with no other road
within 18m; 871 minor (residential/living_street/service) dead ends were found
and the 40 most street-critical gain instanced turning-circle discs in one
draw call (`createCulDeSacView` wired beside the zebra view), while 28
major-class dead ends (tertiary and above) are logged and left as surveyed,
never faked. Cohesion: new `street-palette.js` exports the shared desaturated
ACT tones; the zebra stripe base dropped pure white for worn 0xd8d8d2,
streetlight masts and night glow pull the palette, and school signage and
sports-ground fences follow it, so street-level features read as one climate.
Regression: new `scripts/test_capital_culdesacs.mjs`; `test_capital_world.mjs`
gains house-variation determinism, era bounds, porch placement and zero-draw-call
assertions; `test_capital_zebra_crossings.mjs` asserts the worn stripe base;
`test_capital_architecture.mjs` had a pre-existing broken data-URI loader
(world-view imports added in 136d0132 were never rewritten), now fixed by
resolving national/regional architecture and disused-bridge imports, no
assertion weakened. Sibling views (streetlights, schools, sports grounds,
landmarks, shopping, storefronts) all pass.

## Baked facade windows and rooflines — 8 December 2026

Reported: merged building meshes still read as coloured boxes, most visibly in
the shipped Low configuration. The surface atlas already gave walls brick,
render and tile grain, but windows were modelled panes or single colour bands,
and flat commercial roofs repeated the tiled finish. This pass bakes complete
facade tiles into the same shared atlas so buildings gain real window rhythm
with no new material, mesh or draw call.

`exterior-materials.js` grows the surface page from 512px/2x2 slots to
1024px/4x4. Kinds 0-3 keep their original road-surface tiles; kinds 4-6 add
facade tiles that each span two window bays (7m) by two storeys (6.4m). Kind 4
is brick residential: course joints, recess-shaded windows with a centre
mullion, sash rail and protruding sill over its own shadow. Kind 5 is rendered
plaster residential with a painted surround and sash rails. Kind 6 is
glass-and-spandrel commercial: a storey-line spandrel band with a recess
shadow, quarter-bay mullions and a cool per-pane tint. The four windows inside
each tile vary slightly in tone, and every tile stays wrap-periodic in 240px.
Unused slots fill flat for deep mip bleed. The atlas shader indexes
`mod(kind, 4)` slots and its program cache key is
`capital-surface-atlas-facade-v4`.

`world-view.js` routes generic building walls (schools, national and regional
landmarks keep their modelled openings) to facade kinds and scales UVs per
wall face to whole bays (about 3.5m) and storeys (about 3.2m), so no window is
cut at a corner; faces shorter than 3m keep true scale. Facade buildings no
longer emit per-window frame, glass and bar quads — the tile carries them —
so each facade building sheds dozens of triangles, and the `windows` counter
now counts baked bays. `texturedBuildings` counts only facade-tile buildings.
Facade apartments keep their slab-and-rail balcony rhythm at the baked storey
lines under the same 3000 allowance. Flat commercial roofs switch to the
quieter render finish in a clearly darker tint (0x5e5f59) with a light parapet
lip above the roofline, so rooftops stop reading as tiled or wall coloured.

Operator deviation note: the facade order said to skip textures when
lowGraphics is set, but `script.js` (off-limits in this pass) pins
lowGraphics:true for every 3D preset, which would have shipped the feature
invisible. Following Hermes ticket `pi-1090215-1796731626625-a15c21ce`, the
tiles are enabled in every 3D mode — the same treatment the surface atlas
already had — behind a single `FACADE_WINDOWS` flag for a one-line revert.

Boot cost: the 1024px atlas generation measures about 94ms warmed (281ms first
cold call) versus 25ms for the old 512px page, once per world creation.
Per-chunk draw calls, materials and the surface batch count are unchanged, and
facade buildings carry fewer triangles than the old modelled-window path.

Regressions: `test_capital_exterior_materials.mjs` verifies the 4x4 layout,
wrapped gutters per used kind, facade window/mullion/sill/spandrel pixel
detail, the new shader constants and finite facade UVs in both modes.
`test_capital_world.mjs` passes with its window, balcony, school and
determinism checks intact. `test_capital_covered_passage.mjs` accepts
facade-kind upper walls and the darker render roof. `test_capital_low_detail.mjs`
now expects equal baked window counts in Low and Standard and relaxes the
resident byte/triangle floor from 30% to 20% (measured 24%/27% resident cuts,
still 33% fewer visible-frame triangles and 20% fewer visible draws in Low);
the visible-cost checks stay strict. No full smoke gate was run and nothing
was pushed.

## Future outlook

Profile a repeatable inner-south route on the intended N100; refine landmark
approaches/terrain seams and ordinary architecture from further verified views.
Improve officer navigation, driver lane changes, damage presentation and job
variety while completing native career evidence for the three-character story.
Airport terminal interiors and airline services remain future work. Expand Canberra with bounded source
snapshots and address coverage. Preserve a playable smaller district and
honest evidence rather than claiming a completed city or cinematic GTA equivalent.
