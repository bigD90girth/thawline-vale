# Camera + environment direction (final overhaul, z 2026-12-26)

Studied POV technique, improvised for dual-season, own code/art:
- GTA V: over-shoulder offset, character lower-third, vista ahead of the
  shoulder, camera behind+above with lookahead (top-down cam leads facing).
- Witcher 3: closer camera, hero prominent in frame, layered environment
  (foreground props / midground lake / background ridge+spire).
- RDR2: low horizon, landscape scale vs character, foreground framing,
  warm directional light, atmospheric fog between ridge layers.
Environment (threejs-pro lighting principles in 2D canvas): hemisphere
fill + warm directional wash, soft shadows, fog bands, tone grade +
vignette. ui-ux-pro-max: one cohesive saturated palette, high contrast
title/banner, progressive disclosure — minimal HUD first screen, panels
only once playing. Terrain is blended material (smooth warmth field +
value noise + soft patches), never checkerboard tiles.

## V4 round 4 redo (z: "langsung pake lah" + "jangan kameranya doang, gameplay nya juga contoh mereka, biar classy")
Skills applied concretely:
- shader-dev: vista is now a WebGL2 raymarched SDF scene (game/src/vista-gl.js)
  — terrain-rendering FBM heightfield, atmospheric-scattering height fog +
  sun glow, water-ocean fresnel/glitter vs cracked ice, lighting-model sun
  diffuse + hemisphere ambient + specular, soft shadow march, ACES tone
  mapping + vignette + grain. Painted vista remains the no-WebGL fallback.
- canvas-design: minimal text as visual accent — cover HUD has no panels,
  title/counts/banner/controls only, world carries the frame.
- game-designer: feedback answers the verb — wake/spray/orb sparks/task
  bursts, discovery banners, stamina sprint with exhausted lockout.
- level-designer / GTA-Witcher-RDR2 gameplay grammar: vehicle handling
  (boat wallows, sled glides + lateral drift, turn-rate limits), camera
  lag + velocity lookahead + speed pull-back, off-screen objective marker,
  villagers stop and face the hauler, wolf hit shake + flash.
