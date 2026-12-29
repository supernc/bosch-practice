export function batchTime(wait: number, compute: number, cache: boolean, accelerate: boolean) {
  const reading = cache ? wait / 3 : wait;
  const computing = accelerate ? compute / 2 : compute;
  const elapsed = reading + computing;
  return { reading, computing, elapsed, speedup: (wait + compute) / elapsed };
}

export function retrieval(hits: number, falsePositives: number, positives: number) {
  const returned = hits + falsePositives;
  return {
    returned,
    missed: positives - hits,
    precision: returned ? hits / returned : 0,
    recall: positives ? hits / positives : 0,
  };
}

export function gate(nightSuccess: number) {
  return { overall: (99 + nightSuccess) / 110, night: nightSuccess / 10, pass: nightSuccess >= 9 };
}

export function outputPerHour(seconds: number, completedPercent: number) {
  return (Math.floor(3600 / seconds) * completedPercent) / 100;
}

export function nearestFrame(atMs: number, fps: number) {
  const index = Math.round((atMs * fps) / 1000);
  return { index, at: (index * 1000) / fps };
}

export function domainGap(light: boolean, slippery: boolean) {
  // Controlled teaching table, not a prediction or a physical simulator.
  const aligned = light ? 80 : 98;
  const slips = slippery ? 18 : 2;
  return { aligned, slips, success: aligned - slips };
}

// Inverse kinematics for the planar illustration. Both links keep their length.
// The endpoints here span x=164…224, y=107, within the two-link workspace.
export function elbow(wristX: number) {
  const dx = wristX - 52,
    dy = 107 - 156,
    upper = 103,
    lower = 90;
  const distance = Math.hypot(dx, dy);
  const projected = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const normal = Math.sqrt(upper * upper - projected * projected);
  return {
    x: 52 + (dx * projected + dy * normal) / distance,
    y: 156 + (dy * projected - dx * normal) / distance,
  };
}
