import type { Metadata } from 'next'
import { getEventAccess } from '@/lib/events'
import { formatVienna } from '@/lib/date-time'
import { linzForecast } from '@/lib/weather'
import { WeatherView, type DayEvent } from '@/components/WeatherView'

export const metadata: Metadata = { title: 'Weather — SOUS SOL' }

export default async function WeatherPage() {
  const { db, visibilities } = await getEventAccess()
  const [forecast, { data: events }] = await Promise.all([
    linzForecast(),
    db
      .from('events')
      .select('slug, title, starts_at')
      .eq('status', 'upcoming')
      .in('visibility', visibilities)
      .order('starts_at', { ascending: true }),
  ])

  if (!forecast) {
    return (
      <div className="px-6 pb-32 pt-32 sm:px-12 sm:pt-40 md:px-20 lg:px-32">
        <h1 className="font-serif italic text-4xl text-paper">Weather.</h1>
        <p className="mt-4 font-sans text-sm text-smoke">The forecast is not available right now. Try again in a bit.</p>
      </div>
    )
  }

  const today = formatVienna(new Date().toISOString(), 'yyyy-MM-dd')
  // Day names and event times are formatted here so server and browser agree on the Vienna time zone.
  const dayNames = Object.fromEntries(forecast.days.map((day) => [day.date, formatVienna(`${day.date}T12:00:00Z`, 'EEE d')]))
  const eventsByDay: Record<string, DayEvent[]> = {}
  for (const event of events ?? []) {
    const day = formatVienna(event.starts_at, 'yyyy-MM-dd')
    ;(eventsByDay[day] ??= []).push({ slug: event.slug, title: event.title, time: formatVienna(event.starts_at, 'HH:mm') })
  }

  return <WeatherView forecast={forecast} today={today} dayNames={dayNames} eventsByDay={eventsByDay} />
}
