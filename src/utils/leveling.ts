export function xpForNextLevel(level: number): number {
  // Quadratic curve: 100, 400, 900, ...
  return 100 * (level + 1) * (level + 1);
}

export function levelFromXp(xp: number): number {
  let level = 0;
  while (xp >= xpForNextLevel(level)) level++;
  return level;
}
