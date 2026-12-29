/**
 * CAMPUS+ USIM — Super Admin Dashboard Logic
 * Memastikan hanya pengguna dengan role SUPER_ADMIN boleh mengakses halaman ini.
 */
import { showAlert } from './main.js';
import { getSupabaseClient, escapeHtml } from './supabase-client.js';

let allProfiles = [];

document.addEventListener('DOMContentLoaded', async () => {
  initAdminTabs();

  const supabase = getSupabaseClient();
  if (!supabase) {
    showAlert('adminAlert', 'Supabase belum dikonfigurasi dalam assets/js/config.js.', 'error');
    return;
  }

  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  const { data: roleRow } = await supabase
    .from('user_roles')
    .select('role')
    .eq('user_id', session.user.id)
    .maybeSingle();

  if (!roleRow || roleRow.role !== 'SUPER_ADMIN') {
    window.location.href = 'login.html';
    return;
  }

  await Promise.all([
    loadUsers(supabase),
    loadAdminAnnouncements(supabase),
    loadAdminEvents(supabase),
    loadAdminPlaces(supabase),
  ]);

  bindAdminEvents(supabase);
});

function initAdminTabs() {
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

async function loadUsers(supabase) {
  const { data } = await supabase
    .from('profiles')
    .select('*, faculties(code, name), programmes(name)')
    .order('created_at', { ascending: false });

  allProfiles = data || [];
  updateUserStats();
  renderUsersTable(supabase);
}

function updateUserStats() {
  document.getElementById('statTotal').textContent = String(allProfiles.length);
  document.getElementById('statPending').textContent = String(
    allProfiles.filter((p) => p.approval_status === 'PENDING').length
  );
  document.getElementById('statApproved').textContent = String(
    allProfiles.filter((p) => p.approval_status === 'APPROVED').length
  );
  document.getElementById('statRejected').textContent = String(
    allProfiles.filter((p) => p.approval_status === 'REJECTED').length
  );
}

function renderUsersTable(supabase) {
  const filter = document.getElementById('userStatusFilter')?.value || 'ALL';
  const tbody = document.getElementById('usersTableBody');

  const filtered =
    filter === 'ALL' ? allProfiles : allProfiles.filter((p) => p.approval_status === filter);

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="5">Tiada rekod pelajar ditemui.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((p) => {
      const statusClass =
        p.approval_status === 'APPROVED'
          ? 'status-badge--approved'
          : p.approval_status === 'REJECTED'
          ? 'status-badge--rejected'
          : 'status-badge--pending';

      return `
      <tr>
        <td><strong>${escapeHtml(p.full_name)}</strong><br><span class="form-hint">${escapeHtml(p.email)}</span></td>
        <td>${escapeHtml(p.faculties?.code || '-')} • ${escapeHtml(p.programmes?.name || '-')}</td>
        <td>Tahun ${p.study_year} / Sem ${p.semester}</td>
        <td><span class="status-badge ${statusClass}">${escapeHtml(p.approval_status)}</span></td>
        <td style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn--success btn--sm" data-approve="${p.id}">Lulus</button>
          <button type="button" class="btn btn--danger btn--sm" data-reject="${p.id}">Tolak</button>
        </td>
      </tr>`;
    })
    .join('');

  tbody.querySelectorAll('[data-approve]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('profiles').update({ approval_status: 'APPROVED' }).eq('id', btn.dataset.approve);
      showAlert('adminAlert', 'Akaun pelajar telah diluluskan.', 'success');
      await loadUsers(supabase);
    });
  });

  tbody.querySelectorAll('[data-reject]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('profiles').update({ approval_status: 'REJECTED' }).eq('id', btn.dataset.reject);
      showAlert('adminAlert', 'Permohonan pelajar telah ditolak.', 'warning');
      await loadUsers(supabase);
    });
  });
}

async function loadAdminAnnouncements(supabase) {
  const container = document.getElementById('adminAnnouncementsList');
  const { data } = await supabase
    .from('announcements')
    .select('*')
    .order('created_at', { ascending: false });

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Tiada pengumuman.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (a) => `
    <div style="padding:12px; border:1px solid var(--slate-200); border-radius:8px;">
      <span class="badge badge--navy">${escapeHtml(a.category)}</span>
      <h3 style="font-size:1rem; margin:6px 0;">${escapeHtml(a.title)}</h3>
      <p class="form-hint" style="margin-bottom:10px;">${escapeHtml(a.content)}</p>
      <div style="display:flex; gap:8px;">
        <button type="button" class="btn btn--outline btn--sm" data-edit-ann="${a.id}" data-title="${escapeHtml(a.title)}" data-cat="${escapeHtml(a.category)}" data-content="${escapeHtml(a.content)}">Edit</button>
        <button type="button" class="btn btn--danger btn--sm" data-del-ann="${a.id}">Padam</button>
      </div>
    </div>`
    )
    .join('');

  container.querySelectorAll('[data-edit-ann]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById('annEditId').value = btn.dataset.editAnn;
      document.getElementById('annTitle').value = btn.dataset.title;
      document.getElementById('annCategory').value = btn.dataset.cat;
      document.getElementById('annContent').value = btn.dataset.content;
      document.getElementById('annFormTitle').textContent = 'Kemaskini Pengumuman';
      document.getElementById('annCancelBtn').hidden = false;
    });
  });

  container.querySelectorAll('[data-del-ann]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('announcements').delete().eq('id', btn.dataset.delAnn);
      await loadAdminAnnouncements(supabase);
    });
  });
}

async function loadAdminEvents(supabase) {
  const container = document.getElementById('adminEventsList');
  const { data } = await supabase
    .from('student_events')
    .select('*')
    .order('event_date', { ascending: true });

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Tiada acara pelajar.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (ev) => `
    <div style="padding:12px; border:1px solid var(--slate-200); border-radius:8px; display:flex; justify-content:space-between; gap:12px; align-items:center;">
      <div>
        <span class="badge badge--gold">${escapeHtml(ev.category)}</span>
        <h3 style="font-size:1rem; margin-top:4px;">${escapeHtml(ev.title)}</h3>
        <p class="form-hint">${escapeHtml(ev.event_date || 'Akan Diumumkan')} • ${escapeHtml(ev.location)}</p>
      </div>
      <button type="button" class="btn btn--danger btn--sm" data-del-ev="${ev.id}">Padam</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('[data-del-ev]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('student_events').delete().eq('id', btn.dataset.delEv);
      await loadAdminEvents(supabase);
    });
  });
}

async function loadAdminPlaces(supabase) {
  const container = document.getElementById('adminPlacesList');
  const { data } = await supabase.from('campus_places').select('*').order('category');

  if (!data || !data.length) {
    container.innerHTML = '<p class="form-hint">Tiada maklumat lokasi kampus.</p>';
    return;
  }

  container.innerHTML = data
    .map(
      (p) => `
    <div style="padding:12px; border:1px solid var(--slate-200); border-radius:8px;">
      <span class="badge badge--navy">${escapeHtml(p.category)}</span>
      <h3 style="font-size:1rem; margin:6px 0;">${escapeHtml(p.name)}</h3>
      <p class="form-hint">${escapeHtml(p.location)} • ${escapeHtml(p.hours || '-')}</p>
      <button type="button" class="btn btn--danger btn--sm" style="margin-top:8px;" data-del-cp="${p.id}">Padam</button>
    </div>`
    )
    .join('');

  container.querySelectorAll('[data-del-cp]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await supabase.from('campus_places').delete().eq('id', btn.dataset.delCp);
      await loadAdminPlaces(supabase);
    });
  });
}

function bindAdminEvents(supabase) {
  document.getElementById('adminLogoutBtn')?.addEventListener('click', async () => {
    await supabase.auth.signOut();
    window.location.href = 'login.html';
  });

  document.getElementById('userStatusFilter')?.addEventListener('change', () => {
    renderUsersTable(supabase);
  });

  document.getElementById('annCancelBtn')?.addEventListener('click', () => {
    document.getElementById('announcementForm').reset();
    document.getElementById('annEditId').value = '';
    document.getElementById('annFormTitle').textContent = 'Tambah Pengumuman';
    document.getElementById('annCancelBtn').hidden = true;
  });

  document.getElementById('announcementForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const editId = document.getElementById('annEditId').value;
    const payload = {
      title: document.getElementById('annTitle').value.trim(),
      category: document.getElementById('annCategory').value.trim() || 'Umum',
      content: document.getElementById('annContent').value.trim(),
    };

    const { error } = editId
      ? await supabase.from('announcements').update(payload).eq('id', editId)
      : await supabase.from('announcements').insert(payload);

    if (error) {
      showAlert('adminAlert', `Gagal simpan pengumuman: ${error.message}`, 'error');
    } else {
      e.target.reset();
      document.getElementById('annEditId').value = '';
      document.getElementById('annFormTitle').textContent = 'Tambah Pengumuman';
      document.getElementById('annCancelBtn').hidden = true;
      showAlert('adminAlert', 'Pengumuman berjaya disimpan.', 'success');
      await loadAdminAnnouncements(supabase);
    }
  });

  document.getElementById('eventForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('student_events').insert({
      title: document.getElementById('evTitle').value.trim(),
      category: document.getElementById('evCategory').value.trim() || 'Komuniti',
      event_date: document.getElementById('evDate').value || null,
      location: document.getElementById('evLocation').value.trim(),
      description: document.getElementById('evDesc').value.trim(),
    });
    if (error) {
      showAlert('adminAlert', `Gagal tambah acara: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('adminAlert', 'Acara pelajar berjaya ditambah.', 'success');
      await loadAdminEvents(supabase);
    }
  });

  document.getElementById('facultyForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('faculties').insert({
      code: document.getElementById('facCode').value.trim().toUpperCase(),
      name: document.getElementById('facName').value.trim(),
      location: document.getElementById('facLocation').value.trim(),
    });
    if (error) {
      showAlert('adminAlert', `Gagal tambah fakulti: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('adminAlert', 'Fakulti berjaya ditambah.', 'success');
    }
  });

  document.getElementById('campusPlaceForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('campus_places').insert({
      category: document.getElementById('cpCategory').value,
      name: document.getElementById('cpName').value.trim(),
      location: document.getElementById('cpLocation').value.trim(),
      hours: document.getElementById('cpHours').value.trim(),
      description: document.getElementById('cpDesc').value.trim(),
    });
    if (error) {
      showAlert('adminAlert', `Gagal simpan lokasi kampus: ${error.message}`, 'error');
    } else {
      e.target.reset();
      showAlert('adminAlert', 'Lokasi kampus berjaya disimpan.', 'success');
      await loadAdminPlaces(supabase);
    }
  });
}
