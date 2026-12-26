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
