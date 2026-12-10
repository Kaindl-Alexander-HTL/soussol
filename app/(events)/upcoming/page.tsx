import type { Metadata } from 'next'
import Link from 'next/link'
import { getEventAccess } from '@/lib/events'
import { expirePastEvents } from '@/lib/expire-events'
import { formatVienna, viennaMonthKey } from '@/lib/date-time'
import { eventWeather } from '@/lib/weather'
import { WeatherIcon } from '@/components/WeatherBackdrop'

export const metadata: Metadata = { title: 'Upcoming — SOUS SOL' }

const SPORT_LABELS: Record<string, string> = {
  running: 'Running',
  cycling: 'Road cycling',
  volleyball: 'Volleyball',
  other: 'Other',
}

export default async function UpcomingPage() {
  await expirePastEvents()
  const { db, visibilities } = await getEventAccess()

  const { data: events } = await db
    .from('events')
    .select('id, slug, title, sport, starts_at, meeting_point, description, registration_enabled, visibility')
    .eq('status', 'upcoming')
    .in('visibility', visibilities)
    .order('starts_at', { ascending: true })

  const weather = new Map(await Promise.all((events ?? []).map(async (e) => [e.id, await eventWeather(e.starts_at)] as const)))
  const groups: { monthKey: string; events: NonNullable<typeof events> }[] = []
  for (const event of events ?? []) {
    const monthKey = viennaMonthKey(event.starts_at)
    const last = groups[groups.length - 1]
    if (last && last.monthKey === monthKey) {
      last.events.push(event)
    } else {
      groups.push({ monthKey, events: [event] })
    }
  }

  return (
    <div className="px-6 pb-32 pt-32 sm:pt-40 sm:px-12 md:px-20 lg:px-32">
      {!events?.length ? (
        <p className="font-serif italic text-2xl text-smoke">Soon.</p>
      ) : (
        <div className="flex flex-col gap-16 sm:gap-24">
          {groups.map(({ monthKey, events: monthEvents }) => (
            <section key={monthKey}>

              {/* Month header */}
              <h2
                className="opsz-display mb-4 sm:mb-6 font-serif italic leading-none text-paper/60 select-none"
                style={{ fontSize: 'clamp(2.8rem, 12vw, 9rem)' }}
              >
                {formatVienna(monthEvents[0].starts_at, 'MMMM')}
              </h2>

              {/* Event list */}
              <div className="flex flex-col divide-y divide-white/[0.06]">
                {monthEvents!.map((event) => {
                  const blurb = event.description?.split('\n\n')[0]?.trim() ?? ''
                  return (
                  <div key={event.id} className="group relative py-5 sm:py-7">
                    {/* The whole row opens the event; the weather link sits above it and opens the forecast. */}
                    <Link href={`/event/${event.slug}`} aria-label={event.title} className="absolute inset-0" />
                    {/* ── Mobile layout: gestackt ─────────────────────── */}
                    <div className="flex items-start justify-between gap-4 sm:hidden">
                      <div className="flex flex-col gap-1.5">
                        <span className="font-sans text-[12px] tracking-[0.2em] text-ash uppercase">
                          {formatVienna(event.starts_at, 'eeee, d MMM')}
                        </span>
                        <span
                          className="opsz-heading font-serif italic leading-tight text-paper"
                          style={{ fontSize: 'clamp(1.4rem, 6vw, 1.9rem)' }}
                        >
                          {event.title}
                        </span>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-sans text-[11px] tracking-[0.2em] text-smoke uppercase">
                            {SPORT_LABELS[event.sport] ?? event.sport}
                          </span>
                          {event.meeting_point && (
                            <>
                              <span className="text-mist text-[11px]">·</span>
                              <span className="font-sans text-[11px] tracking-[0.12em] text-smoke">
                                {event.meeting_point}
                              </span>
                            </>
                          )}
                          {weather.get(event.id) && (
                            <>
                              <span className="text-mist">·</span>
                              <Link href="/weather" title="Open the full forecast" className="relative z-10 font-sans text-[11px] tracking-[0.12em] text-ash underline-offset-4 transition-colors hover:text-paper hover:underline">
                                <WeatherIcon kind={weather.get(event.id)!.kind} isDay={weather.get(event.id)!.isDay} className="mr-1 inline h-4 w-4 -translate-y-px align-middle text-paper" />{weather.get(event.id)!.temperature}°C {weather.get(event.id)!.label}
                              </Link>
                            </>
                          )}
                          {event.visibility === 'outer' && (
                            <span className="border border-spark/40 px-1.5 py-0.5 font-sans text-[11px] tracking-[0.2em] text-spark uppercase">
                              Outer Circle
                            </span>
                          )}
                        </div>
                        {blurb && (
                          <p className="mt-1 line-clamp-2 font-sans text-[12px] leading-relaxed text-smoke">
                            {blurb}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 mt-1 font-sans text-sm text-smoke/60 transition-colors duration-300 group-hover:text-paper">
                        →
                      </span>
                    </div>

                    {/* ── Desktop layout: horizontal ───────────────────── */}
                    <div className="hidden sm:flex items-baseline gap-12">
                      <span className="w-36 shrink-0 font-sans text-[12px] tracking-[0.22em] text-ash uppercase">
                        {formatVienna(event.starts_at, 'eeee, d MMM')}
                      </span>
                      <div className="flex flex-1 flex-col gap-2">
                        <span
                          className="opsz-heading font-serif italic leading-tight text-paper transition-opacity duration-300 group-hover:opacity-70"
                          style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.4rem)' }}
                        >
                          {event.title}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="font-sans text-[12px] tracking-[0.22em] text-smoke uppercase">
                            {SPORT_LABELS[event.sport] ?? event.sport}
                          </span>
                          {event.meeting_point && (
                            <>
                              <span className="text-mist">·</span>
                              <span className="font-sans text-[12px] tracking-[0.15em] text-smoke">
                                {event.meeting_point}
                              </span>
                            </>
                          )}
                          {weather.get(event.id) && (
                            <>
                              <span className="text-mist">·</span>
                              <Link href="/weather" title="Open the full forecast" className="relative z-10 font-sans text-[12px] tracking-[0.15em] text-ash underline-offset-4 transition-colors hover:text-paper hover:underline">
                                <WeatherIcon kind={weather.get(event.id)!.kind} isDay={weather.get(event.id)!.isDay} className="mr-1 inline h-4 w-4 -translate-y-px align-middle text-paper" />{weather.get(event.id)!.temperature}°C {weather.get(event.id)!.label}
                              </Link>
                            </>
                          )}
                          {event.visibility === 'outer' && (
                            <span className="border border-spark/40 px-1.5 py-0.5 font-sans text-[11px] tracking-[0.2em] text-spark uppercase">
                              Outer Circle
                            </span>
                          )}
                        </div>
                        {blurb && (
                          <p className="mt-1 max-w-xl line-clamp-2 font-sans text-[13px] leading-relaxed text-smoke">
                            {blurb}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-sans text-sm text-smoke transition-colors duration-300 group-hover:text-paper">
                        →
                      </span>
                    </div>
                  </div>
                  )
                })}
              </div>

            </section>
          ))}
        </div>
      )}
    </div>
  )
}
