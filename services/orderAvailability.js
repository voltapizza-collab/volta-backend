const STEP = 15;
const OPEN_OFFSET = 30;
const DAYS = 5;
const DAY_MS = 86400000;
const clockFormatters = new Map();

const minute = (value) => {
  if (typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value)) {
    const [h, m] = value.split(":").map(Number);
    if (m > 59 || h > 24 || (h === 24 && m !== 0)) return NaN;
    return h * 60 + m;
  }
  return value == null || typeof value === "boolean" || String(value).trim() === "" ? NaN : Number(value);
};

// Shared by reception readiness and checkout; uses the existing StoreHours rows.
export const isValidStoreHoursRow = (row) => {
  if (row?.dayOfWeek == null || typeof row.dayOfWeek === "boolean" || String(row.dayOfWeek).trim() === "") return false;
  const day = Number(row.dayOfWeek);
  const start = minute(row.openTime), end = minute(row.closeTime);
  return Number.isInteger(day) && day >= 0 && day <= 6 &&
    Number.isInteger(start) && start >= 0 && start < 1440 &&
    Number.isInteger(end) && end >= 0 && end <= 1440;
};

// Calendar arithmetic uses UTC fields for the restaurant's wall clock, never the host TZ.
const wallClock = (date, timeZone) => {
  if (!clockFormatters.has(timeZone)) clockFormatters.set(timeZone, new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }));
  const parts = Object.fromEntries(clockFormatters.get(timeZone).formatToParts(date).map(({ type, value }) => [type, value]));
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
};

// Immediate service spans adjacent and overlapping windows. Keep the original
// windows for slot generation: each opening has its own preparation offset.
function serviceClose(windows, now, wallNow, timeZone, horizon) {
  const sorted = [...windows].sort((a, b) => a.start - b.start);
  let instant = Math.floor(now.getTime() / 60000) * 60000;
  let wall = Math.floor(wallNow / 60000) * 60000;
  while (wall < horizon) {
    let end = wall;
    for (const window of sorted) {
      if (window.start > end) break;
      end = Math.max(end, window.end);
    }
    if (end === wall) return new Date(instant).toISOString();
    if (end >= horizon) return null; // No known gap, e.g. continuous 24/7 service.

    const candidate = instant + (end - wall);
    if (wallClock(new Date(candidate), timeZone) === end) return new Date(candidate).toISOString();

    // The offset changes before the predicted close. Locate the first changed
    // minute, then recheck coverage there (skipped or repeated local times).
    let lo = instant, hi = candidate;
    while (hi - lo > 60000) {
      const mid = lo + Math.floor((hi - lo) / 120000) * 60000;
      if (wallClock(new Date(mid), timeZone) - mid === wall - instant) lo = mid;
      else hi = mid;
    }
    instant = hi;
    wall = wallClock(new Date(instant), timeZone);
  }
  return null;
}

export const orderTimeZone = () => process.env.TIMEZONE || "Europe/Madrid";

function serviceWindows(hours, today, horizon) {
  const windows = [];
  for (let day = -1; day < horizon; day += 1) {
    const date = today + day * DAY_MS;
    const rows = hours.filter((row) => Number(row.dayOfWeek) === new Date(date).getUTCDay());
    for (const row of rows) {
      const start = minute(row.openTime);
      const end = minute(row.closeTime);
      if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= 1440 || end < 0 || end > 1440) continue;
      windows.push({ start: date + start * 60000, end: date + (end <= start ? end + 1440 : end) * 60000 });
    }
  }
  return windows;
}

// Scheduled orders need the actual opening, before the first preparation slot.
// Walk real minutes only around an offset transition (DST).
export function receptionStart(hours, scheduledFor, now, zone = orderTimeZone()) {
  if (!scheduledFor) return now;
  const wall = wallClock(now, zone);
  const windows = serviceWindows((hours || []).filter(isValidStoreHoursRow),
    Math.floor(wall / DAY_MS) * DAY_MS, 8);
  if (!windows.length) return new Date(Math.max(+now, Date.parse(scheduledFor)));
  let instant = Math.floor(+now / 60000) * 60000;
  while (instant <= +now + 8 * DAY_MS) {
    const local = wallClock(new Date(instant), zone);
    if (windows.some(w => local >= w.start && local < w.end)) return new Date(Math.max(+now, instant));
    const next = Math.min(...windows.filter(w => w.start > local).map(w => w.start));
    // Check repeated hours even if the next opening is a week away.
    const delta = Math.min(3600000, next - local);
    instant += wallClock(new Date(instant + delta), zone) === local + delta ? delta : 60000;
  }
  return new Date(Math.max(+now, Date.parse(scheduledFor)));
}

export const buildOrderAvailability = (store, now = new Date(), timeZone = orderTimeZone()) => {
  const receptionEnabled = Boolean(store) && store.active !== false && store.acceptingOrders !== false;
  const wallNow = wallClock(now, timeZone);
  const today = Math.floor(wallNow / DAY_MS) * DAY_MS;
  const hours = Array.isArray(store?.hours) ? store.hours.filter(isValidStoreHoursRow) : [];
  const hoursConfigured = hours.length > 0;
  const operationsPaused = store?.operationsPaused === true;
  const acceptingOrders = receptionEnabled && hoursConfigured && !operationsPaused;
  const windows = serviceWindows(hours, today, DAYS);
  const currentWindow = windows.find((window) => wallNow >= window.start && wallNow < window.end);
  const serviceOpen = acceptingOrders && Boolean(currentWindow);
  const days = Array.from({ length: DAYS }, (_, offset) => {
    const date = new Date(today + offset * DAY_MS).toISOString().slice(0, 10);
    return { date, slots: [] };
  });
  // Enumerating real instants also handles missing/repeated hours at DST transitions.
  const first = Math.ceil(now.getTime() / (STEP * 60000)) * STEP * 60000;
  if (acceptingOrders) for (let instant = first; instant < now.getTime() + (DAYS + 1) * DAY_MS; instant += STEP * 60000) {
    if (instant <= now.getTime()) continue;
    const wall = wallClock(new Date(instant), timeZone);
    const day = days.find((item) => item.date === new Date(wall).toISOString().slice(0, 10));
    if (!day || !windows.some((window) => wall >= window.start + OPEN_OFFSET * 60000 && wall <= window.end)) continue;
    const time = new Date(wall).toISOString().slice(11, 16);
    day.slots.push({ time, scheduledFor: new Date(instant).toISOString() });
  }
  const status = !store || store.active === false ? 'store_disabled'
    : !receptionEnabled ? 'reception_closed' : !hoursConfigured ? 'hours_missing' : operationsPaused ? 'paused'
    : !serviceOpen ? 'outside_hours' : 'open';
  const serviceClosesAt = serviceOpen ? serviceClose(windows, now, wallNow, timeZone, today + DAYS * DAY_MS) : null;
  return { acceptingOrders, serviceOpen, operationsPaused, hoursConfigured, status, requiresSchedule: acceptingOrders && !serviceOpen, timeZone, days, serviceClosesAt };
};

export const validateOrderSchedule = (store, scheduledFor, now = new Date()) => {
  const availability = buildOrderAvailability(store, now);
  let error = null;
  if (availability.status === "hours_missing") error = "store_hours_not_configured";
  else if (availability.status === "paused") error = "store_paused";
  else if (!availability.acceptingOrders) error = "store_closed";
  else if (scheduledFor == null || scheduledFor === "") {
    if (availability.requiresSchedule) error = "schedule_required";
  } else {
    const parsed = typeof scheduledFor === "string" ? new Date(scheduledFor) : new Date(NaN);
    if (!Number.isFinite(parsed.getTime()) || !availability.days.some((day) =>
      day.slots.some((slot) => slot.scheduledFor === parsed.toISOString()))) error = "schedule_invalid";
  }
  if (error) throw Object.assign(new Error(error), { status: 409, availability });
  return availability;
};
