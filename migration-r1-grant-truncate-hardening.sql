-- migration-r1-grant-truncate-hardening.sql
-- SÉCURITÉ (audit backend, 2026-10-09) : 2 grants antérieurs exposent TRUNCATE à anon/authenticated :
--   migration-phase-a.sql:220 `GRANT ALL ON ALL TABLES IN SCHEMA vida_langue TO postgres, anon,
--     authenticated, service_role` — portée SCHÉMA ENTIER (affirmations, awakening_events,
--     gratitude_entries, intentions, breath_sessions, purama_points, point_transactions,
--     point_shop_items, point_purchases, support_escalations, aides).
--   migration-p3-payment-ots-insee.sql:194 `GRANT ALL ON vida_langue.fiscal_profiles TO authenticated`.
-- (migration-legal-niyama.sql, plus récente, ne grant qu'à service_role — non concernée.)
--
-- `GRANT ALL` inclut TRUNCATE/REFERENCES/TRIGGER. RLS ne gouverne jamais TRUNCATE en PostgreSQL
-- (seulement SELECT/INSERT/UPDATE/DELETE). Malgré des policies RLS correctes sur chaque table,
-- n'importe quel rôle `anon` pouvait vider `point_transactions`/`point_purchases` (argent/points
-- réels) et toutes les autres tables du schéma ; `authenticated` pouvait en plus vider
-- `fiscal_profiles` (données fiscales personnelles) spécifiquement.
--
-- Reproduit empiriquement sur Postgres 18 jetable local (schéma+2 tables de test isolées
-- reproduisant les 2 patterns exacts) : les 2 TRUNCATE réussissent avant ce correctif (lignes
-- passées de 1 à 0 dans les 2 cas), refusés ("permission denied") après.
--
-- Même classe de bug que nada/raksha/soma/tyaga/sneha/karma-app/prana/purama-origin/shanti.
-- Correctif minimal et sûr : seuls TRUNCATE/REFERENCES/TRIGGER sont retirés à anon/authenticated
-- (couvre les 2 grants ci-dessus en une seule passe, schéma entier). SELECT/INSERT/UPDATE/DELETE
-- non touchés — restent gouvernés par les policies RLS déjà posées table par table (non
-- ré-auditées ici, hors périmètre de ce correctif ciblé). Idempotent, 0 DROP/DELETE.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA vida_langue FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA vida_langue
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
