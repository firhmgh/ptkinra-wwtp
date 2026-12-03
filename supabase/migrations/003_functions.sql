-- ==============================================================================
-- 003_functions.sql — RPC Atomik Claim & Lock + Helper Database
-- ==============================================================================

-- Atomic Claim & Lock untuk Satu Keranjang Review (mencegah race condition)
CREATE OR REPLACE FUNCTION public.wwtp_claim_rkl_submission(
  p_submission_id UUID,
  p_user_id UUID
)
RETURNS SETOF public.wwtp_rkl_submissions
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  UPDATE public.wwtp_rkl_submissions
  SET
    locked_by_user_id = p_user_id,
    locked_at = now(),
    status = 'sedang_diperiksa',
    current_step_number = GREATEST(current_step_number, 6),
    progress_percent = GREATEST(progress_percent, 18),
    current_stage_started_at = now(),
    current_stage_due_at = now() + interval '5 days',
    updated_at = now()
  WHERE id = p_submission_id
    AND status = 'menunggu_reviewer'
    AND locked_by_user_id IS NULL
  RETURNING *;
END;
$$;
