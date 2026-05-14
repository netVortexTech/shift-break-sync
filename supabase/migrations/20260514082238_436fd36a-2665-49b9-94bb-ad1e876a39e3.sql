-- Seed default per-shift slot capacity settings (3 each)
INSERT INTO public.app_settings (key, value)
VALUES
  ('max_per_slot_night', '3'),
  ('max_per_slot_morning', '3'),
  ('max_per_slot_afternoon', '3')
ON CONFLICT (key) DO NOTHING;

-- Update capacity trigger to read per-shift cap from app_settings (default 3)
CREATE OR REPLACE FUNCTION public.check_slot_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  current_count INTEGER;
  cap_text TEXT;
  cap_value INTEGER;
BEGIN
  SELECT value INTO cap_text
  FROM public.app_settings
  WHERE key = 'max_per_slot_' || NEW.shift;

  cap_value := COALESCE(NULLIF(cap_text, '')::INTEGER, 3);
  IF cap_value < 1 THEN cap_value := 1; END IF;
  IF cap_value > 10 THEN cap_value := 10; END IF;

  SELECT COUNT(*) INTO current_count
  FROM public.lunch_requests
  WHERE lunch_time = NEW.lunch_time
    AND shift = NEW.shift
    AND date = NEW.date
    AND status IN ('pending', 'approved');

  IF current_count >= cap_value THEN
    RAISE EXCEPTION 'This time slot is full (maximum % people allowed)', cap_value;
  END IF;

  RETURN NEW;
END;
$function$;
