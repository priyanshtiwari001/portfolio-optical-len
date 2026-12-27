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
