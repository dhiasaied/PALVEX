export interface Place { name: string; lat: number; lon: number }

export const DEPOT: Place = { name: 'Radès', lat: 36.768, lon: 10.275 };

export const PLACES: readonly Place[] = [
  { name: 'Bizerte', lat: 37.274, lon: 9.874 },
  { name: 'Béja', lat: 36.726, lon: 9.182 },
  { name: 'Hammamet', lat: 36.4, lon: 10.616 },
  { name: 'Nabeul', lat: 36.451, lon: 10.735 },
  { name: 'Zaghouan', lat: 36.403, lon: 10.143 },
  { name: 'Kairouan', lat: 35.678, lon: 10.096 },
  { name: 'Sousse', lat: 35.825, lon: 10.637 },
  { name: 'Monastir', lat: 35.764, lon: 10.811 },
  { name: 'Mahdia', lat: 35.504, lon: 11.062 },
  { name: 'Sfax', lat: 34.74, lon: 10.76 },
  { name: 'Gabès', lat: 33.881, lon: 10.098 },
];

export const placeOf = (name: string): Place => PLACES.find((p) => p.name === name) ?? DEPOT;

/** Roads are longer than the straight line. This factor turns one into an estimate of the other. */
const DETOUR = 1.24;
const SPEED = 72;
const STOP_MINUTES = 25;

export function distance(a: Place, b: Place): number {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h)) * DETOUR;
}

export interface Leg { place: Place; km: number; total: number; arrive: string }

export const clock = (minutes: number): string => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const minutesOf = (time: string): number => { const [h, m] = time.split(':').map(Number); return h * 60 + m; };

export function legs(stops: readonly string[], depart: string, delay = 0): Leg[] {
  let from = DEPOT, total = 0, at = minutesOf(depart) + delay;
  return stops.map((name, i) => {
    const place = placeOf(name), km = distance(from, place);
    total += km;
    at += (km / SPEED) * 60 + (i ? STOP_MINUTES : 0);
    from = place;
    return { place, km: Math.round(km), total: Math.round(total), arrive: clock(at) };
  });
}

/** Tries every order of the stops and keeps the shortest one. Runs have at most five stops. */
export function shortest(stops: readonly string[]): string[] {
  let best = [...stops], bestKm = Infinity;
  const walk = (left: string[], done: string[], km: number, from: Place): void => {
    if (km >= bestKm) return;
    if (!left.length) { best = done; bestKm = km; return; }
    for (const s of left) walk(left.filter((o) => o !== s), [...done, s], km + distance(from, placeOf(s)), placeOf(s));
  };
  walk([...stops], [], 0, DEPOT);
  return best;
}
