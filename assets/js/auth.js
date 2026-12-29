/**
 * CAMPUS+ USIM — Authentication, Registration & Student Verification
 * Menguruskan:
 * 1. Log masuk Email & Kata Laluan
 * 2. Log masuk Google OAuth (dengan pengesahan profil pelajar wajib)
 * 3. Pendaftaran pelajar baharu (status PENDING sehingga diluluskan Super Admin)
 */
import { showAlert, setButtonLoading } from './main.js';
import { getSupabaseClient, isSupabaseConfigured } from './supabase-client.js';

let facultiesCache = [];
let programmesCache = [];

document.addEventListener('DOMContentLoaded', async () => {
  initAuthTabs();
  await loadFacultiesAndProgrammes();

  const supabase = getSupabaseClient();
  if (!supabase) {
    showAlert(
      'authAlert',
      'Supabase belum dikonfigurasi. Sila masukkan URL dan Anon Key anda dalam assets/js/config.js.',
      'warning'
    );
  } else {
    await checkExistingSession(supabase);
  }

  bindAuthEvents(supabase);
});

function initAuthTabs() {
  const tabLogin = document.getElementById('tabLoginBtn');
  const tabRegister = document.getElementById('tabRegisterBtn');
  const loginPanel = document.getElementById('loginPanel');
  const registerPanel = document.getElementById('registerPanel');

  if (!tabLogin || !tabRegister) return;

  tabLogin.addEventListener('click', () => {
    tabLogin.classList.add('is-active');
    tabRegister.classList.remove('is-active');
    tabLogin.setAttribute('aria-selected', 'true');
    tabRegister.setAttribute('aria-selected', 'false');
    loginPanel.hidden = false;
    registerPanel.hidden = true;
  });

  tabRegister.addEventListener('click', () => {
    tabRegister.classList.add('is-active');
    tabLogin.classList.remove('is-active');
    tabRegister.setAttribute('aria-selected', 'true');
    tabLogin.setAttribute('aria-selected', 'false');
    registerPanel.hidden = false;
    loginPanel.hidden = true;
  });
}

async function loadFacultiesAndProgrammes() {
  const supabase = getSupabaseClient();
  if (supabase) {
    const [facRes, progRes] = await Promise.all([
      supabase.from('faculties').select('id, code, name').order('name'),
      supabase.from('programmes').select('id, faculty_id, name').order('name'),
    ]);
    if (!facRes.error && facRes.data) facultiesCache = facRes.data;
    if (!progRes.error && progRes.data) programmesCache = progRes.data;
  }

  populateSelects('regFaculty', 'regProgramme');
  populateSelects('gpFaculty', 'gpProgramme');
}

function populateSelects(facultySelectId, programmeSelectId) {
  const facSelect = document.getElementById(facultySelectId);
  const progSelect = document.getElementById(programmeSelectId);
  if (!facSelect || !progSelect) return;

  if (facultiesCache.length === 0) {
    facSelect.innerHTML = '<option value="">-- Sila sambung Supabase dahulu --</option>';
    progSelect.innerHTML = '<option value="">-- Sila sambung Supabase dahulu --</option>';
    return;
  }

  facSelect.innerHTML =
    '<option value="">Pilih Fakulti</option>' +
    facultiesCache.map((f) => `<option value="${f.id}">${f.code} - ${f.name}</option>`).join('');

  const updateProgrammes = () => {
    const selectedFacId = facSelect.value;
    const filtered = programmesCache.filter((p) => p.faculty_id === selectedFacId);
    if (filtered.length === 0) {
      progSelect.innerHTML = '<option value="">Pilih Program Pengajian</option>';
      return;
    }
    progSelect.innerHTML =
      '<option value="">Pilih Program Pengajian</option>' +
      filtered.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
  };

  facSelect.addEventListener('change', updateProgrammes);
  updateProgrammes();
}

async function checkExistingSession(supabase) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return;

  await routeAuthenticatedUser(supabase, session.user);
}

async function routeAuthenticatedUser(supabase, user) {
  // 1. Semak role dalam jadual user_roles
  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', user.id)
    .maybeSingle();

  if (roleRow && roleRow.role === 'SUPER_ADMIN') {
    window.location.href = 'admin-dashboard.html';
    return;
  }

  // 2. Semak profil pelajar
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, approval_status')
    .eq('id', user.id)
    .maybeSingle();

  const authCard = document.getElementById('authCard');
  const statusPanel = document.getElementById('statusPanel');
  const googleProfilePanel = document.getElementById('googleProfilePanel');
  const statusMessage = document.getElementById('statusMessage');

  // Jika pengguna Google OAuth baharu yang belum ada rekod profil pelajar
  if (!profile) {
    authCard.hidden = true;
    statusPanel.hidden = true;
    googleProfilePanel.hidden = false;

    const gpName = document.getElementById('gpFullName');
    if (gpName && user.user_metadata?.full_name) {
      gpName.value = user.user_metadata.full_name;
    }
    return;
  }

  if (profile.approval_status === 'APPROVED') {
    window.location.href = 'student-dashboard.html';
    return;
  }

  authCard.hidden = true;
  googleProfilePanel.hidden = true;
  statusPanel.hidden = false;

  if (profile.approval_status === 'PENDING') {
    statusMessage.textContent =
      'Permohonan akaun anda berstatus PENDING dan sedang menunggu semakan oleh Super Admin. Sila cuba log masuk semula selepas diluluskan.';
  } else {
    statusMessage.textContent =
      'Permohonan akaun anda telah DITOLAK oleh Super Admin. Sila hubungi pentadbir sekiranya terdapat kekeliruan.';
  }
}

function bindAuthEvents(supabase) {
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  const googleBtn = document.getElementById('googleLoginBtn');
  const googleProfileForm = document.getElementById('googleProfileForm');
  const statusLogoutBtn = document.getElementById('statusLogoutBtn');

  if (googleBtn) {
    googleBtn.addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showAlert('authAlert', 'Sila konfigurasi Supabase dalam assets/js/config.js dahulu.', 'error');
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.href.split('?')[0],
        },
      });
      if (error) {
        showAlert('authAlert', `Gagal log masuk Google: ${error.message}`, 'error');
      }
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!isSupabaseConfigured()) {
        showAlert('authAlert', 'Sila konfigurasi Supabase dalam assets/js/config.js dahulu.', 'error');
        return;
      }

      const btn = document.getElementById('loginSubmitBtn');
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;

      setButtonLoading(btn, true, 'Sedang log masuk...');
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      setButtonLoading(btn, false);

      if (error) {
        showAlert('authAlert', `Log masuk gagal: ${error.message}`, 'error');
        return;
      }

      if (data.user) {
        await routeAuthenticatedUser(supabase, data.user);
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!isSupabaseConfigured()) {
        showAlert('authAlert', 'Sila konfigurasi Supabase dalam assets/js/config.js dahulu.', 'error');
        return;
      }

      const btn = document.getElementById('registerSubmitBtn');
      const fullName = document.getElementById('regFullName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const facultyId = document.getElementById('regFaculty').value;
      const programmeId = document.getElementById('regProgramme').value;
      const studyYear = Number(document.getElementById('regYear').value);
      const semester = Number(document.getElementById('regSemester').value);
      const password = document.getElementById('regPassword').value;

      setButtonLoading(btn, true, 'Menghantar permohonan...');

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.href.split('?')[0],
          data: {
            full_name: fullName,
            faculty_id: facultyId,
            programme_id: programmeId,
            study_year: studyYear,
            semester: semester,
          },
        },
      });

      if (error) {
        setButtonLoading(btn, false);
        showAlert('authAlert', `Pendaftaran gagal: ${error.message}`, 'error');
        return;
      }

      // Jika sesi terus aktif (atau selepas pengesahan email), masukkan profil PENDING
      if (data.user && data.session) {
        await supabase.from('profiles').insert({
          id: data.user.id,
          full_name: fullName,
          email,
          faculty_id: facultyId || null,
          programme_id: programmeId || null,
          study_year: studyYear,
          semester,
          approval_status: 'PENDING',
        });
      }

      setButtonLoading(btn, false);
      showAlert(
        'authAlert',
        'Permohonan berjaya dihantar! Sila sahkan email anda melalui pautan yang dihantar, dan tunggu kelulusan daripada Super Admin.',
        'success'
      );
      registerForm.reset();
    });
  }

  if (googleProfileForm) {
    googleProfileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('gpSubmitBtn');
      setButtonLoading(btn, true, 'Menghantar...');

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setButtonLoading(btn, false);
        showAlert('authAlert', 'Sesi tamat. Sila log masuk semula.', 'error');
        return;
      }

      const { error } = await supabase.from('profiles').insert({
        id: user.id,
        full_name: document.getElementById('gpFullName').value.trim(),
        email: user.email,
        faculty_id: document.getElementById('gpFaculty').value || null,
        programme_id: document.getElementById('gpProgramme').value || null,
        study_year: Number(document.getElementById('gpYear').value),
        semester: Number(document.getElementById('gpSemester').value),
        approval_status: 'PENDING',
      });

      setButtonLoading(btn, false);

      if (error) {
        showAlert('authAlert', `Gagal menyimpan maklumat: ${error.message}`, 'error');
        return;
      }

      showAlert('authAlert', 'Maklumat berjaya dihantar untuk semakan Super Admin.', 'success');
      await routeAuthenticatedUser(supabase, user);
    });
  }

  if (statusLogoutBtn) {
    statusLogoutBtn.addEventListener('click', async () => {
      await supabase.auth.signOut();
      window.location.reload();
    });
  }
}
