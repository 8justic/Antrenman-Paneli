# Intervals.icu Dashboard Design

## Goal

Make the fitness dashboard concise and data-led while allowing the user to inspect all available history from the existing Intervals.icu sources.

## Approved scope

- Keep the four existing sources: athlete profile, activities, fitness history, and wellness.
- Request the full available activity and wellness history instead of limiting activities and wellness to 90 days. Fitness history continues to be derived from wellness records containing fitness metrics.
- Organize the interface into Overview, Activities, Fitness, and Wellness tabs.
- Keep the overview focused on key current metrics and short interpretations derived only from available data.
- Make all records accessible through searchable/filterable, paginated lists. Show the meaningful fields returned for each record in its detail view without crowding the summary.
- Remove the hard-coded race banner and race-readiness recommendations.
- Keep API credentials on the server; do not expose them to the browser.

## Out of scope

- Adding Intervals.icu API sources beyond the four listed above.
- Estimating missing measurements or making training/medical recommendations.
- Adding dependencies or changing authentication.

## Design constraints

- Keep the interface in Turkish and avoid redundant explanatory copy.
- Preserve visible loading, empty, refresh, and error states.
- Do not silently hide unsupported or missing data; render available fields and clearly show when a category has no records.
- Client-side pagination must not discard historical records.
