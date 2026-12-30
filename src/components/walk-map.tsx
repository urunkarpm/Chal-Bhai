import { useEffect, useRef } from "react";
import {
  Map as MapcnMap,
  MapControls,
  MapMarker,
  MapRoute,
  MarkerContent,
  useMap,
} from "./ui/mapcn";
export type WalkPoint = { longitude: number; latitude: number };

type Props = { location: WalkPoint | null; route: WalkPoint[]; message: string };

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

export function WalkMap({ location, route, message }: Props) {
  const coordinates = route.length > 1
    ? route.map((point) => [point.longitude, point.latitude] as [number, number])
    : [];
  return (
    <div className="walk-map-frame">
      <MapcnMap
        className="h-full w-full"
        center={[0, 20]}
        zoom={1.7}
        theme="dark"
        styles={{
          dark: "https://tiles.openfreemap.org/styles/dark",
          light: "https://tiles.openfreemap.org/styles/positron",
        }}
        attributionControl={{ compact: true }}
      >
        <MapControls position="top-right" showZoom showCompass />
        <FollowLocation location={location} />
        {coordinates.length > 1 && (
          <MapRoute coordinates={coordinates} color="#39ff88" width={4} opacity={0.95} interactive={false} />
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
