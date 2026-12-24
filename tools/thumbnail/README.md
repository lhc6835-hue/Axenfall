# Thumbnail GIF

A ten second trailer cut from staged shots of the dev build: a parry, the advanced classes, the last boss, the title.

```bash
npm run dev                                   # http://localhost:5173
OUT=/path/to/out
node tools/thumbnail/trailer.cjs $OUT dry boss:0:116          # every 4th frame only, to look a shot over
SEED=2 node tools/thumbnail/trailer.cjs $OUT dry boss:0:116   # another take, into $OUT/boss_2
node tools/thumbnail/trailer.cjs $OUT logo:0:62 parry:14:44 cuts:2:38 briar:0:28 fire:0:22 hole:8:78 boss:0:113
python3 tools/thumbnail/trailer.py $OUT /path/to/Galmuri11.ttf   # cut, name plates, $OUT/thumbnail.gif
```

`trailer.cjs` uses dev-only hooks in the game: `window.__manual` / `window.__step(dt)` take over the clock and
`window.__cine` hides the HUD. The random numbers are seeded, so a take can be filmed again. `STILL` (default 9) is
how much a pixel may drift before the GIF stores it anew: raise it for a smaller file.
