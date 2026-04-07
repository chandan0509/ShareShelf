
CREATE TABLE public.receiving_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ngo', 'beneficiary')),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.receiving_centers ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read all centers
CREATE POLICY "Authenticated users can view receiving centers"
ON public.receiving_centers
FOR SELECT
TO authenticated
USING (true);

-- Users can insert their own centers (user_id must match)
CREATE POLICY "Users can insert own receiving centers"
ON public.receiving_centers
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Admins can insert centers (including NULL user_id for NGOs)
CREATE POLICY "Admins can insert any receiving center"
ON public.receiving_centers
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Users can update their own centers
CREATE POLICY "Users can update own receiving centers"
ON public.receiving_centers
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Admins can update any center
CREATE POLICY "Admins can update any receiving center"
ON public.receiving_centers
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- Users can delete their own centers
CREATE POLICY "Users can delete own receiving centers"
ON public.receiving_centers
FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- Admins can delete any center
CREATE POLICY "Admins can delete any receiving center"
ON public.receiving_centers
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));
