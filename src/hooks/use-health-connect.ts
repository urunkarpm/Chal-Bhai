import { useCallback, useEffect, useRef, useState } from "react";
import { HealthConnectBridge, type HealthConnectSteps } from "../native/health-connect";

export function useHealthConnect(onSteps: (result: HealthConnectSteps) => void) {
  const [status, setStatus] = useState("Checking Health Connect…");
  const lastRefresh = useRef(0);
  const inFlight = useRef<Promise<void> | null>(null);
  const requestSequence = useRef(0);

  const refresh = useCallback(async (force = false) => {
    if (inFlight.current && !force) return inFlight.current;
    if (!force && Date.now() - lastRefresh.current < 60_000) return;
    lastRefresh.current = Date.now();
    const requestId = ++requestSequence.current;

    const request = (async () => {
      try {
        const state = await HealthConnectBridge.getStatus();
        if (requestId !== requestSequence.current) return;
        if (!state.available) {
          setStatus(state.needsUpdate ? "Health Connect needs an update." : "Health Connect is unavailable on this device.");
          return;
        }
        if (!state.permissionGranted) {
          setStatus("Not connected — read access has not been granted.");
          return;
        }
        const result = await HealthConnectBridge.getTodaySteps();
        if (requestId !== requestSequence.current) return;
        onSteps(result);
        setStatus("Connected · " + result.steps.toLocaleString() + " steps today");
      } catch (error) {
        if (requestId !== requestSequence.current) return;
        setStatus(error instanceof Error ? error.message : "Health Connect is not available in this Android build.");
      }
    })();

    inFlight.current = request;
    try {
      await request;
    } finally {
      if (inFlight.current === request) inFlight.current = null;
    }
  }, [onSteps]);

  const connect = useCallback(async () => {
    try {
      const result = await HealthConnectBridge.requestStepsPermission();
      if (result.permissionGranted) {
        setStatus("Permission granted. Syncing steps…");
        await refresh(true);
      } else setStatus("Permission not granted.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not open Health Connect permissions.");
    }
  }, [refresh]);

  useEffect(() => {
    void refresh(true);
    const onResume = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onResume);
    return () => {
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onResume);
    };
  }, [refresh]);

  return { status, refresh, connect };
}
