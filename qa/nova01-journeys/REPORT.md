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

## Reprise 2026-11-19 — NOVA-R19-2154-01

Parent inchangé au début du travail : `89ee6c447695769cacd9399ce85d6a2d4ece8a21`. Branche `nova01/vida-langue-journeys`. Claim `.coord/NOVA-R19-2154-01-VIDA-LANGUE-JOURNEYS.claim`. Les commits `38ca96a` et `89ee6c4` (Natif Instinct, HoloTalk, alias de langues, langue maternelle) ne sont pas réécrits.

Code validé localement, non intégré : pas de push, pas de merge vers `main`, pas de mise à jour de `nova01/vida-langue-journeys-pr`. Commit de la reprise : `2aace238294b8008eae39bca2dafc14dbbe5f586`, parent `89ee6c4`.

Fichiers laissés hors commit, déjà sales avant cette reprise : `package.json`, `package-lock.json`, `next.config.ts`, `task_plan.md`, `STRIPE_CONNECT_KARMA_V4.md`, `migrations/2026-09-04-antifraud-identity.sql`, `.worktrees/`, `qa/nova01-journeys/nova01-journeys.bundle`.

### Écarts fermés dans ce commit

- Liens du tableau de bord Natif Instinct, HoloTalk et mission du jour passent par `withLocale`.
- `POST /api/sessions/guided` authentifie le Bearer via `getRequestUser`. Le mobile envoie la langue cible du compte et `language_native`, et lit `{ text, mode, step }` (neuroflow : pas 0, 1, 2).
- Échec fournisseur HoloTalk : marque stable `[VEDA a perdu le souffle`. Le web et le mobile ne la lisent pas à voix haute et ne postent pas de session. Les catch de `/api/phonetic`, `/api/holotalk`, `/api/sessions/guided` et `/api/sessions` ne renvoient plus `err.message`.
- Reprise mobile : brouillon chunké SecureStore (natif) ou `sessionStorage` (Expo web), clé `veda-journey:v1`, hydraté après l'auth. Le brouillon n'est pas un score.
- Progression affichée seulement si le corps confirmé contient `ok`, `session_id` et `xp_earned` numérique (0 inclus). Sinon le texte d'attente. L'XP renvoyé est celui de la ligne `sessions`. Un échec du compteur profil ne transforme pas cette ligne en 500.
- Contrat partagé : `src/lib/journey-contract.ts` et `mobile/src/lib/journey-contract.ts` identiques (`cmp`).
- Correctifs Codex hors X04 : `HeroSection` (`value`), `ProfileTab` (email nullable), `DossierStep` (`organisme`), `formatDate` / `formatPrice` / `formatNumber` fermés.

### Raccord — ne pas prendre ces fichiers

`X04-VIDALANGUE-TTS-CANCEL-20261029` garde `src/lib/elevenlabs-client.ts`, `src/components/sessions/GuidedSession.tsx`, `src/components/sessions/SessionControls.tsx`, `qa/x04-tts-cancel/**`. Non édités.

`npx tsc --noEmit --pretty false --incremental false` : 6 erreurs, toutes sur `GuidedSession`.

- `hypno`, `neuroflow`, `sleep`, `spiritual` : `ttsRate` absent de `Props`. `be27d11` sur `codex/next5d-2-vida-langue` déclare `ttsRate?: number` à la ligne 27 de `GuidedSession.tsx`.
- `GuidedSession.tsx:81` : `finish` lu avant sa déclaration (`const finish` ligne 149). `1477cb0` sur `codex/x04-vida-langue-tts-cancel-20261029` place `const finish = useCallback` à la ligne 68.
- Le lien retour reste `href="/dashboard/sessions"` sans locale.
- Le toast `if (data.xp_earned)` ne teste pas `res.ok` et traite 0 comme un échec.

Le raccord tient dans `GuidedSession.tsx` : garder l'annulation TTS de `1477cb0`, ajouter `ttsRate?` de `be27d11`, préfixer le lien retour, n'afficher l'XP qu'après `res.ok` et un `xp_earned` numérique. Ne pas importer le diff `retention` ni `task_plan.md` de next5d.

### Preuves du 2026-11-19

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 21 tests, exit 0 (23:07, locale). Avertissement Vite configLoader et DEP0205, sans échec.
- PASS — `npx eslint` sur les 15 fichiers web du lot : exit 0.
- PASS — `cmp` des deux `journey-contract.ts`.
- PARTIEL — navigateur local. `next dev --webpack --port 3015` avec l'env du dépôt canonique (aucune valeur recopiée ici). Playwright via Chrome du système :
  - `GET /fr` → 200, texte « apprenants », 0 `pageerror`, pas de débordement horizontal en 1280×800 ni 390×844.
  - `GET /` → 307 `/fr`. `GET /dashboard` → 307 `/fr/dashboard`.
  - `GET /fr/dashboard/sessions/natif-instinct` → `/fr/login?next=%2Ffr%2Fdashboard%2Fsessions%2Fnatif-instinct`, formulaire de connexion visible.
  - `GET /ar/dashboard/sessions/holotalk` → `/fr/login?next=%2Far%2Fdashboard%2Fsessions%2Fholotalk`. La locale d'origine reste dans `next`. La page de login elle-même est `/fr` (middleware non modifié).
  - `POST` sans session sur `/api/sessions`, `/api/phonetic`, `/api/holotalk`, `/api/sessions/guided` → 401 `{"error":"Non authentifié"}`.
  - Parcours authentifié (décomposition, flux HoloTalk, XP à l'écran) : NON TESTÉ. Pas de session de compte.
- BLOQUÉ — `npx tsc --noEmit` : exit 2, 6 erreurs listées au raccord. Les 4 erreurs settings / financer / HeroSection / format ne sont plus dans la sortie.
- BLOQUÉ — `npx next build --webpack` : compilation webpack réussie en 10,7 s, puis échec TypeScript sur `ttsRate` (première des 6).
- BLOQUÉ — `npx next build` (Turbopack) : panique `Symlink [project]/nova01-vida-langue-20261115/node_modules is invalid, it points out of the filesystem root`. Cause : `next.config.ts` sale, non commité, pose `turbopack.root` sur le parent de ce worktree, et `node_modules` est un lien vers `/Users/matissdornier/purama/vida-langue/node_modules`. Fichier non modifié.
- NON TESTÉ — `tsc` mobile. Pas de `mobile/node_modules`. Pas de `npm ci` (lock racine sale, non touché).
- NON TESTÉ — simulateur Expo, ElevenLabs, Claude, écriture Supabase réelle.
- UNKNOWN — GitNexus. MCP injoignable dans cette session. Pas de `gitnexus analyze --force`. L'impact n'est pas un PASS.

### Reste

| Sujet | Classe |
| --- | --- |
| Contrats, tests unitaires, eslint du lot, routes 401, landing locale | PASS |
| Navigation dashboard authentifiée, exercice cliqué, XP lu à l'écran | PARTIEL |
| Build et `tsc` à cause de `GuidedSession` | BLOQUÉ |
| Build Turbopack à cause de `next.config.ts` préexistant | BLOQUÉ |
| Mobile `tsc`, Expo, fournisseurs externes, GitNexus, CI, push | NON TESTÉ |

## Validation 2026-11-19 — annulation et contrôles

Parent : `2e857872dd8fa77da0ba9aede93ac14b9afa9ac6`. Aucun correctif de `2aace23` réécrit. `GuidedSession.tsx`, `SessionControls.tsx`, `elevenlabs-client.ts` et `qa/x04-tts-cancel` non édités. Les fichiers sales préexistants restent hors commit.

Défaut reproductible corrigé dans les fichiers du lot : une tentative annulée pouvait encore appeler `POST /api/sessions`, et la fin du guidé mobile pouvait poster deux fois si l'effet se relançait. `shouldRecordProgress` refuse l'essai annulé, le texte vide et la marque fournisseur. L'annulation web appelle `stopSpeaking()` (API X04, fichier non modifié) et interrompt le POST de progression encore en vol. Le guidé mobile mémorise un seul POST par préparation.

### Preuves

- PASS — `npx vitest run` : 4 fichiers, 22 tests, exit 0 (23:52). Le test ajouté couvre annulation, texte vide et marque fournisseur.
- PASS — `npx eslint` sur les fichiers web touchés : exit 0.
- PASS — `cmp` des deux `journey-contract.ts`.
- PASS — `cd mobile && npx tsc --noEmit` : exit 0, sortie vide, après installation locale `mobile/node_modules` (`npm ci --ignore-scripts`, 875 paquets, lock mobile non modifié).
- PASS — navigateur Chrome headless, `next dev --webpack` port 3015 : `/` → `/fr`, « apprenants », 0 `pageerror`, pas de débordement en 1280×800 ni 390×844. Natif Instinct → `/fr/login?next=%2Ffr%2Fdashboard%2Fsessions%2Fnatif-instinct`. HoloTalk `de` → `/fr/login?next=%2Fde%2Fdashboard%2Fsessions%2Fholotalk`.
- PASS — quatre POST sans session : 401 `{"error":"Non authentifié"}`.
- PARTIEL — clic authentifié sur annuler, graver, parler, lire « +N XP ». Pas de session de compte. Le bouton Annuler n'est pas rendu sans login.
- BLOQUÉ — `npx tsc --noEmit` : exit 2, exactement 6 erreurs, toutes `GuidedSession` (`ttsRate` sur hypno, neuroflow, sleep, spiritual ; `finish` ligne 81). Réservation X04 toujours en revue. Raccord inchangé.
- BLOQUÉ — `npx next build --webpack` : compilation réussie en 4,7 s, puis échec TypeScript sur `ttsRate`.
- BLOQUÉ — `npx next build` Turbopack : non relancé. Cause déjà observée et toujours présente : `next.config.ts` sale, `turbopack.root` hors du lien `node_modules` → `/Users/matissdornier/purama/vida-langue/node_modules`.
- NON TESTÉ — simulateur Expo, ElevenLabs, Claude, écriture Supabase réelle, CI, push.
- NON TESTÉ — GitNexus. `run.cjs status` : « Repository not indexed ». Pas de `gitnexus analyze` (disque 95 %, 48 Gi libres).
- PASS — `bash scripts/policy-check.sh` depuis `/Users/matissdornier/purama` : POLICY_OK. Depuis ce worktree : POLICY_FAIL, canon absent. Canon non copié ici.

Incident réparé, hors commit : un `npm ci` lancé par erreur à la racine du worktree a été tué et avait commencé à vider le `node_modules` partagé. Restauration par `npm ci` dans `/Users/matissdornier/purama/vida-langue` (777 paquets, `react` de nouveau présent). `git diff --stat` du lock reste le sale préexistant (1781 lignes). Aucun de ces fichiers n'est dans le commit.

| Sujet | Classe |
| --- | --- |
| Annulation / une seule progression (contrat + tests) | PASS |
| `tsc` mobile | PASS |
| Navigation publique et barrière login avec locale dans `next` | PASS |
| Parcours authentifié cliqué | PARTIEL |
| `tsc` web et build webpack | BLOQUÉ sur `GuidedSession` / X04 |
| Build Turbopack | BLOQUÉ sur `next.config.ts` préexistant |
| Expo, fournisseurs, GitNexus, CI | NON TESTÉ |

## Déblocage 2026-11-21 — GuidedSession

Ordre : terminer le lot. Branche X04 et `elevenlabs-client.ts` non modifiés. `SessionControls.tsx` et `qa/x04-tts-cancel` non modifiés.

`src/components/sessions/GuidedSession.tsx` :

- `finish` est déclaré avant l'effet qui l'appelle.
- `ttsRate?` est accepté. Le débit reste dans le client TTS.
- Le retour utilise `withLocale` et `journey.backSessions` (16 locales déjà présentes).
- Le toast « +N XP » part seulement de `confirmedSession` (`ok`, `session_id`, `xp_earned`).
- `finishedRef` empêche un second `POST /api/sessions` pour la même session. `start` et `reset` rouvrent le droit d'enregistrer.

### Preuves

- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0, 0 erreur.
- PASS — `npx eslint src/components/sessions/GuidedSession.tsx` : exit 0.
- PASS — vitest 4 fichiers, 22 tests, exit 0.
- PASS — `npx next build --webpack` : exit 0. Compilation 6,6 s, TypeScript 5,7 s, 41 pages statiques.
- BLOQUÉ — `npx next build` (Turbopack, script `build`) : exit 1, `Symlink [project]/nova01-vida-langue-20261115/node_modules is invalid, it points out of the filesystem root`. Cause : `next.config.ts` sale, non commité. Le build qui passe est `npx next build --webpack`.
- PARTIEL — parcours guidé cliqué dans le navigateur. La page exige une session. Pas de compte de test utilisé.
- NON TESTÉ — Expo, ElevenLabs, Claude, écriture Supabase, CI, push. GitNexus non indexé.

Code validé localement. Non intégré : pas de push.

## Parcours 2026-11-22 — fin, voix, langue

Parent conservé : `ce2e1378bbd9f2ebe95401ff68dd8371ea5e8021`. Corrections de `GuidedSession` (finish avant l'effet, `ttsRate?`, lien localisé, XP confirmé, un seul POST) non réécrites. `elevenlabs-client.ts`, `SessionControls.tsx` et `qa/x04-tts-cancel` non modifiés. Pas de second moteur vocal. ONE et IAO non touchés.

Défauts constatés et corrigés :

- Une phase vide ou portant `[VEDA a perdu le souffle` pouvait être affichée, lue, puis gravée. `speakableText` refuse ce texte. `POST /api/sessions/guided` répond 502 sans le renvoyer. Le guidé ne poste `/api/sessions` que si une phase parlable a été livrée. L'échec de la première phase arrête le minuteur.
- Dernière phase : bouton Terminer, sans attendre la fin du minuteur. Le mobile guidé fait de même et enregistre la durée réellement écoulée. L'XP reste celle du mode.
- Le mobile guidé lisait tout en `fr-FR` à débit fixe 0,85. Il parle maintenant `speechLocale(cible)` et `guidedPlaybackRate(mode)` (neuroflow 0,92, sleep 0,78, hypno 0,82, spirituel 0,85, sinon 0,95). `ttsRate` web reste optionnel et n'est pas poussé dans le client TTS réservé.
- Les langues du compte n'écrasent plus un choix déjà fait : une seule hydratation, code connu seulement.
- Échec de lecture : toast ou ligne « La voix n'a pas pu démarrer ». Les 16 locales ont `finish`, `voiceFailed`, `sessionDone`, `startHint`.
- Reprise Natif Instinct / HoloTalk inchangée (brouillon, pas un score).

### Preuves

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `npx eslint --max-warnings 0` sur les fichiers web touchés : exit 0.
- PASS — `cd mobile && npx tsc --noEmit` : exit 0.
- PASS — `npx next build --webpack` avec l'env locale déjà présente (valeurs non recopiées) : exit 0, 41 pages. Sans cet env : échec préexistant `supabaseUrl is required` sur `/api/referral`, hors de ce lot.
- PASS — `next dev --webpack` port 3016 : `/` → `/fr`. `/fr/dashboard/sessions/neuroflow` → `/login?next=%2Ffr%2Fdashboard%2Fsessions%2Fneuroflow`. `/de/dashboard/sessions/holotalk` → `/login?next=%2Fde%2Fdashboard%2Fsessions%2Fholotalk`. Quatre POST sans session : 401 `{"error":"Non authentifié"}`. La page de connexion contient le champ email.
- PARTIEL — bouton Terminer, changement de langue à l'écran, reprise après interruption, erreur TTS réelle : pas de session de compte, pas d'appel ElevenLabs ni Claude.
- BLOQUÉ — `npx next build` Turbopack : non relancé. Cause déjà observée : `next.config.ts` sale, lien `node_modules` hors racine. Fichier non modifié.
- NON TESTÉ — simulateur Expo, fournisseurs, écriture Supabase, CI, push. GitNexus non indexé.

| Sujet | Classe |
| --- | --- |
| Contrat parole, débit optionnel, langue, tests, tsc, eslint, tsc mobile, build webpack | PASS |
| Barrière login et locale dans `next` | PASS |
| Parcours authentifié cliqué, voix réelle | PARTIEL |
| Build Turbopack | BLOQUÉ sur `next.config.ts` préexistant |
| Expo, fournisseurs, GitNexus, CI, push | NON TESTÉ |

## Clôture 2026-11-23 — pause, reprise, enregistrement

Parent `96073b54a32285d717635bfce14486c4c1cb9c2d`. Claim `.coord/NOVA01-VIDA-LANGUE-CLOTURE-20261123.claim`. `progress.md` s'arrête en mai 2026 : Lighthouse, rejeu Playwright et signup humain restent hors lot (production gelée, aucun compte de test, `next.config.ts` non modifié).

Défauts libres corrigés sur le guidé, sans second client IA ni moteur vocal :

- Pause web : « Démarrer » (`SessionControls`, réservé, libellé inchangé) reprend la phase déjà livrée au lieu de la régénérer. Le texte `pausedHint` le dit dans les 16 locales.
- La voix ne démarre pas tant que la session est en pause.
- L'enregistrement n'est marqué fait qu'après `confirmedSession`. Sinon le bouton Réessayer rappelle `POST /api/sessions`. Quitter la page annule la requête en cours.
- Durée gravée : au moins 1 s, au plus 7200 s (`guidedElapsedSeconds`), web et mobile.
- La fin reste annoncée quand le texte de la phase reste à l'écran. Le bouton Terminer a un anneau de focus et 44 px de haut.
- Mobile guidé : Réessayer si le réseau refuse, région live sur le texte et la note, libellé du minuteur.

Non touchés : `elevenlabs-client.ts`, `SessionControls.tsx`, `claude.ts`, ONE, IAO, package, `next.config.ts`, `task_plan.md`, `progress.md`, STRIPE, migration antifraud, bundle. Le débit web reste dans le client réservé (0,95 en repli Web Speech). `ttsRate` des pages n'est toujours pas appliqué au web.

### Preuves du 2026-11-23

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Le test de parole couvre `guidedStartKind` et `guidedElapsedSeconds`.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0, relancé après la dernière édition du hook.
- PASS — `npx eslint --max-warnings 0` sur `GuidedSession.tsx` et `useGuidedRun.ts` : exit 0, même relance. Les deux fichiers restent sous 300 lignes.
- PASS — `cd mobile && npx tsc --noEmit` : exit 0. `cmp` des deux `journey-contract.ts` : identiques.
- PASS — `npx next build --webpack` avec l'env canonique déjà présente (valeurs non recopiées) : exit 0, Next.js 16.2.11, 41 pages. Avertissement middleware seulement.
- PASS — `next dev --webpack` port 3016, processus arrêté ensuite, port libre. `GET /` → 307 `/fr`. `GET /fr/dashboard/sessions/neuroflow` → 307 `/login?next=%2Ffr%2Fdashboard%2Fsessions%2Fneuroflow`. `GET /de/dashboard/sessions/holotalk` → 307 `/login?next=%2Fde%2Fdashboard%2Fsessions%2Fholotalk`. `GET /fr/login` → 200, champ email et « connexion ». Quatre POST sans session : 401 `{"error":"Non authentifié"}`. `next-env.d.ts` restauré, non commité.
- PARTIEL — pause, Terminer et Réessayer cliqués dans le navigateur : la page guidée exige une session. Pas de compte de test. La décision reprise/durée est prouvée par le test unitaire, pas par un clic.
- PARTIEL — débit audio web : le client ElevenLabs réservé reste à 0,95. Le mobile applique le débit du mode.
- BLOQUÉ — `npx next build` Turbopack : non relancé. Cause inchangée : `next.config.ts` sale, lien `node_modules` hors racine.
- NON TESTÉ — voix ElevenLabs réelle, Claude, écriture Supabase, simulateur Expo, Lighthouse, Playwright authentifié, GitNexus, CI, push.

| Sujet | Classe |
| --- | --- |
| Reprise de phase, durée, retry, tests, tsc, eslint, tsc mobile, build webpack | PASS |
| Barrière login et locale dans `next` | PASS |
| Clic authentifié, voix réelle, débit web | PARTIEL |
| Build Turbopack | BLOQUÉ sur `next.config.ts` préexistant |
| Expo, fournisseurs, Lighthouse, GitNexus, CI, push | NON TESTÉ |

## Écarts 2026-11-23 — pause, rechargement, voix précédente

Parent `e86cc9e39ac66488b8ce5841838605eb29a570a4`. Claim `.coord/NOVA01-VIDA-LANGUE-ECARTS-20261123.claim`. Une seule passe : le guidé comptait le temps de pause dans la durée gravée, un rechargement mobile pouvait accrocher une sauvegarde encore en vol, et une nouvelle demande laissait l’audio précédent. `elevenlabs-client.ts` et `SessionControls.tsx` non modifiés.

Corrections :

- `guidedPausedMs` ajoute la pause ouverte. `guidedElapsedSeconds` retire ces millisecondes (plancher 1 s, plafond 7200 s). Web et mobile guidé. Le premier essai de sauvegarde fige la durée : Réessayer ne l’allonge pas et ne poste pas un second score.
- Web : un second `Démarrer` est ignoré tant que la session court. Échec de la première phase : le garde se relâche. La lecture de la phase livrée reste dans la langue de cette phase. `generate`, Natif Instinct et HoloTalk appellent `stopSpeaking()` avant la nouvelle demande.
- Mobile guidé : Pause retire le temps, Recharger incrémente un numéro de session et ignore la sauvegarde précédente, `Speech.stop()` au chargement. Après confirmation, Démarrer ne relance plus le minuteur. Natif Instinct et HoloTalk coupent la voix au début de la demande.
- Lien retour web : 44 px et anneau de focus. Lecteur d’écran réel non branché.

Contrat laissé à X04, sans édition du client réservé : `speakWithElevenLabs(text, language)` n’accepte pas de débit. Critère quand le client l’ouvrira : paramètre optionnel, défaut 0,95, neuroflow 0,92, sleep 0,78, hypno 0,82, spirituel 0,85. Pas de second service ni de quota.

### Preuves de cette passe

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Les assertions couvrent `guidedPausedMs` et la durée sans pause.
- PASS — `npx eslint --max-warnings 0` sur les fichiers web touchés : exit 0. `useGuidedRun.ts` tient en 300 lignes.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0.
- NON RELANCÉ — `npx next build --webpack`. Disque 99 % (11 Gi libres). La preuve webpack du parent `e86cc9e` n’est pas rejouée.
- PARTIEL — clic authentifié. Pas de compte de test. Pas de lecteur d’écran réel.
- NON TESTÉ — ElevenLabs, Claude, écriture Supabase, simulateur Expo, GitNexus, CI, push. Le bouton Réécouter de `SessionControls` reste réservé X04.

| Sujet | Classe |
| --- | --- |
| Durée hors pause, garde double départ, voix coupée, tests, tsc, eslint, tsc mobile | PASS |
| Build webpack | NON RELANCÉ — disque 99 % |
| Clic authentifié, lecteur d’écran réel, débit web | PARTIEL |
| Fournisseurs, Expo, GitNexus, CI, push | NON TESTÉ |

## Rechargement guidé mobile — 2026-11-23

Parent `3f89f8b7eeab6610359566932f93f9a38611e747`. Claim `.coord/NOVA01-VIDA-LANGUE-RELOAD-20261123.claim`.

Défaut : « Recharger » remettait le score à zéro avant la réponse. Un échec laissait l’ancienne phase affichée mais non sauvée, donc un second `POST /api/sessions`. Deux appuis pouvaient aussi appliquer la préparation la plus lente.

Correction : `acceptGuidedPreparation` n’accepte que la demande encore courante. Le score, l’horloge et les phases ne changent qu’après une préparation parlable. L’échec reste annoncé sur la session affichée. Un second appui est ignoré pendant la préparation. Quitter l’écran annule la demande.

### Preuves

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Le test de contrat couvre une préparation courante, une préparation périmée, zéro et un identifiant non entier.
- PASS — `npx eslint --max-warnings 0` sur `journey-contract.ts` et son test : exit 0.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0.
- NON RELANCÉ — webpack, clic authentifié, fournisseurs, Expo, lecteur d’écran. Disque déjà à 99 %. Pas de compte de test.

| Sujet | Classe |
| --- | --- |
| Rechargement guidé sans second score, tests, tsc, eslint, tsc mobile | PASS |
| Webpack, clic authentifié, fournisseurs, Expo | NON RELANCÉ |

## Dictée et cibles 44 px — 2026-11-30

Parent `f64b9f4637d0c562d47fe06823c1da1a1bfcbeff`. Claim `.coord/NOVA01-VIDA-LANGUE-CAPTURE-20261130.claim`.

Défauts : une seconde dictée HoloTalk empilait un recognizer. Envoyer, Réessayer, effacer ou quitter laissait la capture. L'erreur « VEDA n'a pas capté ta voix. » partait aussi sur un arrêt voulu. La page dupliquait la carte de locales. Plusieurs contrôles web et mobiles des parcours restaient sous 44 px ou sans anneau de focus. Le bouton Réécouter d'un message HoloTalk disparaissait au survol desktop.

Corrections :

- Second appui, envoi, Réessayer, effacement, annulation et démontage arrêtent la capture en cours. Le toast d'échec ne part que si cette capture est encore la capture active.
- La langue de dictée vient de `speechLocale`. La carte locale de la page est retirée.
- Web : retour, selects, chips, onglets, micro, envoi, annulation, Réessayer et lien compte à `min-h-11` avec anneau de focus. Réécouter reste visible.
- Mobile Natif Instinct, HoloTalk et retour guidé : `minHeight` 44 et rôle bouton. `SessionControls` et `elevenlabs-client.ts` non édités. Le `Button` global n'est pas changé.

### Preuves

- PASS — `npx eslint --max-warnings 0` sur HoloTalk, Natif Instinct, `JourneyNotices.tsx`, `SessionSetup.tsx` : exit 0. HoloTalk tient en 286 lignes.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0.
- NON RELANCÉ — vitest 23/23 du parent `f64b9f4`. Aucun contrat modifié.
- NON RELANCÉ — `npx next build --webpack`. Disque données 99 % (16 Gi libres).
- NON TESTÉ — `SpeechRecognition` dans un navigateur, clic authentifié, lecteur d'écran réel, ElevenLabs, Claude, Supabase, Expo, GitNexus, CI, push.

| Sujet | Classe |
| --- | --- |
| Arrêt de dictée, cibles 44 px, eslint, tsc web, tsc mobile | PASS |
| Vitest inchangé, webpack | NON RELANCÉ |
| Navigateur, lecteur d'écran, fournisseurs, Expo, GitNexus, CI, push | NON TESTÉ |

## Coupure audio — 2026-11-30

Parent `4f2065d752178f49fda94bf87ff87ac2e5c51a93`. Claim `.coord/NOVA01-VIDA-LANGUE-COUPURE-20261130.claim`. `elevenlabs-client.ts` non édité. `stopSpeaking()` est seulement appelé.

Défauts : démarrer la dictée laissait la voix de VEDA. Réécouter un message HoloTalk laissait le micro ouvert. Dans le guidé, Réécouter dans les 300 ms suivant une phase était redémarré par la lecture automatique. Le bouton Réécouter de `SessionControls` restait sous 44 px. Le claim X04 courant ne réserve pas ce fichier.

Corrections :

- La dictée appelle `stopSpeaking()` au moment où la capture démarre.
- Réécouter un message coupe d'abord la dictée.
- `speak` guidé annule le minuteur de lecture encore en attente.
- Démarrer, Pause, Phase suivante, Recommencer et Réécouter sont à `min-h-11`, avec anneau de focus. Réécouter a `type="button"`.

### Preuves

- PASS — `npx eslint --max-warnings 0` sur `useGuidedRun.ts`, `SessionControls.tsx`, HoloTalk : exit 0. `useGuidedRun.ts` tient en 300 lignes. HoloTalk en 288.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- NON RELANCÉ — vitest, tsc mobile, webpack. Aucun contrat ni fichier mobile modifié. Disque données 99 % (15 Gi libres).
- NON TESTÉ — clic navigateur, lecteur d'écran, voix réelle.

| Sujet | Classe |
| --- | --- |
| Coupure dictée/voix, minuteur guidé, 44 px, eslint, tsc web | PASS |
| Vitest, tsc mobile, webpack | NON RELANCÉ |
| Navigateur, lecteur d'écran, voix réelle | NON TESTÉ |

## Erreurs de sortie, micro et réseau — 2026-11-30

Parent `fbac950321ac3ce2f63fc6c3accf88e6260ed401`. Claim `.coord/NOVA01-VIDA-LANGUE-ERREURS-20261130.claim`. `elevenlabs-client.ts` non édité. Le correctif d'annulation tardive reste sur `codex/x04-vida-langue-tts-cancel-20261029`, réservé pour revue.

Défauts corrigés dans les fichiers de ce lot :

- Quitter HoloTalk, Natif Instinct ou une session guidée appelle `stopSpeaking()`. La voix déjà lancée s'arrête. Une réponse ElevenLabs encore en transfert peut encore démarrer après coup : ce cas est dans le client réservé.
- Dictée refusée (`not-allowed`, `service-not-allowed`, `audio-capture`) : « Le micro est bloqué. Autorise-le dans le navigateur, puis réessaie. » Un arrêt voulu (`aborted`) ne montre pas d'erreur. Les 16 locales ont les trois phrases.
- Mobile guidé, HoloTalk et Natif Instinct n'affichent plus `Failed to fetch` ni un corps HTML. Le message produit court passe. Sinon : « Connexion perdue. Réessaie. » ou la phrase du parcours. L'API mobile fait de même pour un corps non JSON.

### Preuves

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Les assertions couvrent l'arrêt voulu, le micro refusé et `Failed to fetch`.
- PASS — `npx eslint --max-warnings 0` sur les fichiers web touchés : exit 0. `useGuidedRun.ts` tient en 300 lignes. HoloTalk en 291.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0. `cmp` des deux `journey-contract.ts` : identiques.
- PASS — `npx next build --webpack` avec le `.env.local` canonique lié, ignoré par git : exit 0, 41 pages. Sans ce lien : `supabaseUrl is required` sur `/api/referral`, inchangé.
- PASS — `next start` sur `127.0.0.1:3016`, puis processus arrêté, port libre. `GET /` → 307 `/fr`. `GET /fr/dashboard/sessions/holotalk` → 307 `/login?next=%2Ffr%2Fdashboard%2Fsessions%2Fholotalk`. `GET /de/dashboard/sessions/natif-instinct` → 307 `/login?next=%2Fde%2Fdashboard%2Fsessions%2Fnatif-instinct`. `GET /fr/login` → 200, champ email et « connexion ». Quatre POST sans session : 401 `{"error":"Non authentifié"}`.
- NON TESTÉ — clic authentifié, lecteur d'écran, voix ElevenLabs réelle, simulateur Expo. Le client TTS réservé n'accepte toujours pas de débit.

| Sujet | Classe |
| --- | --- |
| Sortie coupe la voix en cours, micro refusé, erreur mobile bornée, tests, tsc, eslint, build webpack, barrière login | PASS |
| Annulation pendant le transfert ElevenLabs, débit web | BLOQUÉ — client X04 réservé |
| Clic authentifié, voix réelle, Expo | NON TESTÉ |

## Sortie mobile, mode guidé, erreurs web — 2026-11-30

Parent `46cd33540c3f3c56b61baebdcf921dfe9dc5e500`. Claim `.coord/NOVA01-VIDA-LANGUE-SORTIE-20261130.claim`. `elevenlabs-client.ts` non édité.

Défauts reproduits avant correction :

- HoloTalk et Natif Instinct mobile : le démontage n'appelait que `abortRef.current?.abort()`. `Speech.stop()` était absent. Une réponse déjà reçue pouvait encore appeler `Speech.speak`.
- Le guidé mobile gravait `mode ?? 'unknown'` lu sur l'écran visible. `preparedMode` n'existait pas. Changer de mode pouvait donc enregistrer l'ancienne préparation sous le nouveau mode. La langue parlée suivait le profil courant, pas la langue de la préparation.
- Web : `err.error || …`, `data.error ?? …` et `apiError || …` affichaient `Failed to fetch` tel quel.

Corrections :

- Quitter HoloTalk ou Natif Instinct mobile coupe la voix et refuse une lecture dont l'écran n'est plus propriétaire (`mayStartSpeech`).
- Le guidé mobile ne parle et ne poste `/api/sessions` que si le mode préparé est encore le mode affiché (`guidedScoreMode`). La langue gravée est celle envoyée à la préparation. Changer de mode annule la préparation en cours, arrête la voix et vide l'écran.
- HoloTalk, Natif Instinct et le guidé web passent l'erreur API par `boundedNotice`.

### Preuves

- PASS — reproduction source avant correctif : les deux démontages mobiles sans `Speech.stop()`, guidé sans `preparedMode`, trois hooks sans `boundedNotice`. Expression `Failed to fetch` conservée par `||`.
- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Le contrat couvre une lecture refusée après sortie et un score refusé si le mode visible n'est plus celui préparé.
- PASS — `npx eslint --max-warnings 0` sur `journey-contract.ts`, son test, `useGuidedRun.ts`, `useHoloJourney.ts`, `usePhoneticJourney.ts` : exit 0.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0. `cmp` des deux `journey-contract.ts` : identiques.
- PASS — `bash scripts/policy-check.sh` depuis `/Users/matissdornier/purama` : POLICY_OK. Depuis ce worktree : POLICY_FAIL, canon absent. Canon non copié.
- NON RELANCÉ — `npx next build --webpack` et `next start`. Disque données 100 %, environ 1,1 Gio libre. `DISK_PRESSURE`. Pas de nouveau serveur. `127.0.0.1:3016` ne répond pas.
- NON TESTÉ — clic authentifié, lecteur d'écran, voix réelle, simulateur Expo.
- BLOQUÉ — une réponse ElevenLabs encore en transfert peut démarrer après `stopSpeaking()`. Le correctif est dans `elevenlabs-client.ts`, réservé par `X04-VIDALANGUE-TTS-CANCEL-20261029`. Le débit web reste dans ce client.

| Sujet | Classe |
| --- | --- |
| Sortie mobile coupe la voix, guidé scoré sur le mode préparé, erreur web bornée, tests, eslint, tsc web, tsc mobile | PASS |
| Webpack, barrière login de ce commit | NON RELANCÉ — disque plein |
| Lecture ElevenLabs après annulation pendant le transfert, débit web | BLOQUÉ — client X04 |
| Clic authentifié, voix réelle, Expo, push | NON TESTÉ |

## Intégration — 2026-11-30

Code `724c74ffe331a26a335208dfc7a7d8da9d5dcea9`. Branche locale `nova01/vida-langue-journeys`, sans upstream. `origin/main` `2865f4989b0001c6a359cadc084a0dd09f5a9e02` est ancêtre : 36 commits devant, 0 derrière.

Destination autorisée et disponible : `origin` branche `nova01/vida-langue-journeys-pr`. Pas de force, `main` non modifié. Pull request : https://github.com/puramapro-oss/vida-langue/pull/1

Le hash de la sauvegarde Hetzner est écrit dans le claim après ce commit, pour ne pas changer le SHA archivé.

## Dictée tardive et double envoi — 2026-11-30

Parent `a45e31ded522e8e2cdd7769723a502f176b1a216`. Claim `.coord/NOVA01-VIDA-LANGUE-DICTEE-20261130.claim`. `elevenlabs-client.ts` non édité.

Défauts reproduits dans le code avant correction :

- `onresult` écrivait le transcript même après envoi, effacement, annulation, réécoute, changement de persona ou de langue cible, et démontage. Seul l'arrêt voulu du micro doit garder la phrase.
- HoloTalk web, Natif Instinct web, HoloTalk mobile et Natif Instinct mobile lisaient `streaming` ou `loading` ou `busy` avant le rendu. Un second appel synchrone ouvrait une deuxième requête et une deuxième progression. `beginSingleAttempt` sur un drapeau synchrone : le second appel reçoit `false`.

### Preuves

- PASS — `npx vitest run` sur `journey-contract`, `journey-continuity`, `profile-native`, `utils` : 4 fichiers, 23 tests, exit 0. Le contrat garde la génération 3 contre 3, refuse 3 contre 4, et n'ouvre qu'une tentative tant que le drapeau reste vrai.
- PASS — `npx eslint --max-warnings 0` sur le contrat, son test, HoloTalk, `useHoloJourney.ts`, `usePhoneticJourney.ts` : exit 0.
- PASS — `npx tsc --noEmit --pretty false --incremental false` : exit 0.
- PASS — `cd mobile && npx tsc --noEmit --pretty false --incremental false` : exit 0. `cmp` des deux `journey-contract.ts` : identiques.
- NON RELANCÉ — webpack et navigateur. Disque données 100 %, environ 1,6 Gio libre. `DISK_PRESSURE`.
- NON TESTÉ — clic authentifié, lecteur d'écran, voix réelle, Expo, GitNexus. Pas de `gitnexus analyze`.
- BLOQUÉ — lecture ElevenLabs qui démarre après un `stopSpeaking()` pendant le transfert. Fichier réservé X04. Débit web dans ce client.

| Sujet | Classe |
| --- | --- |
| Dictée abandonnée ignorée, un seul envoi ouvert, tests, eslint, tsc web, tsc mobile | PASS |
| Webpack, navigateur | NON RELANCÉ — disque plein |
| TTS tardif ElevenLabs, débit web | BLOQUÉ — client X04 |
| Clic authentifié, voix réelle, Expo, GitNexus | NON TESTÉ |

## Build sur SSD externe — 2026-11-30

Le SSD interne est saturé. `env.zsh` de `/Volumes/PURAMA BACKUP/PURAMA-DEV-P8/` est chargé. Une écriture de sonde dans `TMPDIR` est sur `disk5s1`, monté sur `/Volumes/PURAMA BACKUP`.

Le worktree d'origine n'est pas déplacé : fichiers sales étrangers, claim historique, et un reste `/private/tmp/nova01-vida-pr` laissé intact. Build détaché créé sur le SSD externe à `6ad6ed19fd0a157217a1d28d53b585601709b3a5`. `node_modules` et `.env.local` sont des liens vers les installations déjà présentes. Aucun `npm ci`.

- PASS — `npx next build --webpack` : exit 0. Compilation 12,4 s. 41 pages statiques. `.next` 579 Mio sur `disk5s1`. Journal : `/Volumes/PURAMA BACKUP/PURAMA-DEV-P8/proofs/NOVA01-vida-langue-6ad6ed1/next-build-webpack.log`.
- NON TESTÉ — clic authentifié, voix réelle, Expo, GitNexus.
- BLOQUÉ — lecture ElevenLabs après annulation pendant le transfert. Client X04 réservé.

| Sujet | Classe |
| --- | --- |
| Webpack sur SSD externe, 41 pages | PASS |
| Clic authentifié, voix réelle, Expo, GitNexus | NON TESTÉ |
| TTS tardif ElevenLabs | BLOQUÉ — client X04 |
