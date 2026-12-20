"use client";
import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { api, Day } from "./lib";
type Point = { lat: number; lon: number };
type Layer = { points?: Point[]; updated: string; scenes?: string[] };
export function Field({
  point,
  place,
  pin,
  path,
  farm = false,
}: {
  point: Point;
  place: string;
  pin?: (p: Point) => void;
  path?: Point[];
  farm?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    cb = useRef(pin);
  const [error, fail] = useState(""),
    [layer, select] = useState(""),
    [info, setInfo] = useState<Layer>();
  const { lat, lon } = point;
  useEffect(() => {
    cb.current = pin;
  }, [pin]);
  useEffect(() => {
    let disposed = false;
    let destroy = () => {};
    import("maplibre-gl")
      .then(({ Map, Marker }) => {
        if (!el.current || disposed) return;
        const fallback = "https://tiles.openfreemap.org/styles/liberty";
        const m = new Map({
          attributionControl: { compact: true },
          container: el.current,
          center: [lon, lat],
          zoom: path ? 4 : 9,
          style: process.env.NEXT_PUBLIC_MAP_STYLE_URL || {
            version: 8,
            sources: {
              base: {
                type: "raster",
                tiles: [location.origin + "/api/tiles/{z}/{x}/{y}"],
                tileSize: 256,
                attribution:
                  '© <a href="https://www.maptiler.com/copyright/">MapTiler</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
              },
            },
            layers: [{ id: "base", type: "raster", source: "base" }],
          },
        });
        destroy = () => m.remove();
        let tried = false;
        m.on("error", () => {
          if (!tried) {
            tried = true;
            m.setStyle(fallback);
          } else fail("Map unavailable");
        });
        const color = getComputedStyle(
          document.documentElement,
        ).getPropertyValue("--blue");
        const marker = new Marker({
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
        m.on("click", (e) =>
          cb.current?.({ lat: e.lngLat.lat, lon: e.lngLat.wrap().lng }),
        );
        m.on("style.load", () => {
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
  }, [lat, lon, path, info]);
  return (
    <>
      <div className="map">
        <div className="h-full" ref={el} />
        <span className="chip">{place}</span>
      </div>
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
              <option value="wind">Windy</option>
              <option value="rain">Rain / వర్షం</option>
              <option value="fires">NASA FIRMS</option>
              <option value="satellite">Sentinel-1</option>
            </select>
            {info && (
              <small>
                {layer === "fires"
                  ? "NASA FIRMS NOAA-20 · " + info.points?.length + " nearby detections / సమీప గుర్తింపులు · 24 h · latest regional observation / ప్రాంతీయ సమయం"
                  : "Copernicus · " +
                    info.scenes?.join(", ") +
                    " · Flood extent unavailable"}{" "}
                · {info.updated}
              </small>
            )}
            {["wind", "rain"].includes(layer) && (
              <Wind lat={lat} lon={lon} layer={layer} />
            )}
          </div>
        </details>
      )}
    </>
  );
}
function Wind({ lat, lon, layer }: Point & { layer: string }) {
  const key = process.env.NEXT_PUBLIC_WINDY_API_KEY;
  if (!key) return <p>Windy unavailable</p>;
  const config = JSON.stringify({ key, lat, lon, zoom: 7 }).replaceAll(
    "<",
    "\\u003c",
  );
  return (
    <iframe
      title="Windy"
      className="w-full h-64"
      sandbox="allow-scripts"
      srcDoc={
        '<style>html,body,#windy{height:100%;margin:0}</style><div id="windy"></div><script src="https://unpkg.com/leaflet@1.4.0/dist/leaflet.js"></script><script src="https://api.windy.com/assets/map-forecast/libBoot.js"></script><script>if(window.windyInit)windyInit(' +
        config +
        ',api=>api.store.set("overlay","' +
        layer +
        '"));else document.body.textContent="Windy unavailable"</script>'
      }
    />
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
