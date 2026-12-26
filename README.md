# THAWLINE VALE

[![make.fun bounty](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/bigD90girth/thawline-vale/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/bigD90girth/thawline-vale/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

Entered in the make.fun bounty at
https://make.fun/bounty/best-open-world-game-20261224-0000 — play it in the
browser at https://bigd90girth.github.io/thawline-vale/game/

Haul a little sun across a frozen vale. Wherever its warmth passes, the
world changes for good.

5 regions · 12 landmarks · 15 tasks · 6 worldseeds · 2 seasons · 3 ways to cross

The vale froze in the middle of summer, and you are the one dragging summer
back. The Thawheart is a caged orb of sunlight on a rope. It melts a circle
around itself as you haul it, and the melt stays melted. That one rule
rewrites every route you take. The lake you sledded across in the morning
is open water by afternoon, so you sail back. The snow road turns to packed
earth and grass. Hush Falls stops being a wall of icicles and starts being
a river again, and the mill wheel down in Millrace finally turns. The
orchard terraces break into blossom. The ice bridge behind you is just
river now. And then you press Q and turn the orb over. The little sun has
a winter side — the Frostheart — and wherever it passes, open water skins
back into ice, the green road goes white, and the lake you sailed in the
morning is a sled road by afternoon. Two seasons, one rope. Some routes
only exist in summer and some only exist in winter, so the map you finish
with is one you made by walking, in both directions.

You cross the vale three ways, and the season decides which one works. On
foot you can go anywhere, slowly, and wading thawed water is miserable. A
sled flies over ice and snow road and drags through grass. A boat only
floats once the water has melted, and then it is the fastest thing in the
vale. Press F where a crossing makes sense and the game offers it.

Fifteen tasks in five chains of three pull you east along the old road,
then home again: relight the First Beacon, wake the Pale Lighthouse, open
Pinefall Gate, empty Wolf Hollow, free the falls, sail to the mill wheel,
ferry seed to the orchard, plant the bridge seed, grow the orchard row,
ring the terrace bell, anchor the storm, and light the Sunspire at the far
end of the pass. Then the Return Chain asks for the opposite of everything
before it — refreeze the lake road, freeze the river crossing beside the
bridge tree you grew, and bring winter back under the lighthouse. Those
three refuse to complete on thawed ground, or with the summer orb still
turned up. You have to lay the ice yourself.
Most of them refuse to complete until the ground under them has thawed,
which is the game in miniature. You cannot tick the list. You have to
carry the weather there first. Finish a whole chain and warmth rolls
outward in a wider ring than any single task earns.

Hauling melts the vale, but melting alone leaves holes where routes used
to be. That is what worldseeds are for. Six glowing mounds mark the sites:
a lake causeway, a Pinefall shelter arch, the bridge tree where the ice
bridge melted, an orchard row under the terraces, a shelter in Howling
Pass, and a storm anchor on the Sunspire road. Carry up to three seeds,
press G on thawed ground, and the planting grows sprout, sapling, great
tree — faster with the Thawheart parked beside it, because a little sun
is good for seedlings. Grown crossings are real ground. You walk the
bridge tree's root deck over the river, fruit and shade in the orchard
row give warmth back, and standing under a shelter arch the wind mostly
forgets about you. Lit landmarks refill your pouch, so a seed spent in
the wrong place is a detour, never a dead end.

The storm is the other half of the east. While Sunspire stays frozen a
wall of turning cloud sits over the pass, snow streaks sideways, gusts
shove you in pulses you can lean against, and lightning keeps finding
the high ground. It is not decoration and it is not permanent. Every
patch of the east you thaw takes some of the storm out of the sky, and a
grown shelter or anchor tree takes more, until the pass that tried to
blow you back down the road is just weather again.

The five regions get meaner as you go. Frostmere Lake is calm. Pinefall
adds gusts. Millrace drains your warmth faster, Orchard Steps sends wolves
out at dusk, and Sunspire is a storm pass where the wind shoves you
sideways and the cold bites hard. Your warmth is always draining in frozen
country and always recovering near the orb, so the rope between you and
the Thawheart is also a lifeline. Wolves know it too. They scatter from
the orb's glow and snap at you when you stray from it.

The vale lives where it thaws. Villagers come home to villages with a
market stall and a campfire, deer graze the orchard terraces, rabbits work
the road edges, and none of them will set foot on frozen ground — so the
country behind you fills up with life while the country ahead stays empty
and wolf-haunted. The day turns while you haul, too. Dawn is clear and
busy, dusk lights every window and lantern on the thawed side and brings
the fireflies out, and night is properly dark and properly cold: warmth
drains faster after dark, villagers gather in around their fires, and the
Thawheart's glow is the warmest thing for miles. Weather reads the ground
under it. The same front is a snow squall on the frozen side of the line
and a drift of petals, or a warm shower, on the thawed side, and you can
stand on the line and watch both at once.

Press M for the parchment map. It paints thawed ground green and frozen
ground pale from the same grid the world uses, draws the old road and the
golden thaw front, and pins all twelve landmarks by name, so it never lies
about where summer has reached. Press C to drop to the hauler's eyes: a
first-person vista down the road, blossom on the thawed side, snow on the
other, the Sunspire on the horizon and the orb glowing at your feet.
Click anywhere to drop a route marker and walk to it.

## Controls

- WASD or arrow keys to move, Shift to hurry
- Mouse click sets a route marker
- E to do the task you are standing at
- G to plant a worldseed at a glowing mound (thawed ground, seed in hand)
- Q to turn the orb over: Thawheart melts, Frostheart refreezes ice roads
- F to take the sled, launch the boat, or step off
- C for the first-person vista, M for the map, Esc to close either
- R to restart the vale, P for sound on or off

Your thaw line is saved in the browser, so leaving and coming back picks
up exactly where the melt stopped.

## Running it

Plain static files, no build step, no network requests. Serve the folder
and open it:

    node serve.ts
    # then open http://localhost:8080

Sound is procedural WebAudio — wind that rises by region, ice giving way,
a bell for the terrace — so there are no audio files either. Everything on
screen is drawn in code: the vale, the hauler, the orb, the wolves, the
blossom.

## Source layout

Each file in `game/src/` has one job. `data.js` is the vale itself: five
regions, twelve landmarks, fifteen tasks in five chains, the old road, and
the terrain maths. `seasons.js` is the orb turning over — thaw and frost
polarity, what each season does to warmth and wolves, and why a return task
needs winter still turned up. `seeds.js` is the planting verb — six worldseed sites,
growth stages, grown crossings, calm ground — plus the Sunspire storm wall
and the maths that calms it.
`thaw.js` is the signature mechanic, the persistent thaw/freeze grid and the
speed table where sled, boat and boots flip with the season. `terrain.js`
paints ground, route ribbon, trees, houses and every landmark.
`actors.js` draws the hauler, the Thawheart, sled, boat, wolves, villagers,
deer, rabbits, campfires and market stalls. `living.js` holds the turning
day, the ground-reading weather, and where life returns to. `map.js` draws the parchment map and the corner minimap from
the same grid. `vista.js` is the first-person view east. `hud.js` holds
the title, counts, region ramp, warmth and task ledger. `audio.js` is the
procedural sound, and `main.js` ties state, input, tasks, vehicles,
wolves, planting, storm gusts and the camera together.

Tests for the pure rules live in `tests/` and run with
`node --test tests/thawline.test.mjs`.

<sub>Entered on [make.fun](https://make.fun/?ref=kk8gvjx9&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
