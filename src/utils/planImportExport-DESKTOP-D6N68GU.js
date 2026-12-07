/**
 * Training Plan Import/Export
 * Supports .fit, .tcx, .json formats
 * Uses guizang-sports FIT/KML parser patterns
 */

import { parseFitFile, parseKmlFile, parseActivityFile } from './fitParser.js'

/**
 * Custom plan schema:
 * {
 *   version: 1,
 *   name: string,
 *   description: string,
 *   startDate: 'YYYY-MM-DD',
 *   weeks: [
 *     {
 *       weekNumber: 1,
 *       days: [
 *         {
 *           dayOfWeek: 1, // 1=Mon
 *           date: 'YYYY-MM-DD',
 *           sessions: [
 *             {
 *               type: 'Run' | 'Ride' | 'Swim' | 'Strength' | 'Other',
 *               name: string,
 *               durationMinutes: number,
 *               distanceKm?: number,
 *               tss?: number,
 *               intensity: 'recovery' | 'easy' | 'moderate' | 'threshold' | 'vo2max' | 'neuromuscular',
 *               structure?: [
 *                 { type: 'warmup', durationMinutes, intensity },
 *                 { type: 'interval', durationMinutes, intensity, repeat },
 *                 { type: 'cooldown', durationMinutes, intensity },
 *               ],
 *               notes?: string,
 *             },
 *           ],
 *         },
 *       ],
 *     },
 *   ],
 * }
 */

export const PLAN_SCHEMA_VERSION = 1

/**
 * Export plan to JSON
 */
export function exportPlanToJSON(plan) {
  const exportData = {
    version: PLAN_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    plan: sanitizePlan(plan),
  }
  return JSON.stringify(exportData, null, 2)
}

/**
 * Import plan from JSON
 */
export function importPlanFromJSON(jsonString) {
  const data = JSON.parse(jsonString)
  if (data.version !== PLAN_SCHEMA_VERSION) {
    throw new Error(`Desteklenmeyen plan versiyonu: ${data.version}`)
  }
  return validatePlan(data.plan)
}

/**
 * Export plan to .fit (simplified - creates a structured FIT-like JSON for now)
 * Real FIT generation would need a FIT encoder library
 */
export function exportPlanToFIT(plan) {
  // For now, return structured data that can be converted
  // A real implementation would use a FIT encoder like 'fit-file-encoder'
  return {
    fileType: 'fit',
    mimeType: 'application/octet-stream',
    extension: '.fit',
    data: planToFITWorkouts(plan),
    note: 'Bu bir FIT şablonudur. Gerçek FIT dosyası oluşturmak için fit-file-encoder kütüphanesi gerekir.',
  }
}

/**
 * Export plan to .tcx (Training Center XML)
 */
export function exportPlanToTCX(plan) {
  const tcx = generateTCX(plan)
  return {
    fileType: 'tcx',
    mimeType: 'application/vnd.garmin.tcx+xml',
    extension: '.tcx',
    data: tcx,
  }
}

/**
 * Parse imported file based on extension
 */
export async function parseImportedFile(file) {
  const name = file.name.toLowerCase()
  if (name.endsWith('.json')) {
    const text = await file.text()
    return importPlanFromJSON(text)
  }
  if (name.endsWith('.fit')) {
    const arrayBuffer = await file.arrayBuffer()
    const fitFile = new File([arrayBuffer], file.name, { type: 'application/octet-stream' })
    const parsed = await parseActivityFile(fitFile)
    return fitToPlan(parsed)
  }
  if (name.endsWith('.tcx') || name.endsWith('.xml')) {
    const text = await file.text()
    return tcxToPlan(text)
  }
  if (name.endsWith('.kml')) {
    const kmlFile = new File([await file.text()], file.name, { type: 'application/vnd.google-earth.kml+xml' })
    const parsed = await parseActivityFile(kmlFile)
    return fitToPlan(parsed)
  }
  throw new Error('Desteklenmeyen dosya formatı. .json, .fit, .tcx, .kml kullanın.')
}

/**
 * Convert FIT activity to plan session
 */
function fitToPlan(parsed) {
  const { session, records } = parsed
  return {
    version: PLAN_SCHEMA_VERSION,
    name: `İçe aktarılan: ${session.sport} - ${session.startTime?.split('T')[0] || 'Tarihsiz'}`,
    description: `FIT/KML dosyasından içe aktarıldı: ${parsed.source}`,
    startDate: session.startTime?.split('T')[0] || new Date().toISOString().split('T')[0],
    weeks: [{
      weekNumber: 1,
      days: [{
        dayOfWeek: new Date(session.startTime || Date.now()).getDay() || 1,
        date: session.startTime?.split('T')[0] || new Date().toISOString().split('T')[0],
        sessions: [{
          type: session.sport.charAt(0).toUpperCase() + session.sport.slice(1),
          name: parsed.metadata?.provider || 'İçe Aktarılan Antrenman',
          durationMinutes: Math.round((session.totalTimerTime || session.totalElapsedTime || 0) / 60),
          distanceKm: session.totalDistance ? session.totalDistance / 1000 : undefined,
          tss: undefined,
          intensity: estimateIntensityFromSession(session),
          structure: [],
          notes: `Orijinal: ${parsed.format.toUpperCase()}, ${session.totalDistance ? Math.round(session.totalDistance/1000) + 'km' : ''}`,
        }],
      }],
    }],
  }
}

/**
 * Convert TCX to plan (simplified)
 */
function tcxToPlan(tcxString) {
  // Basic TCX parsing - would need full XML parser for production
  return {
    version: PLAN_SCHEMA_VERSION,
    name: 'TCX İçe Aktarım',
    description: 'TCX dosyasından içe aktarıldı',
    startDate: new Date().toISOString().split('T')[0],
    weeks: [{ weekNumber: 1, days: [] }],
  }
}

/**
 * Estimate intensity from session data
 */
function estimateIntensityFromSession(session) {
  if (!session.avgSpeed || !session.totalDistance) return 'easy'
  const pace = session.totalDistance / session.totalTimerTime * 3.6 // km/h
  if (session.sport === 'running') {
    if (pace > 14) return 'vo2max'
    if (pace > 12) return 'threshold'
    if (pace > 10) return 'moderate'
    return 'easy'
  }
  if (session.sport === 'cycling') {
    if (pace > 35) return 'vo2max'
    if (pace > 30) return 'threshold'
    if (pace > 25) return 'moderate'
    return 'easy'
  }
  return 'easy'
}

/**
 * Generate TCX XML for a plan
 */
function generateTCX(plan) {
  const today = new Date().toISOString().split('T')[0]
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
  xml += `<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n`
  xml += `  <Activities>\n`

  plan.weeks.forEach(week => {
    week.days.forEach(day => {
      day.sessions.forEach((session, idx) => {
        const id = `${plan.name}_W${week.weekNumber}_D${day.dayOfWeek}_S${idx}`
        xml += `    <Activity Sport="${mapSportToTCX(session.type)}">\n`
        xml += `      <Id>${day.date}T${String(idx).padStart(2,'0')}:00:00Z</Id>\n`
        xml += `      <Lap StartTime="${day.date}T${String(idx).padStart(2,'0')}:00:00Z">\n`
        xml += `        <TotalTimeSeconds>${session.durationMinutes * 60}</TotalTimeSeconds>\n`
        if (session.distanceKm) {
          xml += `        <DistanceMeters>${session.distanceKm * 1000}</DistanceMeters>\n`
        }
        xml += `        <Calories>0</Calories>\n`
        xml += `        <Intensity>Active</Intensity>\n`
        xml += `        <TriggerMethod>Manual</TriggerMethod>\n`
        xml += `      </Lap>\n`
        xml += `      <Notes>${escapeXml(session.notes || '')}</Notes>\n`
        xml += `    </Activity>\n`
      })
    })
  })

  xml += `  </Activities>\n`
  xml += `</TrainingCenterDatabase>`
  return xml
}

function mapSportToTCX(type) {
  const map = { Run: 'Running', Ride: 'Cycling', Swim: 'Swimming', Strength: 'Other', Other: 'Other' }
  return map[type] || 'Other'
}

function escapeXml(str) {
  return str.replace(/&/g, '&').replace(/</g, '<').replace(/>/g, '>').replace(/"/g, '"').replace(/'/g, '&apos;')
}

function sanitizePlan(plan) {
  return JSON.parse(JSON.stringify(plan))
}

function validatePlan(plan) {
  if (!plan.name || !plan.weeks || !Array.isArray(plan.weeks)) {
    throw new Error('Geçersiz plan yapısı: name ve weeks gerekli')
  }
  return plan
}

/**
 * Convert plan to FIT workout structure (for fit-file-encoder)
 */
function planToFITWorkouts(plan) {
  const workouts = []
  plan.weeks.forEach(week => {
    week.days.forEach(day => {
      day.sessions.forEach((session, idx) => {
        workouts.push({
          name: `${plan.name} - W${week.weekNumber} D${day.dayOfWeek}`,
          sport: mapSportToFIT(session.type),
          steps: buildWorkoutSteps(session),
        })
      })
    })
  })
  return workouts
}

function mapSportToFIT(type) {
  const map = { Run: 'running', Ride: 'cycling', Swim: 'swimming', Strength: 'strength_training', Other: 'generic' }
  return map[type] || 'generic'
}

function buildWorkoutSteps(session) {
  const steps = []
  if (session.structure && session.structure.length) {
    session.structure.forEach((step, i) => {
      steps.push({
        type: step.type === 'interval' ? 'interval' : step.type,
        duration: step.durationMinutes * 60,
        intensity: step.intensity,
        repeat: step.repeat || 1,
      })
    })
  } else {
    steps.push({
      type: 'warmup',
      duration: 10 * 60,
      intensity: 'easy',
    })
    steps.push({
      type: 'interval',
      duration: Math.max(10, session.durationMinutes - 20) * 60,
      intensity: session.intensity,
      repeat: 1,
    })
    steps.push({
      type: 'cooldown',
      duration: 10 * 60,
      intensity: 'recovery',
    })
  }
  return steps
}