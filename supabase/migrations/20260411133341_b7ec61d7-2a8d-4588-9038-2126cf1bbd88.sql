ALTER TABLE public.lunch_requests 
ADD CONSTRAINT unique_employee_slot UNIQUE (employee_name, shift, date, lunch_time);