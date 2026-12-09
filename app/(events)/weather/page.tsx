import type { Metadata } from 'next'
import Link from 'next/link'
import { getEventAccess } from '@/lib/events'
import { formatVienna } from '@/lib/date-time'
import { linzForecast } from '@/lib/weather'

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
  const low = Math.min(...forecast.days.map((day) => day.min))
  const high = Math.max(...forecast.days.map((day) => day.max))
  const span = Math.max(1, high - low)
  const eventsOn = (date: string) => (events ?? []).filter((event) => formatVienna(event.starts_at, 'yyyy-MM-dd') === date)

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pb-32 pt-32 sm:px-12 sm:pt-40">
      <section className="mb-14 text-center">
        <p className="font-sans text-[12px] tracking-[0.4em] text-smoke uppercase">Linz</p>
        <p className="mt-2 font-serif text-[clamp(5rem,20vw,8rem)] leading-none text-paper [font-variant-numeric:lining-nums]">{forecast.now.temperature}°</p>
        <p className="mt-3 font-sans text-base text-ash">{forecast.now.label}</p>
        <p className="mt-1 font-sans text-[13px] text-smoke">
          Feels like {forecast.now.feelsLike}° · H {forecast.days[0].max}° L {forecast.days[0].min}°
        </p>
      </section>

      <section aria-labelledby="ten-day">
        <h2 id="ten-day" className="mb-3 font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">10-day forecast</h2>
        <ul className="divide-y divide-white/10 border-y border-white/10">
          {forecast.days.map((day) => {
            const dayEvents = eventsOn(day.date)
            return (
              <li key={day.date} className="py-4">
                <div className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-4 sm:grid-cols-[6rem_10rem_1fr]">
                  <span className="font-sans text-base text-paper">
                    {day.date === today ? 'Today' : formatVienna(`${day.date}T12:00:00Z`, 'EEE d')}
                  </span>
                  <span className="font-sans text-[13px] text-ash">
                    {day.label}
                    {day.rainChance ? <span className="block text-smoke">{day.rainChance}% chance</span> : null}
                  </span>
                  <span className="flex items-center gap-3 font-sans text-[13px] tabular-nums">
                    <span className="w-8 text-right text-smoke">{day.min}°</span>
                    <span className="relative hidden h-1 flex-1 rounded-full bg-white/10 sm:block" aria-hidden="true">
                      <span
                        className="absolute inset-y-0 rounded-full bg-paper/70"
                        style={{ left: `${((day.min - low) / span) * 100}%`, right: `${((high - day.max) / span) * 100}%` }}
                      />
                    </span>
                    <span className="w-8 text-paper">{day.max}°</span>
                  </span>
                </div>
                {dayEvents.map((event) => (
                  <Link
                    key={event.slug}
                    href={`/event/${event.slug}`}
                    className="mt-2 flex min-h-11 items-center justify-between gap-4 border border-white/15 px-4 font-sans text-[13px] text-ash transition-colors hover:border-white/40 hover:text-paper"
                  >
                    <span>
                      {formatVienna(event.starts_at, 'HH:mm')} · {event.title}
                    </span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </li>
            )
          })}
        </ul>
        <p className="mt-4 font-sans text-[12px] text-smoke">Forecast by Open-Meteo, updated every 30 minutes.</p>
      </section>
    </div>
  )
}
