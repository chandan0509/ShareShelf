
CREATE OR REPLACE FUNCTION public.request_donation(_donation_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _is_beneficiary boolean;
  _rows int;
BEGIN
  -- Verify caller is a beneficiary
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = 'beneficiary'
  ) INTO _is_beneficiary;

  IF NOT _is_beneficiary THEN
    RAISE EXCEPTION 'Only beneficiaries can request donations';
  END IF;

  -- Atomically claim the donation if still available and unclaimed
  UPDATE public.donations
  SET beneficiary_id = _user_id, updated_at = now()
  WHERE id = _donation_id
    AND status = 'available'
    AND beneficiary_id IS NULL;

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows > 0;
END;
$$;
