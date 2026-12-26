import { Prisma } from '@prisma/client';

export const RECENT_MINUTES = 15;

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

// Android can replace a failed installation report with "pending" when the
// approval expires. Recover only installer failures for the current assignment.
// No per-device reads and no audit payloads or credentials sent to the browser.
async function installationFailures(db, ids) {
  if (!ids.length) return new Map();
  const rows = await db.$queryRaw`
    SELECT u.deviceId, r.versionCode, MAX(a.createdAt) AS failedAt,
      MAX(JSON_UNQUOTE(JSON_EXTRACT(s.details, '$.firstError'))) AS firstError,
      MAX(JSON_UNQUOTE(JSON_EXTRACT(s.details, '$.firstErrorAt'))) AS firstErrorAt,
      MAX(CASE WHEN JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.error')) = 'installation_timeout'
        THEN a.createdAt END) AS timeoutAt
    FROM PosUpdateAssignment u
    JOIN PosSoftwareRelease r ON r.sha256 = u.releaseSha256
    JOIN PosSoftwareStatus s ON s.deviceId = u.deviceId AND s.targetVersionCode = r.versionCode
    LEFT JOIN PosDeviceAudit a ON a.deviceId = u.deviceId AND a.createdAt >= u.assignedAt
      AND a.action = 'SOFTWARE_UPDATE'
      AND JSON_EXTRACT(a.details, '$.targetVersionCode') = r.versionCode
      AND JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.state')) IN ('failed', 'confirmation_required')
      AND JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.error')) REGEXP '^(installation_timeout|installer_status_-?[0-9]+)$'
    WHERE u.deviceId IN (${Prisma.join(ids)}) AND r.enabled = 1
    GROUP BY u.deviceId, r.versionCode`;
  return new Map(rows.map(row => [row.deviceId, row]));
}

function updateIncident(device, assigned, failure) {
  const report = device.softwareStatus;
  if (device.status !== 'AUTHORIZED' || !report?.lastReportAt) return null;
  const { state, error, versionCode, targetVersionCode, lastReportAt } = report;
  const pending = assigned && (versionCode == null || assigned.versionCode > versionCode);
  const sameTarget = pending && targetVersionCode === assigned.versionCode;
  const assignedAt = device.updateAssignment?.assignedAt;
  if (assignedAt && lastReportAt < assignedAt) return null;

  // 0.3.31+ sends the cause even when an offline terminal could not report
  // the first attempt. Only expose known categories, never the full report.
  const first = failure?.firstError;
  if (sameTarget && failure?.versionCode === assigned.versionCode && first && first !== 'null' && ['failed', 'pending', 'confirmation_required'].includes(state)) {
    const reason = ['installation_timeout', 'update_hash_mismatch', 'update_signer_mismatch'].includes(first)
      ? first : 'installer_failed';
    const at = Number(failure.firstErrorAt);
    if (assignedAt && at > 0 && at < assignedAt.getTime()) return null;
    return { kind: 'failure', reason, at: Number.isSafeInteger(at) && at > 0 && at <= lastReportAt.getTime() + 60000
      ? new Date(at) : lastReportAt, approvalExpired: error === 'authorization_expired' };
  }
  // A new release or a successful report must clear the previous warning.
  if (sameTarget && failure?.versionCode === assigned.versionCode && failure.failedAt &&
      ['pending', 'failed', 'confirmation_required'].includes(state)) {
    return { kind: 'failure', reason: failure.timeoutAt ? 'installation_timeout' : 'installer_failed',
      at: failure.timeoutAt ?? failure.failedAt, approvalExpired: error === 'authorization_expired' };
  }
  // The updater may report a failed check before learning its new target.
  if (state === 'failed' && error === 'update_connection_or_validation_failed' && (!targetVersionCode || sameTarget)) {
    return { kind: 'failure', reason: 'update_connection_or_validation_failed', at: lastReportAt };
  }
  if (!pending) return null;
  // Android checks permission and battery before persisting targetVersionCode.
  if (state === 'waiting_permission') return { kind: 'action', reason: 'install_permission_required', at: lastReportAt };
  if (state === 'waiting_safe' && ['insufficient_storage', 'battery_below_30'].includes(error)) {
    return { kind: 'action', reason: error, at: lastReportAt };
  }
  if (targetVersionCode && !sameTarget) return null;
  if (state === 'confirmation_required') return { kind: 'failure', reason: 'installer_failed', at: lastReportAt };
  if (state === 'failed') {
    const reason = ['installation_timeout', 'update_hash_mismatch', 'update_signer_mismatch',
      'insufficient_storage', 'update_storage_unavailable', 'install_permission_required'].includes(error)
      ? error : error?.startsWith('installer_status_') ? 'installer_failed' : 'update_failed';
    return { kind: 'failure', reason, at: lastReportAt };
  }
  if (state === 'pending' && error === 'authorization_expired') {
    return { kind: 'action', reason: error, at: lastReportAt };
  }
  return null;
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
      softwareStatus: { select: { versionCode: true, lastReportAt: true, lastCheckAt: true,
        state: true, error: true, targetVersionCode: true } },
      updateAssignment: { select: { assignedAt: true,
        release: { select: { versionCode: true, versionName: true, enabled: true } },
      } },
    },
  });
  const codes = [...new Set(devices.map(d => d.softwareStatus?.versionCode).filter(Number.isInteger))];
  const historyIds = devices.filter(({ status, softwareStatus: report, updateAssignment }) =>
    status === 'AUTHORIZED' && updateAssignment?.release.enabled &&
    report?.targetVersionCode === updateAssignment.release.versionCode &&
    report.versionCode < report.targetVersionCode && ['pending', 'failed', 'confirmation_required'].includes(report.state)
  ).map(d => d.id);
  const [releases, failures] = await Promise.all([
    codes.length ? db.posSoftwareRelease.findMany({
      where: { versionCode: { in: codes } }, select: { versionCode: true, versionName: true },
    }) : [],
    installationFailures(db, historyIds),
  ]);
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
        lastCheckAt: d.softwareStatus?.lastCheckAt ?? null,
        incident: updateIncident(d, assigned, failures.get(d.id)),
        installedCode: code, installedVersion: names.get(code) ?? null,
        assignedVersion: assigned?.versionName ?? null,
        update: !assigned ? 'unassigned' : code == null ? 'unknown'
          : assigned.versionCode > code ? 'pending' : 'current',
      };
    }),
  };
}
