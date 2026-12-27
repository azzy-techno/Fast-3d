# Direction and decisions

## What the previous version taught us

Walked as a visitor on a laptop with integrated graphics (Intel UHD, Chrome, 1440 × 900) and on a
phone-sized viewport:

- **First load**: 11.4 MB transferred and about 28 s behind a progress bar before anything could be done.
- **Frame time**: 24–31 ms while scrolling the street and reception, with single frames of 60–100 ms and
  one stall of more than two seconds when the lobby came into view; 330–560 ms stalls after lift rides.
- **Camera and guide competed**: the guide stood in the centre of the frame with his back to the visitor,
  in a hunched stance retargeted from a combat idle.
- **Scale and material**: flat-shaded procedural boxes lit by real-time lights read as a diorama; the
  reception stood open to the street; labels in the scene were too small to read and the toolbar sat on
  top of them.
- **Length**: 60 % of the first scroll was spent before reaching reception; one floor was 27,000 px long.

The ideas were right: arrive from the street, meet a young engineer, choose a floor in the lift, see
what the company builds, end above the city. They are all kept and re-made.

## Direction: an evening visit to one designed building

- **Light tells the time.** Arrival is late afternoon with a low sun behind the visitor; the galleries
  look out at the same sunset through their glazing; the roof is at dusk, and night falls over the city
  while the closing drone shot climbs. One sky model lights the bakes, the live sun and the dome, so
  reflections, shadows and background agree.
- **One building.** The lift is in the same place on every level. The lobby, each gallery and the roof
  share materials (veined marble, polished concrete, timber, graphite metal, bronze trims) and each floor adds a
  single accent colour, used for its wall numeral, platform edge, card rule and lift button.
- **Baked where it is still, live where it moves.** Sky, lamps and bounced light are path-traced offline and
  stored. The sun is computed live with shadow maps, so a palm sways and its shadow sways with it.
- **A place in use.** Cars queue at the crossing, people walk the pavement, cross the lobby and stand in the
  galleries, the plaza fountain runs, dust drifts through the sunbeams. All of it yields to the visitor and
  is dropped first when a device struggles.
- **The exhibit is the explanation.** Every floor is a line of five real assemblies in working order,
  so the service is recognisable before the heading is read: a ring main unit feeding a transformer and
  an open switchboard; colour-coded pipework with a hot tap; a skid on trestles under a welding arc; a
  cut block of ground with rebar and road courses; red pipework from pump set to sprinkler head; racks,
  cameras and turnstiles; a robot cell with its digital twin; a cooling tower that comes apart.
- **Text is never painted into the scene.** Labels and signs are real text (DOM or runtime canvas), so
  they are sharp at any distance, follow the language, and work with assistive technology.
- **The guide leads and yields.** He walks at a human pace ahead of the camera, stands on the side away
  from the text card (and changes side in Arabic), looks at the visitor and points a straight arm at
  the component. A soft shadow sits under each shoe.
- **Thirty seconds or ten minutes.** The header always offers Services (every floor and its official
  page), Contact and the quick overview. The tour itself rests at each stop and never forces a sequence.

## Opening and presentation (26 December 2026)

- **It begins as a drone shot.** Fifteen seconds from high behind the tower, against the sun, round over the park
  and the mosque to a hover in front of the FAST sign. The title sits over the picture, film bars mark that the
  camera is flying itself, and "Skip intro" cuts to the hover behind a short dip to black. The flight runs by the
  clock, so a slow machine gets a coarser flight, never a longer one. Reduced motion never sees it.
- **Round stages on an open floor.** Each machine has its own stage and light. As the visitor arrives it is drawn in
  by a scan line, then opens: covers lift, doors swing, parts move apart, and leader lines name them
  (`src/content/callouts.ts`). It closes again behind them.
- **A tour that plays itself.** The play button walks every stop and floor, with one spoken line at each, and waits
  for the guide to finish. Any scroll or tap hands control back.
- **Letting go never leaves the camera between two stops**: it glides on to the one it was making for.

## The real tower, and the night (27 December 2026)

- **The tower is the Balhamer Business Gate.** Curved glass front, stone fins and wings, arched crown and podium,
  modelled from the owner's photographs (`tools/blender/building.py`), with the FAST sign in its original colours. The
  plaza flies the national flag between two FAST flags; every flag reads the right way round from both sides.
- **Day or night.** The moon button in the player turns the whole visit to night: rooms lit at random behind the
  glass, floodlit crown, street lamps, stars, a moon for a sun. No second set of bakes is shipped: the daylight
  lightmaps are turned down and lamplight is added in the shader. The choice is kept, and a visitor who comes from the
  dark website starts at night (`src/state.ts`, `src/engine/sky.ts`).

## Interface

Graphite, warm white type, FAST blue for primary actions; the FAST logo always in its own colours on a white plate.
Sora for headings, Plus Jakarta Sans for text, Cairo for Arabic (the company site's families). The story is a lower
third on the picture itself, a player along the bottom holds play, sound and the named stops, the lift button says
where you are. No decoration that is not also navigation.

## Accuracy rules

Company statements come only from the FAST O&M Company Profile 2026 and fast-arabia.com; where the two
disagree the profile wins and the difference is noted in `src/content`. Nothing is invented: no
statistics, ratings or clients beyond those sources. Equipment is illustrative of the service scope, not
a record of a specific installation; screens are labelled as demos.
