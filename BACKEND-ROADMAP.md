# Roadmap: login og automatisk synkronisering

Den statiske GitHub Pages-version kan udvides med Supabase uden at ændre designet.

## Foreslået næste trin

1. Opret Supabase-projekt.
2. Tilføj login med e-mail eller magic link.
3. Opret tabeller for `jobs`, `finance_records`, `work_entries`, `calendar_events`, `entities` og `settings`.
4. Brug Row Level Security, så hver bruger kun kan læse egne data.
5. Gem billeder i Supabase Storage i stedet for `localStorage`.
6. Erstat `loadState()` og `saveState()` i `docs/app.js` med databasekald og lokal offline-kø.
7. Behold JSON-export som ekstra sikkerhedskopi.

## Anbefalet datastruktur

Hver post bør mindst have:

- `id`
- `user_id`
- `type`
- `payload` (JSON)
- `created_at`
- `updated_at`

Det er den hurtigste vej fra den nuværende app til ægte Windows/tablet-synkronisering.
