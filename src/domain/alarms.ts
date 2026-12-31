export type AlarmIdentity = { id: number };

const MAX_NATIVE_ALARM_ID = 999_999;

/** Keeps persisted alarm IDs within Android's signed-int request-code range. */
export function normalizeAlarmIds<T extends AlarmIdentity>(alarms: T[]): T[] {
  const used = new Set<number>();
  let candidate = 1;
  return alarms.map((alarm) => {
    let id = alarm.id;
    if (!Number.isSafeInteger(id) || id < 1 || id > MAX_NATIVE_ALARM_ID || used.has(id)) {
      while (used.has(candidate) && candidate <= MAX_NATIVE_ALARM_ID) candidate += 1;
      if (candidate > MAX_NATIVE_ALARM_ID) throw new Error("Alarm ID capacity exceeded.");
      id = candidate;
      candidate += 1;
    }
    used.add(id);
    return { ...alarm, id };
  });
}

export function nextAlarmId(alarms: AlarmIdentity[]): number {
  const used = new Set(alarms.map(({ id }) => id));
  for (let id = 1; id <= MAX_NATIVE_ALARM_ID; id += 1) {
    if (!used.has(id)) return id;
  }
  throw new Error("You have reached the maximum number of alarms.");
}
