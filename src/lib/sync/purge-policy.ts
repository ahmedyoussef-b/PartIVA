/** Politique de purge différée du bac de transit web. */

export function purgeDelayHours(): number {
  const raw = Number(process.env.SYNC_PURGE_DELAY_HOURS ?? '24');
  return Number.isFinite(raw) && raw >= 0 ? raw : 24;
}

/** Limite : une ligne marquée avant cette date peut être purgée. */
export function purgeCutoff(now = new Date()): Date {
  return new Date(now.getTime() - purgeDelayHours() * 60 * 60 * 1000);
}
