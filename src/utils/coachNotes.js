/**
 * LLM-Powered Coach Notes
 * Generates structured training insights from weekly summary + fitness trends + wellness + race calendar
 * Supports local (Ollama/vLLM via freellmapi) or remote (OpenAI-compatible) endpoints
 *
 * API anahtarı masaüstü/yerel sunucuda şifreli saklanır. İstemci yalnızca
 * yapılandırmanın var olup olmadığını görür; LLM çağrıları yerel API üzerinden
 * proxy'lenir (CSP/CORS engellerini aşmak için).
 */

import { requestDashboardApi } from '../services/intervalsApi.js'
import { toModelsEndpoint } from '../../server/coachLlm.js'
import {
  filterWeekActivities,
  getDefaultSummaryRange,
} from './weeklySummary.js'

const DEFAULT_PROMPT_TEMPLATE = `Sen deneyimli bir antrenman koçusun. Sporculuk verilerini analiz edip, yapıcı, eyleme geçirilebilir ve kişiselleştirilmiş notlar üret.

**Veri Kümesi:**
{{DATA_SUMMARY}}

**Çıktı Formatı (Markdown):**
## 🎯 Haftanın Odak Noktaları
- [1-3 madde: En kritik öncelikler]

## ⚠️ Risk İşaretleri
- [0-2 madde: Yaralanma/overtraining riski, veri boşlukları, uyku/stres]

## 📋 Önerilen Antrenmanlar (Haftalık)
| Gün | Tür | Süre | Yoğunluk | Açıklama |
|-----|-----|------|----------|----------|
| Pazartesi | ... | ... | ... | ... |

## 💡 Teknik İpuçları
- [1-2 madde: Teknik/form, kadans, beslenme, recovery]

## 📈 Uzun Vadeli Perspektif
- [1 madde: Mevsimsel hedeflere doğru yol haritası]

**Kurallar:**
- Türkçe, samimi ama profesyonel ton
- Verilere dayan, uydurma yapma
- "Yapmalısın" yerine "Öneririm" / "Değerlendirebilirsin" dili
- Maks 400 kelime
- Boş/eksik veri için "Veri yetersiz" de, uydurma`;

// Default local LLM endpoint (freellmapi / Ollama)
const DEFAULT_LOCAL_ENDPOINT = 'http://localhost:11434/v1/chat/completions';

const COACH_CONFIG_PATH = '/api/coach/config'
const COACH_MODELS_PATH = '/api/coach/models'
const COACH_TEST_PATH = '/api/coach/test'
const COACH_COMPLETE_PATH = '/api/coach/complete'

const NON_CHAT_MODEL_PATTERN = /(embed|embedding|rerank|clip|guard|safety|topic-control|detector|pii|calibration|nemoretriever|riva-translate|starcoder|decider)/i

/**
 * Model kimliğine bakarak sohbet tamamlamaya uygun olup olmadığını tahmin eder.
 * Sağlayıcılar yetenek bilgisi vermediği için bilinen embedding/guard modelleri
 * listede sona alınır ve arayüzde "sohbet dışı" olarak işaretlenir.
 */
export function isLikelyChatModel(modelId) {
  const id = String(modelId || '').trim()
  if (!id) return false
  return !NON_CHAT_MODEL_PATTERN.test(id)
}

export function sortCoachModels(models) {
  if (!Array.isArray(models)) return []
  return [...models].sort((a, b) => {
    const aChat = isLikelyChatModel(a)
    const bChat = isLikelyChatModel(b)
    if (aChat !== bChat) return aChat ? -1 : 1
    return String(a).localeCompare(String(b))
  })
}

const LOCAL_STORAGE_KEYS = {
  endpoint: 'coach_llm_endpoint',
  apiKey: 'coach_llm_api_key',
  model: 'coach_llm_model',
}

let cache = new Map();
const CACHE_TTL = 1000 * 60 * 30; // 30 minutes
let serverMode = null; // null = henüz bilinmiyor, true = yerel API var, false = yok

function isShareableMode() {
  return globalThis.window?.__SHAREABLE_DASHBOARD__ === true
}

function createServerUnavailableError() {
  const error = new Error('Yerel API sunucusu kullanılamıyor.')
  error.serverUnavailable = true
  return error
}

async function requestServer(path, options = {}) {
  if (isShareableMode()) throw createServerUnavailableError()
  if (serverMode === false) throw createServerUnavailableError()

  try {
    const result = await requestDashboardApi(path, options)
    serverMode = true
    return result
  } catch (error) {
    const status = Number(error?.status)
    // Ağ hatası veya eski/kullanılamayan sunucu: doğrudan tarayıcı moduna düş.
    if (!status || status === 404 || status === 503) {
      serverMode = false
      error.serverUnavailable = true
    }
    throw error
  }
}

function readLocalCoachConfig() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { endpoint: '', model: '', apiKey: '' }
  }
  try {
    return {
      endpoint: localStorage.getItem(LOCAL_STORAGE_KEYS.endpoint) || '',
      model: localStorage.getItem(LOCAL_STORAGE_KEYS.model) || '',
      apiKey: localStorage.getItem(LOCAL_STORAGE_KEYS.apiKey) || '',
    }
  } catch {
    return { endpoint: '', model: '', apiKey: '' }
  }
}

function writeLocalCoachConfig({ endpoint, model, apiKey }) {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    if (endpoint !== undefined) localStorage.setItem(LOCAL_STORAGE_KEYS.endpoint, endpoint)
    if (model !== undefined) localStorage.setItem(LOCAL_STORAGE_KEYS.model, model)
    if (apiKey !== undefined) localStorage.setItem(LOCAL_STORAGE_KEYS.apiKey, apiKey)
  } catch {
    // Depolama kapalıysa sessizce devam et.
  }
}

function clearLocalApiKey() {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    localStorage.removeItem(LOCAL_STORAGE_KEYS.apiKey)
  } catch {
    // yoksay
  }
}

function toLocalConfigInfo(local) {
  return {
    server: false,
    configured: Boolean(local.endpoint && local.model),
    endpoint: local.endpoint,
    model: local.model,
    hasApiKey: Boolean(local.apiKey),
    apiKey: local.apiKey,
  }
}

/**
 * Kayıtlı AI koç yapılandırmasını yükler. Yerel API varsa şifreli depodan
 * (anahtar istemciye dönmez), yoksa eski localStorage ayarlarından okur.
 */
export async function loadCoachConfig() {
  const local = readLocalCoachConfig()

  try {
    const info = await requestServer(COACH_CONFIG_PATH)

    // Eski sürümden kalan localStorage anahtarını bir kez şifreli depoya taşı.
    if (!info?.configured && !info?.hasApiKey && local.endpoint && local.apiKey) {
      try {
        const migrated = await requestServer(COACH_CONFIG_PATH, {
          method: 'PUT',
          body: JSON.stringify({
            endpoint: local.endpoint,
            model: local.model || undefined,
            apiKey: local.apiKey,
          }),
        })
        clearLocalApiKey()
        return { ...migrated, server: true, apiKey: '' }
      } catch {
        // Geçiş başarısızsa yerel ayarlarla devam et.
      }
    }

    return { ...info, server: true, apiKey: '' }
  } catch (error) {
    if (!error?.serverUnavailable) throw error
    return toLocalConfigInfo(local)
  }
}

/**
 * Yapılandırmayı kaydeder. apiKey boş bırakılırsa kayıtlı anahtar korunur.
 */
export async function saveCoachConfig({ endpoint, model, apiKey } = {}) {
  const trimmedKey = String(apiKey || '').trim()
  const payload = {}
  if (endpoint !== undefined) payload.endpoint = endpoint
  if (model !== undefined) payload.model = model
  if (trimmedKey) payload.apiKey = trimmedKey

  try {
    const info = await requestServer(COACH_CONFIG_PATH, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return { ...info, server: true, apiKey: '' }
  } catch (error) {
    if (!error?.serverUnavailable) throw error

    const local = readLocalCoachConfig()
    const next = {
      endpoint: endpoint !== undefined ? endpoint : local.endpoint,
      model: model !== undefined ? model : local.model,
      apiKey: trimmedKey || local.apiKey,
    }
    writeLocalCoachConfig(next)
    return toLocalConfigInfo(next)
  }
}

/**
 * Sağlayıcının OpenAI uyumlu model listesini getirir.
 */
export async function fetchCoachModels({ endpoint, apiKey } = {}) {
  const trimmedKey = String(apiKey || '').trim()
  const payload = {}
  if (endpoint) payload.endpoint = endpoint
  if (trimmedKey) payload.apiKey = trimmedKey

  try {
    const result = await requestServer(COACH_MODELS_PATH, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return sortCoachModels(Array.isArray(result?.models) ? result.models : [])
  } catch (error) {
    if (!error?.serverUnavailable) throw error

    const local = readLocalCoachConfig()
    const modelsEndpoint = toModelsEndpoint(endpoint || local.endpoint)
    const key = trimmedKey || local.apiKey
    const headers = { Accept: 'application/json' }
    if (key) headers.Authorization = `Bearer ${key}`

    let response
    try {
      response = await fetch(modelsEndpoint, { headers })
    } catch {
      throw new Error('Model listesi alınamadı. Yerel API sunucusunu ve sağlayıcı bağlantısını kontrol edin.')
    }
    if (!response.ok) {
      throw new Error(`Model listesi alınamadı (${response.status}).`)
    }

    const body = await response.json().catch(() => null)
    const entries = Array.isArray(body) ? body : Array.isArray(body?.data) ? body.data : []
    const models = entries
      .map(entry => (typeof entry === 'string' ? entry : entry?.id))
      .filter(value => typeof value === 'string')
      .map(value => value.trim())
      .filter(Boolean)
    return sortCoachModels([...new Set(models)])
  }
}

/**
 * Bağlantıyı test eder. Yerel API varsa sunucu üzerinden (CORS/CSP engelsiz),
 * yoksa doğrudan tarayıcıdan dener.
 */
export async function testLLMConnection(options = {}) {
  const { endpoint, apiKey, model } = options
  const trimmedKey = String(apiKey || '').trim()
  const payload = {}
  if (endpoint) payload.endpoint = endpoint
  if (trimmedKey) payload.apiKey = trimmedKey
  if (model) payload.model = model

  try {
    const result = await requestServer(COACH_TEST_PATH, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return result && typeof result === 'object'
      ? result
      : { ok: false, error: 'Bağlantı testi başarısız.' }
  } catch (error) {
    if (!error?.serverUnavailable) {
      return {
        ok: false,
        status: error?.status || 0,
        error: error?.message || 'Bağlantı kurulamadı.',
      }
    }
  }

  const local = readLocalCoachConfig()
  const testEndpoint = endpoint || local.endpoint || getDefaultEndpoint()
  const testKey = trimmedKey || local.apiKey
  const testModel = model || local.model || getDefaultModel()

  try {
    const response = await fetch(testEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(testKey ? { Authorization: `Bearer ${testKey}` } : {}),
      },
      body: JSON.stringify({
        model: testModel,
        messages: [{ role: 'user', content: 'Test' }],
        max_tokens: 5,
      }),
      signal: AbortSignal.timeout(10000),
    })

    return { ok: response.ok, status: response.status }
  } catch (err) {
    return { ok: false, error: err.message }
  }
}

/**
 * Generate coach notes from structured data
 * @param {Object} data - { weeklySummary, loadModel, wellness, raceCalendar, vdot, cp }
 * @param {Object} options - { endpoint, apiKey, model, temperature, useCache }
 * @returns {Promise<string>} Markdown formatted coach notes
 */
export async function generateCoachNotes(data = {}, options = {}) {
  const {
    endpoint,
    apiKey,
    model = getDefaultModel(),
    temperature = 0.3,
    useCache = true,
    promptTemplate = DEFAULT_PROMPT_TEMPLATE,
    onProgress,
  } = options;

  // Build cache key
  const cacheKey = buildCacheKey(data, model, temperature);
  if (useCache && cache.has(cacheKey)) {
    const cached = cache.get(cacheKey);
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      return cached.value;
    }
  }

  // Prepare data summary and messages
  const prompt = buildCoachPrompt(data, promptTemplate);
  const messages = [
    { role: 'system', content: 'Sen bir antrenman koçusun. Verilere dayalı, eyleme geçirilebilir, samimi Türkçe notlar üret.' },
    { role: 'user', content: prompt },
  ];

  if (onProgress) onProgress({ stage: 'request', message: 'Koç notları isteniyor...' });

  let response
  try {
    const result = await requestServer(COACH_COMPLETE_PATH, {
      method: 'POST',
      body: JSON.stringify({ model, messages, temperature, maxTokens: 4000 }),
      timeoutMs: 125000,
    })
    const content = String(result?.content || '').trim()
    if (!content) throw new Error('LLM boş yanıt döndürdü')
    response = content
  } catch (error) {
    if (!error?.serverUnavailable) throw error
    response = await callLLM({
      endpoint: endpoint || getDefaultEndpoint(),
      apiKey: apiKey || getApiKey(),
      model,
      messages,
      temperature,
      maxTokens: 4000,
      onProgress,
    })
  }

  if (onProgress) onProgress({ stage: 'done', message: 'Tamamlandı' })

  if (useCache) {
    cache.set(cacheKey, { value: response, timestamp: Date.now() });
    // Limit cache size
    if (cache.size > 50) {
      const firstKey = cache.keys().next().value;
      cache.delete(firstKey);
    }
  }

  return response;
}

/**
 * Build the user prompt from structured data.
 */
export function buildCoachPrompt(data = {}, promptTemplate = DEFAULT_PROMPT_TEMPLATE) {
  const template = String(promptTemplate || DEFAULT_PROMPT_TEMPLATE)
  return template.replace('{{DATA_SUMMARY}}', buildDataSummary(data))
}

/**
 * Intervals.icu wellness satırlarındaki gerçek alan adlarını okur.
 * Eski kod sleep_hours / hrv / rhr bekliyordu; API sleepSecs / hrvSDNN /
 * restingHR döndürdüğü için koç istemi uyku ve HRV "0" görüyordu.
 */
function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function sleepHoursOf(record) {
  const hours = numberOrNull(record?.sleep_hours);
  if (hours !== null) return hours;
  const seconds = numberOrNull(record?.sleepSecs ?? record?.sleep_secs);
  return seconds && seconds > 0 ? seconds / 3600 : null;
}

function hrvOf(record) {
  return numberOrNull(record?.hrv ?? record?.hrvSDNN ?? record?.hrv_sdnn);
}

function restingHrOf(record) {
  return numberOrNull(record?.rhr ?? record?.restingHR ?? record?.resting_hr);
}

function fatigueOf(record) {
  return numberOrNull(record?.fatigue ?? record?.self_reported_fatigue);
}

function averageOf(values) {
  const known = values.filter(value => value !== null);
  if (!known.length) return null;
  return known.reduce((sum, value) => sum + value, 0) / known.length;
}

function activityTypeOf(activity) {
  return String(activity?.type || activity?.sport || activity?.activity_type || '');
}

/**
 * Haftalık etkinliği türlerine göre sayar (AI koç isteminde kullanılır).
 */
function countActivitiesByType(activities) {
  let runCount = 0;
  let rideCount = 0;
  let swimCount = 0;
  for (const activity of activities) {
    const type = activityTypeOf(activity);
    if (/run|treadmill|trail|walk/i.test(type)) runCount += 1;
    else if (/ride|cycl|bike|spin/i.test(type)) rideCount += 1;
    else if (/swim/i.test(type)) swimCount += 1;
  }
  return {
    runCount,
    rideCount,
    swimCount,
    otherCount: Math.max(0, activities.length - runCount - rideCount - swimCount),
  };
}

/**
 * Etkinlik/wellness satırının gün damgasını döndürür (ms). Okunamayan
 * tarihler null döner ve son 7 gün penceresinin dışında kalır.
 */
function activityTimestamp(activity) {
  const raw = activity?.start_date_local || activity?.start_date || activity?.date;
  if (!raw) return null;
  const timestamp = new Date(raw).valueOf();
  return Number.isFinite(timestamp) ? timestamp : null;
}

function wellnessTimestamp(row) {
  const key = String(row?.date || row?.id || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const timestamp = new Date(`${key}T12:00:00`).valueOf();
  return Number.isFinite(timestamp) ? timestamp : null;
}

/**
 * Son `days` güne ait satırları en yeniden eskiye döndürür.
 */
function rowsWithinLastDays(rows, { getTimestamp, days = 7, now = Date.now() }) {
  const since = now - days * 24 * 60 * 60 * 1000;
  return (Array.isArray(rows) ? rows : [])
    .map(row => ({ row, timestamp: getTimestamp(row) }))
    .filter(entry => entry.timestamp !== null && entry.timestamp >= since && entry.timestamp <= now + 24 * 60 * 60 * 1000)
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(entry => entry.row);
}

function formatDayKey(timestamp) {
  const date = new Date(timestamp);
  const pad = value => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Build structured data summary for prompt
 * @param {{ now?: number|Date }} [options] Test edilebilirlik için "bugün"ü sabitlemeye yarar.
 */
export function buildDataSummary(data, { now: nowOption } = {}) {
  const sections = [];
  const activityRows = Array.isArray(data.activities) ? data.activities : null;
  const now = nowOption instanceof Date ? nowOption.valueOf() : (nowOption != null && Number.isFinite(Number(nowOption)) ? Number(nowOption) : Date.now());
  const windowStart = now - 7 * 24 * 60 * 60 * 1000;
  const windowLabel = `${formatDayKey(windowStart)} - ${formatDayKey(now)}`;

  // Weekly Summary
  if (activityRows?.length) {
    // Kaydırılmış son 7 gün kullanılır: takvim haftası Pazartesi günü boş
    // kaldığı için koça "sıfır antrenman" gidiyordu.
    const week = rowsWithinLastDays(activityRows, { getTimestamp: activityTimestamp, now });
    const { runCount, rideCount, swimCount, otherCount } = countActivitiesByType(week);
    const totalMinutes = Math.round(week.reduce((sum, a) => sum + (numberOrNull(a?.moving_time ?? a?.elapsed_time) || 0), 0) / 60);
    const totalTss = Math.round(week.reduce((sum, a) => sum + (numberOrNull(a?.icu_training_load ?? a?.training_load) || 0), 0));
    const totalKm = week.reduce((sum, a) => sum + (numberOrNull(a?.distance) || 0), 0) / 1000;
    const avgHr = averageOf(week.map(a => numberOrNull(a?.average_heartrate)));

    sections.push(`**Son 7 Gün Antrenman Özeti (${windowLabel})**`);
    sections.push(`- Toplam aktivite: ${week.length}`);
    sections.push(`- Toplam süre: ${totalMinutes} dk`);
    sections.push(`- Toplam mesafe: ${totalKm.toFixed(1)} km`);
    sections.push(`- Toplam TSS: ${totalTss}`);
    sections.push(`- Koşu: ${runCount} / Bisiklet: ${rideCount} / Yüzme: ${swimCount} / Diğer: ${otherCount}`);
    if (avgHr !== null) sections.push(`- Ort. nabız: ${Math.round(avgHr)} bpm`);
    if (data.weeklySummary?.notes) sections.push(`- Sporcu notu: "${data.weeklySummary.notes}"`);
  } else if (data.weeklySummary) {
    const ws = data.weeklySummary;
    sections.push(`**Haftalık Özet (${ws.periodStart || ''} - ${ws.periodEnd || ''})**`);
    sections.push(`- Toplam aktivite: ${ws.activityCount || 0}`);
    sections.push(`- Toplam süre: ${ws.totalDuration || 0} dk`);
    sections.push(`- Toplam TSS: ${ws.totalTSS || 0}`);
    sections.push(`- Koşu: ${ws.runCount || 0} / Bisiklet: ${ws.rideCount || 0} / Yüzme: ${ws.swimCount || 0} / Diğer: ${ws.otherCount || 0}`);
    if (ws.avgSleep) sections.push(`- Ort. uyku: ${ws.avgSleep}h / gece`);
    if (ws.avgHRV) sections.push(`- Ort. HRV: ${ws.avgHRV} ms`);
    if (ws.avgRHR) sections.push(`- Ort. RHR: ${ws.avgRHR} bpm`);
    if (ws.notes) sections.push(`- Sporcu notu: "${ws.notes}"`);
  }

  // Load Model (CTL/ATL/TSB)
  if (data.loadModel?.latest) {
    const lm = data.loadModel.latest;
    sections.push('\n**Fitness Trendi (CTL/ATL/TSB)**');
    sections.push(`- CTL (Fitness): ${lm.ctl ?? '—'}`);
    sections.push(`- ATL (Yorgunluk): ${lm.atl ?? '—'}`);
    sections.push(`- TSB (Form): ${lm.tsb ?? '—'}`);
    if (data.loadModel.rampRate !== null) {
      sections.push(`- Haftalık ramp hızı: ${data.loadModel.rampRate > 0 ? '+' : ''}${data.loadModel.rampRate} CTL/hafta`);
    }
    if (data.loadModel.projections?.length) {
      const proj = data.loadModel.projections[data.loadModel.projections.length - 1];
      sections.push(`- 2 hafta sonrası tahmini CTL: ${proj?.ctl ?? '—'} (antrenman yoksa)`);
    }
  }

  // Wellness Trends
  if (data.wellness?.length) {
    // slice(-7) en eski kayıtları veriyordu (liste en yeniden eskiye sıralı);
    // bu yüzden koç uyku/HRV/RHR için hep "sıfır" görüyordu.
    const allRows = Array.isArray(data.wellness) ? data.wellness : [];
    const dated = rowsWithinLastDays(allRows, { getTimestamp: wellnessTimestamp, now });
    const recent = dated.length
      ? dated
      : allRows.filter(row => wellnessTimestamp(row) === null).slice(0, 7);
    const avgSleep = averageOf(recent.map(sleepHoursOf));
    const avgHRV = averageOf(recent.map(hrvOf));
    const avgRHR = averageOf(recent.map(restingHrOf));
    const avgFatigue = averageOf(recent.map(fatigueOf));

    sections.push('\n**Wellness (Son 7 Gün)**');
    if (avgSleep !== null) sections.push(`- Ort. uyku: ${avgSleep.toFixed(1)}h`);
    if (avgHRV !== null) sections.push(`- Ort. HRV: ${Math.round(avgHRV)} ms`);
    if (avgRHR !== null) sections.push(`- Ort. RHR: ${Math.round(avgRHR)} bpm`);
    if (avgFatigue !== null) sections.push(`- Ort. yorgunluk (1-5): ${avgFatigue.toFixed(1)}`);
    if (avgSleep === null && avgHRV === null && avgRHR === null && avgFatigue === null) {
      sections.push('- Bu dönemde uyku/HRV/dinlenik nabız kaydı yok.');
    }
  }

  // Race Calendar
  if (data.raceCalendar?.length) {
    const upcoming = data.raceCalendar
      .filter(r => new Date(r.date) > new Date())
      .slice(0, 3);
    if (upcoming.length) {
      sections.push('\n**Yaklaşan Yarışlar**');
      upcoming.forEach(r => {
        const daysLeft = Math.ceil((new Date(r.date) - new Date()) / (1000 * 60 * 60 * 24));
        sections.push(`- ${r.name}: ${daysLeft} gün sonra (${r.distance || ''}, ${r.type || ''})`);
      });
    }
  }

  // VDOT / CP Predictions
  if (data.running?.vdot) {
    sections.push('\n**Koşu Performansı (VDOT)**');
    sections.push(`- VDOT: ${data.running.vdot} (güven: ${data.running.vdotConfidence || 'bilinmiyor'})`);
    if (data.running.predictions) {
      Object.entries(data.running.predictions).slice(0, 3).forEach(([race, pred]) => {
        sections.push(`  - ${race}: ${pred.formatted} (tempo: ${pred.pacePerKm})`);
      });
    }
  }

  if (data.cycling?.cp) {
    sections.push('\n**Bisiklet Performansı (Critical Power)**');
    sections.push(`- CP: ${data.cycling.cp} W, W': ${data.cycling.wPrime} kJ (R²: ${data.cycling.cpR2 || '—'})`);
    if (data.cycling.predictions) {
      Object.entries(data.cycling.predictions).slice(0, 3).forEach(([dur, pred]) => {
        sections.push(`  - ${dur}: ${pred.formatted}`);
      });
    }
  }

  // Training Distribution
  if (data.trainingDistribution) {
    const td = data.trainingDistribution;
    sections.push('\n**Antrenman Dağılımı**');
    sections.push(`- Düşük yoğunluk: %${td.lowIntensityPct || 0}`);
    sections.push(`- Orta yoğunluk: %${td.moderateIntensityPct || 0}`);
    sections.push(`- Yüksek yoğunluk: %${td.highIntensityPct || 0}`);
    sections.push(`- Sınıflandırma: ${td.classification || 'belirsiz'}`);
  }

  return sections.join('\n');
}

/**
 * Call LLM endpoint (OpenAI-compatible) directly from the browser.
 * Used only when no local API server is available (e.g. static/shareable build).
 */
async function callLLM({ endpoint, apiKey, model, messages, temperature, maxTokens, onProgress }) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const body = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream: false,
  };

  if (onProgress) onProgress({ stage: 'request', message: 'Koç notları isteniyor...' });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      if (response.status === 404) {
        throw new Error('Seçilen model sohbeti desteklemiyor olabilir (404). Model listesinden bir sohbet modeli seçin.');
      }
      if (response.status === 410) {
        throw new Error('Seçilen model artık kullanılmıyor (410). Model listesinden güncel bir model seçin.');
      }
      throw new Error(`LLM API hatası (${response.status}): ${errorText}`);
    }

    if (onProgress) onProgress({ stage: 'response', message: 'Yanıt alındı, işleniyor...' });

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error('LLM boş yanıt döndürdü');
    }

    if (onProgress) onProgress({ stage: 'done', message: 'Tamamlandı' });

    return content;
  } catch (err) {
    clearTimeout(timeout);
    if (err.name === 'AbortError') throw new Error('LLM isteği zaman aşımına uğradı (120s)');
    throw err;
  }
}

/**
 * Get default endpoint from env or localStorage
 */
function getDefaultEndpoint() {
  // Check env first (Vite injects at build time)
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_LLM_ENDPOINT) {
    return import.meta.env.VITE_LLM_ENDPOINT;
  }
  // Check localStorage for user-configured endpoint
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEYS.endpoint);
    if (stored) return stored;
  }
  return DEFAULT_LOCAL_ENDPOINT;
}

/**
 * Get API key from env or localStorage
 */
function getApiKey() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_LLM_API_KEY) {
    return import.meta.env.VITE_LLM_API_KEY;
  }
  if (typeof window !== 'undefined') {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.apiKey) || '';
  }
  return '';
}

/**
 * Get default model
 */
function getDefaultModel() {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_LLM_MODEL) {
    return import.meta.env.VITE_LLM_MODEL;
  }
  if (typeof window !== 'undefined') {
    return localStorage.getItem(LOCAL_STORAGE_KEYS.model) || 'llama3.1:8b';
  }
  return 'llama3.1:8b';
}

/**
 * Build cache key from data
 */
function buildCacheKey(data, model, temperature) {
  const recentActivities = Array.isArray(data.activities)
    ? rowsWithinLastDays(data.activities, { getTimestamp: activityTimestamp })
    : [];
  const relevant = {
    ws: recentActivities.length
      ? {
        ac: recentActivities.length,
        tss: recentActivities.reduce((sum, a) => sum + (numberOrNull(a?.icu_training_load ?? a?.training_load) || 0), 0),
        dur: recentActivities.reduce((sum, a) => sum + (numberOrNull(a?.moving_time ?? a?.elapsed_time) || 0), 0),
      }
      : (data.weeklySummary ? { ac: data.weeklySummary.activityCount, tss: data.weeklySummary.totalTSS, dur: data.weeklySummary.totalDuration } : null),
    lm: data.loadModel?.latest ? { ctl: data.loadModel.latest.ctl, atl: data.loadModel.latest.atl, tsb: data.loadModel.latest.tsb, rr: data.loadModel.rampRate } : null,
    well: data.wellness?.length
      ? rowsWithinLastDays(data.wellness, { getTimestamp: wellnessTimestamp }).map(w => ({ s: sleepHoursOf(w), h: hrvOf(w), r: restingHrOf(w), f: fatigueOf(w) }))
      : null,
    races: data.raceCalendar?.length ? data.raceCalendar.filter(r => new Date(r.date) > new Date()).slice(0, 3).map(r => ({ d: r.date, n: r.name })) : null,
    run: data.running?.vdot ? { v: data.running.vdot } : null,
    cyc: data.cycling?.cp ? { cp: data.cycling.cp, wp: data.cycling.wPrime } : null,
    dist: data.trainingDistribution ? { low: data.trainingDistribution.lowIntensityPct, mod: data.trainingDistribution.moderateIntensityPct, high: data.trainingDistribution.highIntensityPct } : null,
  };
  return `${model}_${temperature}_${JSON.stringify(relevant)}`;
}

/**
 * Clear coach notes cache
 */
export function clearCoachNotesCache() {
  cache.clear();
}

/**
 * @deprecated Yerel API varsa doğrudan localStorage'a yazmayın; saveCoachConfig kullanın.
 */
export function setCoachLLMEndpoint(endpoint) {
  writeLocalCoachConfig({ endpoint: String(endpoint || '') })
}

/**
 * @deprecated Yerel API varsa doğrudan localStorage'a yazmayın; saveCoachConfig kullanın.
 */
export function setCoachLLMApiKey(apiKey) {
  writeLocalCoachConfig({ apiKey: String(apiKey || '') })
}

/**
 * @deprecated Yerel API varsa doğrudan localStorage'a yazmayın; saveCoachConfig kullanın.
 */
export function setCoachLLMModel(model) {
  writeLocalCoachConfig({ model: String(model || '') })
}
