const RAMP_WATCH_PER_WEEK = 5
const TSB_WATCH = -20
const MONOTONY_WATCH = 2
const QUALITY_WATCH = 60
const QUALITY_INSUFFICIENT = 40

function formatNumber(value, digits = 1) {
  if (!Number.isFinite(value)) return '—'
  return value.toLocaleString('tr-TR', { maximumFractionDigits: digits })
}

function buildLoadComponent(load) {
  if (!load?.latest) {
    return {
      id: 'load',
      label: 'Antrenman yükü dengesi',
      status: 'insufficient',
      value: 'CTL/ATL serisi yok',
      detail: 'Intervals.icu fitness serisi veya etkinlik yükleri yorum için yeterli değil.',
      interpretation: 'Yük dengesi için yeterli CTL/ATL kaydı yok; bu alan olmadan antrenman yükü yorumu eksik kalır.',
    }
  }

  const signals = []
  if (load.rampRate !== null && load.rampRate > RAMP_WATCH_PER_WEEK) {
    signals.push(`CTL haftada ${formatNumber(load.rampRate)} puan artıyor.`)
  }
  if (load.latest.tsb !== null && load.latest.tsb < TSB_WATCH) {
    signals.push(`TSB ${formatNumber(load.latest.tsb)} ile belirgin negatif.`)
  }
  if (load.monotony !== null && load.monotony >= MONOTONY_WATCH) {
    signals.push(`7 günlük yük monotonluğu ${formatNumber(load.monotony, 2)}.`)
  }

  const details = []
  if (load.rampRate !== null) details.push(`Haftalık CTL değişimi ${load.rampRate > 0 ? '+' : ''}${formatNumber(load.rampRate)}`)
  if (load.monotony !== null) details.push(`Monotonluk ${formatNumber(load.monotony, 2)}`)
  if (load.weeklyLoad !== null) details.push(`7 günlük yük ${formatNumber(load.weeklyLoad, 0)}`)
  if (load.loadSource) details.push(load.loadSource)

  return {
    id: 'load',
    label: 'Antrenman yükü dengesi',
    status: signals.length ? 'watch' : 'good',
    value: `CTL ${formatNumber(load.latest.ctl)} · TSB ${formatNumber(load.latest.tsb)}`,
    detail: details.length ? `${details.join(' · ')}.` : 'Yük sinyalleri hesaplandı.',
    interpretation: signals.length
      ? 'Yük tarafında izlem gerektiren bir bulgu var. Hacim ve yoğunluk artışını aynı haftada birleştirmemek genellikle daha güvenli bir yaklaşımdır.'
      : 'Kısa dönem yük, uzun dönem kondisyonla uyumlu görünüyor; belirgin bir aşırı yüklenme sinyali saptanmadı.',
    signals,
  }
}

function buildHrvComponent(hrv) {
  if (!hrv || hrv.status === 'insufficient') {
    return {
      id: 'hrv',
      label: 'Otonomik toparlanma (HRV)',
      status: 'insufficient',
      value: 'Kişisel taban için yeterli ölçüm yok',
      detail: hrv?.detail || 'HRV kaydı bulunamadı.',
      interpretation: 'HRV yorumu için yeterli kişisel taban yok; tek günlük değerler üzerinden sonuç çıkarılmadı.',
    }
  }

  const change = hrv.changePercent === null ? '' : ` (${hrv.changePercent > 0 ? '+' : ''}${formatNumber(hrv.changePercent)}%)`
  const interpretations = {
    below: 'HRV kişisel tabanın altında. Bu bulgu tek başına tanı değildir; uyku, yük ve günlük hisle birlikte değerlendirilmelidir.',
    above: 'HRV kişisel tabanın üzerinde; bu durum tek başına performans veya hazırlık göstergesi sayılmaz.',
    normal: 'HRV kişisel taban bandında; otonomik toparlanmada belirgin bir sapma görünmüyor.',
  }

  return {
    id: 'hrv',
    label: 'Otonomik toparlanma (HRV)',
    status: hrv.status === 'below' ? 'watch' : 'good',
    value: `7 gün ${formatNumber(hrv.currentMean, 0)} ms · taban ${formatNumber(hrv.baselineMean, 0)} ms${change}`,
    detail: hrv.detail,
    interpretation: interpretations[hrv.status] || interpretations.normal,
    signals: hrv.status === 'below'
      ? [`7 günlük HRV kişisel 28 günlük tabanın %${formatNumber(Math.abs(hrv.changePercent))} altında.`]
      : [],
  }
}

function buildSleepComponent(sleep) {
  if (!sleep || sleep.status === 'insufficient') {
    return {
      id: 'sleep',
      label: 'Uyku ve toparlanma',
      status: 'insufficient',
      value: 'Kişisel taban için yeterli gece kaydı yok',
      detail: sleep?.detail || 'Uyku süresi kaydı bulunamadı.',
      interpretation: 'Uyku eğilimi için yeterli gece kaydı yok; kısa bir seri üzerinden yorum yapılmadı.',
    }
  }

  const signals = []
  if (sleep.status === 'short') {
    signals.push(`7 günlük uyku ortalaması kişisel tabanın ${formatNumber(Math.abs(sleep.differenceMinutes), 0)} dk altında.`)
  } else if (sleep.belowSevenHours) {
    signals.push(`7 günlük uyku ortalaması ${formatNumber(sleep.currentMeanHours)} saat; genel yetişkin aralığı olan 7+ saatin altında.`)
  }

  const interpretation = signals.length
    ? 'Uyku tarafında toparlanma fırsatını azaltabilecek bir eğilim var; bu bulgu antrenman yüküyle birlikte değerlendirilmeli.'
    : sleep.status === 'long'
      ? 'Uyku süresi kişisel tabanın üzerinde; bu genellikle olumsuz yorumlanmaz, ancak uyku kalitesi ve günlük hisle birlikte okunmalı.'
      : 'Uyku süresi kişisel tabanla uyumlu; belirgin bir kısalma görünmüyor.'

  return {
    id: 'sleep',
    label: 'Uyku ve toparlanma',
    status: signals.length ? 'watch' : 'good',
    value: `7 gün ${formatNumber(sleep.currentMeanHours)} sa · taban ${formatNumber(sleep.baselineMeanHours)} sa`,
    detail: sleep.detail,
    interpretation,
    signals,
  }
}

function buildQualityComponent(dataQuality) {
  const score = dataQuality?.score
  if (!Number.isFinite(score)) {
    return {
      id: 'quality',
      label: 'Veri güvenilirliği',
      status: 'insufficient',
      value: 'Hesaplanamadı',
      detail: 'Veri kalitesi için yeterli kayıt yok.',
      interpretation: 'Kayıt kapsamı hesaplanamadığı için bu notun güvenilirliği sınırlı.',
    }
  }

  const status = score < QUALITY_INSUFFICIENT ? 'insufficient' : score < QUALITY_WATCH ? 'watch' : 'good'
  return {
    id: 'quality',
    label: 'Veri güvenilirliği',
    status,
    value: `${score}/100 · ${dataQuality.label}`,
    detail: `Son ${dataQuality.windowDays} gün: ${dataQuality.checklist
      .filter(item => item.ok)
      .map(item => item.label)
      .join(', ') || 'kontrol edilen alanlarda yeterli kapsam yok'}.`,
    interpretation: status === 'good'
      ? 'Kayıt kapsamı ve tazelik bu notun güvenilirliğini destekliyor.'
      : 'Kayıt kapsamı veya tazelik sınırlı; bu nottaki yorumlar temkinli okunmalı ve eksik alanlar tamamlanmalı.',
    signals: status === 'watch' || status === 'insufficient'
      ? [`Veri kalitesi ${score}/100; kapsam veya tazelik sınırlı, yorumlar daha temkinli okunmalı.`]
      : [],
  }
}

function buildPlan({ load, hrv, sleep, dataQuality, warnings }) {
  const plan = []
  const qualityScore = dataQuality?.score

  if (load?.rampRate !== null && load?.rampRate > RAMP_WATCH_PER_WEEK) {
    plan.push('CTL artışını haftada yaklaşık 5 puan bandında tutmayı hedefle; hacim ve yoğunluk artışını aynı haftaya yığma.')
  }
  if (load?.latest?.tsb !== null && load?.latest?.tsb < TSB_WATCH) {
    plan.push('Kısa dönem yükü yüksek; 24–48 saat içinde en az bir toparlanma günü planla ve yüksek yoğunluğu ertele.')
  }
  if (load?.monotony !== null && load?.monotony >= MONOTONY_WATCH) {
    plan.push('Haftalık yük dağılımına kolay gün ekle; benzer tempoda tekrarlayan yükü çeşitlendir.')
  }
  if (hrv?.status === 'below') {
    plan.push('Bugünkü seans öncesi ısınma ve nabız yanıtını kontrol et; yüksek yoğunluk yerine düşük yoğunluklu seçenek değerlendirilebilir.')
  }
  if (sleep?.status === 'short' || sleep?.belowSevenHours) {
    plan.push('Uyku fırsatını artır: uyku saatini öne al, akşam yoğun antrenmanını ve geç kafeini sınırla.')
  }
  if (!Number.isFinite(qualityScore)) {
    plan.push('Veri kalitesi hesaplanamadı; eksik kayıtları tamamlayana kadar bu notu kesin bir durum göstergesi olarak kullanma.')
  } else if (qualityScore < QUALITY_WATCH) {
    plan.push('Eksik wellness/fitness kayıtlarını tamamla; veri kapsamı artana kadar bu notu kesin bir durum göstergesi olarak kullanma.')
  }
  if (!plan.length) {
    plan.push('Mevcut antrenman planını sürdür; sabah dinlenik nabzını, uyku süresini ve günlük hissini not et.')
  }
  if (warnings.length && plan.length < 4) {
    plan.push('Bulgular tekrar ederse antrenman yükünü azaltmayı ve günlük hissi yeniden değerlendirmeyi düşün.')
  }

  return plan.slice(0, 4)
}

export function buildReadinessSummary({ load, hrv, sleep, dataQuality } = {}) {
  const components = [
    buildLoadComponent(load),
    buildHrvComponent(hrv),
    buildSleepComponent(sleep),
    buildQualityComponent(dataQuality),
  ]
  const coreComponents = components.filter(component => component.id !== 'quality')
  const insufficientCount = coreComponents.filter(component => component.status === 'insufficient').length
  const warnings = components.flatMap(component => component.signals || [])
  const qualityScore = dataQuality?.score

  let status = 'stable'
  if (insufficientCount >= 2 || (Number.isFinite(qualityScore) && qualityScore < QUALITY_INSUFFICIENT)) {
    status = 'insufficient'
  } else if (
    warnings.length
    || insufficientCount === 1
    || components.find(component => component.id === 'quality')?.status === 'insufficient'
  ) {
    status = 'watch'
  }

  const headline = status === 'insufficient'
    ? 'Değerlendirme için veri yetersiz'
    : status === 'watch' ? 'İzlemede kal' : 'Belirgin bir sapma yok'
  const summary = status === 'insufficient'
    ? 'Yük, otonomik toparlanma ve uyku sinyallerini birlikte yorumlamak için yeterli güncel kayıt yok. Eksik alanlar tamamlanana kadar bu not kesin bir durum göstergesi olarak okunmamalı.'
    : status === 'watch'
      ? warnings.length
        ? `Bugünkü tabloda ${warnings.length} bulgu kişisel taban veya genel aralık dışında. Bu bulgular tek başına tanı değil; antrenman planı ve günlük hisle birlikte değerlendirilmeli.`
        : 'Bazı bileşenler için yeterli kayıt yok; mevcut sinyallerde belirgin bir sapma görünmüyor, ancak eksik veri nedeniyle değerlendirme temkinli tutuldu.'
      : 'Yük, otonomik toparlanma ve uyku göstergeleri mevcut kişisel tabanla uyumlu görünüyor. Bugün için belirgin bir sapma saptanmadı; günlük his ve antrenman bağlamı yine de dikkate alınmalı.'

  const followUp = status === 'insufficient'
    ? 'Önümüzdeki 7 günde eksik kayıtları tamamlayıp yeniden değerlendir; bu sürede kararları günlük his ve antrenman bağlamıyla ver.'
    : status === 'watch'
      ? '24–48 saat içinde HRV, uyku süresi ve dinlenik nabızla yeniden kontrol et; bulgu sürerse antrenman yükünü gözden geçir.'
      : 'Haftalık yük artışını, uyku ortalamasını ve sabah dinlenik nabzını haftada bir gözden geçir.'

  return {
    status,
    headline,
    summary,
    assessmentDate: dataQuality?.windowEnd || null,
    components,
    warnings,
    plan: buildPlan({ load, hrv, sleep, dataQuality, warnings }),
    followUp,
    caveat: 'Bu not yük, HRV, uyku ve veri kapsamından otomatik olarak üretilen bir değerlendirme özetidir; tıbbi tanı, sakatlık riski tahmini veya performans garantisi değildir. Hekim muayenesi yerine geçmez. HRV ve uyku yalnızca kişisel taban çizgisiyle karşılaştırıldığında anlamlıdır.',
  }
}