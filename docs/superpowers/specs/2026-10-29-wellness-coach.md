# Activity Workout Coach Design

## Goal

Put a concise, local coach note on each activity detail, based on the activity type/content and matching same-day wellness metrics. Keep wellness history focused on useful recovery metrics.

## Approved direction

- Use deterministic, local analysis. Do not call an external AI service or transmit health/workout data to a new provider.
- For each activity, match its local activity date to a wellness date, falling back from local start date to start date and activity date.
- Show a concise workout summary and a short Turkish coach note in the activity record details.
- Expand activity details across the table width; keep the coach heading and comment in one horizontal row on desktop.
- Allow one optional workout tag per activity. A selected tag takes precedence over automatic classification and is stored only in the current browser.
- For activities tagged as intervals, load the activity's actual Intervals.icu work intervals on demand and show each recorded work split's distance, duration, and available average heart rate. If the activity has no repeated recorded work intervals, use only a clear repeated fast/slow pattern in the pace stream to provide explicitly labeled estimated splits; do not present estimates as watch-recorded laps.
- Show only useful recovery fields in wellness record details: sleep duration/score/quality, HRV, resting/sleeping heart rate, readiness, fatigue, soreness, stress, and mood. Omit irrelevant raw fields from the wellness detail view.
- Detect workout category only from evidence available in the activity record: explicit name/description/tags, structured interval summaries, meaningful interval/lap details, HR-zone distributions, or a clearly longer-than-usual run. Do not infer interval training from average pace or heart rate alone, and do not infer easy solely from an ambiguous aggregate.
- If an activity's category is missing/uncertain, say so plainly. Keep the comment factual, conservative, and non-medical.
- Keep all API data fields available in the Activities view, with the coach panel replacing the generic raw field dump there.
- Limit the athlete profile response sent to the browser to the display name; do not expose credentials, email, or unrelated settings.

## User experience

Activity history retains its searchable and paginated list. Each activity opens a full-width “Koç notu” panel instead of the generic raw-field dump. On desktop, the panel places workout stats, same-day recovery metrics, and the coach note side by side; the note heading and text share a horizontal row. The user can set one activity tag (Interval, Easy, Long, Tempo, Recovery, Strength, or Other) or return to automatic classification. Tags are browser-local and never sent to Intervals.icu. An activity without matching wellness still gets a training-type interpretation with a clear missing-wellness note.

Wellness history retains its date and key summary columns. Its detail view shows only the allowlisted recovery metrics; it does not contain the workout coach note.

## Out of scope

- Generative AI or third-party coach providers.
- Medical assessment, injury diagnosis, or prescriptive training plans.
- Guessing interval/easy/long categories from ambiguous aggregate metrics.

## Safety and privacy

- No athlete API key, email, profile settings, or unrelated wellness fields are returned to the browser.
- Comments describe recorded metrics, identify missing evidence, and avoid medical claims.
