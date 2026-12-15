-- ============================================================================
-- Rollback for 0005_revoke_public_lead_inserts.sql
-- ----------------------------------------------------------------------------
-- Run only if 0005 was applied and must be undone. Restores the anonymous
-- INSERT policies and the anon INSERT privilege exactly as read from the live
-- database on 15 Dec 2026 (before 0005).
-- WARNING: this reopens direct anonymous inserts into leads and enquiries,
-- which bypass the form validation, honeypot and rate limiting.
-- Works whether or not 0006 is applied (0006 does not touch these objects).
-- Not in supabase/migrations/ on purpose, so "supabase db push" never runs it.
-- ============================================================================

GRANT INSERT ON TABLE public.leads TO anon;
GRANT INSERT ON TABLE public.enquiries TO anon;

DROP POLICY IF EXISTS "leads_insert_public" ON public.leads;
CREATE POLICY "leads_insert_public"
  ON public.leads
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "enquiries_insert_public" ON public.enquiries;
CREATE POLICY "enquiries_insert_public"
  ON public.enquiries
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);
