-- ============================================================================
-- Brite MJ Technologies — Stop users from changing their own role / status
-- ----------------------------------------------------------------------------
-- Problem (confirmed from the live catalog, project tnakosplvgsbyhaycgsr,
-- 15 Dec 2026, after 0006 was applied):
--   Policy users_update_own on public.users is
--     FOR UPDATE TO authenticated
--     USING ((id = (select auth.uid())) OR private.is_admin())
--     (no WITH CHECK, so USING is also used as the check).
--   It limits WHICH ROWS a signed-in user may update, but not WHICH COLUMNS.
--   authenticated also holds table-level UPDATE on public.users (no column
--   grants exist), so any signed-in user could call
--     PATCH /rest/v1/users?id=eq.<own id>   {"role":"admin"}
--   with the public anon key and their own session, and become an admin.
--   The same applies to is_active: a deactivated staff member could set
--   is_active = true and restore their own access. email and id are identity
--   columns kept in sync from auth.users by handle_new_user().
--
-- Fix: a BEFORE INSERT OR UPDATE trigger on public.users.
--   * UPDATE: if role, is_active, email or id changes, the change is allowed
--     only when the caller is a trusted server/database role (postgres,
--     service_role, supabase_admin, supabase_auth_admin) or an active admin
--     (private.is_admin(), checked against the database, not the JWT).
--     Otherwise it fails with SQLSTATE 42501.
--   * INSERT: only trusted roles or an active admin may create a users row
--     with role <> 'staff' or is_active = false, so nobody can create an
--     admin row for themselves either. (Today RLS already blocks non-admin
--     inserts; this keeps that true if an INSERT policy is ever added.)
--   * Normal profile edits (full_name, phone, avatar_url, last_login) are
--     not restricted.
--
-- Why a trigger, not the other options:
--   * Column-level GRANT/REVOKE cannot tell an admin from a staff member:
--     both use the same Postgres role "authenticated". Revoking UPDATE(role)
--     from authenticated would also stop an admin changing roles through the
--     app's own session.
--   * A WITH CHECK on users_update_own cannot see the OLD row, so it cannot
--     say "role must stay the same". It would also not apply to updates that
--     pass through users_admin_all, and RLS is skipped entirely by roles with
--     BYPASSRLS. Triggers always run.
--   * The trigger is SECURITY INVOKER on purpose: inside a SECURITY DEFINER
--     function current_user is the owner, so the trusted-role check would
--     always pass.
--
-- App impact (checked in src/):
--   * Profile page (/admin/settings/profile) updates only full_name, phone
--     as the signed-in user -> still allowed.
--   * Team / Users admin pages change role and is_active through
--     PUT/POST /api/admin/users[...], which use the service-role client
--     (current_user = service_role) -> still allowed.
--   * Signup / email sync runs handle_new_user() (SECURITY DEFINER, owner
--     postgres); it inserts role default 'staff' and on update changes only
--     email/full_name -> still allowed.
--
-- Safe to re-run. Does not edit earlier migrations. Independent of 0005.
-- Rollback: supabase/rollbacks/0007_protect_users_privileged_columns.down.sql
-- ============================================================================

CREATE OR REPLACE FUNCTION public.protect_users_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  caller_is_trusted boolean;
BEGIN
  caller_is_trusted := current_user::text IN (
    'postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin'
  );

  IF TG_OP = 'UPDATE' THEN
    IF (NEW.role      IS DISTINCT FROM OLD.role
        OR NEW.is_active IS DISTINCT FROM OLD.is_active
        OR NEW.email     IS DISTINCT FROM OLD.email
        OR NEW.id        IS DISTINCT FROM OLD.id)
       AND NOT caller_is_trusted
       AND NOT COALESCE(private.is_admin(), false)
    THEN
      RAISE EXCEPTION
        'Only an admin can change role, account status, email or id on public.users'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- INSERT
  IF (COALESCE(NEW.role, 'staff') <> 'staff'
      OR COALESCE(NEW.is_active, true) = false)
     AND NOT caller_is_trusted
     AND NOT COALESCE(private.is_admin(), false)
  THEN
    RAISE EXCEPTION
      'Only an admin can create a user with a role other than staff or as inactive'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

-- Trigger functions are not callable through PostgREST, but keep EXECUTE tight.
REVOKE ALL ON FUNCTION public.protect_users_privileged_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS users_protect_privileged_columns ON public.users;
CREATE TRIGGER users_protect_privileged_columns
  BEFORE INSERT OR UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_users_privileged_columns();
