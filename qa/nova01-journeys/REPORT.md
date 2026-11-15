# NOVA01 — parcours Natif Instinct et HoloTalk

Date: 2026-11-15
Base locale: `9b231e56326d9628164a7637a71cde5d9d8abfd7`
Réservation évitée: `X04-VIDALANGUE-TTS-CANCEL-20261029` (`src/lib/elevenlabs-client.ts`, test homonyme, `qa/x04-tts-cancel/**`). `GuidedSession.tsx` et `SessionControls.tsx` non touchés : correctif d'annulation TTS déjà sur `codex/x04-vida-langue-tts-cancel-20261029`, non fusionné.
Correctifs Codex non recopiés: contrats TypeScript `codex/next5d-2-vida-langue` (`ttsRate`, `finish`, Hero, ProfileTab, DossierStep) et `formatDate` (`6463bf3`, `f60fdd7`).

## Parcours

- Hub `/dashboard/sessions` : 8 modes, routes réelles. Liens préfixés par la locale active.
- Natif Instinct : `/dashboard/sessions/natif-instinct` + `POST /api/phonetic`.
- HoloTalk : `/dashboard/sessions/holotalk` + `POST /api/holotalk`.
- Progression : `POST /api/sessions` uniquement. Brouillon `sessionStorage` (`veda-journey:v1`) = reprise d'exercice, pas un second score.
- Compte : `profiles.language_native` / `languages_learning` lus une fois. Lien vers `/onboarding`. Pas de second abonnement.
- ONE : aucun client PURAMA ONE dans ce dépôt. Non modifié.

## Contrats

- Phonétique accepte `phrase` ou `text`, `targetLanguage` ou `target_language`, `nativeLanguage` / `native_language` / `source_language`.
- Session accepte `natif-instinct` → mode `phonetic`, et `duration_minutes` → secondes.
- HoloTalk : `language` sert de langue cible si `targetLanguage` est absent. Personas mobiles (`maya-en`, `lucia-es`, …) alias vers les personas existants.
- Auth web : cookie Supabase. Auth mobile : même utilisateur via `Authorization: Bearer`.

## Preuves

- `npx vitest run` : 3 fichiers, 19 tests, exit 0 (dont `src/lib/journey-continuity.test.ts`, 13 tests).
- `npx eslint` sur les fichiers du lot : exit 0.
- `npx tsc --noEmit` : 0 erreur dans les fichiers du lot. 10 erreurs préexistantes hors lot (hypno, neuroflow, sleep, spiritual, settings, financer, HeroSection, GuidedSession).
- Mobile : pas de `node_modules` local, `tsc` mobile non exécuté.
- Navigateur : non exécuté (pas d'outil navigateur dans cette session, build web bloqué par les erreurs TS préexistantes).
