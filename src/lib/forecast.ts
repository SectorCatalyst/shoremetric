export type Thresholds = { wind: number; gust: number; precipitation: number; minTemp: number };
export type HourPoint = { time: string; temperature: number; wind: number; gust: number; precipitation: number; weatherCode: number; daylight: boolean };
export type Window = { start: string; end: string; hours: number; score: number };

export const operationPresets = {
  survey: { label: "Coastal survey", thresholds: { wind: 28, gust: 42, precipitation: 55, minTemp: 0 } },
  drone: { label: "Drone capture", thresholds: { wind: 18, gust: 28, precipitation: 20, minTemp: 2 } },
  lift: { label: "Small-vessel lift", thresholds: { wind: 22, gust: 34, precipitation: 65, minTemp: -5 } },
} as const;

export function isSuitable(point: HourPoint, thresholds: Thresholds) {
  return point.daylight && point.wind <= thresholds.wind && point.gust <= thresholds.gust && point.precipitation <= thresholds.precipitation && point.temperature >= thresholds.minTemp;
}

export function pointScore(point: HourPoint, thresholds: Thresholds) {
  if (!isSuitable(point, thresholds)) return 0;
  const windMargin = Math.max(0, 1 - point.wind / Math.max(thresholds.wind, 1));
  const gustMargin = Math.max(0, 1 - point.gust / Math.max(thresholds.gust, 1));
  const rainMargin = Math.max(0, 1 - point.precipitation / 100);
  return Math.round((windMargin * 0.4 + gustMargin * 0.35 + rainMargin * 0.25) * 100);
}

export function findWindows(points: HourPoint[], thresholds: Thresholds): Window[] {
  const windows: Window[] = [];
  let current: HourPoint[] = [];
  const close = () => {
    if (current.length >= 2) {
      windows.push({
        start: current[0].time,
        end: current[current.length - 1].time,
        hours: current.length,
        score: Math.round(current.reduce((sum, point) => sum + pointScore(point, thresholds), 0) / current.length),
      });
    }
    current = [];
  };
  points.forEach((point, index) => {
    const previous = points[index - 1];
    const sequential = !previous || new Date(point.time).getTime() - new Date(previous.time).getTime() <= 60 * 60 * 1000;
    if (isSuitable(point, thresholds) && sequential) current.push(point);
    else { close(); if (isSuitable(point, thresholds)) current.push(point); }
  });
  close();
  return windows.sort((a, b) => b.score - a.score || b.hours - a.hours);
}

type ApiHourly = {
  time: string[];
  temperature_2m: number[];
  precipitation_probability: number[];
  wind_speed_10m: number[];
  wind_gusts_10m: number[];
  weather_code: number[];
  is_day: number[];
};

export function normalizeHourly(hourly: ApiHourly): HourPoint[] {
  return hourly.time.map((time, index) => ({
    time,
    temperature: hourly.temperature_2m[index],
    precipitation: hourly.precipitation_probability[index],
    wind: hourly.wind_speed_10m[index],
    gust: hourly.wind_gusts_10m[index],
    weatherCode: hourly.weather_code[index],
    daylight: hourly.is_day[index] === 1,
  }));
}

export function encodeBrief(place: string, operation: string, thresholds: Thresholds) {
  return new URLSearchParams({ place, operation, wind: String(thresholds.wind), gust: String(thresholds.gust), rain: String(thresholds.precipitation), min: String(thresholds.minTemp) }).toString();
}
