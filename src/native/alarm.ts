import { registerPlugin } from "@capacitor/core";

export interface AlarmPermissionState { granted: boolean; canRequest: boolean }
export interface ScheduleAlarmOptions {
  id: number;
  triggerAt: number;
  title: string;
  body: string;
  toneUri?: string;
  snoozeMinutes?: number;
  repeatDays?: number[];
}
export interface ToneResult { uri?: string; title?: string }
export interface AlarmPlugin {
  getAlarmPermission(): Promise<AlarmPermissionState>;
  openAlarmPermissionSettings(): Promise<{ granted: boolean }>;
  schedule(options: ScheduleAlarmOptions): Promise<void>;
  cancel(options: { id: number }): Promise<void>;
  pickTone(): Promise<ToneResult>;
  consumeStartWalkRequest(): Promise<{pending:boolean}>;
}

export const AlarmBridge = registerPlugin<AlarmPlugin>("Alarm");
