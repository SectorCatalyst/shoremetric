"use client";

import { animate, createScope } from "animejs";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertTriangle, Check, Copy, Crosshair, LoaderCircle, LocateFixed, RefreshCw, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { encodeBrief, findWindows, normalizeHourly, operationPresets, pointScore, type HourPoint, type Thresholds } from "@/lib/forecast";

type OperationKey = keyof typeof operationPresets;
type LocationInfo = { name: string; region: string; latitude: number; longitude: number; timezone: string };

function timeLabel(value: string) { return new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
function dayLabel(value: string) { return new Date(value).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }).toUpperCase(); }
function weatherLabel(code: number) {
  if (code === 0) return "CLEAR";
  if (code <= 3) return "CLOUD LAYER";
  if (code <= 48) return "LOW VISIBILITY";
  if (code <= 67) return "RAIN";
  if (code <= 77) return "SNOW";
  if (code <= 82) return "SHOWERS";
  return "CONVECTIVE";
}

function SignalLogo() { return <span className="signal-logo" aria-hidden="true"><i /><i /><i /></span>; }

function Horizon({ points, thresholds }: { points: HourPoint[]; thresholds: Thresholds }) {
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const display = points.slice(0, 30);
  const maxGust = Math.max(...display.map((point) => point.gust), thresholds.gust, 1);
  const path = display.map((point, index) => `${index ? "L" : "M"} ${(index / Math.max(display.length - 1, 1)) * 1000} ${220 - (point.gust / maxGust) * 180}`).join(" ");
  const thresholdY = 220 - (thresholds.gust / maxGust) * 180;

  useEffect(() => {
    if (!root.current || reduce) return;
    const scope = createScope({ root }).add(() => {
      animate(".sweep", { translateX: [0, 1000], duration: 4200, loop: true, ease: "linear" });
      animate(".gust-path", { strokeDashoffset: [1, 0], duration: 1200, ease: "out(3)" });
    });
    return () => scope.revert();
  }, [points, reduce]);

  return <div className="horizon" ref={root}>
    <div className="horizon-head"><span>CONDITION HORIZON / NEXT 30H</span><span>GUST LIMIT {thresholds.gust} KM/H</span></div>
    <svg viewBox="0 0 1000 245" preserveAspectRatio="none" aria-label="Forecast gust horizon">
      <defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8cd8ff" stopOpacity=".22" /><stop offset="1" stopColor="#8cd8ff" stopOpacity="0" /></linearGradient></defs>
      {[40, 100, 160, 220].map((y) => <line key={y} x1="0" x2="1000" y1={y} y2={y} className="gridline" />)}
      <line x1="0" x2="1000" y1={thresholdY} y2={thresholdY} className="limit-line" />
      <path d={`${path} L 1000 230 L 0 230 Z`} className="horizon-fill" />
      <path pathLength="1" d={path} className="gust-path" />
      <line className="sweep" x1="0" x2="0" y1="20" y2="230" />
    </svg>
    <div className="horizon-time">{display.filter((_, index) => index % 5 === 0).map((point) => <span key={point.time}>{timeLabel(point.time)}</span>)}</div>
  </div>;
}

function ThresholdInput({ label, value, unit, min, max, onChange }: { label: string; value: number; unit: string; min: number; max: number; onChange: (value: number) => void }) {
  return <label className="threshold"><span>{label}</span><div><input type="range" min={min} max={max} value={value} onChange={(event) => onChange(Number(event.target.value))} /><output>{value}<small>{unit}</small></output></div></label>;
}

export default function Home() {
  const [place, setPlace] = useState("Tofino, British Columbia");
  const [operation, setOperation] = useState<OperationKey>("survey");
  const [thresholds, setThresholds] = useState<Thresholds>(operationPresets.survey.thresholds);
  const [points, setPoints] = useState<HourPoint[]>([]);
  const [location, setLocation] = useState<LocationInfo | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [copied, setCopied] = useState(false);
  const reduce = useReducedMotion();

  const loadForecast = useCallback(async (query: string) => {
    if (!query.trim()) return;
    setStatus("loading"); setError("");
    try {
      const geocode = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=1&language=en&format=json`);
      if (!geocode.ok) throw new Error("The location service did not respond.");
      const geo = await geocode.json();
      const hit = geo.results?.[0];
      if (!hit) throw new Error("No matching coastal location was found. Try a nearby city or region.");
      const parameters = new URLSearchParams({ latitude: String(hit.latitude), longitude: String(hit.longitude), hourly: "temperature_2m,precipitation_probability,weather_code,wind_speed_10m,wind_gusts_10m,is_day", wind_speed_unit: "kmh", timezone: "auto", forecast_days: "3" });
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${parameters}`);
      if (!response.ok) throw new Error("The forecast service did not respond.");
      const forecast = await response.json();
      const now = Date.now() - 60 * 60 * 1000;
      setPoints(normalizeHourly(forecast.hourly).filter((point) => new Date(point.time).getTime() >= now));
      setLocation({ name: hit.name, region: [hit.admin1, hit.country_code].filter(Boolean).join(" / "), latitude: hit.latitude, longitude: hit.longitude, timezone: forecast.timezone_abbreviation || hit.timezone });
      setUpdatedAt(new Date()); setStatus("ready");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Forecast unavailable."); setStatus("error"); }
  }, []);

  useEffect(() => { requestAnimationFrame(() => { void loadForecast("Tofino, British Columbia"); }); }, [loadForecast]);

  const windows = useMemo(() => findWindows(points, thresholds), [points, thresholds]);
  const current = points[0];
  const visible = points.slice(0, 18);

  function chooseOperation(key: OperationKey) { setOperation(key); setThresholds({ ...operationPresets[key].thresholds }); }
  function setThreshold<K extends keyof Thresholds>(key: K, value: Thresholds[K]) { setThresholds((currentValues) => ({ ...currentValues, [key]: value })); }
  async function copyBrief() {
    const url = `${window.location.origin}${window.location.pathname}?${encodeBrief(place, operation, thresholds)}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { window.prompt("Copy operational brief", url); }
  }

  return <main>
    <header className="console-header">
      <a href="#top" className="brand"><SignalLogo /><strong>SHOREMETRIC</strong><span>OPS / WEATHER</span></a>
      <div className="system-status"><i /> LIVE FORECAST FEED</div>
      <a className="contact" href="mailto:ops@shoremetric.com">CONTACT OPS ↗</a>
    </header>

    <section className="command" id="top">
      <div className="command-copy"><p className="micro">COASTAL OPERATIONS / DECISION SUPPORT</p><h1>Find the workable<br /><span>weather window.</span></h1><p>Live wind, gust, precipitation and daylight analysis for work near the water. Set the limits. See the opening.</p></div>
      <form className="location-command" onSubmit={(event) => { event.preventDefault(); void loadForecast(place); }}>
        <label><span>OPERATION LOCATION</span><div><LocateFixed size={17} /><input value={place} onChange={(event) => setPlace(event.target.value.slice(0, 100))} placeholder="Search city or coast" /><button type="submit" disabled={status === "loading"}>{status === "loading" ? <LoaderCircle className="spin" size={17} /> : "SCAN"}</button></div></label>
        <div className="operation-tabs" role="group" aria-label="Operation type">{(Object.keys(operationPresets) as OperationKey[]).map((key) => <button key={key} type="button" aria-pressed={operation === key} onClick={() => chooseOperation(key)}><span>0{(Object.keys(operationPresets) as OperationKey[]).indexOf(key) + 1}</span>{operationPresets[key].label}</button>)}</div>
      </form>
    </section>

    <AnimatePresence mode="wait">
      {status === "loading" && <motion.section className="loading-state" key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Crosshair className="radar" size={42} /><span>ACQUIRING FORECAST GRID</span></motion.section>}
      {status === "error" && <motion.section className="error-state" key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}><AlertTriangle size={22} /><div><strong>FEED INTERRUPTED</strong><p>{error}</p></div><button onClick={() => void loadForecast(place)}><RefreshCw size={14} /> RETRY</button></motion.section>}
      {status === "ready" && location && current && <motion.div key="data" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: .35 }}>
        <section className="telemetry-strip">
          <div className="place-readout"><span>ACTIVE GRID</span><strong>{location.name}</strong><small>{location.region} / {location.latitude.toFixed(3)}° {location.longitude.toFixed(3)}°</small></div>
          <div><span>WIND</span><strong>{Math.round(current.wind)}</strong><small>KM/H</small></div>
          <div><span>GUST</span><strong>{Math.round(current.gust)}</strong><small>KM/H</small></div>
          <div><span>RAIN</span><strong>{Math.round(current.precipitation)}</strong><small>% PROB.</small></div>
          <div><span>AIR</span><strong>{Math.round(current.temperature)}°</strong><small>CELSIUS</small></div>
          <div className={pointScore(current, thresholds) > 0 ? "go" : "hold"}><span>NOW</span><strong>{pointScore(current, thresholds) > 0 ? "GO" : "HOLD"}</strong><small>{weatherLabel(current.weatherCode)}</small></div>
        </section>

        <Horizon points={points} thresholds={thresholds} />

        <section className="operations-grid">
          <aside className="limits-panel">
            <div className="panel-title"><SlidersHorizontal size={15} /><span>OPERATION LIMITS</span><small>{operationPresets[operation].label}</small></div>
            <ThresholdInput label="SUSTAINED WIND" value={thresholds.wind} unit="KM/H" min={5} max={50} onChange={(value) => setThreshold("wind", value)} />
            <ThresholdInput label="MAXIMUM GUST" value={thresholds.gust} unit="KM/H" min={10} max={70} onChange={(value) => setThreshold("gust", value)} />
            <ThresholdInput label="RAIN PROBABILITY" value={thresholds.precipitation} unit="%" min={0} max={100} onChange={(value) => setThreshold("precipitation", value)} />
            <ThresholdInput label="MINIMUM AIR TEMP" value={thresholds.minTemp} unit="°C" min={-20} max={20} onChange={(value) => setThreshold("minTemp", value)} />
            <button className="copy-brief" onClick={copyBrief}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "BRIEF COPIED" : "COPY SHAREABLE BRIEF"}</button>
          </aside>

          <div className="windows-panel">
            <div className="panel-title"><Crosshair size={15} /><span>QUALIFYING WINDOWS</span><small>MINIMUM 2 CONSECUTIVE HOURS</small></div>
            {windows.length ? windows.slice(0, 5).map((window, index) => <article className="window-row" key={`${window.start}-${window.end}`}>
              <div className="window-rank">0{index + 1}</div><div><span>{dayLabel(window.start)}</span><strong>{timeLabel(window.start)}—{timeLabel(window.end)}</strong></div><div><span>DURATION</span><strong>{window.hours}H</strong></div><div><span>CONFIDENCE</span><strong>{window.score}%</strong></div><i style={{ "--score": `${window.score}%` } as React.CSSProperties} />
            </article>) : <div className="no-window"><AlertTriangle size={20} /><strong>NO WINDOW INSIDE CURRENT LIMITS</strong><p>Relax a threshold or check the next forecast cycle.</p></div>}
          </div>
        </section>

        <section className="hour-grid"><div className="panel-title"><span>HOURLY FIELD</span><small>ALL TIMES {location.timezone}</small></div><div className="hour-scroll">{visible.map((point) => <article key={point.time} className={pointScore(point, thresholds) > 0 ? "suitable" : ""}><span>{timeLabel(point.time)}</span><b>{Math.round(point.gust)}</b><small>GUST</small><i /><em>{point.precipitation}% RAIN</em></article>)}</div></section>
        <div className="data-note">FORECAST UPDATED {updatedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · DATA: OPEN-METEO · MODEL OUTPUT CHANGES BETWEEN RUNS</div>
      </motion.div>}
    </AnimatePresence>

    <footer><div><SignalLogo /><strong>SHOREMETRIC</strong></div><p>Decision support for planning only. Not a navigation, marine safety or emergency-warning service. Verify official local forecasts and operating procedures before deployment.</p><nav><Link href="/privacy/">PRIVACY</Link><Link href="/terms/">TERMS</Link><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">DATA SOURCE ↗</a></nav></footer>
  </main>;
}
