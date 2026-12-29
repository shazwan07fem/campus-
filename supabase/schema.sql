-- ============================================================================
-- CAMPUS+ USIM — Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Jalankan skrip ini di Supabase Dashboard > SQL Editor
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. JADUAL UTAMA (TABLES & FOREIGN KEYS)
-- ============================================================================

-- 1.1 Faculties
CREATE TABLE IF NOT EXISTS public.faculties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(20) NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.2 Programmes
CREATE TABLE IF NOT EXISTS public.programmes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES public.faculties(id) ON DELETE CASCADE,
  code VARCHAR(30),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.3 User Roles (Hanya seorang SUPER_ADMIN dibenarkan dalam keseluruhan sistem)
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'STUDENT' CHECK (role IN ('STUDENT', 'SUPER_ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS one_super_admin_only
  ON public.user_roles (role)
  WHERE role = 'SUPER_ADMIN';

-- 1.4 Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  faculty_id UUID REFERENCES public.faculties(id) ON DELETE SET NULL,
  programme_id UUID REFERENCES public.programmes(id) ON DELETE SET NULL,
  study_year INTEGER NOT NULL DEFAULT 1 CHECK (study_year BETWEEN 1 AND 6),
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester BETWEEN 1 AND 3),
  approval_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.5 Class Schedules
CREATE TABLE IF NOT EXISTS public.class_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_code VARCHAR(30) NOT NULL,
  course_name TEXT NOT NULL,
  day_of_week TEXT NOT NULL CHECK (day_of_week IN ('Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu', 'Ahad')),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.6 Assignments
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  course_code VARCHAR(30),
  due_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.7 Saved Places (Lokasi kegemaran pelajar)
CREATE TABLE IF NOT EXISTS public.saved_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  place_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Umum',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.8 Student Events
CREATE TABLE IF NOT EXISTS public.student_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Komuniti',
  event_date DATE,
  location TEXT NOT NULL,
  description TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.9 Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Umum',
  content TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 1.10 Campus Places (Kafeteria, Kemudahan, Kolej Kediaman untuk paparan umum)
CREATE TABLE IF NOT EXISTS public.campus_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('cafeteria', 'facility', 'college')),
  location TEXT NOT NULL,
  hours TEXT,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. FUNGSI KESELAMATAN & TRIGGERS
-- ============================================================================

-- Semak sama ada pengguna semasa ialah SUPER_ADMIN
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'SUPER_ADMIN'
  );
$$;

-- Automatik beri role STUDENT dan cipta profil PENDING apabila pengguna mendaftar
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_faculty_id UUID;
  v_programme_id UUID;
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'STUDENT')
  ON CONFLICT (user_id) DO NOTHING;

  -- Jika pendaftaran melalui borang email (ada full_name dalam metadata), cipta profil PENDING
  IF NEW.raw_user_meta_data ? 'full_name' THEN
    BEGIN
      v_faculty_id := NULLIF(NEW.raw_user_meta_data->>'faculty_id', '')::UUID;
    EXCEPTION WHEN OTHERS THEN
      v_faculty_id := NULL;
    END;

    BEGIN
      v_programme_id := NULLIF(NEW.raw_user_meta_data->>'programme_id', '')::UUID;
    EXCEPTION WHEN OTHERS THEN
      v_programme_id := NULL;
    END;

    INSERT INTO public.profiles (
      id, full_name, email, faculty_id, programme_id, study_year, semester, approval_status
    )
    VALUES (
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'full_name', 'Pelajar USIM'),
      NEW.email,
      v_faculty_id,
      v_programme_id,
      COALESCE((NEW.raw_user_meta_data->>'study_year')::INTEGER, 1),
      COALESCE((NEW.raw_user_meta_data->>'semester')::INTEGER, 1),
      'PENDING'
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Halang pelajar menukar status kelulusan (approval_status) akaun sendiri
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_super_admin() THEN
    NEW.approval_status := OLD.approval_status;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_approval_status ON public.profiles;
CREATE TRIGGER protect_profile_approval_status
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- ============================================================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.faculties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_places ENABLE ROW LEVEL SECURITY;

-- Faculties & Programmes (Umum boleh baca; hanya Super Admin boleh ubah)
CREATE POLICY "Public can read faculties" ON public.faculties FOR SELECT USING (true);
CREATE POLICY "Super Admin manages faculties" ON public.faculties FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Public can read programmes" ON public.programmes FOR SELECT USING (true);
CREATE POLICY "Super Admin manages programmes" ON public.programmes FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- User Roles (Pengguna hanya boleh baca role sendiri; tiada siapa boleh naik taraf diri)
CREATE POLICY "Users can read own role" ON public.user_roles FOR SELECT USING (auth.uid() = user_id OR public.is_super_admin());
CREATE POLICY "Only Super Admin can manage roles" ON public.user_roles FOR UPDATE USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- Profiles
CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_super_admin());
CREATE POLICY "Users can insert own pending profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id AND approval_status = 'PENDING');
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_super_admin()) WITH CHECK (auth.uid() = id OR public.is_super_admin());

-- Class Schedules (Pelajar hanya urus jadual sendiri)
CREATE POLICY "Students manage own schedules" ON public.class_schedules FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Assignments (Pelajar hanya urus tugasan sendiri)
CREATE POLICY "Students manage own assignments" ON public.assignments FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Saved Places (Pelajar hanya urus lokasi kegemaran sendiri)
CREATE POLICY "Students manage own saved places" ON public.saved_places FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Student Events, Announcements & Campus Places (Umum boleh baca; hanya Super Admin boleh urus)
CREATE POLICY "Public can read events" ON public.student_events FOR SELECT USING (true);
CREATE POLICY "Super Admin manages events" ON public.student_events FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Public can read announcements" ON public.announcements FOR SELECT USING (true);
CREATE POLICY "Super Admin manages announcements" ON public.announcements FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

CREATE POLICY "Public can read campus places" ON public.campus_places FOR SELECT USING (true);
CREATE POLICY "Super Admin manages campus places" ON public.campus_places FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

-- ============================================================================
-- 4. DATA AWAL (SEED DATA USIM)
-- ============================================================================

INSERT INTO public.faculties (code, name, location) VALUES
  ('FSU', 'Fakulti Syariah dan Undang-Undang', 'Kompleks FSU, Kampus Nilai'),
  ('FKP', 'Fakulti Kepimpinan dan Pengurusan', 'Bangunan FKP, Kampus Nilai'),
  ('FPQS', 'Fakulti Pengajian Quran dan Sunnah', 'Bangunan FPQS, Kampus Nilai'),
  ('FEM', 'Fakulti Ekonomi dan Muamalat', 'Bangunan FEM, Kampus Nilai'),
  ('FST', 'Fakulti Sains dan Teknologi', 'Kompleks FST, Kampus Nilai'),
  ('FBU', 'Fakulti Pengajian Bahasa Utama', 'Bangunan FBU, Kampus Nilai'),
  ('FPSK', 'Fakulti Perubatan dan Sains Kesihatan', 'Kampus Pandan Indah, Kuala Lumpur'),
  ('FPg', 'Fakulti Pergigian', 'Kampus Pandan Indah, Kuala Lumpur'),
  ('FKAB', 'Fakulti Kejuruteraan dan Alam Bina', 'Kompleks FKAB, Kampus Nilai')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.programmes (faculty_id, code, name)
SELECT id, 'SARJANA-MUDA-CS', 'Sarjana Muda Sains Komputer (Keselamatan dan Jaminan Maklumat)'
FROM public.faculties WHERE code = 'FST'
ON CONFLICT DO NOTHING;

INSERT INTO public.programmes (faculty_id, code, name)
SELECT id, 'SARJANA-MUDA-SYARIAH', 'Sarjana Muda Fiqh dan Fatwa'
FROM public.faculties WHERE code = 'FSU'
ON CONFLICT DO NOTHING;

INSERT INTO public.programmes (faculty_id, code, name)
SELECT id, 'SARJANA-MUDA-MUAMALAT', 'Sarjana Muda Pentadbiran Muamalat'
FROM public.faculties WHERE code = 'FEM'
ON CONFLICT DO NOTHING;

INSERT INTO public.announcements (title, category, content) VALUES
  ('Selamat Datang ke CAMPUS+ USIM', 'Sistem', 'Platform komuniti pelajar USIM untuk mengurus jadual kelas, tugasan, dan maklumat kampus.'),
  ('Proses Semakan Akaun Pelajar', 'Makluman', 'Semua pendaftaran baharu berstatus PENDING sehingga disahkan oleh Super Admin.')
ON CONFLICT DO NOTHING;

INSERT INTO public.student_events (title, category, event_date, location, description) VALUES
  ('Minggu Taaruf & Pameran Kelab', 'Komuniti', CURRENT_DATE + INTERVAL '14 days', 'Dewan Tuanku Canselor (DTC)', 'Pendaftaran ahli kelab dan persatuan pelajar USIM.'),
  ('Bengkel Pengurusan Masa Pelajar', 'Akademik', CURRENT_DATE + INTERVAL '21 days', 'Perpustakaan USIM', 'Tips menyusun jadual kuliah dan tugasan semester.')
ON CONFLICT DO NOTHING;

INSERT INTO public.campus_places (name, category, location, hours, description) VALUES
  ('Kafe Pusat Pelajar (Student Mall)', 'cafeteria', 'Pusat Pelajar, Kampus Nilai', '7:30 PG – 9:30 MLM', 'Pilihan makanan tempatan, minuman dan kedai serbaneka.'),
  ('Perpustakaan USIM', 'facility', 'Pusat Kampus Nilai', '8:30 PG – 10:00 MLM', 'Ruang bacaan senyap, bilik perbincangan dan komputer.'),
  ('Kolej Kediaman 1 (KK1)', 'college', 'Dalam Kampus Nilai', '24 Jam (Pejabat: 8 PG – 5 PTG)', 'Kolej kediaman dalam kampus berdekatan bangunan akademik.')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 5. LANTIK SUPER ADMIN PERTAMA (JALANKAN SEKALI SAHAJA SECARA MANUAL)
-- ============================================================================
-- Selepas anda mendaftar akaun anda di halaman Login/Register, jalankan SQL ini
-- di Supabase SQL Editor dengan menggantikan email anda:
--
-- UPDATE public.user_roles
-- SET role = 'SUPER_ADMIN'
-- WHERE user_id = (SELECT id FROM auth.users WHERE email = 'EMAIL_ADMIN_ANDA@contoh.com');
--
-- UPDATE public.profiles
-- SET approval_status = 'APPROVED'
-- WHERE email = 'EMAIL_ADMIN_ANDA@contoh.com';
