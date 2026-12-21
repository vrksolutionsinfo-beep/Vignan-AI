import { parse } from "csv-parse/sync";
import cities from "../src/app/cities.json" with { type: "json" };
import { now, requireThat, fail } from "./db.mjs";
const env = process.env,
  health = new Map(),
  cache = new Map();
export const sources = () =>
  [
    "OpenWeather",
    "Open-Meteo",
    "GloFAS",
    "NOAA IBTrACS",
    "Copernicus",
    "NASA FIRMS",
    "IMD",
  ].map(
    (source) => health.get(source) || { source, error: "No successful sync" },
  );
export async function feed(
  source,
  url,
  params = {},
  format = "json",
  options = {},
) {
  try {
    const r = await fetch(url + "?" + new URLSearchParams(params), {
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
      ...options,
    });
    if (!r.ok) throw new Error();
    const result = await r[format]();
    health.set(source, { source, updated: now(), at: now(), success: now() });
    return result;
  } catch {
    health.set(source, { source, error: "Unavailable" });
    fail(503, "Data unavailable");
  }
}
const current =
  "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,precipitation,rain,weather_code,cloud_cover,pressure_msl";
const endpoint = "https://api.open-meteo.com/v1/forecast";
function coords(lat, lon) {
  requireThat(
    Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lon) <= 180,
  );
  return {
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    timezone: "Asia/Kolkata",
  };
}
const sum = (a) =>
  a.length && a.every(Number.isFinite) ? a.reduce((x, y) => x + y, 0) : null;
export function summary(m, river, forecast = []) {
  const out = {
    source: forecast.length ? "OpenWeather" : "Open-Meteo",
    updated: now(),
    forecast,
    days: [],
    past: [],
    hourly: [],
    current: {},
    factors: [],
    score: null,
    anomaly: null,
  };
  if (!m) {
    requireThat(forecast.length, 503, "Forecast unavailable");
    return out;
  }
  const d = m.daily,
    h = m.hourly,
    day = m.current.time.slice(0, 10);
  requireThat(
    Math.abs(Date.parse(m.current.time + "+05:30") - Date.now()) < 7200000,
    503,
    "Stale forecast",
  );
  out.current = m.current;
  out.hourly = h.time
    .map((time, i) => ({
      time,
      temp: h.temperature_2m[i],
      rain: h.precipitation[i],
      prob: h.precipitation_probability[i],
      weather_code: h.weather_code[i],
    }))
    .filter((x) => x.time >= m.current.time)
    .slice(0, 24);
  d.time.forEach((date, i) =>
    (date < day ? out.past : out.days).push({
      date,
      rain: d.precipitation_sum[i],
      et: d.et0_fao_evapotranspiration[i],
      prob: d.precipitation_probability_max[i],
      weather_code: d.weather_code[i],
      temp_max: d.temperature_2m_max[i],
      temp_min: d.temperature_2m_min[i],
    }),
  );
  const rain = out.days[0]?.rain,
    history = out.past.map((x) => x.rain),
    flow = river?.daily;
  if (history.length === 30 && sum(history) != null && rain != null)
    out.anomaly = +(rain - sum(history) / 30).toFixed(2);
  const window = history.slice(3).map((_, i) => sum(history.slice(i, i + 3)));
  function factor(name, value, base, weight, unit) {
    const valid = base.filter(Number.isFinite);
    return {
      name,
      value: value ?? null,
      rank:
        Number.isFinite(value) && valid.length >= 20
          ? Math.round(
              (valid.filter((x) => x < value).length * 1000) / valid.length,
            ) / 10
          : null,
      weight,
      unit,
    };
  }
  out.factors = [
    factor("Forecast rain", rain, history, 40, "mm"),
    factor(
      "Past 3 days",
      history.length >= 3 ? sum(history.slice(-3)) : null,
      window,
      30,
      "mm",
    ),
    factor(
      "River discharge",
      flow?.river_discharge[flow.time.indexOf(day)],
      flow?.river_discharge.filter((_, i) => flow.time[i] < day) || [],
      30,
      "m³/s",
    ),
  ];
  if (out.factors.every((f) => f.rank != null))
    out.score = Math.round(
      out.factors.reduce((s, x) => s + (x.weight * x.rank) / 100, 0),
    );
  return out;
}
export async function weather({ lat, lon } = {}) {
  const base = { ...coords(lat, lon), past_days: 30, forecast_days: 7 },
    key = JSON.stringify(base);
  const cached = cache.get(key);
  if (cached && Date.now() - Date.parse(cached.updated) < 900000) return cached;
  const [m, river, ow] = await Promise.all([
    feed("Open-Meteo", endpoint, {
      ...base,
      current,
      hourly:
        "temperature_2m,precipitation,precipitation_probability,weather_code",
      daily:
        "precipitation_sum,et0_fao_evapotranspiration,precipitation_probability_max,weather_code,temperature_2m_max,temperature_2m_min",
    }).catch(() => null),
    feed("GloFAS", "https://flood-api.open-meteo.com/v1/flood", {
      ...base,
      daily: "river_discharge",
    }).catch(() => null),
    env.OPENWEATHER_API_KEY
      ? feed(
          "OpenWeather",
          "https://api.openweathermap.org/data/2.5/forecast",
          { lat, lon, units: "metric", appid: env.OPENWEATHER_API_KEY },
        ).catch(() => null)
      : null,
  ]);
  const data = summary(
    m,
    river,
    ow?.list?.map((r) => ({
      time: new Date(r.dt * 1000).toISOString(),
      temp: r.main.temp,
      rain: r.rain?.["3h"] ?? 0,
    })),
  );
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  cache.set(key, data);
  return data;
}
async function grid(lat, lon) {
  coords(lat, lon);
  const axis = [-0.22, 0, 0.22],
    pairs = axis.flatMap((x) =>
      axis.map((y) => [
        Math.min(85, Math.max(-85, lat + x)),
        ((lon + y + 540) % 360) - 180,
      ]),
    );
  const [rows, rv] = await Promise.all([
    feed("Open-Meteo", endpoint, {
      latitude: pairs.map((p) => p[0]).join(","),
      longitude: pairs.map((p) => p[1]).join(","),
      current,
      timezone: "Asia/Kolkata",
    }),
    feed(
      "RainViewer",
      "https://api.rainviewer.com/public/weather-maps.json",
    ).catch(() => null),
  ]);
  const frames = [
    ...(rv?.radar?.past || []).slice(-10),
    ...(rv?.radar?.nowcast || []).slice(0, 3),
  ]
    .filter(
      (f) =>
        f.path &&
        f.time &&
        /^https:\/\/[\w.-]+\.rainviewer\.com$/.test(rv.host) &&
        Math.abs(Date.now() / 1000 - f.time) < 10800,
    )
    .map((f) => ({
      ...f,
      tile_url: rv.host + f.path + "/256/{z}/{x}/{y}/2/1_1.png",
    }));
  const points = rows.map(({ latitude, longitude, current: d }, i) => ({
    lat: latitude,
    lon: longitude,
    label: ["SW", "S", "SE", "W", "Here", "E", "NW", "N", "NE"][i],
    is_center: i === 4,
    temp: d.temperature_2m,
    humidity: d.relative_humidity_2m,
    precipitation: d.precipitation,
    rain: d.rain,
    weather_code: d.weather_code,
    cloud_cover: d.cloud_cover,
    wind_speed: d.wind_speed_10m,
    wind_dir: d.wind_direction_10m,
    pressure: d.pressure_msl,
  }));
  return {
    updated: now(),
    source: "Open-Meteo",
    radar: frames.length ? { host: rv.host, ...frames.at(-1), frames } : null,
    points,
  };
}
// One regional request, shared across visitors. City names and coordinates
// come from the same catalog as public/intelligence, never a visitor's farm.
let regional;
async function outlook() {
  const hubs = cities;
  const rows = await feed("Open-Meteo", endpoint, {
    latitude: hubs.map((h) => h.lat).join(","),
    longitude: hubs.map((h) => h.lon).join(","),
    current: current + ",is_day",
    daily:
      "temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,weather_code",
    timezone: "Asia/Kolkata",
    forecast_days: 7,
  });
  requireThat(Array.isArray(rows) && rows.length === hubs.length, 503);
  const points = rows.flatMap(({ current: c, daily: d }, i) => {
    const time = Date.parse(c?.time + "+05:30");
    const age = Date.now() - time;
    if (!(age >= 0 && age < 7200000) || !Number.isFinite(c?.temperature_2m))
      return [];
    return [
      {
        id: hubs[i].id,
        updated: new Date(time).toISOString(),
        current: c,
        days: (d?.time || []).map((date, j) => ({
          date,
          temp_min: d.temperature_2m_min[j],
          temp_max: d.temperature_2m_max[j],
          weather_code: d.weather_code[j],
          prob: d.precipitation_probability_max[j],
          rain: d.precipitation_sum[j],
        })),
      },
    ];
  });
  requireThat(points.length, 503, "No fresh readings");
  return points;
}
export async function provider({ op, params, user, path }) {
  if (op === "GET public/outlook") {
    if (!regional || Date.now() >= regional.expiry) {
      regional = {
        expiry: Date.now() + 600000,
        data: outlook().catch((error) => {
          regional = undefined;
          throw error;
        }),
      };
    }
    return regional.data;
  }
  if (op === "GET cyclones") {
    const file = params.get("historical") === "true" ? "last3years" : "ACTIVE";
    const raw = await feed(
      "NOAA IBTrACS",
      "https://www.ncei.noaa.gov/data/international-best-track-archive-for-climate-stewardship-ibtracs/v04r01/access/csv/ibtracs." +
        file +
        ".list.v04r01.csv",
      {},
      "text",
    );
    const storms = new Map();
    for (const r of parse(raw, {
      columns: true,
      trim: true,
      skip_empty_lines: true,
    })) {
      if (r.BASIN !== "NI" || !r.LAT || !r.LON) continue;
      if (!storms.has(r.SID))
        storms.set(r.SID, { id: r.SID, name: r.NAME, points: [] });
      storms.get(r.SID).points.push({
        lat: +r.LAT,
        lon: +r.LON,
        time: r.ISO_TIME + " UTC",
        wind: r.WMO_WIND,
      });
    }
    return { updated: now(), tracks: [...storms.values()].reverse() };
  }
  if (path.startsWith("layer/")) {
    const { lat, lon } = requireThat(user.farm, 409, "Set up your farm");
    if (op === "GET layer/satellite") {
      const start = new Date(Date.now() - 30 * 86400000).toISOString();
      const data = await feed(
        "Copernicus",
        "https://catalogue.dataspace.copernicus.eu/odata/v1/Products",
        {
          $filter:
            "Collection/Name eq 'SENTINEL-1' and ContentDate/Start gt " +
            start +
            " and OData.CSC.Intersects(area=geography'SRID=4326;POINT(" +
            lon +
            " " +
            lat +
            ")')",
          $orderby: "ContentDate/Start desc",
          $top: 3,
          $select: "Name,ContentDate,Id",
        },
      );
      return {
        updated: now(),
        scenes: data.value.map((r) => r.ContentDate.Start),
      };
    }
    requireThat(op === "GET layer/fires", 404, "Not found");
    requireThat(
      lat >= 7 && lat <= 36 && lon >= 68 && lon <= 97,
      503,
      "Outside regional fire feed",
    );
    health.set("NASA FIRMS", {
      source: "NASA FIRMS",
      error: "Checking freshness",
    });
    for (const [instrument, prefix] of [
      ["NOAA-20", "noaa-20-viirs-c2/csv/J1_VIIRS_C2"],
      ["MODIS", "modis-c6.1/csv/MODIS_C6_1"],
    ]) {
      try {
        const data = await feed(
          "NASA FIRMS",
          "https://firms.modaps.eosdis.nasa.gov/data/active_fire/" + prefix + "_South_Asia_24h.csv",
          {}, "text",
        );
        const points = [];
        let newest = 0;
        for (const r of parse(data, { columns: true, bom: true, skip_empty_lines: true })) {
          const t = r.acq_time.padStart(4, "0"),
            ms = Date.parse(
              r.acq_date + "T" + t.slice(0, 2) + ":" + t.slice(2) + "Z",
            );
          requireThat(
            Number.isFinite(ms) &&
              Math.abs(+r.latitude) <= 90 &&
              Math.abs(+r.longitude) <= 180,
            503,
            "Invalid fire data",
          );
          if (ms > Date.now() || Date.now() - ms > 86400000) continue;
          newest = Math.max(ms, newest);
          if (
            Math.abs(r.latitude - lat) <= 0.25 &&
            Math.abs(r.longitude - lon) <= 0.25
          )
            points.push({
              lat: +r.latitude,
              lon: +r.longitude,
              time: new Date(ms).toISOString(),
            });
        }
        if (!newest) continue;
        const updated = new Date(newest).toISOString();
        health.set("NASA FIRMS", { source: "NASA FIRMS", success: updated });
        return { updated, points, source: "NASA FIRMS " + instrument };
      } catch {
        // A missing or malformed regional file cannot establish zero detections.
        continue;
      }
    }
    health.set("NASA FIRMS", { source: "NASA FIRMS", error: "Unavailable or stale" });
    fail(503, "Fire feed freshness unknown");
  }
  const hubs = cities,
    selected = hubs.find((x) => x.id === params.get("hub")) || hubs[0];
  const lat = Number(params.get("lat") ?? selected.lat),
    lon = Number(params.get("lon") ?? selected.lon);
  if (op === "GET weather-map" || op === "GET weather")
    requireThat(params.get("lat")?.trim() && params.get("lon")?.trim());
  if (op === "GET weather-map") return grid(lat, lon);
  if (op === "GET weather") return weather({ lat, lon });
  requireThat(op === "GET public/intelligence", 404, "Not found");
  requireThat(lat >= 6 && lat <= 38 && lon >= 67 && lon <= 98);
  const out = await weather({ lat, lon }),
    s = out.score;
  return {
    ...out,
    hubs,
    hub: params.has("lat")
      ? { id: "custom", en: "Your location", te: "మీ స్థానం", lat, lon }
      : selected,
    level:
      s == null
        ? "unavailable"
        : s >= 90
          ? "high"
          : s >= 70
            ? "elevated"
            : s >= 40
              ? "watch"
              : "low",
    note: "Experimental screening estimate; follow official IMD/APSDMA warnings.",
  };
}
