-- Audit red-team R1 (2026-09-26) : POST /api/daily-gift (route.ts) fait un
-- check-then-act (SELECT "deja ouvert aujourd'hui ?" via gte/lte opened_at,
-- puis INSERT), avec le meme code EXACT que vida (vida_sante) — app soeur
-- deja verifiee SAINE dans cette meme passe car vida_sante.daily_gifts a
-- une contrainte `UNIQUE(user_id, opened_date)` (schema.sql:657) qui
-- protege la race meme si le check en amont est racy : le 2e INSERT
-- concurrent echoue en 23505 et route.ts retourne 500 AVANT de crediter
-- la recompense (le crash arrive avant "Apply gift").
--
-- vida-langue/schema.sql ne definit PAS cette table (absente du fichier
-- suivi) — la table live existe forcement (l'endpoint est utilise en
-- prod) mais a ete creee hors-migration (SSH direct, cf CLAUDE.md §14).
-- Impossible de confirmer depuis le repo si la contrainte UNIQUE existe
-- deja sur la table live. Migration idempotente et defensive : cree la
-- table si absente (meme forme que vida_sante, proteguee dès le depart),
-- et si elle existe deja sans la contrainte, l'ajoute sans casser les
-- donnees existantes (dedup avant contrainte).
--
-- 0 risque de regression : si la contrainte existe deja, chaque etape
-- ci-dessous est un no-op (IF NOT EXISTS / dedup vide).
CREATE TABLE IF NOT EXISTS vida_langue.daily_gifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  gift_type TEXT NOT NULL,
  gift_value TEXT,
  streak_count INTEGER DEFAULT 0,
  opened_at TIMESTAMPTZ DEFAULT now(),
  opened_date DATE DEFAULT CURRENT_DATE
);

-- Au cas ou la table existe deja sans la colonne opened_date (le code
-- actuel ne s'appuie que sur opened_at) :
ALTER TABLE vida_langue.daily_gifts ADD COLUMN IF NOT EXISTS opened_date DATE DEFAULT CURRENT_DATE;

-- Backfill des lignes existantes (colonne ajoutee apres coup, ou
-- inserees avant que le DEFAULT ne s'applique).
UPDATE vida_langue.daily_gifts SET opened_date = (opened_at AT TIME ZONE 'UTC')::date
WHERE opened_date IS NULL;

-- Dedup defensif des doublons historiques AVANT de poser la contrainte
-- (garde la ligne la plus ancienne = premier coffre reel).
DELETE FROM vida_langue.daily_gifts a
USING vida_langue.daily_gifts b
WHERE a.user_id = b.user_id
  AND a.opened_date = b.opened_date
  AND a.opened_at > b.opened_at;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vida_langue_daily_gifts_user_date_uniq
  ON vida_langue.daily_gifts (user_id, opened_date);
