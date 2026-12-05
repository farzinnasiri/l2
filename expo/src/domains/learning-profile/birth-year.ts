/** L2 is for teens and adults. The picker covers the last century. */
export function birthYearBounds(now = new Date()) {
  const year = now.getFullYear();
  return { earliest: year - 100, latest: year - 13 };
}

export function isSupportedBirthYear(value: string) {
  const { earliest, latest } = birthYearBounds();
  return /^\d{4}$/.test(value) && Number(value) >= earliest && Number(value) <= latest;
}
