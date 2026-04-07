-- Ensure only one volunteer can accept a donation
ALTER TABLE public.volunteer_tasks
ADD CONSTRAINT volunteer_tasks_donation_id_unique UNIQUE (donation_id);

-- Allow volunteers to update donation status when accepting
CREATE POLICY "Volunteers can update donation status on accept"
ON public.donations
FOR UPDATE
USING (has_role(auth.uid(), 'volunteer'::app_role))
WITH CHECK (has_role(auth.uid(), 'volunteer'::app_role));