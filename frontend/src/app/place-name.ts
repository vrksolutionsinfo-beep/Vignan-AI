import { useEffect, useState } from "react";
import cities from "./cities.json";

type Point = { lat: number; lon: number; accuracy?: number };
type Directory = (number | string)[][];
// GeoNames cities500, India populated places. See docs/PORTAL.md for attribution.
// These are place centres, not municipal boundaries.
export function placeName(point: Point, te: boolean, places: Directory) {
  const { lat, lon } = point;
  const longitudeScale = Math.cos((lat * Math.PI) / 180);
  let closest = 25,
    name = "";
  function consider(y: number, x: number, en: string, tel: string) {
    const distance = 111.2 * Math.hypot(y - lat, (x - lon) * longitudeScale);
    if (distance >= closest) return;
    closest = distance;
    name = te && tel ? tel : en;
  }
  for (const city of cities) consider(city.lat, city.lon, city.en, city.te);
  for (const [y, x, en, tel] of places) {
    if (Math.abs(Number(y) - lat) > 0.23) continue;
    const official = cities.find((city) => city.en === en);
    consider(Number(y), Number(x), String(en), official?.te || String(tel));
  }
  const uncertainty = (point.accuracy || 0) / 1000;
  if (!name || uncertainty > 25)
    return lat.toFixed(3) + "° N, " + lon.toFixed(3) + "° E";
  return closest + uncertainty <= 5
    ? name
    : te
      ? name + " సమీపంలో"
      : "Near " + name;
}

export function usePlaceName(point: Point | null | undefined, te: boolean) {
  const [places, setPlaces] = useState<Directory>();
  const enabled = !!point;
  useEffect(() => {
    if (!enabled || places) return;
    let active = true;
    import("./india-places.json")
      .then(({ default: rows }) => {
        if (active) setPlaces(rows);
      })
      .catch(() => {
        if (active) setPlaces([]);
      });
    return () => {
      active = false;
    };
  }, [enabled, places]);
  return point ? placeName(point, te, places || []) : "";
}
