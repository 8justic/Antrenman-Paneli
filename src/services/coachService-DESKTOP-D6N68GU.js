/**
 * Coach Service
 * repos/freellmapi-main (server proxy mantığı) ve
 * repos/superpowers-main (TDD prensibi) esinlenmiştir.
 *
 * Gerçek implemantasyonda bu modül, /api/coach (veya freellmapi proxy)
 * endpointine istek atar. Demo/sürüm öncesi için yerel mock yanıt üretir;
 * hiçbir gerçek API anahtarı kullanılmaz.
 */

const KNOWN_ADVICE = {
    running: [
        'Haftalık koşu mesafesini haftada en fazla %10 artırmaya özen göster (sıfırdan sıfıra kuralı).',
        'Dinlenme günlerini kaçırmamak, aşırı yükleme yaralanma riskini düşürür.',
        'Her koşu öncesi 5-10 dakika dinamik ısınma yap.',
    ],
    cycling: [
        'Bisiklet sürerken kadansı (RPM) 80-100 arasında tutmaya çalış.',
        'Uzun sürüşlerde sıklıkla su ve elektrolit almayı unutma.',
    ],
    default: [
        'Düzenli antrenman verilerini takip etmek performansını artırır.',
        'Uyku ve dinlenme, antrenman kadar önemlidir.',
    ],
};

/**
 * Mock koç yanıtı üretir. Gerçek LLM entegrasyonu için burası proxy çağrısıyla değiştirilebilir.
 * @param {{activityType?: string, context?: string}} context
 * @returns {Promise<{provider, model, activityType, message, generatedAt}>}
 */
export async function getCoachAdvice(context) {
    // Ağ gecikmesi simülasyonu (gerçek proxy çağrısı gibi davranır)
    await new Promise((r) => setTimeout(r, 700));

    const type = (context.activityType || 'default').toLowerCase();
    const pool = KNOWN_ADVICE[type] || KNOWN_ADVICE.default;
    const message = pool[Math.floor(Math.random() * pool.length)];

    return {
        provider: 'freellmapi-mock',
        model: 'coach-mock-v1',
        activityType: type,
        message,
        generatedAt: new Date().toISOString(),
    };
}
