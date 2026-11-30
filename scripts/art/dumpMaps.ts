// Dumps every map (dense track polylines + obstacles) as JSON for the map art tools.
import { writeFileSync } from 'node:fs';
import { MAPS } from '../../src/game/maps';
import { Path } from '../../src/game/path';
const out = MAPS.map((m) => ({
  ...m,
  dense: m.paths.map((p) => {
    const P = new Path(p);
    return { xs: Array.from(P.xs), ys: Array.from(P.ys), cum: Array.from(P.cum) };
  }),
}));
writeFileSync(process.argv[2] ?? 'maps.json', JSON.stringify(out));
