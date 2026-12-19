// Level n starts at 50 * (n - 1) * n points and takes 100 * n points to leave.
export function experienceLevel(total: number): {
  level: number;
  earned: number;
  size: number;
  remaining: number;
} {
  if (!Number.isSafeInteger(total) || total < 0) {
    throw new Error('Experience must be a non-negative integer.');
  }
  let level = 1;
  let earned = total;
  while (earned >= 100 * level) {
    earned -= 100 * level;
    level += 1;
  }
  const size = 100 * level;
  return { level, earned, size, remaining: size - earned };
}
