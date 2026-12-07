/**
 * Activity Import
 * repos/derive-master (track.js) ve map.js'dan esinlenerek
 * GPX ve TCX aktivite dosyalarını çözen yardımcı modül.
 * Ana projeye FIT/KML yanında GPX/TCX desteği eklemek için tasarlandı.
 */

function parseXML(xmlString) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlString.trimStart(), 'text/xml');
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
        throw new Error('XML parsing error: ' + parseError.textContent);
    }
    return doc;
}

function getText(el, tag) {
    const node = el.querySelector(tag);
    return node ? node.textContent : null;
}

function queryAll(el, tag) {
    return Array.from(el.querySelectorAll(tag));
}

function extractGPX(doc) {
    const tracks = [];
    for (const trk of queryAll(doc, 'trk')) {
        const name = getText(trk, 'name') || 'İsimsiz';
        const type = getText(trk, 'type') || null;
        let timestamp = null;
        const points = [];
        for (const seg of queryAll(trk, 'trkseg')) {
            for (const pt of queryAll(seg, 'trkpt')) {
                const timeEl = pt.querySelector('time');
                if (timeEl) timestamp = new Date(timeEl.textContent);
                const lat = pt.getAttribute('lat');
                const lon = pt.getAttribute('lon');
                if (lat && lon) {
                    points.push({ lat: parseFloat(lat), lng: parseFloat(lon) });
                }
            }
        }
        if (points.length) {
            tracks.push({ name, type, timestamp, points });
        }
    }
    return tracks;
}

function extractTCX(doc) {
    const tracks = [];
    for (const activity of queryAll(doc, 'Activity')) {
        const type = activity.getAttribute('Sport') || null;
        for (const lap of queryAll(activity, 'Lap')) {
            for (const track of queryAll(lap, 'Track')) {
                const pts = queryAll(track, 'Trackpoint').filter(tp => tp.querySelector('Position'));
                let timestamp = null;
                const points = [];
                for (const tp of pts) {
                    const pos = tp.querySelector('Position');
                    const timeEl = tp.querySelector('Time');
                    if (timeEl) timestamp = new Date(timeEl.textContent);
                    if (pos) {
                        const lat = pos.querySelector('LatitudeDegrees');
                        const lng = pos.querySelector('LongitudeDegrees');
                        if (lat && lng) {
                            points.push({
                                lat: parseFloat(lat.textContent),
                                lng: parseFloat(lng.textContent),
                            });
                        }
                    }
                }
                if (points.length) {
                    tracks.push({ name: 'TCX Aktivite', type, timestamp, points });
                }
            }
        }
    }
    return tracks;
}

/**
 * Kullanıcının seçtiği .gpx veya .tcx dosyasını okur ve koordinatlı aktivite parçalarını döner.
 * @param {File} file
 * @returns {Promise<{fileName: string, tracks: Array<{name, type, timestamp, points}>}>}
 */
export async function extractTracks(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const text = e.target.result;
                const doc = parseXML(text);
                let tracks = [];
                if (doc.querySelector('gpx')) {
                    tracks = extractGPX(doc);
                } else if (doc.querySelector('TrainingCenterDatabase')) {
                    tracks = extractTCX(doc);
                } else {
                    throw new Error('Desteklenmeyen dosya formatı (GPX veya TCX bekleniyor).');
                }
                resolve({ fileName: file.name, tracks });
            } catch (err) {
                reject(err);
            }
        };
        reader.onerror = () => reject(new Error('Dosya okunamadı.'));
        reader.readAsText(file);
    });
}

/**
 * Aktivite parçalarının özet bilgisini üretir (harita/rapor için).
 * @param {Array<{name, type, timestamp, points}>} tracks
 * @returns {Array<{name, type, pointCount, start, bounds}>}
 */
export function summarizeTracks(tracks) {
    return tracks.map((t) => ({
        name: t.name,
        type: t.type,
        pointCount: t.points.length,
        start: t.timestamp,
        bounds: t.points.length
            ? {
                minLat: Math.min(...t.points.map((p) => p.lat)),
                maxLat: Math.max(...t.points.map((p) => p.lat)),
                minLng: Math.min(...t.points.map((p) => p.lng)),
                maxLng: Math.max(...t.points.map((p) => p.lng)),
            }
            : null,
    }));
}

/**
 * Toplam mesafe tahmini (haversine, metre).
 * @param {Array<{lat, lng}>} points
 * @returns {number}
 */
export function estimateDistanceMeters(points) {
    if (points.length < 2) return 0;
    const toRad = (v) => v * Math.PI / 180;
    const R = 6371000;
    let total = 0;
    for (let i = 1; i < points.length; i++) {
        const dLat = toRad(points[i].lat - points[i - 1].lat);
        const dLng = toRad(points[i].lng - points[i - 1].lng);
        const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(points[i - 1].lat)) * Math.cos(toRad(points[i].lat)) * Math.sin(dLng / 2) ** 2;
        total += 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
    return total;
}
