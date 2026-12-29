/**
 * CAMPUS+ USIM — Reusable UI & Accessibility Helpers
 * Menguruskan navigation bar mudah alih, dropdown keyboard-accessible,
 * mesej status (loading/success/error), dan tahun footer.
 */

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initDropdownMenus();
  setCurrentYear();
  highlightActiveNavLink();
});

/**
 * Mengawal buka/tutup menu navigasi pada skrin telefon & tablet.
 */
function initMobileNav() {
  const toggleBtn = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');

  if (!toggleBtn || !navMenu) return;

  toggleBtn.addEventListener('click', () => {
    const isExpanded = toggleBtn.getAttribute('aria-expanded') === 'true';
    toggleBtn.setAttribute('aria-expanded', String(!isExpanded));
    navMenu.classList.toggle('is-open', !isExpanded);
  });

  // Tutup menu apabila menekan kekunci Escape (WCAG accessibility)
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navMenu.classList.contains('is-open')) {
      toggleBtn.setAttribute('aria-expanded', 'false');
      navMenu.classList.remove('is-open');
      toggleBtn.focus();
    }
  });
}

/**
 * Mengawal dropdown menu ("Kehidupan Kampus") secara accessible.
 */
function initDropdownMenus() {
  const dropdowns = document.querySelectorAll('[data-dropdown]');

  dropdowns.forEach((dropdown) => {
    const trigger = dropdown.querySelector('[data-dropdown-trigger]');
    const menu = dropdown.querySelector('[data-dropdown-menu]');

    if (!trigger || !menu) return;

    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      const isExpanded = trigger.getAttribute('aria-expanded') === 'true';
      closeAllDropdowns();
      trigger.setAttribute('aria-expanded', String(!isExpanded));
      menu.classList.toggle('is-open', !isExpanded);
    });
  });

  // Tutup dropdown apabila klik di luar atau tekan Escape
  document.addEventListener('click', (event) => {
    if (!event.target.closest('[data-dropdown]')) {
      closeAllDropdowns();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeAllDropdowns();
    }
  });
}

function closeAllDropdowns() {
  document.querySelectorAll('[data-dropdown]').forEach((dropdown) => {
    const trigger = dropdown.querySelector('[data-dropdown-trigger]');
    const menu = dropdown.querySelector('[data-dropdown-menu]');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    if (menu) menu.classList.remove('is-open');
  });
}

/**
 * Menanda pautan navigasi semasa sebagai aktif berdasarkan URL.
 */
function highlightActiveNavLink() {
  const currentPath = window.location.pathname.split('/').pop() || 'index.html';
  const links = document.querySelectorAll('.nav-link[href]');

  links.forEach((link) => {
    const hrefFile = link.getAttribute('href').split('/').pop();
    if (hrefFile === currentPath) {
      link.classList.add('is-active');
      link.setAttribute('aria-current', 'page');
    } else {
      link.classList.remove('is-active');
      link.removeAttribute('aria-current');
    }
  });
}

/**
 * Mengemas kini tahun semasa secara automatik di footer.
 */
function setCurrentYear() {
  const yearEl = document.getElementById('currentYear');
  if (yearEl) {
    yearEl.textContent = String(new Date().getFullYear());
  }
}

/**
 * Fungsi reusable untuk memaparkan mesej status (success, error, warning).
 * @param {string} containerId - ID elemen kontena mesej
 * @param {string} message - Teks mesej yang ingin dipaparkan
 * @param {'success'|'error'|'warning'} type - Jenis mesej
 */
export function showAlert(containerId, message, type = 'success') {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = '';

  const alertBox = document.createElement('div');
  alertBox.className = `alert alert--${type}`;
  alertBox.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const textSpan = document.createElement('span');
  textSpan.textContent = message;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Tutup mesej');
  closeBtn.style.background = 'none';
  closeBtn.style.border = 'none';
  closeBtn.style.cursor = 'pointer';
  closeBtn.style.fontWeight = '700';
  closeBtn.style.fontSize = '1.25rem';
  closeBtn.style.lineHeight = '1';
  closeBtn.addEventListener('click', () => alertBox.remove());

  alertBox.appendChild(textSpan);
  alertBox.appendChild(closeBtn);
  container.appendChild(alertBox);
}

/**
 * Fungsi reusable untuk menukar status loading pada butang borang.
 * @param {HTMLButtonElement} button
 * @param {boolean} isLoading
 * @param {string} loadingText
 */
export function setButtonLoading(button, isLoading, loadingText = 'Memproses...') {
  if (!button) return;

  if (isLoading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  } else {
    button.textContent = button.dataset.originalText || button.textContent;
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}
