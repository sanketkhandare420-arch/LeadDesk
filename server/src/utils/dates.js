const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Start and end of "yesterday" in India time, as real Date objects (UTC instants). */
export function yesterdayRangeIST(now = new Date()) {
  const istNow = now.getTime() + IST_OFFSET_MS;
  const startOfTodayIST = Math.floor(istNow / DAY_MS) * DAY_MS - IST_OFFSET_MS;
  const start = new Date(startOfTodayIST - DAY_MS);
  const end = new Date(startOfTodayIST);
  const label = new Date(start.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  return { start, end, label };
}
