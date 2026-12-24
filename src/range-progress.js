export function rangeProgress(value, min = 0, max = 100) {
  const low = Number(min),
    high = Number(max),
    number = Number(value);
  if (!Number.isFinite(number) || !Number.isFinite(low) || !Number.isFinite(high) || high <= low) return 0;
  return Math.max(0, Math.min(1, (number - low) / (high - low)));
}
