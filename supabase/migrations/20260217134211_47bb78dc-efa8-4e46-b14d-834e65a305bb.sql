
-- Allow beneficiaries to update donation status (for confirming delivery)
CREATE POLICY "Beneficiaries can update assigned donations"
ON public.donations
FOR UPDATE
USING (beneficiary_id = auth.uid() AND has_role(auth.uid(), 'beneficiary'::app_role))
WITH CHECK (beneficiary_id = auth.uid() AND has_role(auth.uid(), 'beneficiary'::app_role));

-- Allow beneficiaries to view delivery logs for their donations
CREATE POLICY "Beneficiaries can insert delivery logs"
ON public.delivery_logs
FOR INSERT
WITH CHECK (beneficiary_id = auth.uid());
