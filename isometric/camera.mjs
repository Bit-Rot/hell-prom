// One lens curve for every room. -1 is the high view, 0 exploration, +1 combat.
// Use log distance so a scroll step covers a consistent ratio of the scene.
export function framing(zoom, aspect, partySize) {
  const near = Math.max(11.8, (partySize > 3 ? 16 : 14.4) / aspect);
  const normal = Math.max(31, 35 / aspect);
  const far = Math.max(94, 79 / aspect);
  const slope = Math.log(near / far) / 2;
  const bend = Math.log((near * far) / (normal * normal)) / 2;
  return {
    dist: normal * Math.exp(zoom * (slope + bend * zoom)),
    pitch: 45 - zoom * (16 + 6 * zoom),
    height: 0.72 + 0.33 * zoom,
  };
}

// Exact critically damped motion. A burst of wheel events redirects the
// current velocity instead of restarting the ease from zero on each tick.
export class Lens {
  value = 0;
  velocity = 0;
  goal = 0;
  time = 0;

  set(goal, now, animate) {
    if (animate) this.tick(now);
    else {
      this.value = goal;
      this.velocity = 0;
    }
    this.time = now;
    this.goal = goal;
  }

  tick(now) {
    const dt = Math.max(0, now - this.time) / 1000;
    this.time = Math.max(now, this.time);
    const error = this.value - this.goal;
    const rate = 15;
    const delta = (this.velocity + rate * error) * dt;
    const decay = Math.exp(-rate * dt);
    this.value = this.goal + (error + delta) * decay;
    this.velocity = (this.velocity - rate * delta) * decay;
    if (Math.abs(this.value - this.goal) < 0.0002 && Math.abs(this.velocity) < 0.004) {
      this.value = this.goal;
      this.velocity = 0;
      return false;
    }
    return true;
  }
}
