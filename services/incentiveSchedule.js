const MINUTE = 60000;
const DAY = 1440 * MINUTE;

// On a clock change, intersect the schedule with each side of the change.
// This skips missing local minutes and keeps both occurrences of a repeated hour.
function zoneSegments(timeZone) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', hourCycle: 'h23',
  });
  const offset = ms => {
    const parts = Object.fromEntries(format.formatToParts(ms).map(p => [p.type, Number(p.value)]));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - ms;
  };
  const cache = new Map();
  return day => {
    if (!cache.has(day)) {
      const first = offset(day), last = offset(day + DAY - MINUTE);
      let ranges = [[day, day + DAY, first]];
      if (first !== last) {
        let low = day, high = day + DAY - MINUTE;
        while (high - low > MINUTE) {
          const mid = low + Math.floor((high - low) / (2 * MINUTE)) * MINUTE;
          if (offset(mid) === first) low = mid;
          else high = mid;
        }
        ranges = [[day, high, first], [high, day + DAY, last]];
      }
      cache.set(day, ranges);
    }
    return cache.get(day);
  };
}

export function incentiveCalendar(now, timeZone) {
  const segments = zoneSegments(timeZone);
  return offer => {
    const product = offer.rewardPizza;
    const start = Math.max(now, ...[offer.startsAt, product?.launchAt].filter(Boolean).map(v => +new Date(v)));
    const end = Math.min(Infinity, ...[offer.endsAt, product?.availableUntil].filter(Boolean).map(v => +new Date(v)));
    if (!(start < end)) return {};
    const days = new Set(Array.isArray(offer.daysActive) ? offer.daysActive.map(Number) : []);
    const from = offer.windowStart ?? 0, to = offer.windowEnd ?? 1440;
    if (from === to) return {};
    if (from === 0 && to === 1440 && (!days.size || days.size === 7)) {
      return start === now ? { activeUntil: end } : { nextAt: start };
    }
    // Same local-day semantics as checkout, including the two parts of an overnight window.
    const windows = from < to ? [[from, to]] : [[0, to], [from, 1440]];
    const result = {};
    // Jump to the campaign launch. Allow an extra week if a DST gap swallows a whole slot.
    for (let day = Math.floor(start / DAY) * DAY; day < Math.min(end, start + 15 * DAY); day += DAY) {
      for (const [lo, hi, offset] of segments(day)) {
        const firstDate = Math.floor((lo + offset) / DAY) * DAY;
        for (let date = firstDate; date < hi + offset; date += DAY) {
          if (days.size && !days.has(new Date(date).getUTCDay())) continue;
          for (const [a, b] of windows) {
            const begin = Math.max(start, lo, date + a * MINUTE - offset);
            const finish = Math.min(end, hi, date + b * MINUTE - offset);
            if (begin >= finish) continue;
            if (begin === now || begin === result.activeUntil) result.activeUntil = finish;
            else return { ...result, nextAt: begin };
          }
        }
      }
    }
    return result;
  };
}
