
-- Role enum
CREATE TYPE public.app_role AS ENUM ('donor', 'volunteer', 'beneficiary', 'admin');

-- Donation status enum
CREATE TYPE public.donation_status AS ENUM ('available', 'accepted', 'picked_up', 'delivered', 'confirmed');

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT,
  avatar_url TEXT,
  address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- User roles table (separate from profiles for security)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Donations table
CREATE TABLE public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('food', 'clothes', 'essentials', 'other')),
  quantity INTEGER NOT NULL DEFAULT 1,
  pickup_address TEXT,
  pickup_lat DOUBLE PRECISION,
  pickup_lng DOUBLE PRECISION,
  availability_time TEXT,
  image_url TEXT,
  status donation_status NOT NULL DEFAULT 'available',
  beneficiary_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;

-- Volunteer tasks table
CREATE TABLE public.volunteer_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID NOT NULL REFERENCES public.donations(id) ON DELETE CASCADE,
  volunteer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'accepted' CHECK (status IN ('accepted', 'picked_up', 'delivered')),
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  proof_image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.volunteer_tasks ENABLE ROW LEVEL SECURITY;

-- Delivery logs table
CREATE TABLE public.delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donation_id UUID NOT NULL REFERENCES public.donations(id) ON DELETE CASCADE,
  volunteer_id UUID REFERENCES auth.users(id),
  beneficiary_id UUID REFERENCES auth.users(id),
  confirmed_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.delivery_logs ENABLE ROW LEVEL SECURITY;

-- Activity logs table (audit trail)
CREATE TABLE public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: has_role (SECURITY DEFINER to avoid RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Trigger function for updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at triggers
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_donations_updated_at BEFORE UPDATE ON public.donations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_volunteer_tasks_updated_at BEFORE UPDATE ON public.volunteer_tasks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ RLS POLICIES ============

-- Profiles: users read own + authenticated read others' basic info, update own, admin full
CREATE POLICY "Users can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
CREATE POLICY "Admins can delete profiles" ON public.profiles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- User roles: users can read own role, admins full CRUD
CREATE POLICY "Users can view own roles" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "System can insert roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can update roles" ON public.user_roles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Donations: donors CRUD own, volunteers/beneficiaries read available, admin full
CREATE POLICY "Anyone authenticated can view donations" ON public.donations FOR SELECT TO authenticated USING (true);
CREATE POLICY "Donors can insert donations" ON public.donations FOR INSERT TO authenticated WITH CHECK (donor_id = auth.uid() AND public.has_role(auth.uid(), 'donor'));
CREATE POLICY "Donors can update own donations" ON public.donations FOR UPDATE TO authenticated USING (donor_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete donations" ON public.donations FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR donor_id = auth.uid());

-- Volunteer tasks
CREATE POLICY "View tasks" ON public.volunteer_tasks FOR SELECT TO authenticated USING (volunteer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Volunteers can insert tasks" ON public.volunteer_tasks FOR INSERT TO authenticated WITH CHECK (volunteer_id = auth.uid() AND public.has_role(auth.uid(), 'volunteer'));
CREATE POLICY "Volunteers can update own tasks" ON public.volunteer_tasks FOR UPDATE TO authenticated USING (volunteer_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can delete tasks" ON public.volunteer_tasks FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Delivery logs
CREATE POLICY "View delivery logs" ON public.delivery_logs FOR SELECT TO authenticated USING (volunteer_id = auth.uid() OR beneficiary_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Insert delivery logs" ON public.delivery_logs FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Admins can delete delivery logs" ON public.delivery_logs FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Activity logs: append-only, admin read
CREATE POLICY "Admins can view activity logs" ON public.activity_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Authenticated can insert activity logs" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (true);

-- Storage bucket for donation images
INSERT INTO storage.buckets (id, name, public) VALUES ('donation-images', 'donation-images', true);
CREATE POLICY "Authenticated users can upload donation images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'donation-images');
CREATE POLICY "Anyone can view donation images" ON storage.objects FOR SELECT USING (bucket_id = 'donation-images');
CREATE POLICY "Users can delete own donation images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'donation-images' AND auth.uid()::text = (storage.foldername(name))[1]);
