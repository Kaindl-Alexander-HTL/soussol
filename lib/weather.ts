import { formatVienna } from './date-time.ts'

// shortcut: every event is in Linz, so one fixed spot; store coordinates per event if events move elsewhere.
const LINZ = { latitude: 48.3069, longitude: 14.2858 }
const FORECAST_DAYS = 15 // Open-Meteo answers 400 beyond 16 days

export type EventWeather = { temperature: number; label: string; rainChance: number | null }
export type EventDayWeather = EventWeather & { kind: WeatherKind; isDay: boolean; hours: HourForecast[] }

type Hourly = { time: string[]; temperature_2m: number[]; weather_code: number[]; precipitation_probability: (number | null)[] }

// WMO weather codes as Open-Meteo documents them.
// + 0 turns -0 into 0.
const degrees = (value: number) => Math.round(value) + 0

export function weatherLabel(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 2) return 'Partly cloudy'
  if (code === 3) return 'Overcast'
  if (code <= 48) return 'Fog'
  if (code <= 57) return 'Drizzle'
  if (code <= 67) return 'Rain'
  if (code <= 77) return 'Snow'
  if (code <= 82) return 'Showers'
  if (code <= 86) return 'Snow showers'
  return 'Thunderstorm'
}

export type WeatherKind = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm'

// Coarse groups that pick the icon and the animated backdrop.
export function weatherKind(code: number): WeatherKind {
  if (code <= 1) return 'clear'
  if (code <= 3) return 'cloudy'
  if (code <= 48) return 'fog'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95) return 'storm'
  return 'rain'
}

export function pickHour(hourly: Hourly, viennaHour: string): EventWeather | null {
  const i = hourly.time.indexOf(viennaHour)
  if (i === -1) return null
  return {
    temperature: degrees(hourly.temperature_2m[i]),
    label: weatherLabel(hourly.weather_code[i]),
    rainChance: hourly.precipitation_probability[i] ?? null,
  }
}

/** Hours from 2 h before the start to 2 h after the end (or start + 1 h), within the event day. */
export function eventWindow(hours: HourForecast[], startHour: string, endHour: string | null): HourForecast[] {
  const start = hours.findIndex((hour) => hour.time === startHour)
  if (start === -1) return []
  const end = endHour ? hours.findIndex((hour) => hour.time === endHour) : -1
  const last = Math.max(end, start + 1) + 2
  return hours.slice(Math.max(0, start - 2), last + 1)
}

/** Forecast for the event's start hour in Linz plus the hours around it, or null when it is too far out, past, or the service fails. */
export async function eventWeather(startsAt: string, endsAt: string | null = null, now = Date.now()): Promise<EventDayWeather | null> {
  const daysAhead = (new Date(startsAt).getTime() - now) / 86_400_000
  if (daysAhead < -0.5 || daysAhead > FORECAST_DAYS) return null

  const day = formatVienna(startsAt, 'yyyy-MM-dd')
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(LINZ.latitude),
    longitude: String(LINZ.longitude),
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    timezone: 'Europe/Vienna',
    start_date: day,
    end_date: day,
  }).toString()

  const json = await openMeteo<{ hourly: HourlyWithDay }>(url)
  const startHour = formatVienna(startsAt, "yyyy-MM-dd'T'HH:00")
  const atStart = json && pickHour(json.hourly, startHour)
  if (!json || !atStart) return null
  // An end on another day simply runs the window to midnight.
  const endHour = endsAt ? formatVienna(endsAt, "yyyy-MM-dd'T'HH:00") : null
  const hours = toHours(json.hourly)
  const startForecast = hours.find((h) => h.time === startHour)!
  return { ...atStart, kind: startForecast.kind, isDay: startForecast.isDay, hours: eventWindow(hours, startHour, endHour?.startsWith(day) ? endHour : null) }
}

export type DayForecast = { date: string; label: string; kind: WeatherKind; max: number; min: number; rainChance: number | null }
export type HourForecast = { time: string; temperature: number; kind: WeatherKind; isDay: boolean; rainChance: number | null }
export type LinzForecast = { now: { temperature: number; feelsLike: number; label: string; kind: WeatherKind; isDay: boolean }; hours: HourForecast[]; days: DayForecast[] }

type Daily = { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max: (number | null)[] }

type HourlyWithDay = Hourly & { is_day: number[] }

export function toHours(hourly: HourlyWithDay): HourForecast[] {
  return hourly.time.map((time, i) => ({
    time,
    temperature: degrees(hourly.temperature_2m[i]),
    kind: weatherKind(hourly.weather_code[i]),
    isDay: hourly.is_day[i] === 1,
    rainChance: hourly.precipitation_probability[i] ?? null,
  }))
}

export function toDays(daily: Daily): DayForecast[] {
  return daily.time.map((date, i) => ({
    date,
    label: weatherLabel(daily.weather_code[i]),
    kind: weatherKind(daily.weather_code[i]),
    max: degrees(daily.temperature_2m_max[i]),
    min: degrees(daily.temperature_2m_min[i]),
    rainChance: daily.precipitation_probability_max[i] ?? null,
  }))
}

/** Current weather plus the next 10 days in Linz, or null when the service fails. */
export async function linzForecast(): Promise<LinzForecast | null> {
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(LINZ.latitude),
    longitude: String(LINZ.longitude),
    current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    forecast_hours: '24',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'Europe/Vienna',
    forecast_days: '10',
  }).toString()
  const json = await openMeteo<{ current: { temperature_2m: number; apparent_temperature: number; weather_code: number; is_day: number }; hourly: HourlyWithDay; daily: Daily }>(url)
  if (!json) return null
  return {
    now: {
      temperature: degrees(json.current.temperature_2m),
      feelsLike: degrees(json.current.apparent_temperature),
      label: weatherLabel(json.current.weather_code),
      kind: weatherKind(json.current.weather_code),
      isDay: json.current.is_day === 1,
    },
    hours: toHours(json.hourly),
    days: toDays(json.daily),
  }
}

async function openMeteo<T>(url: URL): Promise<T | null> {
  try {
    const response = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(3000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return (await response.json()) as T
  } catch (error) {
    // Weather is a nice-to-have: log it and show the page without it.
    console.error('[weather] forecast failed:', error)
    return null
  }
}
