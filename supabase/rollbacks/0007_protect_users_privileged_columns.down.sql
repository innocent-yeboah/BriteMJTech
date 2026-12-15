-- ============================================================================
-- Rollback for 0007_protect_users_privileged_columns.sql
-- ----------------------------------------------------------------------------
-- Run only if 0007 was applied and must be undone. Removes the guard trigger
-- and its function, restoring the state before 0007 (users_update_own and all
-- grants are untouched by 0007).
-- WARNING: after this rollback, signed-in users can again change their own
-- role / is_active through the API.
-- Not in supabase/migrations/ on purpose, so "supabase db push" never runs it.
-- ============================================================================

DROP TRIGGER IF EXISTS users_protect_privileged_columns ON public.users;
DROP FUNCTION IF EXISTS public.protect_users_privileged_columns();
