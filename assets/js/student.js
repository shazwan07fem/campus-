/**
 * CAMPUS+ USIM — Student Dashboard Logic
 * Memastikan hanya pelajar berstatus APPROVED boleh mengakses dashboard.
 */
import { showAlert, setButtonLoading } from './main.js';
import { getSupabaseClient, escapeHtml } from './supabase-client.js';

let currentUser = null;

document.addEventListener('DOMContentLoaded', async () => {
  initDashboardTabs();

  const supabase = getSupabaseClient();
  if (!supabase) {
    showAlert('studentAlert', 'Supabase belum dikonfigurasi dalam assets/js/config.js.', 'error');
    return;
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  currentUser = session.user;

  // Sahkan profil dan status kelulusan
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*, faculties(name), programmes(name)')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error || !profile || profile.approval_status !== 'APPROVED') {
    window.location.href = 'login.html';
    return;
  }

  renderWelcomeAndProfile(profile);
  await Promise.all([
    loadAnnouncements(supabase),
    loadEvents(supabase),
    loadSchedules(supabase),
    loadAssignments(supabase),
    loadSavedPlaces(supabase),
  ]);

  bindStudentForms(supabase);
});

function initDashboardTabs() {
  const buttons = document.querySelectorAll('.tab-btn[data-tab]');
  const panels = document.querySelectorAll('.tab-panel');

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      buttons.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      panels.forEach((p) => {
        p.hidden = p.id !== `panel-${target}`;
      });
    });
  });
}

function renderWelcomeAndProfile(profile) {
  document.getElementById('welcomeHeading').textContent = `Selamat Datang, ${profile.full_name}!`;
  const facName = profile.faculties?.name || 'USIM';
  const progName = profile.programmes?.name || 'Pelajar';
  document.getElementById('welcomeSub').textContent =
    `${progName} • ${facName} (Tahun ${profile.study_year}, Semester ${profile.semester})`;

  document.getElementById('profName').value = profile.full_name || '';
  document.getElementById('profEmail').value = profile.email || '';
  document.getElementById('profYear').value = String(profile.study_year || 1);
  document.getElementById('profSemester').value = String(profile.semester || 1);
}

async function loadAnnouncements(supabase) {
  const container = document.getElementById('dashAnnouncements');
  const { data } = await supabase
    .from('announcements')
    .select('title, category, content, created_at')
    .order('created_at', { ascending: false })
    .limit(4);

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Tiada pengumuman terkini.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (a) => `
    <div style="padding: 12px; border: 1px solid var(--slate-200); border-radius: 8px;">
      <span class="badge badge--navy">${escapeHtml(a.category)}</span>
      <h3 style="font-size: 1rem; margin: 6px 0 4px;">${escapeHtml(a.title)}</h3>
      <p class="form-hint">${escapeHtml(a.content)}</p>
    </div>`
    )
    .join('');
}

async function loadEvents(supabase) {
  const container = document.getElementById('dashEvents');
  const { data } = await supabase
    .from('student_events')
    .select('title, event_date, location')
    .order('event_date', { ascending: true })
    .limit(4);

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Tiada aktiviti dijadualkan.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (ev) => `
    <div style="padding: 12px; border: 1px solid var(--slate-200); border-radius: 8px;">
      <h3 style="font-size: 1rem; margin-bottom: 4px;">${escapeHtml(ev.title)}</h3>
      <p class="form-hint">${escapeHtml(ev.event_date || 'Akan Diumumkan')} • ${escapeHtml(ev.location)}</p>
    </div>`
    )
    .join('');
}

async function loadSchedules(supabase) {
  const tbody = document.getElementById('scheduleTableBody');
  const { data } = await supabase
    .from('class_schedules')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('day_of_week');

  if (!data || !data.length) {
    tbody.innerHTML = '<tr><td colspan="5">Belum ada jadual kelas ditambah.</td></tr>';
    return;
  }

  tbody.innerHTML = data
    .map(
      (s) => `
    <tr>
      <td>${escapeHtml(s.day_of_week)}</td>
      <td><strong>${escapeHtml(s.course_code)}</strong><br><span class="form-hint">${escapeHtml(s.course_name)}</span></td>
      <td>${escapeHtml(s.start_time)} - ${escapeHtml(s.end_time)}</td>
      <td>${escapeHtml(s.location || '-')}</td>
      <td><button type="button" class="btn btn--danger btn--sm" data-delete-schedule="${s.id}">Padam</button></td>
    </tr>`
    )
    .join('');

  tbody.querySelectorAll('[data-delete-schedule]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('class_schedules').delete().eq('id', btn.dataset.deleteSchedule);
      await loadSchedules(supabase);
    });
  });
}

async function loadAssignments(supabase) {
  const tbody = document.getElementById('assignmentTableBody');
  const { data } = await supabase
    .from('assignments')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('due_date', { ascending: true });

  if (!data || !data.length) {
    tbody.innerHTML = '<tr><td colspan="4">Belum ada tugasan ditambah.</td></tr>';
    return;
  }

  tbody.innerHTML = data
    .map((a) => {
      const badgeClass = a.status === 'COMPLETED' ? 'status-badge--approved' : 'status-badge--pending';
      return `
      <tr>
        <td><strong>${escapeHtml(a.title)}</strong><br><span class="form-hint">${escapeHtml(a.course_code || '')}</span></td>
        <td>${escapeHtml(a.due_date)}</td>
        <td><span class="status-badge ${badgeClass}">${escapeHtml(a.status)}</span></td>
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn--outline btn--sm" data-toggle-assign="${a.id}" data-status="${a.status}">
            ${a.status === 'COMPLETED' ? 'Buka Semula' : 'Selesai'}
          </button>
          <button type="button" class="btn btn--danger btn--sm" data-delete-assign="${a.id}">Padam</button>
        </td>
      </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-toggle-assign]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const nextStatus = btn.dataset.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
      await supabase.from('assignments').update({ status: nextStatus }).eq('id', btn.dataset.toggleAssign);
      await loadAssignments(supabase);
    });
  });

  tbody.querySelectorAll('[data-delete-assign]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('assignments').delete().eq('id', btn.dataset.deleteAssign);
      await loadAssignments(supabase);
    });
  });
}

async function loadSavedPlaces(supabase) {
  const container = document.getElementById('savedPlacesList');
  const { data } = await supabase
    .from('saved_places')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: false });

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Belum ada lokasi kegemaran disimpan.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (p) => `
    <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; padding:12px; border:1px solid var(--slate-200); border-radius:8px;">
      <div>
        <span class="badge badge--gold">${escapeHtml(p.category)}</span>
        <h3 style="font-size:1rem; margin-top:4px;">${escapeHtml(p.place_name)}</h3>
        <p class="form-hint">${escapeHtml(p.notes || '')}</p>
      </div>
      <button type="button" class="btn btn--danger btn--sm" data-delete-place="${p.id}">Buang</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('[data-delete-place]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('saved_places').delete().eq('id', btn.dataset.deletePlace);
      await loadSavedPlaces(supabase);
    });
  });
}

function bindStudentForms(supabase) {
  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  });

  document.getElementById('profileForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('saveProfileBtn');
    setButtonLoading(btn, true, 'Menyimpan...');
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: document.getElementById('profName').value.trim(),
        study_year: Number(document.getElementById('profYear').value),
        semester: Number(document.getElementById('profSemester').value),
      })
      .eq('id', currentUser.id);
    setButtonLoading(btn, false);

    if (error) {
      showAlert('studentAlert', `Gagal kemas kini profil: ${error.message}`, 'error');
    } else {
      showAlert('studentAlert', 'Profil berjaya dikemas kini.', 'success');
    }
  });

  document.getElementById('scheduleForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('addScheduleBtn');
    setButtonLoading(btn, true, 'Menambah...');
    const { error } = await supabase.from('class_schedules').insert({
      user_id: currentUser.id,
      course_code: document.getElementById('schedCode').value.trim(),
      course_name: document.getElementById('schedName').value.trim(),
      day_of_week: document.getElementById('schedDay').value,
      start_time: document.getElementById('schedStart').value,
      end_time: document.getElementById('schedEnd').value,
      location: document.getElementById('schedLocation').value.trim(),
    });
    setButtonLoading(btn, false);
    if (error) {
      showAlert('studentAlert', `Gagal tambah jadual: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('studentAlert', 'Kelas berjaya ditambah.', 'success');
      await loadSchedules(supabase);
    }
  });

  document.getElementById('assignmentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('addAssignmentBtn');
    setButtonLoading(btn, true, 'Menambah...');
    const { error } = await supabase.from('assignments').insert({
      user_id: currentUser.id,
      title: document.getElementById('assignTitle').value.trim(),
      course_code: document.getElementById('assignCourse').value.trim(),
      due_date: document.getElementById('assignDue').value,
      status: 'PENDING',
    });
    setButtonLoading(btn, false);
    if (error) {
      showAlert('studentAlert', `Gagal tambah tugasan: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('studentAlert', 'Tugasan berjaya ditambah.', 'success');
      await loadAssignments(supabase);
    }
  });

  document.getElementById('placeForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('addPlaceBtn');
    setButtonLoading(btn, true, 'Menyimpan...');
    const { error } = await supabase.from('saved_places').insert({
      user_id: currentUser.id,
      place_name: document.getElementById('placeName').value.trim(),
      category: document.getElementById('placeCategory').value,
      notes: document.getElementById('placeNotes').value.trim(),
    });
    setButtonLoading(btn, false);
    if (error) {
      showAlert('studentAlert', `Gagal simpan lokasi: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('studentAlert', 'Lokasi kegemaran disimpan.', 'success');
      await loadSavedPlaces(supabase);
    }
  });
}
