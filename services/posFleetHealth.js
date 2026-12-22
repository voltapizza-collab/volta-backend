const RECENT_MINUTES = 15;

export async function posFleetHealth(prisma, now = Date.now()) {
  const groups = new Map();
  let cursor, total = 0;
  do {
    const rows = await prisma.posDevice.findMany({ where: { status: 'AUTHORIZED' }, select: { id: true, softwareStatus: true },
      orderBy: { id: 'asc' }, take: 100, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}) });
    for (const device of rows) {
      const status = device.softwareStatus;
      const age = status?.lastReportAt ? now - new Date(status.lastReportAt).getTime() : Infinity;
      const freshness = age <= RECENT_MINUTES * 60000 ? 'recent' : 'stale_or_offline';
      const key = JSON.stringify([status?.versionCode ?? null, status?.state || 'unknown', status?.error || null, freshness]);
      const group = groups.get(key) || { versionCode: status?.versionCode ?? null, state: status?.state || 'unknown', error: status?.error || null, freshness, count: 0 };
      group.count++; groups.set(key, group); total++;
    }
    cursor = rows.length === 100 ? rows[rows.length - 1].id : null;
  } while (cursor);
  return { observedAt: new Date(now).toISOString(), total, groups: [...groups.values()] };
}

// Distinguish the last installed version from the server assignment, even when
// the terminal has not checked for updates since the assignment changed.
export async function posFleetOverview(db, now = Date.now()) {
  const devices = await db.posDevice.findMany({
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true, name: true, model: true, status: true, lastSeenAt: true,
      session: { select: {
        partner: { select: { name: true } }, store: { select: { storeName: true } },
      } },
      softwareStatus: { select: { versionCode: true, lastReportAt: true } },
      updateAssignment: { select: {
        release: { select: { versionCode: true, versionName: true, enabled: true } },
      } },
    },
  });
  const codes = [...new Set(devices.map(d => d.softwareStatus?.versionCode).filter(Number.isInteger))];
  const releases = codes.length ? await db.posSoftwareRelease.findMany({
    where: { versionCode: { in: codes } }, select: { versionCode: true, versionName: true },
  }) : [];
  const names = new Map(releases.map(r => [r.versionCode, r.versionName]));
  return {
    observedAt: new Date(now).toISOString(),
    recentMinutes: RECENT_MINUTES,
    devices: devices.map(d => {
      const code = d.softwareStatus?.versionCode ?? null;
      const release = d.updateAssignment?.release;
      const assigned = d.status === 'AUTHORIZED' && release?.enabled ? release : null;
      return {
        id: d.id, name: d.name, model: d.model, status: d.status,
        partner: d.session?.partner.name ?? null, store: d.session?.store.storeName ?? null,
        lastSeenAt: d.lastSeenAt, lastReportAt: d.softwareStatus?.lastReportAt ?? null,
        recent: !!d.lastSeenAt && now - d.lastSeenAt.getTime() <= RECENT_MINUTES * 60000,
        installedCode: code, installedVersion: names.get(code) ?? null,
        assignedVersion: assigned?.versionName ?? null,
        update: !assigned ? 'unassigned' : code == null ? 'unknown'
          : assigned.versionCode > code ? 'pending' : 'current',
      };
    }),
  };
}
