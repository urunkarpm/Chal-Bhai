import { useCallback, useEffect, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { deriveSpeedKmh, haversineMetres, smoothSpeed, type GpsFix, type SpeedSample } from "../domain/speed";
import type { WalkPoint } from "../components/walk-map";

export function useWalkTracking(active: boolean, paused: boolean) {
  const [location, setLocation] = useState<WalkPoint | null>(null);
  const [route, setRoute] = useState<WalkPoint[]>([]);
  const [mapStatus, setMapStatus] = useState("Location permission is only used during a walk.");
  const [speedSamples, setSpeedSamples] = useState<SpeedSample[]>([]);
  const [locationAllowed, setLocationAllowed] = useState(false);
  const lastGpsFix = useRef<GpsFix | null>(null);

  const beginWalk = useCallback(async () => {
    setLocation(null);
    setRoute([]);
    setSpeedSamples([]);
    lastGpsFix.current = null;
    setMapStatus("Requesting location for your walk…");
    if (!Capacitor.isNativePlatform()) {
      setLocationAllowed(true);
      setMapStatus("Your browser will ask to share your location. Allow it to show your route.");
      return;
    }
    try {
      const permission = await Geolocation.requestPermissions();
      const allowed = permission.location === "granted" || permission.coarseLocation === "granted";
      setLocationAllowed(allowed);
      setMapStatus(allowed
        ? "Waiting for GPS signal…"
        : "Location access is off. Your walk can continue without the map.");
    } catch {
      setLocationAllowed(false);
      setMapStatus("Could not request location. Your walk can continue without the map.");
    }
  }, []);

  useEffect(() => {
    if (!active) {
      lastGpsFix.current = null;
      return;
    }
    if (paused) {
      lastGpsFix.current = null;
      setMapStatus("Location paused with your walk.");
      return;
    }
    if (!locationAllowed) {
      setMapStatus("Location access is off. Your walk can continue without the map.");
      return;
    }

    let watchId: string | undefined;
    let mounted = true;
    void Geolocation.watchPosition(
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 4_000 },
      (position, error) => {
        if (!mounted) return;
        if (error) {
          setMapStatus("GPS unavailable. Your walk can continue without location.");
          return;
        }
        if (!position) return;
        if (position.coords.accuracy > 60) {
          setMapStatus("Waiting for a more accurate GPS signal…");
          return;
        }

        const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setLocation(point);
        const fix: GpsFix = {
          ...point,
          timestamp: position.timestamp || Date.now(),
          accuracy: position.coords.accuracy,
        };
        if (lastGpsFix.current) {
          const measured = deriveSpeedKmh(lastGpsFix.current, fix);
          if (measured !== null) {
            setSpeedSamples((previous) => {
              const prior = previous[previous.length - 1]?.kmh ?? null;
              return [...previous, { timestamp: fix.timestamp, kmh: smoothSpeed(prior, measured) }].slice(-120);
            });
          }
        }
        lastGpsFix.current = fix;
        setRoute((previous) => {
          const lastPoint = previous[previous.length - 1];
          if (lastPoint && haversineMetres(lastPoint, point) < 8) return previous;
          return [...previous, point];
        });
        setMapStatus("GPS connected · route is shown locally during this walk.");
      },
    ).then((id) => {
      if (mounted) watchId = id;
      else void Geolocation.clearWatch({ id });
    }).catch(() => {
      if (mounted) setMapStatus("Could not access GPS. Your walk can continue without the map.");
    });

    return () => {
      mounted = false;
      if (watchId) void Geolocation.clearWatch({ id: watchId });
    };
  }, [active, paused, locationAllowed]);

  return { location, route, mapStatus, speedSamples, beginWalk };
}
