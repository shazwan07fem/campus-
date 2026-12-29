/**
 * CAMPUS+ USIM — Public Pages Data Loader
 * Memuatkan data secara langsung daripada Supabase apabila dikonfigurasi,
 * atau memaparkan data rujukan awal USIM jika Supabase belum disambung.
 */
import { getSupabaseClient, escapeHtml } from './supabase-client.js';

const FALLBACK_FACULTIES = [
  { code: 'FSU', name: 'Fakulti Syariah dan Undang-Undang', location: 'Kompleks FSU, Kampus Nilai' },
  { code: 'FKP', name: 'Fakulti Kepimpinan dan Pengurusan', location: 'Bangunan FKP, Kampus Nilai' },
  { code: 'FPQS', name: 'Fakulti Pengajian Quran dan Sunnah', location: 'Bangunan FPQS, Kampus Nilai' },
  { code: 'FEM', name: 'Fakulti Ekonomi dan Muamalat', location: 'Bangunan FEM, Kampus Nilai' },
  { code: 'FST', name: 'Fakulti Sains dan Teknologi', location: 'Kompleks FST, Kampus Nilai' },
  { code: 'FBU', name: 'Fakulti Pengajian Bahasa Utama', location: 'Bangunan FBU, Kampus Nilai' },
  { code: 'FPSK', name: 'Fakulti Perubatan dan Sains Kesihatan', location: 'Kampus Pandan Indah, Kuala Lumpur' },
  { code: 'FPg', name: 'Fakulti Pergigian', location: 'Kampus Pandan Indah, Kuala Lumpur' },
  { code: 'FKAB', name: 'Fakulti Kejuruteraan dan Alam Bina', location: 'Kompleks FKAB, Kampus Nilai' },
];

const FALLBACK_PLACES = {
  cafeteria: [
    { name: 'Kafe Pusat Pelajar (Student Mall)', location: 'Pusat Pelajar, Kampus Nilai', hours: '7:30 PG – 9:30 MLM', description: 'Pilihan makanan tempatan, minuman, kedai serbaneka dan ruang makan berhawa dingin.' },
    { name: 'Kafeteria Kolej Kediaman 1 (KK1)', location: 'Kolej Kediaman 1', hours: '7:00 PG – 10:30 MLM', description: 'Sarapan pagi, makan tengah hari bajet pelajar dan masakan panas waktu malam.' },
    { name: 'Kafeteria Kompleks FST / FKAB', location: 'Zon Akademik Sains', hours: '8:00 PG – 5:00 PTG', description: 'Berdekatan makmal dan dewan kuliah FST serta FKAB.' },
  ],
  facility: [
    { name: 'Perpustakaan USIM', location: 'Pusat Kampus Nilai', hours: '8:30 PG – 10:00 MLM (Isnin–Jumaat)', description: 'Ruang bacaan senyap, bilik perbincangan berkumpulan, akses pangkalan data jurnal dan komputer.' },
    { name: 'Pusat Islam USIM (Masjid Tuanku Mizan)', location: 'Hadapan Kampus Nilai', hours: '5:00 PG – 10:30 MLM', description: 'Solat berjemaah, kuliah maghrib, program kerohanian dan pusat aktiviti Islam.' },
    { name: 'Kompleks Sukan Tunku Najihah', location: 'Zon Sukan Kampus Nilai', hours: '7:30 PG – 10:00 MLM', description: 'Gelanggang badminton, futsal, skuasy, gimnasium dan padang bola sepak.' },
    { name: 'Pusat Kesihatan Universiti (PKU)', location: 'Berhampiran Pusat Pelajar', hours: '8:00 PG – 5:00 PTG (Isnin–Jumaat)', description: 'Rawatan pesakit luar, pemeriksaan kesihatan dan perkhidmatan kecemasan asas pelajar.' },
  ],
  college: [
    { name: 'Kolej Kediaman 1 (KK1)', location: 'Dalam Kampus Nilai', hours: 'Pejabat: 8:00 PG – 5:00 PTG', description: 'Kolej kediaman dalam kampus berdekatan bangunan akademik utama dan kafeteria.' },
    { name: 'Kolej Kediaman Nilam Court', location: 'Nilai', hours: 'Bas ulang-alik tersedia', description: 'Penginapan pelajar dengan kemudahan pengangkutan bas ke kampus Nilai.' },
    { name: 'Kolej Kediaman Sutera Indah', location: 'Nilai', hours: 'Bas ulang-alik tersedia', description: 'Kolej kediaman luar kampus yang selesa dengan kawalan keselamatan 24 jam.' },
    { name: 'Kolej Kediaman Acacia Avenue', location: 'Nilai', hours: 'Bas ulang-alik tersedia', description: 'Penginapan pelajar berhampiran kawasan komersial dan kemudahan harian.' },
  ],
};

const FALLBACK_EVENTS = [
  {
    title: 'Minggu Taaruf & Pameran Kelab Pelajar',
    category: 'Komuniti',
    event_date: 'Akan Diumumkan',
    location: 'Dewan Tuanku Canselor (DTC)',
    description: 'Sesi suai kenal pelajar baharu dan pendaftaran ahli kelab serta persatuan fakulti.',
  },
  {
    title: 'Bengkel Pengurusan Masa & Akademik Pelajar',
    category: 'Akademik',
    event_date: 'Akan Diumumkan',
    location: 'Perpustakaan USIM',
    description: 'Perkongsian teknik penyusunan jadual belajar dan penggunaan sumber rujukan digital.',
  },
];

const FALLBACK_ANNOUNCEMENTS = [
  {
    title: 'Pendaftaran Akaun Pelajar CAMPUS+ Dibuka',
    category: 'Sistem',
    created_at: new Date().toISOString(),
    content: 'Pelajar USIM boleh memohon akaun melalui halaman Log Masuk / Daftar. Semua permohonan baharu berstatus PENDING sehingga disahkan oleh Super Admin.',
  },
  {
    title: 'Peringatan: CAMPUS+ Bukan Portal Rasmi USIM',
    category: 'Makluman',
    created_at: new Date().toISOString(),
    content: 'Sila rujuk portal rasmi USIM untuk urusan peperiksaan, yuran dan pendaftaran kursus rasmi universiti.',
  },
];

document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'directory') initDirectoryPage();
  if (page === 'cafeteria') initPlacesPage('cafeteria', 'placesGrid');
  if (page === 'facilities') initPlacesPage('facility', 'placesGrid');
  if (page === 'colleges') initPlacesPage('college', 'placesGrid');
  if (page === 'events') initEventsPage();
  if (page === 'announcements') initAnnouncementsPage();
});

async function initDirectoryPage() {
  const grid = document.getElementById('directoryGrid');
  const searchInput = document.getElementById('directorySearch');
  if (!grid) return;

  let faculties = FALLBACK_FACULTIES;
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase.from('faculties').select('code, name, location').order('name');
    if (!error && data && data.length > 0) {
      faculties = data;
    }
  }

  const render = (items) => {
    if (!items.length) {
      grid.innerHTML = '<p class="card__text">Tiada fakulti sepadan ditemui.</p>';
      return;
    }
    grid.innerHTML = items
      .map(
        (f) => `
      <article class="card">
        <span class="badge badge--navy">${escapeHtml(f.code || 'USIM')}</span>
        <h2 class="card__title">${escapeHtml(f.name)}</h2>
        <p class="card__text">Lokasi: ${escapeHtml(f.location || 'Kampus USIM')}</p>
      </article>`
      )
      .join('');
  };

  render(faculties);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const filtered = faculties.filter(
        (f) =>
          (f.name && f.name.toLowerCase().includes(q)) ||
          (f.code && f.code.toLowerCase().includes(q)) ||
          (f.location && f.location.toLowerCase().includes(q))
      );
      render(filtered);
    });
  }
}

async function initPlacesPage(category, gridId) {
  const grid = document.getElementById(gridId);
  const searchInput = document.getElementById('placeSearch');
  if (!grid) return;

  let places = FALLBACK_PLACES[category] || [];
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('campus_places')
      .select('name, location, hours, description')
      .eq('category', category)
      .order('name');
    if (!error && data && data.length > 0) {
      places = data;
    }
  }

  const render = (items) => {
    if (!items.length) {
      grid.innerHTML = '<p class="card__text">Tiada rekod lokasi ditemui.</p>';
      return;
    }
    grid.innerHTML = items
      .map(
        (p) => `
      <article class="card">
        <span class="badge badge--gold">${escapeHtml(p.hours || 'Waktu Kampus')}</span>
        <h2 class="card__title">${escapeHtml(p.name)}</h2>
        <p class="card__text">${escapeHtml(p.description || '')}</p>
        <p class="form-hint"><strong>Lokasi:</strong> ${escapeHtml(p.location || 'Kampus USIM')}</p>
      </article>`
      )
      .join('');
  };

  render(places);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase().trim();
      const filtered = places.filter(
        (p) =>
          (p.name && p.name.toLowerCase().includes(q)) ||
          (p.location && p.location.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q))
      );
      render(filtered);
    });
  }
}

async function initEventsPage() {
  const grid = document.getElementById('eventsGrid');
  if (!grid) return;

  let events = FALLBACK_EVENTS;
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('student_events')
      .select('title, category, event_date, location, description')
      .order('event_date', { ascending: true });
    if (!error && data && data.length > 0) {
      events = data;
    }
  }

  grid.innerHTML = events
    .map(
      (ev) => `
    <article class="card">
      <span class="badge badge--gold">${escapeHtml(ev.category || 'Acara')}</span>
      <h2 class="card__title">${escapeHtml(ev.title)}</h2>
      <p class="card__text">${escapeHtml(ev.description || '')}</p>
      <p class="form-hint"><strong>Tarikh:</strong> ${escapeHtml(ev.event_date || 'Akan Diumumkan')}</p>
      <p class="form-hint"><strong>Lokasi:</strong> ${escapeHtml(ev.location || 'Kampus USIM')}</p>
    </article>`
    )
    .join('');
}

async function initAnnouncementsPage() {
  const grid = document.getElementById('announcementsGrid');
  if (!grid) return;

  let items = FALLBACK_ANNOUNCEMENTS;
  const supabase = getSupabaseClient();

  if (supabase) {
    const { data, error } = await supabase
      .from('announcements')
      .select('title, category, content, created_at')
      .order('created_at', { ascending: false });
    if (!error && data && data.length > 0) {
      items = data;
    }
  }

  grid.innerHTML = items
    .map((a) => {
      const dateStr = a.created_at ? new Date(a.created_at).toLocaleDateString('ms-MY') : '';
      return `
      <article class="card">
        <span class="badge badge--navy">${escapeHtml(a.category || 'Umum')}</span>
        <h2 class="card__title">${escapeHtml(a.title)}</h2>
        <p class="card__text">${escapeHtml(a.content)}</p>
        <p class="form-hint">Diterbitkan: ${escapeHtml(dateStr)}</p>
      </article>`;
    })
    .join('');
}
