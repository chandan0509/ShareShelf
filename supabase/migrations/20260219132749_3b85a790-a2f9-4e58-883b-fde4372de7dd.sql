
-- Alter delivery_logs to add delivery location fields
ALTER TABLE public.delivery_logs
  ADD COLUMN IF NOT EXISTS delivered_to_center_id UUID REFERENCES public.receiving_centers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS manual_drop_address TEXT,
  ADD COLUMN IF NOT EXISTS manual_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS manual_lng DOUBLE PRECISION;

-- Add a constraint: either delivered_to_center_id OR manual fields must be set, not both
-- We use a check constraint via trigger approach
CREATE OR REPLACE FUNCTION public.validate_delivery_log_method()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.delivered_to_center_id IS NOT NULL AND (NEW.manual_lat IS NOT NULL OR NEW.manual_lng IS NOT NULL OR NEW.manual_drop_address IS NOT NULL) THEN
    RAISE EXCEPTION 'Only one delivery method allowed: either delivered_to_center_id or manual fields, not both.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_validate_delivery_log_method ON public.delivery_logs;
CREATE TRIGGER trg_validate_delivery_log_method
  BEFORE INSERT OR UPDATE ON public.delivery_logs
  FOR EACH ROW EXECUTE FUNCTION public.validate_delivery_log_method();
