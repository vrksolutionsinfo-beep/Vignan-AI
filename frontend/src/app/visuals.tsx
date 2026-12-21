"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import {
  CloudRain,
  Drop,
  Crosshair,
  Broadcast,
  Wind as WindIcon,
  Thermometer,
  Gauge,
  Play,
  Pause,
  CaretLeft,
  CaretRight,
  Plus,
  Minus,
  ArrowClockwise,
  X,
  List,
  Sun,
  Cloud,
  CloudSun,
  CloudLightning,
} from "@phosphor-icons/react";
import { api, Day, WeatherMapData, WeatherMapPoint } from "./lib";
type Point = { lat: number; lon: number };
type Layer = { source?: string; points?: Point[]; updated: string; scenes?: string[] };

export type WeatherKind = "storm" | "heavy-rain" | "rain" | "drizzle" | "cloudy" | "partly" | "clear";

export function weatherMeta(
  code: number | null | undefined,
  rain: number | null | undefined,
  te: boolean,
): { kind: WeatherKind; label: string } {
  const r = rain ?? 0;
  if (code != null && code >= 95)
    return { kind: "storm", label: te ? "ఉరుములతో వర్షం" : "Thunderstorm" };
  if ((code != null && [65, 82].includes(code)) || r >= 7.5)
    return { kind: "heavy-rain", label: te ? "భారీ వర్షం" : "Heavy rain" };
  if ((code != null && [61, 63, 80, 81].includes(code)) || r >= 1)
    return { kind: "rain", label: te ? "వర్షం" : "Rain" };
  if ((code != null && [51, 53, 55, 56, 57].includes(code)) || r > 0)
    return { kind: "drizzle", label: te ? "చినుకులు" : "Light rain" };
  if (code != null && [3, 45, 48].includes(code))
    return { kind: "cloudy", label: te ? "మేఘావృతం" : "Cloudy" };
  if (code != null && [1, 2].includes(code))
    return { kind: "partly", label: te ? "పాక్షిక మేఘాలు" : "Partly cloudy" };
  return { kind: "clear", label: te ? "నిర్మల ఆకాశం" : "Clear sky" };
}

function makeWeatherSvg(kind: WeatherKind): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");

  const add = (tag: string, attrs: Record<string, string>) => {
    const node = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  };

  if (kind === "clear") {
    svg.setAttribute("stroke", "#d97706");
    add("circle", { cx: "12", cy: "12", r: "4", fill: "#fbbf24", stroke: "#d97706" });
    for (const [x1, y1, x2, y2] of [
      ["12", "2", "12", "4"],
      ["12", "20", "12", "22"],
      ["4.93", "4.93", "6.34", "6.34"],
      ["17.66", "17.66", "19.07", "19.07"],
      ["2", "12", "4", "12"],
      ["20", "12", "22", "12"],
      ["4.93", "19.07", "6.34", "17.66"],
      ["17.66", "6.34", "19.07", "4.93"],
    ]) {
      add("line", { x1, y1, x2, y2 });
    }
    return svg;
  }

  if (kind === "partly") {
    add("circle", { cx: "16", cy: "8", r: "3.5", fill: "#fbbf24", stroke: "#d97706" });
    add("path", {
      d: "M7 18h9a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6 11a3.5 3.5 0 0 0 1 7Z",
      fill: "#e2e8f0",
      stroke: "#475569",
    });
    return svg;
  }

  // Cloud base for cloudy / drizzle / rain / heavy-rain / storm
  add("path", {
    d: "M6.5 15h11a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8.2 7.2 4 4 0 0 0 6.5 15Z",
    fill: kind === "storm" ? "#cbd5e1" : "#e2e8f0",
    stroke: kind === "storm" ? "#334155" : "#475569",
  });

  if (kind === "drizzle" || kind === "rain" || kind === "heavy-rain") {
    const drops = kind === "drizzle" ? ["9", "15"] : kind === "rain" ? ["8", "12", "16"] : ["7", "10.5", "14", "17.5"];
    for (const x of drops) {
      add("line", {
        x1: x,
        y1: "17",
        x2: String(Number(x) - 1),
        y2: kind === "heavy-rain" ? "21.5" : "20.5",
        stroke: kind === "heavy-rain" ? "#1d4ed8" : "#0284c7",
      });
    }
  } else if (kind === "storm") {
    add("polyline", {
      points: "13 15 10.5 19 13.5 19 11 22.5",
      stroke: "#ea580c",
      fill: "none",
    });
  }
  return svg;
}

function buildMarkerElement(p: WeatherMapPoint, te: boolean): HTMLButtonElement {
  const rainVal = Math.max(p.rain ?? 0, p.precipitation ?? 0);
  const { kind, label } = weatherMeta(p.weather_code, rainVal, te);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `wx-marker${p.is_center ? " wx-marker-center" : ""}${rainVal > 0 ? " wx-marker-rain" : ""}`;
  btn.setAttribute(
    "aria-label",
    `${p.label}: ${label}, ${p.temp ?? "?"}°C${rainVal > 0 ? `, ${rainVal.toFixed(1)} mm` : ""}`,
  );

  btn.appendChild(makeWeatherSvg(kind));

  const temp = document.createElement("span");
  temp.className = "wx-marker-temp";
  temp.textContent = p.temp != null ? `${Math.round(p.temp)}°` : "–";
  btn.appendChild(temp);

  if (rainVal > 0) {
    const rain = document.createElement("span");
    rain.className = "wx-marker-mm";
    rain.textContent = `${rainVal.toFixed(1)}mm`;
    btn.appendChild(rain);
  }
  return btn;
}

export function Field({
  onMapReady,
  point,
  place,
  pin,
  path,
  farm = false,
  live = false,
  weatherMap = null,
  te = false,
  greenery = false,
}: {
  onMapReady?: (ready: boolean) => void;
  point: Point;
  place: string;
  pin?: (p: Point) => void;
  path?: Point[];
  farm?: boolean;
  live?: boolean;
  weatherMap?: WeatherMapData | null;
  te?: boolean;
  greenery?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    cb = useRef(pin),
    mapRef = useRef<import("maplibre-gl").Map | null>(null),
    libRef = useRef<typeof import("maplibre-gl") | null>(null),
    pinMarkerRef = useRef<import("maplibre-gl").Marker | null>(null),
    wxMarkersRef = useRef<import("maplibre-gl").Marker[]>([]);
  const [error, fail] = useState(""),
    [layer, select] = useState(""),
    [info, setInfo] = useState<Layer>(),
    [styleReady, setStyleReady] = useState(false),
    [showRadar, setShowRadar] = useState(true),
    [showSymbols, setShowSymbols] = useState(true);
  const { lat, lon } = point;
  useEffect(() => {
    cb.current = pin;
  }, [pin]);

  useEffect(() => {
    let disposed = false;
    let destroy = () => {};
    import("maplibre-gl")
      .then((ml) => {
        if (!el.current || disposed) return;
        libRef.current = ml;
        const { Map, Marker } = ml;
        const style: string | import("maplibre-gl").StyleSpecification = greenery
          ? {
              version: 8,
              sources: {
                imagery: {
                  type: "raster",
                  tiles: [
                    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
                  ],
                  tileSize: 256,
                  attribution: "Esri, Maxar, Earthstar Geographics",
                },
                labels: {
                  type: "raster",
                  tiles: [
                    "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
                  ],
                  tileSize: 256,
                },
              },
              layers: [
                { id: "imagery", type: "raster", source: "imagery" },
                { id: "labels", type: "raster", source: "labels" },
              ],
            }
          : "https://tiles.openfreemap.org/styles/liberty";
        const m = new Map({
          cooperativeGestures: true,
          attributionControl: { compact: true },
          container: el.current,
          center: [lon, lat],
          zoom: path ? 4 : weatherMap ? 8.5 : 9,
          style,
        });
        mapRef.current = m;
        destroy = () => {
          wxMarkersRef.current.forEach((mk) => mk.remove());
          wxMarkersRef.current = [];
          pinMarkerRef.current = null;
          mapRef.current = null;
          setStyleReady(false);
          m.remove();
        };
        m.on("idle", () => {
          if (onMapReady && !disposed && m.areTilesLoaded() && m.queryRenderedFeatures().length) onMapReady?.(true);
        });
        m.on("error", () => {
          if (!disposed) {
            fail("Map unavailable");
            onMapReady?.(false);
          }
        });
        const color = getComputedStyle(
          document.documentElement,
        ).getPropertyValue("--blue");

        let marker: import("maplibre-gl").Marker;
        if (live) {
          const pulse = document.createElement("div");
          pulse.className = "wx-live-dot";
          pulse.title = place;
          marker = new Marker({ element: pulse })
            .setLngLat([lon, lat])
            .addTo(m);
        } else {
          marker = new Marker({
            color,
            draggable: !!cb.current,
            scale: 0.8,
          })
            .setLngLat([lon, lat])
            .addTo(m);
          marker.on("dragend", () => {
            const p = marker.getLngLat().wrap();
            cb.current?.({ lat: p.lat, lon: p.lng });
          });
        }
        pinMarkerRef.current = marker;

        m.on("click", (e) =>
          cb.current?.({ lat: e.lngLat.lat, lon: e.lngLat.wrap().lng }),
        );
        m.on("style.load", () => {
          setStyleReady(true);
          if (path && path.length > 1)
            m.addLayer({
              id: "track",
              type: "line",
              source: {
                type: "geojson",
                data: {
                  type: "LineString",
                  coordinates: path.map((p) => [p.lon, p.lat]),
                },
              },
              paint: { "line-color": color, "line-width": 3 },
            });
        });
        for (const p of info?.points || [])
          new Marker({
            color: getComputedStyle(document.documentElement).getPropertyValue(
              "--warn",
            ),
            scale: 0.55,
          })
            .setLngLat([p.lon, p.lat])
            .addTo(m);
      })
      .catch(() => fail("Map unavailable"));
    return () => {
      disposed = true;
      destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, info, live]);

  // Smoothly update center and pin when coordinates change (e.g., live GPS tracking)
  useEffect(() => {
    const m = mapRef.current;
    const mk = pinMarkerRef.current;
    if (!m || !mk) return;
    mk.setLngLat([lon, lat]);
    m.easeTo({ center: [lon, lat], duration: 500 });
  }, [lat, lon]);

  // Render live radar rainfall areas + station rain areas + weather/rain symbols directly on the map
  useEffect(() => {
    const m = mapRef.current;
    const ml = libRef.current;
    if (!m || !ml || !styleReady) return;

    const removeLayerAndSource = (layerId: string, sourceId: string) => {
      if (m.getLayer(layerId)) m.removeLayer(layerId);
      if (m.getSource(sourceId)) m.removeSource(sourceId);
    };

    removeLayerAndSource("rainviewer-radar-layer", "rainviewer-radar");
    removeLayerAndSource("wx-rain-area-layer", "wx-rain-areas");

    if (showRadar && weatherMap?.radar?.tile_url) {
      m.addSource("rainviewer-radar", {
        type: "raster",
        tiles: [weatherMap.radar.tile_url],
        tileSize: 256,
        maxzoom: 12,
      });
      m.addLayer({
        id: "rainviewer-radar-layer",
        type: "raster",
        source: "rainviewer-radar",
        paint: { "raster-opacity": 0.68 },
      });
    }

    const rainFeatures = (weatherMap?.points || [])
      .filter((p) => (p.rain ?? 0) > 0 || (p.precipitation ?? 0) > 0)
      .map((p) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
        properties: { mm: Math.max(p.rain ?? 0, p.precipitation ?? 0) },
      }));

    if (showRadar && rainFeatures.length > 0) {
      m.addSource("wx-rain-areas", {
        type: "geojson",
        data: { type: "FeatureCollection", features: rainFeatures },
      });
      m.addLayer({
        id: "wx-rain-area-layer",
        type: "circle",
        source: "wx-rain-areas",
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["get", "mm"],
            0.1,
            26,
            2,
            40,
            10,
            58,
          ],
          "circle-color": [
            "interpolate",
            ["linear"],
            ["get", "mm"],
            0.1,
            "rgba(56, 189, 248, 0.35)",
            2,
            "rgba(37, 99, 235, 0.45)",
            10,
            "rgba(109, 40, 217, 0.55)",
          ],
          "circle-blur": 0.65,
        },
      });
    }

    wxMarkersRef.current.forEach((mk) => mk.remove());
    wxMarkersRef.current = [];

    if (showSymbols && weatherMap?.points?.length) {
      for (const p of weatherMap.points) {
        const elNode = buildMarkerElement(p, te);
        const rainVal = Math.max(p.rain ?? 0, p.precipitation ?? 0);
        const cond = weatherMeta(p.weather_code, rainVal, te);
        const popupEl = document.createElement("div");
        popupEl.className = "wx-popup";
        const title = document.createElement("strong");
        title.textContent = `${p.is_center ? place : p.label} · ${cond.label}`;
        const details = document.createElement("div");
        details.textContent = `${p.temp != null ? p.temp.toFixed(1) + "°C" : "–"} · ${
          te ? "వర్షం" : "Rain"
        }: ${rainVal.toFixed(1)} mm`;
        const extra = document.createElement("small");
        extra.textContent = `${te ? "తేమ" : "Humidity"}: ${p.humidity ?? "–"}% · ${
          te ? "గాలి" : "Wind"
        }: ${p.wind_speed ?? "–"} km/h`;
        popupEl.append(title, details, extra);

        const popup = new ml.Popup({ offset: 14, closeButton: true }).setDOMContent(popupEl);
        const wxMk = new ml.Marker({ element: elNode, anchor: "center" })
          .setLngLat([p.lon, p.lat])
          .setPopup(popup)
          .addTo(m);
        wxMarkersRef.current.push(wxMk);
      }
    }
  }, [weatherMap, showRadar, showSymbols, styleReady, te, place]);

  const radarTime = weatherMap?.radar?.time
    ? new Date(weatherMap.radar.time * 1000).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <>
      {weatherMap && (
        <div className="wx-map-bar" role="group" aria-label={te ? "పట నియంత్రణలు" : "Weather map controls"}>
          <button
            type="button"
            className={showRadar ? "wx-toggle active" : "wx-toggle"}
            aria-pressed={showRadar}
            onClick={() => setShowRadar((v) => !v)}
          >
            <Drop size={16} weight="fill" aria-hidden="true" />
            {te ? "వర్ష రాడార్" : "Rain radar"}
          </button>
          <button
            type="button"
            className={showSymbols ? "wx-toggle active" : "wx-toggle"}
            aria-pressed={showSymbols}
            onClick={() => setShowSymbols((v) => !v)}
          >
            <CloudRain size={16} weight="fill" aria-hidden="true" />
            {te ? "వర్ష చిహ్నాలు" : "Rain symbols"}
          </button>
          {radarTime && (
            <span className="wx-radar-time">
              {te ? "రాడార్" : "Radar"} · {radarTime}
            </span>
          )}
        </div>
      )}
      <div className={weatherMap ? "map map-weather" : "map"}>
        <div className="h-full" ref={el} />
        <span className="chip">
          {live && <Crosshair size={13} weight="bold" aria-hidden="true" />} {place}
        </span>
      </div>
      {weatherMap && showRadar && (
        <div className="wx-legend" aria-label={te ? "వర్ష తీవ్రత" : "Rainfall intensity"}>
          <span>{te ? "తక్కువ" : "Light"}</span>
          <span className="wx-legend-bar" aria-hidden="true" />
          <span>{te ? "భారీ వర్షం" : "Heavy rain"}</span>
        </div>
      )}
      {error && <small role="status">{error}</small>}
      {farm && (
        <details>
          <summary>Layers / పొరలు</summary>
          <div className="stack">
            <select
              aria-label="Layer"
              value={layer}
              onChange={async (e) => {
                const next = e.target.value;
                select(next);
                fail("");
                setInfo(undefined);
                if (["fires", "satellite"].includes(next)) {
                  try {
                    setInfo(await api<Layer>("layer/" + next));
                  } catch {
                    fail(
                      next === "fires"
                        ? "NASA FIRMS unavailable / అందుబాటులో లేదు"
                        : "Copernicus unavailable / అందుబాటులో లేదు",
                    );
                  }
                }
              }}
            >
              <option value="">Base map / పటం</option>
              <option value="fires">NASA FIRMS</option>
              <option value="satellite">Sentinel-1</option>
            </select>
            {info && (
              <small>
                {layer === "fires"
                  ? (info.source || "NASA FIRMS") + " · " + info.points?.length + " nearby detections / సమీప గుర్తింపులు · 24 h · latest regional observation / ప్రాంతీయ సమయం"
                  : "Copernicus · " +
                    info.scenes?.join(", ") +
                    " · Flood extent unavailable"}{" "}
                · {info.updated}
              </small>
            )}
          </div>
        </details>
      )}
    </>
  );
}
export function Bars({ days, te }: { days: Day[]; te: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    import("echarts").then((lib) => {
      if (disposed || !el.current) return;
      const chart = lib.init(el.current),
        css = getComputedStyle(document.documentElement);
      chart.setOption({
        animationDuration: matchMedia("(prefers-reduced-motion: reduce)")
          .matches
          ? 0
          : 200,
        grid: { top: 16, left: 6, right: 6, bottom: 28 },
        tooltip: { trigger: "axis" },
        xAxis: {
          type: "category",
          axisTick: { show: false },
          axisLine: { show: false },
          axisLabel: { color: css.getPropertyValue("--muted"), interval: 0 },
          data: days.map((d) =>
            new Date(d.date).toLocaleDateString(te ? "te-IN" : "en-IN", {
              weekday: "short",
            }),
          ),
        },
        yAxis: { type: "value", show: false },
        series: [
          {
            type: "bar",
            barWidth: "60%",
            data: days.map((d, i) => ({
              value: d.rain,
              itemStyle: {
                borderRadius: 5,
                color: css.getPropertyValue(i % 2 ? "--green" : "--blue"),
              },
            })),
          },
        ],
      });
      const observer = new ResizeObserver(() => chart.resize());
      observer.observe(el.current);
      cleanup = () => {
        observer.disconnect();
        chart.dispose();
      };
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [days, te]);
  return (
    <>
      <div ref={el} style={{ height: 132 }} />
      <details>
        <summary>{te ? "పట్టిక" : "Data table"}</summary>
        <table className="w-full">
          <tbody>
            {days.map((d) => (
              <tr key={d.date}>
                <th>{d.date}</th>
                <td>{d.rain ?? "?"} mm</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

type StudioLayer =
  | "radar"
  | "precipitation"
  | "wind"
  | "temperature"
  | "humidity"
  | "pressure";

function ForecastDayIcon({ kind }: { kind: WeatherKind }) {
  if (kind === "clear") return <Sun size={18} weight="fill" className="wx-ic-sun" aria-hidden="true" />;
  if (kind === "partly") return <CloudSun size={18} weight="duotone" className="wx-ic-partly" aria-hidden="true" />;
  if (kind === "storm") return <CloudLightning size={18} weight="fill" className="wx-ic-storm" aria-hidden="true" />;
  if (kind === "drizzle" || kind === "rain" || kind === "heavy-rain")
    return <CloudRain size={18} weight="fill" className="wx-ic-rain" aria-hidden="true" />;
  return <Cloud size={18} weight="fill" className="wx-ic-cloud" aria-hidden="true" />;
}

function buildStudioMarker(
  p: WeatherMapPoint,
  mode: StudioLayer,
  te: boolean,
): HTMLButtonElement {
  const rainVal = Math.max(p.rain ?? 0, p.precipitation ?? 0);
  const { kind, label } = weatherMeta(p.weather_code, rainVal, te);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `wx-marker${p.is_center ? " wx-marker-center" : ""}${
    rainVal > 0 ? " wx-marker-rain" : ""
  }`;

  if (mode === "wind") {
    const dir = p.wind_dir != null ? ` · ${Math.round(p.wind_dir)}°` : "";
    btn.setAttribute("aria-label", `${p.label}: ${p.wind_speed ?? "?"} km/h${dir}`);
    const arrow = document.createElement("span");
    arrow.className = "wx-wind-arrow";
    arrow.textContent = "↑";
    if (p.wind_dir != null) arrow.style.transform = `rotate(${p.wind_dir}deg)`;
    const val = document.createElement("span");
    val.textContent = `${p.wind_speed != null ? Math.round(p.wind_speed) : "–"} km/h`;
    btn.append(arrow, val);
    return btn;
  }

  if (mode === "humidity") {
    btn.setAttribute("aria-label", `${p.label}: ${p.humidity ?? "?"}%`);
    const val = document.createElement("span");
    val.textContent = `${p.humidity ?? "–"}%`;
    btn.append(val);
    return btn;
  }

  if (mode === "pressure") {
    btn.setAttribute("aria-label", `${p.label}: ${p.pressure ?? "?"} hPa`);
    const val = document.createElement("span");
    val.textContent = `${p.pressure != null ? Math.round(p.pressure) : "–"} hPa`;
    btn.append(val);
    return btn;
  }

  btn.setAttribute(
    "aria-label",
    `${p.label}: ${label}, ${p.temp ?? "?"}°C${rainVal > 0 ? `, ${rainVal.toFixed(1)} mm` : ""}`,
  );
  btn.appendChild(makeWeatherSvg(kind));
  const temp = document.createElement("span");
  temp.className = "wx-marker-temp";
  temp.textContent = p.temp != null ? `${Math.round(p.temp)}°` : "–";
  btn.appendChild(temp);

  if (rainVal > 0 || mode === "precipitation" || mode === "radar") {
    const rain = document.createElement("span");
    rain.className = "wx-marker-mm";
    rain.textContent = `${rainVal.toFixed(1)}mm`;
    btn.appendChild(rain);
  }
  return btn;
}

export function WeatherMapStudio({
  point,
  place,
  live,
  days,
  weatherMap,
  te,
  onToggleTracking,
  onRefresh,
}: {
  point: Point;
  place: string;
  live: boolean;
  days: Day[];
  weatherMap: WeatherMapData | null;
  te: boolean;
  onToggleTracking: () => void;
  onRefresh: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const mlRef = useRef<typeof import("maplibre-gl") | null>(null);
  const pinRef = useRef<import("maplibre-gl").Marker | null>(null);
  const wxMarkersRef = useRef<import("maplibre-gl").Marker[]>([]);

  const [mode, setMode] = useState<StudioLayer>("precipitation");
  const [styleReady, setStyleReady] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [forecastOpen, setForecastOpen] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [frameIdx, setFrameIdx] = useState(-1);
  const [mapError, setMapError] = useState("");

  const { lat, lon } = point;
  const latestPointRef = useRef({ lat, lon, live, place });
  useEffect(() => {
    latestPointRef.current = { lat, lon, live, place };
  }, [lat, lon, live, place]);
  const frames = weatherMap?.radar?.frames || [];
  const activeFrameIdx =
    frames.length === 0 ? -1 : frameIdx >= 0 && frameIdx < frames.length ? frameIdx : frames.length - 1;
  const activeRadarTile =
    activeFrameIdx >= 0 ? frames[activeFrameIdx]?.tile_url : weatherMap?.radar?.tile_url;
  const activeRadarTime =
    activeFrameIdx >= 0 ? frames[activeFrameIdx]?.time : weatherMap?.radar?.time;

  // Use a keyless vector basemap for every layer.
  useEffect(() => {
    let disposed = false;
    let destroy = () => {};
    import("maplibre-gl")
      .then((ml) => {
        if (!el.current || disposed) return;
        mlRef.current = ml;
        const { Map, Marker } = ml;
        const style = "https://tiles.openfreemap.org/styles/liberty";
        const cur = latestPointRef.current;
        const m = new Map({
          cooperativeGestures: true,
          attributionControl: { compact: true },
          container: el.current,
          center: [cur.lon, cur.lat],
          zoom: cur.live ? 9.5 : 7.5,
          style,
        });
        mapRef.current = m;
        destroy = () => {
          wxMarkersRef.current.forEach((mk) => mk.remove());
          wxMarkersRef.current = [];
          pinRef.current = null;
          mapRef.current = null;
          setStyleReady(false);
          m.remove();
        };
        m.on("error", () => setMapError(te ? "పటం అందుబాటులో లేదు" : "Map unavailable"));
        m.on("style.load", () => setStyleReady(true));

        const dot = document.createElement("div");
        dot.className = cur.live ? "wx-live-dot" : "wx-farm-dot";
        dot.title = cur.place;
        pinRef.current = new Marker({ element: dot }).setLngLat([cur.lon, cur.lat]).addTo(m);
      })
      .catch(() => setMapError(te ? "పటం అందుబాటులో లేదు" : "Map unavailable"));

    return () => {
      disposed = true;
      destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update center & live pin smoothly
  useEffect(() => {
    const m = mapRef.current;
    const pk = pinRef.current;
    if (!m || !pk) return;
    pk.getElement().className = live ? "wx-live-dot" : "wx-farm-dot";
    pk.setLngLat([lon, lat]);
    m.flyTo({
      center: [lon, lat],
      zoom: live ? Math.max(m.getZoom(), 9.5) : m.getZoom(),
      duration: 500,
    });
  }, [lat, lon, live]);

  // Radar animation playback timer
  useEffect(() => {
    if (!playing || frames.length < 2) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => {
        const cur = prev >= 0 && prev < frames.length ? prev : frames.length - 1;
        return (cur + 1) % frames.length;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [playing, frames.length]);

  // Update radar layer, rainfall areas, and weather symbols
  useEffect(() => {
    const m = mapRef.current;
    const ml = mlRef.current;
    if (!m || !ml || !styleReady) return;

    const rm = (lid: string, sid: string) => {
      if (m.getLayer(lid)) m.removeLayer(lid);
      if (m.getSource(sid)) m.removeSource(sid);
    };
    rm("studio-radar-layer", "studio-radar");
    rm("studio-rain-area-layer", "studio-rain-areas");

    const showRadarLayer = ["radar", "precipitation"].includes(mode);
    if (showRadarLayer && activeRadarTile) {
      m.addSource("studio-radar", {
        type: "raster",
        tiles: [activeRadarTile],
        tileSize: 256,
        maxzoom: 12,
      });
      m.addLayer({
        id: "studio-radar-layer",
        type: "raster",
        source: "studio-radar",
        paint: { "raster-opacity": 0.72 },
      });
    }

    const rainPts = (weatherMap?.points || [])
      .filter((p) => (p.rain ?? 0) > 0 || (p.precipitation ?? 0) > 0)
      .map((p) => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] },
        properties: { mm: Math.max(p.rain ?? 0, p.precipitation ?? 0) },
      }));

    if (showRadarLayer && rainPts.length > 0) {
      m.addSource("studio-rain-areas", {
        type: "geojson",
        data: { type: "FeatureCollection", features: rainPts },
      });
      m.addLayer({
        id: "studio-rain-area-layer",
        type: "circle",
        source: "studio-rain-areas",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["get", "mm"], 0.1, 28, 2, 44, 10, 62],
          "circle-color": [
            "interpolate",
            ["linear"],
            ["get", "mm"],
            0.1,
            "rgba(56, 189, 248, 0.36)",
            2,
            "rgba(37, 99, 235, 0.48)",
            10,
            "rgba(109, 40, 217, 0.58)",
          ],
          "circle-blur": 0.65,
        },
      });
    }

    wxMarkersRef.current.forEach((mk) => mk.remove());
    wxMarkersRef.current = [];

    for (const p of weatherMap?.points || []) {
      const btn = buildStudioMarker(p, mode, te);
      const rainVal = Math.max(p.rain ?? 0, p.precipitation ?? 0);
      const cond = weatherMeta(p.weather_code, rainVal, te);
      const pop = document.createElement("div");
      pop.className = "wx-popup";
      const h = document.createElement("strong");
      h.textContent = `${p.is_center ? place : p.label} · ${cond.label}`;
      const d1 = document.createElement("div");
      d1.textContent = `${p.temp != null ? p.temp.toFixed(1) + "°C" : "–"} · ${
        te ? "వర్షం" : "Rain"
      }: ${rainVal.toFixed(1)} mm`;
      const d2 = document.createElement("small");
      d2.textContent = `${te ? "తేమ" : "Humidity"}: ${p.humidity ?? "–"}% · ${
        te ? "గాలి" : "Wind"
      }: ${p.wind_speed ?? "–"} km/h${
        p.pressure != null ? ` · ${Math.round(p.pressure)} hPa` : ""
      }`;
      pop.append(h, d1, d2);
      const popup = new ml.Popup({ offset: 14, closeButton: true }).setDOMContent(pop);
      const mk = new ml.Marker({ element: btn, anchor: "center" })
        .setLngLat([p.lon, p.lat])
        .setPopup(popup)
        .addTo(m);
      wxMarkersRef.current.push(mk);
    }
  }, [weatherMap, mode, activeRadarTile, styleReady, te, place]);

  const fiveDays = days.slice(0, 5);
  const allTemps = fiveDays.flatMap((d) =>
    [d.temp_min, d.temp_max].filter((v): v is number => v != null),
  );
  const minBound = allTemps.length ? Math.min(...allTemps) : 15;
  const maxBound = allTemps.length ? Math.max(...allTemps) : 35;
  const span = Math.max(1, maxBound - minBound);

  const timeLabel = activeRadarTime
    ? new Date(activeRadarTime * 1000).toLocaleString(te ? "te-IN" : "en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : te
      ? "ప్రత్యక్ష రాడార్"
      : "Live radar";

  const liveLayers: { id: StudioLayer; en: string; te: string; icon: typeof Broadcast }[] = [

    { id: "radar", en: "Radar", te: "రాడార్", icon: Broadcast },
  ];
  const forecastLayers: { id: StudioLayer; en: string; te: string; icon: typeof CloudRain }[] = [
    { id: "precipitation", en: "Precipitation", te: "వర్షపాతం", icon: CloudRain },
    { id: "wind", en: "Wind", te: "గాలి", icon: WindIcon },
    { id: "temperature", en: "Temperature", te: "ఉష్ణోగ్రత", icon: Thermometer },
    { id: "humidity", en: "Humidity", te: "తేమ", icon: Drop },
    { id: "pressure", en: "Pressure", te: "పీడనం", icon: Gauge },
  ];

  return (
    <section className="wx-studio" aria-label={te ? "ప్రత్యక్ష వాతావరణ పటం" : "Live weather map"}>
      <div className="wx-studio-canvas" ref={el} />

      {/* Left floating glass layer switcher (Zoom Earth style) */}
      <div className="wx-studio-left">
        <button
          type="button"
          className="wx-studio-fab"
          aria-expanded={panelOpen}
          aria-label={te ? "పట పొరలు" : "Map layers"}
          onClick={() => setPanelOpen((v) => !v)}
        >
          <List size={18} aria-hidden="true" />
          <span>{te ? "పటాలు" : "Maps"}</span>
        </button>
        {panelOpen && (
          <div className="wx-glass-panel" role="region" aria-label={te ? "వాతావరణ పొరలు" : "Weather layers"}>
            <div className="wx-panel-group">
              <span className="wx-panel-heading">{te ? "ప్రత్యక్ష పటాలు" : "LIVE MAPS"}</span>
              {liveLayers.map(({ id, en, te: teName, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={mode === id ? "wx-layer-btn active" : "wx-layer-btn"}
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                >
                  <Icon size={17} weight={mode === id ? "fill" : "regular"} aria-hidden="true" />
                  <span>{te ? teName : en}</span>
                </button>
              ))}
            </div>
            <div className="wx-panel-group">
              <span className="wx-panel-heading">{te ? "అంచనా పటాలు" : "FORECAST MAPS"}</span>
              {forecastLayers.map(({ id, en, te: teName, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={mode === id ? "wx-layer-btn active" : "wx-layer-btn"}
                  aria-pressed={mode === id}
                  onClick={() => setMode(id)}
                >
                  <Icon size={17} weight={mode === id ? "fill" : "regular"} aria-hidden="true" />
                  <span>{te ? teName : en}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right floating glass 5-day forecast card (Zoom Earth style) */}
      {forecastOpen && fiveDays.length > 0 && (
        <aside className="wx-glass-forecast" aria-label={te ? "5 రోజుల సూచన" : "5-day forecast"}>
          <div className="wx-forecast-head">
            <div>
              <strong>{place}</strong>
              <small>IST (UTC+5:30)</small>
            </div>
            <button
              type="button"
              className="wx-icon-btn"
              aria-label={te ? "సూచన మూసివేయండి" : "Close forecast"}
              onClick={() => setForecastOpen(false)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="wx-forecast-cols">
            <span>{te ? "రోజు" : "DAY"}</span>
            <span>{te ? "కనిష్టం" : "MIN"}</span>
            <span>{te ? "ఉష్ణోగ్రత" : "TEMP."}</span>
            <span>{te ? "గరిష్టం" : "MAX"}</span>
          </div>
          <div className="wx-forecast-rows">
            {fiveDays.map((d, i) => {
              const cond = weatherMeta(d.weather_code, d.rain, te);
              const tMin = d.temp_min ?? minBound;
              const tMax = d.temp_max ?? maxBound;
              const leftPct = ((tMin - minBound) / span) * 100;
              const widthPct = Math.max(12, ((tMax - tMin) / span) * 100);
              const dayName =
                i === 0
                  ? te
                    ? "ఈ రోజు"
                    : "Today"
                  : new Date(d.date).toLocaleDateString(te ? "te-IN" : "en-IN", {
                      weekday: "short",
                    });
              return (
                <div key={d.date} className="wx-forecast-row">
                  <span className="wx-fc-day">{dayName}</span>
                  <ForecastDayIcon kind={cond.kind} />
                  <span className="wx-fc-min">
                    {d.temp_min != null ? `${Math.round(d.temp_min)}°` : "–"}
                  </span>
                  <div className="wx-fc-bar-track" aria-hidden="true">
                    <div
                      className="wx-fc-bar-fill"
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <span className="wx-fc-max">
                    {d.temp_max != null ? `${Math.round(d.temp_max)}°` : "–"}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Right-edge floating controls */}
      <div className="wx-studio-tools" role="group" aria-label={te ? "పట సాధనాలు" : "Map tools"}>
        <button
          type="button"
          className={live ? "wx-tool-btn active" : "wx-tool-btn"}
          aria-pressed={live}
          aria-label={te ? "నా స్థానం ట్రాక్ చేయండి" : "Track my live location"}
          title={te ? "లైవ్ GPS" : "Live GPS"}
          onClick={onToggleTracking}
        >
          <Crosshair size={18} weight="bold" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="wx-tool-btn"
          aria-label={te ? "తాజాపరచండి" : "Refresh weather"}
          title={te ? "తాజాపరచండి" : "Refresh"}
          onClick={onRefresh}
        >
          <ArrowClockwise size={18} aria-hidden="true" />
        </button>
        {!forecastOpen && (
          <button
            type="button"
            className="wx-tool-btn"
            aria-label={te ? "5 రోజుల సూచన చూపు" : "Show 5-day forecast"}
            title={te ? "5 రోజుల సూచన" : "5-day forecast"}
            onClick={() => setForecastOpen(true)}
          >
            <Thermometer size={18} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="wx-tool-btn"
          aria-label={te ? "జూమ్ ఇన్" : "Zoom in"}
          onClick={() => mapRef.current?.zoomIn()}
        >
          <Plus size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="wx-tool-btn"
          aria-label={te ? "జూమ్ అవుట్" : "Zoom out"}
          onClick={() => mapRef.current?.zoomOut()}
        >
          <Minus size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Bottom center radar timeline playback bar */}
      <div className="wx-timeline" role="group" aria-label={te ? "రాడార్ టైమ్‌లైన్" : "Radar timeline"}>
        <button
          type="button"
          className="wx-tl-btn"
          disabled={frames.length < 2}
          aria-label={playing ? (te ? "ఆపు" : "Pause") : (te ? "ప్లే" : "Play")}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? <Pause size={17} weight="fill" aria-hidden="true" /> : <Play size={17} weight="fill" aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="wx-tl-btn"
          disabled={frames.length < 2}
          aria-label={te ? "మునుపటి ఫ్రేమ్" : "Previous frame"}
          onClick={() => {
            setPlaying(false);
            setFrameIdx((prev) => {
              const cur = prev >= 0 ? prev : frames.length - 1;
              return (cur - 1 + frames.length) % frames.length;
            });
          }}
        >
          <CaretLeft size={16} aria-hidden="true" />
        </button>
        <span className="wx-tl-time">{timeLabel}</span>
        <button
          type="button"
          className="wx-tl-btn"
          disabled={frames.length < 2}
          aria-label={te ? "తదుపరి ఫ్రేమ్" : "Next frame"}
          onClick={() => {
            setPlaying(false);
            setFrameIdx((prev) => {
              const cur = prev >= 0 ? prev : frames.length - 1;
              return (cur + 1) % frames.length;
            });
          }}
        >
          <CaretRight size={16} aria-hidden="true" />
        </button>
      </div>

      <div className={live ? "wx-live-pill active" : "wx-live-pill"}>
        <Crosshair size={14} weight="bold" aria-hidden="true" />
        <span>
          {place} · {lat.toFixed(3)}, {lon.toFixed(3)}
        </span>
      </div>

      {mapError && <small className="wx-studio-err" role="status">{mapError}</small>}
    </section>
  );
}
