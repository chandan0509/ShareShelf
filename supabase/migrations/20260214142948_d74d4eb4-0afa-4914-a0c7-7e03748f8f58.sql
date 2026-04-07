
-- Tighten delivery_logs insert policy
DROP POLICY "Insert delivery logs" ON public.delivery_logs;
CREATE POLICY "Volunteers and admins can insert delivery logs" ON public.delivery_logs 
  FOR INSERT TO authenticated 
  WITH CHECK (
    volunteer_id = auth.uid() 
    OR public.has_role(auth.uid(), 'admin')
  );

-- Tighten activity_logs insert policy  
DROP POLICY "Authenticated can insert activity logs" ON public.activity_logs;
CREATE POLICY "Authenticated users insert own activity logs" ON public.activity_logs 
  FOR INSERT TO authenticated 
  WITH CHECK (user_id = auth.uid());
