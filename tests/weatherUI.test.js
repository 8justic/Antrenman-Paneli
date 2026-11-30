import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

test('Dashboard exposes weather forecast tab in the calendar/news group', async () => {
  const dashboard = await fs.readFile(path.resolve('src/components/Dashboard.jsx'), 'utf8')
  assert.ok(dashboard.includes("import WeatherForecast from './WeatherForecast'"))
  assert.ok(dashboard.includes("id: 'weather', label: 'Hava durumu'"))
  assert.ok(dashboard.includes('<WeatherForecast shareableMode={shareableMode} />'))

  const calendarGroup = dashboard.slice(
    dashboard.indexOf("id: 'calendar-news'"),
    dashboard.indexOf('const activityColumns'),
  )
  assert.ok(calendarGroup.includes("id: 'news'"))
  assert.ok(calendarGroup.includes("id: 'calendar'"))
  assert.ok(calendarGroup.indexOf("id: 'weather'") > calendarGroup.indexOf("id: 'calendar'"))
})

test('WeatherForecast uses browser geolocation with a safe offline fallback', async () => {
  const component = await fs.readFile(path.resolve('src/components/WeatherForecast.jsx'), 'utf8')
  assert.ok(component.includes("import { getWeatherForecast } from '../services/intervalsApi'"))
  assert.ok(component.includes("import './WeatherForecast.css'"))
  assert.ok(component.includes('navigator.geolocation.getCurrentPosition'))
  assert.ok(component.includes('Konum izni alınamadı'))
  assert.ok(component.includes('shareableMode'))
  assert.ok(component.includes('Paylaşılabilir sürüm çevrimdışı çalışır'))
  assert.ok(component.includes('role="alert"'))

  const api = await fs.readFile(path.resolve('src/services/intervalsApi.js'), 'utf8')
  assert.ok(api.includes('export async function getWeatherForecast'))
  assert.ok(api.includes('/api/weather'))

  const css = await fs.readFile(path.resolve('src/components/WeatherForecast.css'), 'utf8')
  assert.ok(css.includes('var(--color-bg-surface)'))
  assert.ok(css.includes('var(--color-text-secondary)'))
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(css), false, 'sabit renk kodu kullanılmamalı')
})
