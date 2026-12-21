import { openDB } from "idb";
export type Farm = {
  district: string;
  mandal: string;
  village: string;
  crop: string;
  soil: string;
  stage: string;
  water: string;
  sowing: string;
  lat: number;
  lon: number;
  updated: string;
};
export type User = {
  id: number;
  key: string;
  name: string;
  email: string;
  role: string;
  farm: Farm | null;
};
export type Entry = {
  id: number;
  at: string;
  state: string;
  en: string;
  te: string;
  action: string;
  actionTe: string;
  source: string;
  mandals: string[];
  district: string;
  kind: string;
  severity: string;
  issued: string;
  until: string;
  ack: string;
  target: number;
  crop: string;
  reason: string;
  risks: string;
  confidence: string;
  note: string;
  mandal: string;
  soil: string;
  water: string;
  stage: string;
  village: string;
  opened: string;
};
export type Area = {
  lat: number;
  lon: number;
  mandal: string;
  district: string;
  count: number;
};
export type Report = {
  areas: Area[];
  alerts: Entry[];
  reviews: Entry[];
  target: number;
  delivered: number;
  affected: number;
  opened: number;
  ack: number;
  updated: string;
};
export type Weather = {
  updated: string;
  source: string;
  days: Day[];
  past: Day[];
  forecast: Hour[];
  hourly: Hour[];
  anomaly: number | null;
  score: number | null;
  current: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    cloud_cover?: number;
    time?: string;
  };
  factors: {
    name: string;
    value: number | null;
    unit: string;
    rank: number | null;
    weight: number;
  }[];
};
export type WeatherMapPoint = {
  lat: number;
  lon: number;
  label: string;
  is_center: boolean;
  temp: number | null;
  humidity: number | null;
  precipitation: number | null;
  rain: number | null;
  weather_code: number | null;
  cloud_cover: number | null;
  wind_speed: number | null;
  wind_dir?: number | null;
  pressure?: number | null;
};
export type RadarFrame = {
  time: number;
  path: string;
  tile_url: string;
};
export type WeatherMapData = {
  updated: string;
  source: string;
  radar: {
    host: string;
    path: string;
    time: number;
    tile_url: string;
    frames?: RadarFrame[];
  } | null;
  points: WeatherMapPoint[];
};
export type Day = {
  date: string;
  rain: number | null;
  et: number | null;
  prob?: number | null;
  weather_code?: number | null;
  temp_min?: number | null;
  temp_max?: number | null;
};
type Hour = {
  time: string;
  temp: number | null;
  rain: number | null;
  prob?: number | null;
  weather_code?: number | null;
};
export type Admin = {
  users: User[];
  logs: { id: number; at: string; event: string }[];
  sources: { source: string; success?: string; error?: string }[];
};
export async function api<T>(
  url: string,
  method = "GET",
  data?: unknown,
): Promise<T> {
  const response = await fetch("/api/" + url, {
    signal: AbortSignal.timeout(url === "me" ? 12000 : 60000),
    method,
    cache: "no-store",
    headers: { "X-Vignan": "1", "Content-Type": "application/json" },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(
      typeof error.detail === "string" ? error.detail : "Data unavailable",
    );
  }
  return response.json();
}
export async function upload<T>(url: string, form: FormData): Promise<T> {
  const response = await fetch("/api/" + url, {
    method: "POST",
    cache: "no-store",
    headers: { "X-Vignan": "1" },
    body: form,
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : "Data unavailable");
  }
  return response.json();
}
const storage = () =>
  openDB("vignan2", 1, {
    upgrade(db) {
      db.createObjectStore("saved");
      db.createObjectStore("pending");
    },
  });
export async function clear() {
  const db = await storage().catch(() => null);
  if (!db) return;
  const tx = db.transaction(["saved", "pending"], "readwrite");
  await Promise.all([tx.objectStore("saved").clear(), tx.objectStore("pending").clear(), tx.done]);
}
export async function save(name: string, data: unknown) {
  const db = await storage();
  await db.put("saved", data, name);
}
export async function read<T>(name: string): Promise<T | undefined> {
  return (await storage()).get("saved", name);
}
export async function feedback(id: number, key: string, rating: string) {
  const payload = { rating, key };
  if (!navigator.onLine) {
    await (await storage()).put("pending", payload, id);
    return false;
  }
  await api("feedback/" + id, "POST", payload);
  return true;
}
export async function sync() {
  const db = await storage();
  const user = await read<User>("me");
  if (!user) return;
  for (const id of await db.getAllKeys("pending")) {
    const data = await db.get("pending", id);
    if (!data || data.key !== user.key) continue;
    await api("feedback/" + id, "POST", data);
    // A newer rating may have been saved while the request was in flight.
    const tx = db.transaction("pending", "readwrite");
    const latest = await tx.store.get(id);
    if (latest?.key === data.key && latest.rating === data.rating)
      await tx.store.delete(id);
    await tx.done;
  }
}

// FAO Irrigation and Drainage Paper 56, Table 12. Use only single-valued
// mid-season coefficients. Never infer the growth stage from the sowing date.
const midSeason = new Map<string, number>();
for (const [kc, names] of [
  [1.2, ["rice", "paddy", "వరి", "field maize", "grain maize", "field corn", "ధాన్యపు మొక్కజొన్న"]],
  [1.15, ["groundnut", "peanut", "వేరుశెనగ", "వేరుశనగ", "tomato", "టమాటా", "టమోటా", "potato", "బంగాళాదుంప", "sweet potato", "చిలగడదుంప", "soybean", "సోయాబీన్", "wheat", "గోధుమ", "barley", "బార్లీ"]],
  [1.1, ["sesame", "నువ్వులు", "lentil", "మసూర్"]],
  [1.05, ["green gram", "mung bean", "పెసర", "cowpea", "అలసంద", "eggplant", "brinjal", "వంకాయ"]],
  [1, ["watermelon", "పుచ్చకాయ", "pumpkin", "గుమ్మడికాయ"]],
] as const) {
  for (const name of names) midSeason.set(name, kc);
}
export function coefficient(farm: Farm) {
  if (!["mid", "mid-season", "mid season", "midseason", "మధ్య దశ"].includes(farm.stage.trim().toLowerCase()))
    return undefined;
  return midSeason.get(farm.crop.trim().toLowerCase());
}
export function need(day: Day, farm: Farm) {
  const kc = coefficient(farm);
  if (!kc || day.et == null || day.rain == null || day.et < 0 || day.rain < 0 ||
      !Number.isFinite(day.et) || !Number.isFinite(day.rain)) return null;
  return Math.max(0, Math.round((day.et * kc - day.rain) * 10) / 10);
}
export function active(a: Entry) {
  return Date.parse(a.until) > Date.now();
}

export function netLitres(mm: number, hectares: number) {
  const volume = mm * hectares * 10000;
  if (mm < 0 || hectares <= 0 || !Number.isFinite(volume) || volume > Number.MAX_SAFE_INTEGER) return null;
  return Math.round(volume);
}
