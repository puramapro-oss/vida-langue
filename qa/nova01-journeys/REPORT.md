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
- Mobile : `profileNativeCode` lit la même colonne `language_native`. Code à deux lettres, sinon `fr`. Cible HoloTalk = langue du persona.
- ONE : aucun client PURAMA ONE dans ce dépôt. Non modifié.

## Contrats

- Phonétique accepte `phrase` ou `text`, `targetLanguage` ou `target_language`, `nativeLanguage` / `native_language` / `source_language`.
- Session accepte `natif-instinct` → mode `phonetic`, et `duration_minutes` → secondes.
- HoloTalk : `language` sert de langue cible si `targetLanguage` est absent. Personas mobiles (`maya-en`, `lucia-es`, …) alias vers les personas existants.
- Auth web : cookie Supabase. Auth mobile : même utilisateur via `Authorization: Bearer`.

## Preuves

- `npx vitest run` : 4 fichiers, 21 tests, exit 0 (2026-11-15 22:40). Dont `journey-continuity` et `profile-native`.
- `npx eslint` sur `src/lib/profile-native.ts` et son test : exit 0. Lot web précédent : exit 0.
- `npx tsc --noEmit` : 0 erreur dans les fichiers du lot au contrôle précédent. 10 erreurs préexistantes hors lot (hypno, neuroflow, sleep, spiritual, settings, financer, HeroSection, GuidedSession).
- GitNexus `impact` / `detect_changes` : NON EXÉCUTÉS. MCP gitnexus injoignable. CLI `node /Users/matissdornier/purama/.gitnexus/run.cjs` : `npm error code EPERM` sur le cache root-owned. Index `purama-master`, pas ce worktree.
- Mobile : pas de `node_modules` local, `tsc` mobile non exécuté.
- Navigateur : non exécuté (pas d'outil navigateur, build web bloqué par les erreurs TS préexistantes).
