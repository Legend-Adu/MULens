export function bindAdminWorkspace({ openProfile, signOut }) {
  const admin = document.getElementById('page-admin');
  const tabs = admin.querySelector('#adminTabs');
  const drawer = admin.querySelector('#adminNavigation');
  const sectionName = admin.querySelector('#admin-current-section');
  const drawerToggle = admin.querySelector('[data-bs-toggle="offcanvas"]');
  let panelToFocus;

  tabs.addEventListener('shown.bs.tab', event => {
    sectionName.textContent = event.target.dataset.adminTitle;
    window.scrollTo({ top: 0, behavior: 'instant' });
  });

  tabs.addEventListener('click', event => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab || !drawer.classList.contains('show')) return;
    panelToFocus = document.getElementById(tab.getAttribute('aria-controls'));
    window.bootstrap?.Offcanvas.getInstance(drawer)?.hide();
  });

  drawer.addEventListener('shown.bs.offcanvas', () => {
    drawerToggle.setAttribute('aria-expanded', 'true');
  });

  drawer.addEventListener('hidden.bs.offcanvas', () => {
    drawerToggle.setAttribute('aria-expanded', 'false');
    if (panelToFocus) {
      // Bootstrap returns focus to the toggle synchronously when the drawer closes.
      const panel = panelToFocus;
      requestAnimationFrame(() => panel.focus({ preventScroll: true }));
      panelToFocus = null;
    }
  });

  admin.querySelector('#admin-view-site').addEventListener('click', () => {
    window.bootstrap?.Offcanvas.getInstance(drawer)?.hide();
  });

  admin.querySelectorAll('[data-admin-goto]').forEach(button => {
    button.addEventListener('click', () => {
      const tab = admin.querySelector('#admin-tab-' + button.dataset.adminGoto);
      if (!tab) return;
      window.bootstrap?.Tab.getOrCreateInstance(tab).show();
      document.getElementById(tab.getAttribute('aria-controls'))?.focus({ preventScroll: true });
    });
  });

  admin.querySelector('#admin-account-profile').addEventListener('click', openProfile);
  admin.querySelector('#admin-account-logout').addEventListener('click', signOut);
  admin.querySelector('#admin-account-avatar').addEventListener('error', event => {
    event.currentTarget.hidden = true;
  });
}

export function renderAdminAccount(name = '', avatar = '', isVerifiedAdmin = false) {
  const button = document.getElementById('admin-account-menu');
  const image = document.getElementById('admin-account-avatar');
  document.getElementById('admin-account-name').textContent = name;
  document.getElementById('admin-account-role').hidden = !isVerifiedAdmin;
  button.setAttribute('aria-label', name ? 'Admin account for ' + name : 'Admin account');
  if (avatar && image.getAttribute('src') !== avatar) {
    image.hidden = false;
    image.src = avatar;
  } else if (!avatar) {
    image.hidden = true;
    image.removeAttribute('src');
  }
}

export function renderAdminMetric(metric, count, state = 'unavailable') {
  const value = document.getElementById('admin-overview-' + metric);
  if (typeof count === 'number') {
    value.textContent = count.toLocaleString();
    delete value.dataset.state;
  } else {
    value.textContent = state === 'loading' ? 'Loading…' : 'Unavailable';
    value.dataset.state = state;
  }
}

export function renderAdminQueue(memories, mediaUrl) {
  const queue = document.getElementById('admin-overview-queue');
  queue.setAttribute('aria-busy', 'false');
  if (!memories.length) {
    const message = document.createElement('p');
    message.className = 'admin-overview-empty';
    message.innerHTML = '<i class="bi bi-check-circle admin-queue-complete-icon" aria-hidden="true"></i> No submissions in the current review queue.';
    queue.replaceChildren(message);
    return;
  }

  const list = document.createElement('ul');
  list.className = 'admin-queue-list';
  const newest = [...memories].sort((a, b) =>
    (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0));
  newest.slice(0, 4).forEach(memory => {
    const row = document.createElement('li');
    row.className = 'admin-queue-row';
    row.innerHTML = `
      <span class="admin-queue-thumb"><i class="bi bi-image" aria-hidden="true"></i></span>
      <div class="admin-queue-main"><strong></strong><span></span></div>
      <span class="admin-queue-status">Pending</span>
    `;
    const url = mediaUrl(memory.imageUrl);
    if (url) {
      const thumbnail = document.createElement('img');
      thumbnail.alt = '';
      thumbnail.addEventListener('error', () => thumbnail.remove(), { once: true });
      thumbnail.src = url;
      row.firstElementChild.append(thumbnail);
    }
    row.querySelector('strong').textContent = memory.title || 'Untitled memory';
    row.querySelector('.admin-queue-main span').textContent =
      memory.author?.name || (typeof memory.author === 'string' ? memory.author : 'Contributor');
    list.append(row);
  });
  queue.replaceChildren(list);
}
