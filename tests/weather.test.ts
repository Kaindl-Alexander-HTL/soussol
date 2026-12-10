import assert from 'node:assert/strict'
import test from 'node:test'
import { eventWeather, pickHour, weatherLabel } from '../lib/weather.ts'

test('weather codes map to labels', () => {
  assert.equal(weatherLabel(0), 'Clear')
  assert.equal(weatherLabel(63), 'Rain')
  assert.equal(weatherLabel(95), 'Thunderstorm')
})

test('picks the forecast for the event hour', () => {
  const hourly = { time: ['2026-12-12T09:00', '2026-12-12T10:00'], temperature_2m: [1.2, 3.6], weather_code: [3, 61], precipitation_probability: [10, 70] }
  assert.deepEqual(pickHour(hourly, '2026-12-12T10:00'), { temperature: 4, label: 'Rain', rainChance: 70 })
  assert.equal(pickHour(hourly, '2026-12-12T18:00'), null)
})

test('no request for events beyond the forecast range or in the past', async () => {
  const now = Date.parse('2026-12-09T08:00:00Z')
  assert.equal(await eventWeather('2027-01-20T09:00:00Z', now), null)
  assert.equal(await eventWeather('2026-12-01T09:00:00Z', now), null)
})

test('daily forecast rounds temperatures and keeps the date', async () => {
  const { toDays } = await import('../lib/weather.ts')
  const days = toDays({ time: ['2026-12-09'], weather_code: [71], temperature_2m_max: [1.7], temperature_2m_min: [-0.4], precipitation_probability_max: [100] })
  assert.deepEqual(days, [{ date: '2026-12-09', label: 'Snow', kind: 'snow', max: 2, min: 0, rainChance: 100 }])
})

test('weather kinds group the codes for icons and backdrop', async () => {
  const { weatherKind } = await import('../lib/weather.ts')
  assert.deepEqual([0, 2, 45, 61, 71, 80, 86, 95].map(weatherKind), ['clear', 'cloudy', 'fog', 'rain', 'snow', 'rain', 'snow', 'storm'])
})
