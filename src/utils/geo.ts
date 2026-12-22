import type { Coords, DistanceUnit } from "../shared/types";

const EARTH_RADIUS_MILES = 3958.7613;

export function haversineMiles(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function computeBearing(from: Coords, to: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function formatCompass(heading: number | null): string {
  if (heading === null || !Number.isFinite(heading)) return "—";
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round((((heading % 360) + 360) % 360) / 45) % 8];
}

export function formatDistance(miles: number, unit: DistanceUnit): string {
  if (unit === "km") {
    const km = miles * 1.60934;
    return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`;
  }
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

export function formatSpeed(mph: number | null, unit: DistanceUnit): string {
  if (mph === null || !Number.isFinite(mph) || mph < 0.5) {
    return `0 ${unit === "km" ? "km/h" : "mph"}`;
  }
  if (unit === "km") {
    return `${Math.round(mph * 1.60934)} km/h`;
  }
  return `${Math.round(mph)} mph`;
}

export function formatCoords(coords: Coords): string {
  const latDir = coords.lat >= 0 ? "N" : "S";
  const lngDir = coords.lng >= 0 ? "E" : "W";
  return `${Math.abs(coords.lat).toFixed(4)}° ${latDir}, ${Math.abs(coords.lng).toFixed(4)}° ${lngDir}`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function interpolateWaypoints(waypoints: Coords[], distanceMiles: number): {
  position: Coords;
  heading: number;
  totalMiles: number;
  finished: boolean;
} {
  if (waypoints.length === 0) {
    return { position: { lat: 36.3715, lng: -121.9017 }, heading: 0, totalMiles: 0, finished: true };
  }
  if (waypoints.length === 1) {
    return { position: waypoints[0], heading: 0, totalMiles: 0, finished: true };
  }

  let total = 0;
  const segments: number[] = [];
  for (let i = 0; i < waypoints.length - 1; i++) {
    const segLen = haversineMiles(waypoints[i], waypoints[i + 1]);
    segments.push(segLen);
    total += segLen;
  }

  const clamped = Math.max(0, Math.min(distanceMiles, total));
  let walked = 0;
  for (let i = 0; i < segments.length; i++) {
    const segLen = segments[i];
    if (walked + segLen >= clamped || i === segments.length - 1) {
      const t = segLen > 0 ? Math.min(1, Math.max(0, (clamped - walked) / segLen)) : 0;
      const from = waypoints[i];
      const to = waypoints[i + 1];
      return {
        position: {
          lat: from.lat + (to.lat - from.lat) * t,
          lng: from.lng + (to.lng - from.lng) * t,
        },
        heading: computeBearing(from, to),
        totalMiles: total,
        finished: clamped >= total,
      };
    }
    walked += segLen;
  }

  return {
    position: waypoints[waypoints.length - 1],
    heading: computeBearing(waypoints[waypoints.length - 2], waypoints[waypoints.length - 1]),
    totalMiles: total,
    finished: true,
  };
}
