import { useEffect, useMemo, useRef } from "react";
import { LocateFixed } from "lucide-react";
import {
  Map as MapcnMap,
  MapControls,
  MapMarker,
  MapRoute,
  MarkerContent,
  useMap,
} from "./ui/mapcn";
export type WalkPoint = { longitude: number; latitude: number };

export type WalkMapTheme = "dark" | "liberty" | "bright" | "positron" | "fiord";
type Props = { location: WalkPoint | null; route: WalkPoint[]; message: string; theme: WalkMapTheme };
const mapStyles: Record<WalkMapTheme, string> = {
  dark: "https://tiles.openfreemap.org/styles/dark",
  liberty: "https://tiles.openfreemap.org/styles/liberty",
  bright: "https://tiles.openfreemap.org/styles/bright",
  positron: "https://tiles.openfreemap.org/styles/positron",
  fiord: "https://tiles.openfreemap.org/styles/fiord",
};

function FollowLocation({ location }: { location: WalkPoint | null }) {
  const { map, isLoaded } = useMap();
  const centered = useRef(false);
  useEffect(() => {
    if (!map || !isLoaded || !location || centered.current) return;
    map.flyTo({ center: [location.longitude, location.latitude], zoom: 16, duration: 1100 });
    centered.current = true;
  }, [map, isLoaded, location?.longitude, location?.latitude]);
  return null;
}

function RecenterButton({ location }: { location: WalkPoint | null }) {
  const { map, isLoaded } = useMap();
  return (
    <button type="button" className="walk-map-recenter" aria-label="Recenter map on my location"
      title={location ? "Recenter on my location" : "Waiting for your location"}
      disabled={!map || !isLoaded || !location}
      onClick={() => {
        if (!map || !location) return;
        map.flyTo({ center: [location.longitude, location.latitude], zoom: 16, duration: 900 });
      }}>
      <LocateFixed size={18} aria-hidden="true" />
    </button>
  );
}

export function WalkMap({ location, route, message, theme }: Props) {
  const coordinates = useMemo(() => route.length > 1
    ? route.map((point) => [point.longitude, point.latitude] as [number, number])
    : [], [route]);
  return (
    <div className="walk-map-frame">
      <MapcnMap
        className="h-full w-full"
        center={[0, 20]}
        zoom={1.7}
        theme="dark"
        styles={{ dark: mapStyles[theme], light: mapStyles[theme] }}
        attributionControl={{ compact: true }}
      >
        <MapControls position="top-right" showZoom showCompass />
        <RecenterButton location={location} />
        <FollowLocation location={location} />
        {coordinates.length > 1 && (
          <>
            <MapRoute id="walk-route-glow" coordinates={coordinates} color="#39ff88" width={18} opacity={0.22} interactive={false} />
            <MapRoute id="walk-route-halo" coordinates={coordinates} color="#39ff88" width={9} opacity={0.42} interactive={false} />
            <MapRoute id="walk-route-core" coordinates={coordinates} color="#8dffbd" width={3.5} opacity={1} interactive={false} />
          </>
        )}
        {location && (
          <MapMarker longitude={location.longitude} latitude={location.latitude} anchor="center">
            <MarkerContent className="walk-mapcn-marker">
              <span className="walk-location-marker" />
            </MarkerContent>
          </MapMarker>
        )}
      </MapcnMap>
      {!location && (
        <div className="map-empty-overlay">
          <span className="map-pin">⌖</span>
          <b>{(message.startsWith("Requesting") || message.startsWith("Waiting")) ? "Finding your location" : "Map unavailable"}</b>
          <small>{message}</small>
        </div>
      )}
    </div>
  );
}
