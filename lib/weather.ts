import { formatVienna } from './date-time.ts'

// shortcut: every event is in Linz, so one fixed spot; store coordinates per event if events move elsewhere.
const LINZ = { latitude: 48.3069, longitude: 14.2858 }
const FORECAST_DAYS = 15 // Open-Meteo answers 400 beyond 16 days

export type EventWeather = { temperature: number; label: string; rainChance: number | null }

type Hourly = { time: string[]; temperature_2m: number[]; weather_code: number[]; precipitation_probability: (number | null)[] }

// WMO weather codes as Open-Meteo documents them.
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

export function pickHour(hourly: Hourly, viennaHour: string): EventWeather | null {
  const i = hourly.time.indexOf(viennaHour)
  if (i === -1) return null
  return {
    temperature: Math.round(hourly.temperature_2m[i]),
    label: weatherLabel(hourly.weather_code[i]),
    rainChance: hourly.precipitation_probability[i] ?? null,
  }
}

/** Forecast for the event's start hour in Linz, or null when it is too far out, past, or the service fails. */
export async function eventWeather(startsAt: string, now = Date.now()): Promise<EventWeather | null> {
  const daysAhead = (new Date(startsAt).getTime() - now) / 86_400_000
  if (daysAhead < -0.5 || daysAhead > FORECAST_DAYS) return null

  const day = formatVienna(startsAt, 'yyyy-MM-dd')
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.search = new URLSearchParams({
    latitude: String(LINZ.latitude),
    longitude: String(LINZ.longitude),
    hourly: 'temperature_2m,weather_code,precipitation_probability',
    timezone: 'Europe/Vienna',
    start_date: day,
    end_date: day,
  }).toString()

  try {
    const response = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(3000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const json = (await response.json()) as { hourly: Hourly }
    return pickHour(json.hourly, formatVienna(startsAt, "yyyy-MM-dd'T'HH:00"))
  } catch (error) {
    // Weather is a nice-to-have: log it and show the event without it.
    console.error('[weather] forecast failed:', error)
    return null
  }
}
