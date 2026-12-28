// Keep project controls readable throughout a crossing, including when a
// native touch scroll stops halfway between two projects.
export function projectCopyOpacity(progress, projectIndex) {
  const smooth = (value) => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };
  const entrance = smooth((progress - 0.39) / 0.46);
  const exit = 1 - smooth((progress - 3.15) / 0.47);
  const distance = Math.abs(progress - 1 - projectIndex);
  return entrance * exit * (1 - 0.18 * smooth(distance / 0.5));
}

// Follow fast swipes more closely while keeping gentle drags soft.
export function scrollFollowRate(distance, mobile) {
  const speed = Math.min(1, Math.abs(distance) / 0.35);
  return (mobile ? 22 : 19) + 10 * speed * speed * (3 - 2 * speed);
}

// Group trackpad momentum into a single gesture. Ignore tiny accidental deltas.
export function wheelStepper() {
  let last = -Infinity, sum = 0, consumed = false;
  return (delta, now) => {
    if (now - last > 170 || (Math.sign(delta) !== Math.sign(sum) && Math.abs(delta) >= 10)) {
      consumed = false;
      sum = 0;
    }
    last = now;
    if (consumed) return 0;
    sum += delta;
    if (Math.abs(sum) < 8) return 0;
    consumed = true;
    return Math.sign(sum);
  };
}

// Analytic camera travel for wheel and keyboard steps. Touch owns its own clock.
export function cameraFlight(from, to, elapsed) {
  const duration = 0.88;
  const t = Math.max(0, Math.min(1, elapsed / duration));
  const distance = to - from;
  return {
    position: from + distance * t * t * t * (10 + t * (-15 + 6 * t)),
    velocity: distance * 30 * t * t * (1 - t) ** 2 / duration,
    done: t === 1,
  };
}
