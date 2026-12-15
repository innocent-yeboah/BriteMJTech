-- ============================================================================
-- Rollback for 0006_fix_supabase_advisors.sql
-- ----------------------------------------------------------------------------
-- Run only if 0006 was applied and must be undone. Restores the pre-0006 state
-- exactly as read from the live database on 15 Dec 2026.
-- Not in supabase/migrations/ on purpose, so "supabase db push" never runs it.
-- ============================================================================

-- Move the functions back (same OIDs, so all policies follow)
ALTER FUNCTION private.is_admin() SET SCHEMA public;
ALTER FUNCTION private.is_admin_or_manager() SET SCHEMA public;
ALTER FUNCTION private.is_staff() SET SCHEMA public;
ALTER FUNCTION private.has_role(text) SET SCHEMA public;

-- Original bodies and search_path
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.users
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND role IN ('admin', 'manager')
    AND is_active = TRUE
  )
  OR public.is_admin();
END;
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid()
    AND is_active = TRUE
  )
  OR public.is_admin();
END;
$$;

CREATE OR REPLACE FUNCTION public.has_role(required_role text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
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

-- Original grants (live ACL: postgres, service_role, authenticated; no anon)
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin_or_manager() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_role(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_manager() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(text) TO authenticated, service_role;

-- Restore the dropped policies (definitions from pg_policies)
DROP POLICY IF EXISTS enquiries_admin_all ON public.enquiries;
CREATE POLICY enquiries_admin_all ON public.enquiries
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS projects_admin_write ON public.projects;
CREATE POLICY projects_admin_write ON public.projects
  FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS leads_staff_write ON public.leads;
CREATE POLICY leads_staff_write ON public.leads
  FOR ALL TO authenticated
  USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

-- Original four policies (bare auth.uid())
ALTER POLICY users_read_own ON public.users
  USING ((id = auth.uid()) OR public.is_admin_or_manager());
ALTER POLICY users_update_own ON public.users
  USING ((id = auth.uid()) OR public.is_admin());
ALTER POLICY tasks_staff_write ON public.project_tasks
  USING (public.is_admin_or_manager() OR (assigned_to = auth.uid()))
  WITH CHECK (public.is_admin_or_manager() OR (assigned_to = auth.uid()));
ALTER POLICY notifications_own ON public.notifications
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Indexes (harmless to keep; drop only if you want the exact old state)
DROP INDEX IF EXISTS public.expenses_approved_by_idx;
DROP INDEX IF EXISTS public.expenses_created_by_idx;
DROP INDEX IF EXISTS public.inventory_created_by_idx;
DROP INDEX IF EXISTS public.inventory_transactions_created_by_idx;
DROP INDEX IF EXISTS public.invoices_created_by_idx;
DROP INDEX IF EXISTS public.leads_assigned_to_idx;
DROP INDEX IF EXISTS public.leads_created_by_idx;
DROP INDEX IF EXISTS public.projects_lead_id_idx;
DROP INDEX IF EXISTS public.team_schedule_project_id_idx;

-- The private schema can stay (empty) or be removed:
-- DROP SCHEMA private;
