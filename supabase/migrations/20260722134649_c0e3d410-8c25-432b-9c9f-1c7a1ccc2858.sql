
DROP POLICY IF EXISTS "Anyone can delete own rejected request" ON public.lunch_requests;

CREATE OR REPLACE FUNCTION public.cleanup_rejected_before_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.lunch_requests
  WHERE employee_name = NEW.employee_name
    AND shift = NEW.shift
    AND date = NEW.date
    AND lunch_time = NEW.lunch_time
    AND status = 'rejected';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS cleanup_rejected_before_insert_trg ON public.lunch_requests;
CREATE TRIGGER cleanup_rejected_before_insert_trg
BEFORE INSERT ON public.lunch_requests
FOR EACH ROW
EXECUTE FUNCTION public.cleanup_rejected_before_insert();
