import { registerPlugin } from "@capacitor/core";

export interface HealthConnectStatus {
  available: boolean;
  needsUpdate: boolean;
  permissionGranted: boolean;
}

export interface HealthConnectSteps {
  steps: number;
  date: string;
  source: "health-connect-aggregate";
  updatedAt: number;
}

export interface HealthConnectPlugin {
  getStatus(): Promise<HealthConnectStatus>;
  requestStepsPermission(): Promise<{ permissionGranted: boolean }>;
  getTodaySteps(): Promise<HealthConnectSteps>;
}

export const HealthConnectBridge = registerPlugin<HealthConnectPlugin>("HealthConnect");
