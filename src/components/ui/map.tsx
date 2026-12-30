import { useEffect, useRef } from "react";
import maplibregl, { setWorkerUrl, type Map as MapLibreMap, type Marker, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

setWorkerUrl(workerUrl);

export type WalkPoint = { longitude: number; latitude: number };

type Props = {
  location: WalkPoint | null;
  route: WalkPoint[];
  onRecenter?: () => void;
};

export function Map({ location, route, onRecenter }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  useEffect(() => {
    if (!host.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: host.current,
      style: "https://tiles.openfreemap.org/styles/dark",
      center: [0, 20],
      zoom: 1.7,
      attributionControl: { compact: true },
      renderWorldCopies: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
    map.on("load", () => {
      map.addSource("walk-route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } },
      });
      map.addLayer({
        id: "walk-route-glow",
        type: "line",
        source: "walk-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#39ff88", "line-width": 8, "line-opacity": 0.18, "line-blur": 3 },
      });
      map.addLayer({
        id: "walk-route-line",
        type: "line",
        source: "walk-route",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": "#39ff88", "line-width": 3.5, "line-opacity": 0.95 },
      });
    });
    mapRef.current = map;
    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !location) return;
    if (!markerRef.current) {
      const el = document.createElement("div");
      el.className = "walk-location-marker";
      el.setAttribute("aria-label", "Your current location");
      markerRef.current = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([location.longitude, location.latitude])
        .addTo(map);
    } else {
      markerRef.current.setLngLat([location.longitude, location.latitude]);
    }
    if (map.isStyleLoaded()) {
      map.flyTo({ center: [location.longitude, location.latitude], zoom: 16, duration: 900 });
    } else {
      map.once("load", () => map.flyTo({ center: [location.longitude, location.latitude], zoom: 16, duration: 900 }));
    }
    onRecenter?.();
  }, [location?.longitude, location?.latitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => {
      const source = map.getSource("walk-route") as GeoJSONSource | undefined;
      if (!source) return;
      source.setData({
        type: "Feature",
        properties: {},
        geometry: {
          type: "LineString",
          coordinates: route.map((point) => [point.longitude, point.latitude]),
        },
      });
    };
    if (map.isStyleLoaded()) update();
    else map.once("load", update);
  }, [route]);

  return <div className="walk-map-frame">
    <div className="walk-map" ref={host} role="img" aria-label="Map showing your current walking location and recorded route" />
    {!location && <div className="map-empty-overlay"><span className="map-pin">⌖</span><b>Finding your location</b><small>Allow location access to see your walk on the map.</small></div>}
    <div className="map-attribution-note">OpenFreeMap · © OpenMapTiles · © OpenStreetMap</div>
  </div>;
}
