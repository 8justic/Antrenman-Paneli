/**
 * LLM-Powered Coach Notes
 * Generates structured training insights from weekly summary + fitness trends + wellness + race calendar
 * Supports local (Ollama/vLLM via freellmapi) or remote (OpenAI-compatible) endpoints
 */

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
const DEFAULT_REMOTE_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

let cache = new Map();
const CACHE_TTL = 1000 * 60 * 30; // 30 minutes

/**
 * Generate coach notes from structured data
 * @param {Object} data - { weeklySummary, loadModel, wellness, raceCalendar, vdot, cp }
 * @param {Object} options - { endpoint, apiKey, model, temperature, useCache }
 * @returns {Promise<string>} Markdown formatted coach notes
 */
export async function generateCoachNotes(data = {}, options = {}) {
  const {
    endpoint = getDefaultEndpoint(),
    apiKey = getApiKey(),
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

  // Prepare data summary
  const dataSummary = buildDataSummary(data);

  // Fill template
  const prompt = promptTemplate.replace('{{DATA_SUMMARY}}', dataSummary);

  // Call LLM
  const response = await callLLM({
    endpoint,
    apiKey,
    model,
    messages: [
      { role: 'system', content: 'Sen bir antrenman koçusun. Verilere dayalı, eyleme geçirilebilir, samimi Türkçe notlar üret.' },
      { role: 'user', content: prompt },
    ],
    temperature,
    maxTokens: 800,
    onProgress,
  });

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
 * Build structured data summary for prompt
 */
function buildDataSummary(data) {
  const sections = [];

  // Weekly Summary
  if (data.weeklySummary) {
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
    const recent = data.wellness.slice(-7);
    const avgSleep = recent.reduce((s, w) => s + (w.sleep_hours || 0), 0) / recent.length;
    const avgHRV = recent.reduce((s, w) => s + (w.hrv || 0), 0) / recent.length;
    const avgRHR = recent.reduce((s, w) => s + (w.rhr || 0), 0) / recent.length;
    const avgFatigue = recent.reduce((s, w) => s + (w.fatigue || 0), 0) / recent.length;

    sections.push('\n**Wellness (Son 7 Gün)**');
    sections.push(`- Ort. uyku: ${avgSleep.toFixed(1)}h`);
    sections.push(`- Ort. HRV: ${Math.round(avgHRV)} ms`);
    sections.push(`- Ort. RHR: ${Math.round(avgRHR)} bpm`);
    sections.push(`- Ort. yorgunluk (1-5): ${avgFatigue.toFixed(1)}`);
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
 * Call LLM endpoint (OpenAI-compatible)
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
  const timeout = setTimeout(() => controller.abort(), 60000);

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
    if (err.name === 'AbortError') throw new Error('LLM isteği zaman aşımına uğradı (60s)');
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
    const stored = localStorage.getItem('coach_llm_endpoint');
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
    return localStorage.getItem('coach_llm_api_key') || '';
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
    return localStorage.getItem('coach_llm_model') || 'llama3.1:8b';
  }
  return 'llama3.1:8b';
}

/**
 * Build cache key from data
 */
function buildCacheKey(data, model, temperature) {
  const relevant = {
    ws: data.weeklySummary ? { ac: data.weeklySummary.activityCount, tss: data.weeklySummary.totalTSS, dur: data.weeklySummary.totalDuration } : null,
    lm: data.loadModel?.latest ? { ctl: data.loadModel.latest.ctl, atl: data.loadModel.latest.atl, tsb: data.loadModel.latest.tsb, rr: data.loadModel.rampRate } : null,
    well: data.wellness?.length ? data.wellness.slice(-7).map(w => ({ s: w.sleep_hours, h: w.hrv, r: w.rhr, f: w.fatigue })) : null,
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
 * Set custom endpoint (persists to localStorage)
 */
export function setCoachLLMEndpoint(endpoint) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('coach_llm_endpoint', endpoint);
  }
}

/**
 * Set API key (persists to localStorage)
 */
export function setCoachLLMApiKey(apiKey) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('coach_llm_api_key', apiKey);
  }
}

/**
 * Set model (persists to localStorage)
 */
export function setCoachLLMModel(model) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('coach_llm_model', model);
  }
}

/**
 * Test LLM connection
 */
export async function testLLMConnection(options = {}) {
  const { endpoint = getDefaultEndpoint(), apiKey = getApiKey(), model = getDefaultModel() } = options;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey && { 'Authorization': `Bearer ${apiKey}` }),
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Test' }],
        max_tokens: 5,
      }),
      signal: AbortSignal.timeout(10000),
    });

    return { ok: response.ok, status: response.status };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}