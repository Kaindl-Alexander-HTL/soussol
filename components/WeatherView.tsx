'use client'

import Link from 'next/link'
import { MotionConfig, motion } from 'framer-motion'
import { WeatherBackdrop, WeatherIcon } from '@/components/WeatherBackdrop'
import type { LinzForecast, WeatherKind } from '@/lib/weather'

export type DayEvent = { slug: string; title: string; time: string; weather: { temperature: number; label: string; rainChance: number | null; kind: WeatherKind; isDay: boolean } | null }

const ease = [0.22, 1, 0.36, 1] as const
const panel = 'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md'

export function WeatherView({ forecast, today, dayNames, eventsByDay }: {
  forecast: LinzForecast
  today: string
  dayNames: Record<string, string>
  eventsByDay: Record<string, DayEvent[]>
}) {
  const low = Math.min(...forecast.days.map((day) => day.min))
  const high = Math.max(...forecast.days.map((day) => day.max))
  const span = Math.max(1, high - low)
  const eventDays = forecast.days.filter((day) => eventsByDay[day.date]?.length)

  return (
    <MotionConfig reducedMotion="user">
      <WeatherBackdrop kind={forecast.now.kind} isDay={forecast.now.isDay} />

      <div className="relative mx-auto w-full max-w-3xl px-6 pb-32 pt-32 sm:px-12 sm:pt-40">
        <Link href="/upcoming" className="mb-6 inline-flex min-h-11 items-center font-sans text-[12px] tracking-[0.25em] text-smoke uppercase transition-colors hover:text-paper">
          ← Upcoming
        </Link>
        <motion.section
          className="mb-10 text-center"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease }}
        >
          <h1 className="font-sans text-[12px] tracking-[0.4em] text-smoke uppercase">Linz<span className="sr-only"> weather</span></h1>
          <p className="mt-2 font-serif text-[clamp(5rem,20vw,8rem)] leading-none text-paper [font-variant-numeric:lining-nums]">
            {forecast.now.temperature}°
          </p>
          <p className="mt-3 font-sans text-base text-ash">{forecast.now.label}</p>
          <p className="mt-1 font-sans text-[13px] text-smoke">
            Feels like {forecast.now.feelsLike}° · H {forecast.days[0].max}° L {forecast.days[0].min}°
          </p>
        </motion.section>

        {/* Event days first: the reason this forecast exists. */}
        {eventDays.length > 0 && (
          <motion.section
            aria-labelledby="event-days"
            className={`${panel} mb-6 p-4`}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.1, ease }}
          >
            <h2 id="event-days" className="mb-2 font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">Event days</h2>
            <ul className="divide-y divide-white/10">
              {eventDays.flatMap((day) => eventsByDay[day.date].map((event) => {
                // At the start time; falls back to the whole day if that hour is missing.
                const w = event.weather
                const rain = w ? w.rainChance : day.rainChance
                return (
                <li key={event.slug}>
                  <Link href={`/event/${event.slug}`} className="flex min-h-14 items-center gap-4 py-2 transition-colors hover:text-paper">
                    <WeatherIcon kind={w?.kind ?? day.kind} isDay={w?.isDay ?? true} className="h-7 w-7 shrink-0 text-paper" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-sans text-[15px] leading-snug text-paper">{event.title}</span>
                      <span className="font-sans text-[12px] text-smoke">
                        {day.date === today ? 'Today' : dayNames[day.date]} · {w ? `at ${event.time}` : event.time} · {w?.label ?? day.label}{rain ? ` · ${rain}% rain` : ''}
                      </span>
                    </span>
                    <span className="font-sans text-[15px] text-paper tabular-nums">
                      {w ? `${w.temperature}°` : <>{day.max}° <span className="text-smoke">{day.min}°</span></>}
                    </span>
                    <span aria-hidden="true" className="text-smoke">→</span>
                  </Link>
                </li>
                )
              }))}
            </ul>
          </motion.section>
        )}

        {/* Next 24 hours */}
        <motion.section
          aria-label="Next 24 hours"
          className={`${panel} mb-6 p-4`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.15, ease }}
        >
          <ol tabIndex={0} aria-label="Hourly forecast" className="flex snap-x gap-1 overflow-x-auto pb-1 [scrollbar-width:none]">
            {forecast.hours.map((hour, i) => (
              <motion.li
                key={hour.time}
                className="flex w-14 shrink-0 snap-start flex-col items-center gap-2 py-2"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.25 + i * 0.03, ease }}
              >
                <span className="font-sans text-[12px] text-smoke">{i === 0 ? 'Now' : hour.time.slice(11, 13)}</span>
                <WeatherIcon kind={hour.kind} isDay={hour.isDay} className="h-6 w-6 text-paper" />
                <span className="h-3 font-sans text-[11px] text-ash">{hour.rainChance ? `${hour.rainChance}%` : ''}</span>
                <span className="font-sans text-[15px] text-paper tabular-nums">{hour.temperature}°</span>
              </motion.li>
            ))}
          </ol>
        </motion.section>

        {/* 10 days */}
        <motion.section
          aria-labelledby="ten-day"
          className={`${panel} px-4 pt-4`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease }}
        >
          <h2 id="ten-day" className="mb-1 font-sans text-[12px] tracking-[0.3em] text-smoke uppercase">10-day forecast</h2>
          <ul className="divide-y divide-white/10">
            {forecast.days.map((day, i) => (
              <motion.li
                key={day.date}
                className={`py-3 ${eventsByDay[day.date]?.length ? '-mx-2 rounded-xl bg-white/[0.06] px-2' : ''}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.4 + i * 0.05, ease }}
              >
                <div className="grid grid-cols-[4.5rem_2.5rem_1fr] items-center gap-x-3 sm:grid-cols-[5.5rem_3rem_1fr]">
                  <span className="whitespace-nowrap font-sans text-base text-paper">{day.date === today ? 'Today' : dayNames[day.date]}</span>
                  <span className="flex flex-col items-center">
                    <WeatherIcon kind={day.kind} className="h-6 w-6 text-paper" />
                    {day.rainChance ? <span className="font-sans text-[11px] text-ash">{day.rainChance}%</span> : null}
                  </span>
                  <span className="flex items-center gap-3 font-sans text-[14px] tabular-nums">
                    <span className="w-8 text-right text-smoke">{day.min}°</span>
                    <span className="relative h-1 flex-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
                      <motion.span
                        className="absolute inset-y-0 origin-left rounded-full bg-gradient-to-r from-sky-300/80 to-amber-200/80"
                        style={{ left: `${((day.min - low) / span) * 100}%`, right: `${((high - day.max) / span) * 100}%` }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.8, delay: 0.55 + i * 0.05, ease }}
                      />
                    </span>
                    <span className="w-8 text-paper">{day.max}°</span>
                  </span>
                </div>
                {(eventsByDay[day.date] ?? []).map((event) => (
                  <Link
                    key={event.slug}
                    href={`/event/${event.slug}`}
                    className="mt-2 flex min-h-11 items-center justify-between gap-4 rounded-xl border border-white/15 px-4 font-sans text-[13px] text-ash transition-colors hover:border-white/40 hover:text-paper"
                  >
                    <span>{event.time} · {event.title}</span>
                    <span aria-hidden="true">→</span>
                  </Link>
                ))}
              </motion.li>
            ))}
          </ul>
        </motion.section>
        <p className="mt-4 font-sans text-[12px] text-smoke">Forecast by Open-Meteo, updated every 30 minutes.</p>
      </div>
    </MotionConfig>
  )
}
