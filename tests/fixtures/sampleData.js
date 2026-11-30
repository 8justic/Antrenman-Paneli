/**
 * Test verileri - Fitness Dashboard
 * Intervals.icu API formatında örnek veriler
 * Geliştirme ve test amaçlı kullanılır
 */

export const TEST_ATHLETE_ID = 'i123456';
export const TEST_ATHLETE_NAME = 'Test Sporcu';

/**
 * Örnek aktivite verileri (Intervals.icu aktivite formatı)
 */
export const SAMPLE_ACTIVITIES = [
  {
    id: 'i1001',
    icu_athlete_id: 'i123456',
    name: 'Sabah Koşusu',
    type: 'Run',
    start_date_local: '2026-11-10T07:30:00',
    distance: 5200,
    moving_time: 1560,
    elapsed_time: 1620,
    average_heartrate: 155,
    max_heartrate: 178,
    icu_training_load: 85,
    icu_power_peaks: {
      peak5min: 280,
      peak20min: 210,
      peak60min: 185
    },
    icu_hr_zones: [90, 120, 145, 165, 185]
  },
  {
    id: 'i1002',
    icu_athlete_id: 'i123456',
    name: 'Bisiklet Eğitimi',
    type: 'Ride',
    start_date_local: '2026-11-11T08:00:00',
    distance: 35000,
    moving_time: 7200,
    elapsed_time: 7800,
    average_heartrate: 135,
    max_heartrate: 165,
    icu_training_load: 140,
    icu_power_peaks: {
      peak5min: 350,
      peak20min: 240,
      peak60min: 195
    },
    icu_hr_zones: [100, 130, 150, 170, 190]
  },
  {
    id: 'i1003',
    icu_athlete_id: 'i123456',
    name: 'Yoga ve Esneme',
    type: 'Yoga',
    start_date_local: '2026-11-12T18:00:00',
    distance: 0,
    moving_time: 3600,
    elapsed_time: 3660,
    average_heartrate: 85,
    max_heartrate: 105,
    icu_training_load: 45,
    icu_power_peaks: {},
    icu_hr_zones: [60, 80, 100, 120, 140]
  },
  {
    id: 'i1004',
    icu_athlete_id: 'i123456',
    name: 'Uzun Koşu',
    type: 'Run',
    start_date_local: '2026-11-14T09:00:00',
    distance: 15000,
    moving_time: 5400,
    elapsed_time: 5700,
    average_heartrate: 150,
    max_heartrate: 175,
    icu_training_load: 180,
    icu_power_peaks: {},
    icu_hr_zones: [95, 125, 150, 175, 195]
  },
  {
    id: 'i1005',
    icu_athlete_id: 'i123456',
    name: 'Hafif Koşu',
    type: 'Run',
    start_date_local: '2026-11-15T07:00:00',
    distance: 8000,
    moving_time: 2700,
    elapsed_time: 2800,
    average_heartrate: 130,
    max_heartrate: 150,
    icu_training_load: 60,
    icu_power_peaks: {},
    icu_hr_zones: [90, 115, 135, 155, 175]
  },
  {
    id: 'i1006',
    icu_athlete_id: 'i123456',
    name: 'Spinning',
    type: 'Ride',
    start_date_local: '2026-11-16T19:00:00',
    distance: 25000,
    moving_time: 4500,
    elapsed_time: 4800,
    average_heartrate: 155,
    max_heartrate: 185,
    icu_training_load: 110,
    icu_power_peaks: {
      peak5min: 400,
      peak20min: 280,
      peak60min: 210
    },
    icu_hr_zones: [110, 140, 165, 185, 205]
  },
  {
    id: 'i1007',
    icu_athlete_id: 'i123456',
    name: 'Haftalık Yürüyüş',
    type: 'Walk',
    start_date_local: '2026-11-17T10:00:00',
    distance: 4000,
    moving_time: 3000,
    elapsed_time: 3100,
    average_heartrate: 95,
    max_heartrate: 120,
    icu_training_load: 25,
    icu_power_peaks: {},
    icu_hr_zones: [80, 100, 120, 140, 160]
  }
];

/**
 * Örnek fitness (CTL/ATL/TSB) verileri
 */
export const SAMPLE_FITNESS_DATA = [
  { date: '2026-11-09', ctl: 72.5, atl: 68.3, tsb: 4.2, vo2max: 48 },
  { date: '2026-11-10', ctl: 73.1, atl: 70.1, tsb: 3.0, vo2max: 48 },
  { date: '2026-11-11', ctl: 74.2, atl: 73.5, tsb: 0.7, vo2max: 49 },
  { date: '2026-11-12', ctl: 73.8, atl: 71.2, tsb: 2.6, vo2max: 49 },
  { date: '2026-11-13', ctl: 73.0, atl: 68.5, tsb: 4.5, vo2max: 49 },
  { date: '2026-11-14', ctl: 75.1, atl: 75.8, tsb: -0.7, vo2max: 50 },
  { date: '2026-11-15', ctl: 74.5, atl: 70.0, tsb: 4.5, vo2max: 50 },
  { date: '2026-11-16', ctl: 76.2, atl: 78.2, tsb: -2.0, vo2max: 51 },
  { date: '2026-11-17', ctl: 75.5, atl: 72.1, tsb: 3.4, vo2max: 51 }
];

/**
 * Örnek wellness verileri
 */
export const SAMPLE_WELLNESS_DATA = [
  {
    date: '2026-11-09',
    sleeping_hr: 58,
    hrv: 45,
    resting_hr: 52,
    sleep_score: 85,
    sleep_hours: 7.5,
    fatigue: 2,
    mood: 4,
    motivation: 4,
    stress: 2,
    soreness: 2,
    weight: 72.5
  },
  {
    date: '2026-11-10',
    sleeping_hr: 60,
    hrv: 48,
    resting_hr: 54,
    sleep_score: 82,
    sleep_hours: 7.0,
    fatigue: 3,
    mood: 3,
    motivation: 3,
    stress: 3,
    soreness: 3,
    weight: 72.3
  },
  {
    date: '2026-11-11',
    sleeping_hr: 62,
    hrv: 42,
    resting_hr: 56,
    sleep_score: 78,
    sleep_hours: 6.5,
    fatigue: 4,
    mood: 3,
    motivation: 3,
    stress: 4,
    soreness: 4,
    weight: 72.1
  },
  {
    date: '2026-11-12',
    sleeping_hr: 59,
    hrv: 50,
    resting_hr: 53,
    sleep_score: 88,
    sleep_hours: 8.0,
    fatigue: 2,
    mood: 5,
    motivation: 5,
    stress: 1,
    soreness: 2,
    weight: 72.0
  },
  {
    date: '2026-11-13',
    sleeping_hr: 61,
    hrv: 46,
    resting_hr: 55,
    sleep_score: 83,
    sleep_hours: 7.2,
    fatigue: 3,
    mood: 4,
    motivation: 4,
    stress: 3,
    soreness: 3,
    weight: 71.8
  },
  {
    date: '2026-11-14',
    sleeping_hr: 57,
    hrv: 40,
    resting_hr: 57,
    sleep_score: 75,
    sleep_hours: 6.0,
    fatigue: 5,
    mood: 2,
    motivation: 2,
    stress: 5,
    soreness: 5,
    weight: 71.5
  },
  {
    date: '2026-11-15',
    sleeping_hr: 58,
    hrv: 44,
    resting_hr: 54,
    sleep_score: 86,
    sleep_hours: 7.8,
    fatigue: 3,
    mood: 4,
    motivation: 4,
    stress: 2,
    soreness: 3,
    weight: 71.3
  },
  {
    date: '2026-11-16',
    sleeping_hr: 56,
    hrv: 38,
    resting_hr: 58,
    sleep_score: 72,
    sleep_hours: 5.5,
    fatigue: 4,
    mood: 3,
    motivation: 3,
    stress: 4,
    soreness: 4,
    weight: 71.2
  },
  {
    date: '2026-11-17',
    sleeping_hr: 60,
    hrv: 47,
    resting_hr: 53,
    sleep_score: 87,
    sleep_hours: 7.8,
    fatigue: 2,
    mood: 5,
    motivation: 5,
    stress: 1,
    soreness: 1,
    weight: 71.0
  }
];

/**
 * Örnek yarış verileri
 */
export const SAMPLE_RACES = [
  {
    id: 'r1',
    name: 'İstanbul Maratonu',
    date: '2026-11-05',
    distance: '42.2 km',
    type: 'marathon',
    status: 'completed',
    result: '3:45:00'
  },
  {
    id: 'r2',
    name: 'Ankara 10K',
    date: '2026-12-10',
    distance: '10 km',
    type: '10k',
    status: 'upcoming',
    registration: true
  },
  {
    id: 'r3',
    name: 'İzmir Half Maraton',
    date: '2027-01-15',
    distance: '21.1 km',
    type: 'half-marathon',
    status: 'upcoming',
    registration: false
  }
];

/**
 * Test verilerini oluşturur - belirli sayıda aktivite üretir
 */
export function generateTestActivities(count = 30) {
  const activities = [];
  const types = ['Run', 'Ride', 'Swim', 'Walk', 'Yoga', 'Strength'];
  const names = ['Koşu', 'Bisiklet', 'Yüzme', 'Yürüş', 'Yoga', 'Güç Antrenmanı'];
  
  for (let i = 1; i <= count; i++) {
    const daysAgo = count - i;
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(Math.floor(Math.random() * 12) + 6, 0, 0, 0);
    
    const typeIndex = Math.floor(Math.random() * types.length);
    const type = types[typeIndex];
    const isRideOrRun = type === 'Run' || type === 'Ride';
    
    activities.push({
      id: `i${1000 + i}`,
      icu_athlete_id: TEST_ATHLETE_ID,
      name: `${names[typeIndex]} ${i}`,
      type,
      start_date_local: date.toISOString(),
      distance: isRideOrRun ? Math.floor(Math.random() * 20000) + 3000 : 0,
      moving_time: Math.floor(Math.random() * 7200) + 600,
      elapsed_time: Math.floor(Math.random() * 8400) + 600,
      average_heartrate: Math.floor(Math.random() * 60) + 100,
      max_heartrate: Math.floor(Math.random() * 30) + 170,
      icu_training_load: Math.floor(Math.random() * 150) + 20,
      icu_power_peaks: type === 'Ride' ? {
        peak5min: Math.floor(Math.random() * 100) + 250,
        peak20min: Math.floor(Math.random() * 80) + 200,
        peak60min: Math.floor(Math.random() * 60) + 180
      } : {},
      icu_hr_zones: [90, 120, 145, 165, 185]
    });
  }
  
  return activities;
}

export default {
  TEST_ATHLETE_ID,
  TEST_ATHLETE_NAME,
  SAMPLE_ACTIVITIES,
  SAMPLE_FITNESS_DATA,
  SAMPLE_WELLNESS_DATA,
  SAMPLE_RACES,
  generateTestActivities
};