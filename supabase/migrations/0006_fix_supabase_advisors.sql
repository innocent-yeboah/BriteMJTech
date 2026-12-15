-- ============================================================================
-- Brite MJ Technologies — Fix Supabase advisor findings (security + performance)
-- ----------------------------------------------------------------------------
-- Findings fixed (project tnakosplvgsbyhaycgsr, advisors run 15 Dec 2026):
--   SECURITY  authenticated_security_definer_function_executable (4)
--             public.has_role, is_admin, is_admin_or_manager, is_staff
--   PERF      auth_rls_initplan (4)
--             users_read_own, users_update_own, tasks_staff_write, notifications_own
--   PERF      unindexed_foreign_keys (9)
--   PERF      multiple_permissive_policies (21): 8 resolved here, 13 left as
--             follow-ups (see the PR description).
-- Not fixed here (cannot be fixed in SQL): auth_leaked_password_protection.
--
-- 1) Helper functions -> private schema
--    RLS policies call is_admin(), is_admin_or_manager() and is_staff(), so the
--    authenticated role MUST keep EXECUTE on them. Revoking EXECUTE would lock
--    every staff user out of the admin area. Instead the functions move to a
--    "private" schema that PostgREST does not expose, so they are no longer
--    callable as /rest/v1/rpc/* but still work inside policies.
--    ALTER FUNCTION ... SET SCHEMA keeps each function's OID, so every existing
--    policy keeps pointing at the same function (no policy has to be recreated).
--    The function bodies are the live ones; the only change is
--    search_path = '' (every reference is already schema-qualified) and the
--    internal call public.is_admin() -> private.is_admin().
--    The app never calls these via .rpc() (only generate_invoice_number is
--    called that way, and it is SECURITY INVOKER and untouched).
--    anon never had EXECUTE on them and still has none.
--
-- 2) Four policies re-written with (select auth.uid()) so the value is computed
--    once per statement instead of once per row. Same logic, same roles, same
--    commands (ALTER POLICY keeps TO and FOR). None of these policies uses
--    auth.jwt(), so nothing else needed wrapping.
--
-- 3) Nine foreign-key indexes (IF NOT EXISTS).
--
-- 4) Three policies that are provably redundant are dropped (each one is a
--    strict subset of another permissive policy on the same table, for every
--    command it covers). is_admin() <= is_admin_or_manager() <= is_staff() by
--    the function bodies above, so behaviour does not change.
--
-- Safe to re-run. Does not edit earlier migrations.
-- Rollback: supabase/rollbacks/0006_fix_supabase_advisors.down.sql
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) private schema + helper functions
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
REVOKE ALL ON SCHEMA private FROM anon;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

DO $$
BEGIN
  IF to_regprocedure('public.is_admin()') IS NOT NULL THEN
    ALTER FUNCTION public.is_admin() SET SCHEMA private;
  END IF;
  IF to_regprocedure('public.is_admin_or_manager()') IS NOT NULL THEN
    ALTER FUNCTION public.is_admin_or_manager() SET SCHEMA private;
  END IF;
  IF to_regprocedure('public.is_staff()') IS NOT NULL THEN
    ALTER FUNCTION public.is_staff() SET SCHEMA private;
  END IF;
  -- has_role has no dependants and no app callers; moved (not dropped) so the
  -- rollback is trivial. Candidate for removal in a later cleanup.
  IF to_regprocedure('public.has_role(text)') IS NOT NULL THEN
    ALTER FUNCTION public.has_role(text) SET SCHEMA private;
  END IF;
END $$;

-- Bodies as on the live database, search_path pinned to '' and the nested
-- call re-pointed at the private schema.
CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION private.is_admin_or_manager()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'manager')
    AND is_active = TRUE
  )
  OR private.is_admin();
END;
$$;

CREATE OR REPLACE FUNCTION private.is_staff()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND is_active = TRUE
  )
  OR private.is_admin();
END;
$$;

CREATE OR REPLACE FUNCTION private.has_role(required_role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role = required_role
    AND is_active = TRUE
  );
END;
$$;

-- Explicit grants: policies run as the calling role, so authenticated needs
-- EXECUTE. anon and PUBLIC get nothing.
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin_or_manager() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_admin_or_manager() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION private.has_role(text) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2) auth_rls_initplan: wrap auth.uid() in a sub-select
--    (definitions copied from pg_policies; only auth.uid() -> (select auth.uid())
--     and the schema of the helper functions changed)
-- ---------------------------------------------------------------------------
ALTER POLICY users_read_own ON public.users
  USING ((id = (SELECT auth.uid())) OR private.is_admin_or_manager());

ALTER POLICY users_update_own ON public.users
  USING ((id = (SELECT auth.uid())) OR private.is_admin());

ALTER POLICY tasks_staff_write ON public.project_tasks
  USING (private.is_admin_or_manager() OR (assigned_to = (SELECT auth.uid())))
  WITH CHECK (private.is_admin_or_manager() OR (assigned_to = (SELECT auth.uid())));

ALTER POLICY notifications_own ON public.notifications
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ---------------------------------------------------------------------------
-- 3) unindexed_foreign_keys
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS expenses_approved_by_idx
  ON public.expenses (approved_by);
CREATE INDEX IF NOT EXISTS expenses_created_by_idx
  ON public.expenses (created_by);
CREATE INDEX IF NOT EXISTS inventory_created_by_idx
  ON public.inventory (created_by);
CREATE INDEX IF NOT EXISTS inventory_transactions_created_by_idx
  ON public.inventory_transactions (created_by);
CREATE INDEX IF NOT EXISTS invoices_created_by_idx
  ON public.invoices (created_by);
CREATE INDEX IF NOT EXISTS leads_assigned_to_idx
  ON public.leads (assigned_to);
CREATE INDEX IF NOT EXISTS leads_created_by_idx
  ON public.leads (created_by);
CREATE INDEX IF NOT EXISTS projects_lead_id_idx
  ON public.projects (lead_id);
CREATE INDEX IF NOT EXISTS team_schedule_project_id_idx
  ON public.team_schedule (project_id);

-- ---------------------------------------------------------------------------
-- 4) multiple_permissive_policies: drop only provably redundant policies
-- ---------------------------------------------------------------------------
-- Each drop is guarded: it only happens when the covering policy exists, so a
-- database built only from the repo migrations is never left without access.
DO $$
BEGIN
  -- enquiries_admin_all = ALL, is_admin()
  --   covered on every command by enquiries_staff_write = ALL, is_admin_or_manager()
  --   (is_admin() implies is_admin_or_manager()).
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'enquiries'
      AND policyname = 'enquiries_staff_write' AND cmd = 'ALL'
  ) THEN
    DROP POLICY IF EXISTS enquiries_admin_all ON public.enquiries;
  END IF;

  -- projects_admin_write = ALL, is_admin()
  --   covered on every command by projects_staff_write = ALL, is_admin_or_manager().
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'projects'
      AND policyname = 'projects_staff_write' AND cmd = 'ALL'
  ) THEN
    DROP POLICY IF EXISTS projects_admin_write ON public.projects;
  END IF;

  -- leads_staff_write = ALL, is_admin_or_manager()
  --   SELECT/INSERT/UPDATE/DELETE are each already granted to the wider is_staff()
  --   by leads_staff_select / leads_staff_insert / leads_staff_update /
  --   leads_staff_delete (is_admin_or_manager() implies is_staff()).
  IF (
    SELECT count(DISTINCT policyname) FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'leads'
      AND policyname IN ('leads_staff_select', 'leads_staff_insert',
                         'leads_staff_update', 'leads_staff_delete')
  ) = 4 THEN
    DROP POLICY IF EXISTS leads_staff_write ON public.leads;
  END IF;
END $$;
