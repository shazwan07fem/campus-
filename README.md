# CAMPUS+ USIM

Platform komuniti dan pengurusan kehidupan kampus untuk pelajar **Universiti Sains Islam Malaysia (USIM)**.

> **Penafian:** Website ini **bukan portal rasmi USIM**. Ia merupakan projek komuniti pelajar untuk memudahkan akses maklumat kampus dan pengurusan jadual harian pelajar.

## Teknologi
- **Frontend:** HTML5 (Semantic), CSS3 (Mobile-first, Navy/Putih/Gold), Vanilla JavaScript (ES Modules)
- **Backend & Database:** Supabase (PostgreSQL + Row Level Security)
- **Authentication:** Supabase Auth (Email/Password + Google OAuth)
- **Version Control:** GitHub
- **Hosting:** Cloudflare Pages

## Struktur Projek
```text
campus-/
├── index.html                  # Halaman Utama
├── _headers                    # Security headers untuk Cloudflare Pages
├── pages/
│   ├── directory.html          # Campus Directory
│   ├── cafeteria.html          # Cafeteria & Food
│   ├── facilities.html         # Campus Facilities
│   ├── map.html                # Campus Map
│   ├── colleges.html           # Residential Colleges
│   ├── events.html             # Student Life & Events
│   ├── announcements.html      # Announcements
│   ├── about.html              # About CAMPUS+
│   ├── login.html              # Login & Registration (Email + Google OAuth)
│   ├── student-dashboard.html  # Student Dashboard
│   └── admin-dashboard.html    # Super Admin Dashboard
├── assets/
│   ├── css/
│   │   ├── style.css
│   │   └── responsive.css
│   └── js/
│       ├── config.js           # Masukkan Supabase URL & Anon Key di sini
│       ├── supabase-client.js
│       ├── main.js
│       ├── public-pages.js
│       ├── auth.js
│       ├── student.js
│       └── admin.js
└── supabase/
    └── schema.sql              # Skrip SQL jadual, triggers, RLS & seed data
```

## Langkah Konfigurasi (Wajib Sebelum Guna)

### 1. Sediakan Supabase Database & RLS
1. Cipta projek baharu di [Supabase](https://supabase.com/).
2. Buka **SQL Editor** dan jalankan keseluruhan kandungan fail `supabase/schema.sql`.
3. Buka **Project Settings → API** dan salin **Project URL** serta **anon public key**.
4. Buka `assets/js/config.js` dan gantikan `YOUR_SUPABASE_URL` serta `YOUR_SUPABASE_ANON_KEY`. *(Jangan sesekali letak `service_role` key di dalam frontend).*

### 2. Aktifkan Google OAuth & Email Auth
1. Di Supabase Dashboard, pergi ke **Authentication → Providers**.
2. Pastikan **Email** diaktifkan (dengan *Confirm email* diaktifkan).
3. Untuk **Google**, masukkan Client ID dan Client Secret dari Google Cloud Console, dan tetapkan Redirect URL ke URL Cloudflare Pages anda.

### 3. Lantik Super Admin Pertama
1. Daftar akaun anda sendiri melalui halaman `pages/login.html`.
2. Jalankan SQL di bahagian bawah `supabase/schema.sql` dalam **Supabase SQL Editor** untuk menukar `role` anda kepada `'SUPER_ADMIN'` dan `approval_status` kepada `'APPROVED'`.

### 4. Deployment ke Cloudflare Pages
1. Log masuk ke [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages → Create → Pages → Connect to Git**.
2. Pilih repositori GitHub `shazwan07fem/campus-`.
3. Tetapan Build:
   - **Framework preset:** None
   - **Build command:** *(biarkan kosong)*
   - **Build output directory:** `/` (atau `.`)
4. Klik **Save and Deploy**.