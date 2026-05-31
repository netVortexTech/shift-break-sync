-- Prevent the same employee from holding more than one pending/approved slot per shift+date
CREATE OR REPLACE FUNCTION public.prevent_duplicate_employee_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IN ('pending', 'approved') AND EXISTS (
    SELECT 1 FROM public.lunch_requests
    WHERE employee_name = NEW.employee_name
      AND shift = NEW.shift
      AND date = NEW.date
      AND status IN ('pending', 'approved')
      AND id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'Employee % already has a request for this shift', NEW.employee_name;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_duplicate_employee_request_trigger ON public.lunch_requests;
CREATE TRIGGER prevent_duplicate_employee_request_trigger
BEFORE INSERT OR UPDATE ON public.lunch_requests
FOR EACH ROW
EXECUTE FUNCTION public.prevent_duplicate_employee_request();

-- Also enforce capacity check trigger is attached (in case it isn't bound)
DROP TRIGGER IF EXISTS check_slot_capacity_trigger ON public.lunch_requests;
CREATE TRIGGER check_slot_capacity_trigger
BEFORE INSERT ON public.lunch_requests
FOR EACH ROW
EXECUTE FUNCTION public.check_slot_capacity();

-- Validate employee name trigger
DROP TRIGGER IF EXISTS validate_employee_name_trigger ON public.lunch_requests;
CREATE TRIGGER validate_employee_name_trigger
BEFORE INSERT ON public.lunch_requests
FOR EACH ROW
EXECUTE FUNCTION public.validate_employee_name();

-- Clean up existing duplicates (keep the earliest one per employee/shift/date)
DELETE FROM public.lunch_requests a
USING public.lunch_requests b
WHERE a.employee_name = b.employee_name
  AND a.shift = b.shift
  AND a.date = b.date
  AND a.status IN ('pending', 'approved')
  AND b.status IN ('pending', 'approved')
  AND a.created_at > b.created_at;