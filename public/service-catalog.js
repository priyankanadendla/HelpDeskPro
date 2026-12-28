(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const token = () => localStorage.getItem('hd_token');
  const state = { items: [], requests: [], selectedCategory: '', loading: false };

  async function api(path, options = {}) {
    const response = await fetch('/api' + path, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token() ? { Authorization: 'Bearer ' + token() } : {}),
        ...(options.headers || {})
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Service catalog request failed.');
    return payload;
  }

  function notify(message) {
    const toast = $('#toast');
    if (toast) {
      toast.textContent = message;
      toast.style.display = 'block';
      window.setTimeout(() => { toast.style.display = 'none'; }, 2800);
    } else {
      window.alert(message);
    }
  }

  function ensureWorkspace() {
    const side = $('.side');
    const main = $('main');
    if (!side || !main || $('#serviceCatalogSection')) return;
    const button = document.createElement('button');
    button.id = 'serviceCatalogButton';
    button.type = 'button';
    button.textContent = '▤ Service catalog';
    side.insertBefore(button, $('#profile') || null);
    const section = document.createElement('section');
    section.id = 'serviceCatalogSection';
    section.className = 'panel service-catalog-panel';
    section.hidden = true;
    section.innerHTML = `
      <div class="panelhead service-catalog-heading">
        <div><small>REQUEST FULFILLMENT</small><h2>Service catalog</h2>
          <p>Browse standard IT services, submit requests and track approvals.</p>
        </div>
        <div class="service-catalog-actions">
          <button class="small" id="catalogRefresh" type="button">Refresh</button>
          <button class="small" id="catalogMyRequests" type="button">My requests</button>
        </div>
      </div>
      <div class="service-catalog-filters">
        <input id="catalogSearch" type="search" maxlength="100" placeholder="Search services">
        <select id="catalogCategory"><option value="">All categories</option>
          <option>Access</option><option>Accounts</option><option>Hardware</option>
          <option>Software</option><option>Network</option><option>Security</option>
          <option>Facilities</option><option>Data</option><option>Other</option>
        </select>
      </div>
      <div id="catalogItems" class="service-catalog-grid" aria-live="polite"></div>
      <div class="service-catalog-subhead"><h3 id="serviceRequestHeading">Recent service requests</h3></div>
      <div id="serviceRequests" aria-live="polite"></div>
    `;
    main.prepend(section);
    button.addEventListener('click', () => showWorkspace());
    $('#catalogRefresh').addEventListener('click', refreshWorkspace);
    $('#catalogMyRequests').addEventListener('click', loadRequests);
    $('#catalogSearch').addEventListener('input', renderCatalog);
    $('#catalogCategory').addEventListener('change', (event) => {
      state.selectedCategory = event.target.value;
      renderCatalog();
    });
  }

  function showWorkspace() {
    ensureWorkspace();
    const section = $('#serviceCatalogSection');
    if (!section) return;
    section.hidden = false;
    for (const node of document.querySelectorAll('main > .top, main > .stats, main > .analytics-panel, main > .panel:not(#serviceCatalogSection)')) node.hidden = true;
    refreshWorkspace();
  }

  function hideWorkspace() {
    const section = $('#serviceCatalogSection');
    if (section) section.hidden = true;
    for (const node of document.querySelectorAll('main > .top, main > .stats, main > .analytics-panel, main > .panel:not(#serviceCatalogSection)')) node.hidden = false;
  }

  async function refreshWorkspace() {
    if (!token()) {
      notify('Please sign in to browse the service catalog.');
      return;
    }
    state.loading = true;
    $('#catalogItems').innerHTML = '<p class="empty">Loading available services…</p>';
    try {
      const [catalog, requests] = await Promise.all([
        api('/service-catalog?limit=100&sort=title'),
        api('/service-requests?limit=10&sort=updated')
      ]);
      state.items = catalog.items || [];
      state.requests = requests.items || [];
      renderCatalog();
      renderRequests();
    } catch (error) {
      $('#catalogItems').innerHTML = '<p class="empty">' + escapeHtml(error.message) + '</p>';
    } finally {
      state.loading = false;
    }
  }

  function renderCatalog() {
    const host = $('#catalogItems');
    if (!host) return;
    const query = ($('#catalogSearch')?.value || '').trim().toLocaleLowerCase('en');
    const items = state.items.filter((item) => {
      const matchesQuery = !query || (item.title + ' ' + item.description + ' ' + item.category).toLocaleLowerCase('en').includes(query);
      const matchesCategory = !state.selectedCategory || item.category === state.selectedCategory;
      return matchesQuery && matchesCategory;
    });
    if (!items.length) {
      host.innerHTML = '<p class="empty">No services match these filters.</p>';
      return;
    }
    host.innerHTML = items.map((item) => `
      <article class="service-catalog-card">
        <div class="service-catalog-card-meta"><span>${escapeHtml(item.category)}</span><span>${item.requiresApproval ? 'Approval required' : 'Standard request'}</span></div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.description)}</p>
        <div class="service-catalog-card-footer">
          <span>Target: ${escapeHtml(item.targetHours)} hours</span>
          <button type="button" class="small" data-request-service="${item.id}">Request service</button>
        </div>
      </article>
    `).join('');
    host.querySelectorAll('[data-request-service]').forEach((button) => {
      button.addEventListener('click', () => openRequestForm(Number(button.dataset.requestService)));
    });
  }

  function renderRequests() {
    const host = $('#serviceRequests');
    if (!host) return;
    if (!state.requests.length) {
      host.innerHTML = '<p class="empty">You have not submitted any service requests yet.</p>';
      return;
    }
    host.innerHTML = state.requests.map((request) => `
      <article class="service-request-row">
        <div><span class="ticketid">SR-${request.id} · ${escapeHtml(request.category)}</span>
          <h3>${escapeHtml(request.title)}</h3>
          <p>${escapeHtml(request.catalogTitle || '')} · Updated ${escapeHtml(new Date(request.updatedAt).toLocaleString())}</p>
        </div>
        <div class="service-request-status"><span class="status">${escapeHtml(request.status)}</span>
          <button type="button" class="small" data-open-request="${request.id}">Details</button>
        </div>
      </article>
    `).join('');
    host.querySelectorAll('[data-open-request]').forEach((button) => {
      button.addEventListener('click', () => openRequestDetails(Number(button.dataset.openRequest)));
    });
  }

  async function openRequestForm(itemId) {
    const item = state.items.find((entry) => entry.id === itemId);
    if (!item) return;
    const body = $('#body');
    const modal = $('#modal');
    if (!body || !modal) return;
    try {
      const definition = await api('/service-catalog/' + itemId + '/form');
      const fields = (definition.fields || []).map((field) => {
        const required = field.required ? 'required' : '';
        const label = escapeHtml(field.label) + (field.required ? ' *' : '');
        if (field.type === 'select') {
          return '<label>' + label + '<select name="' + escapeHtml(field.key) + '" ' + required + '><option value="">Choose…</option>' +
            field.options.map((option) => '<option value="' + escapeHtml(option) + '">' + escapeHtml(option) + '</option>').join('') +
            '</select></label>';
        }
        if (field.type === 'boolean') return '<label class="service-checkbox"><input type="checkbox" name="' + escapeHtml(field.key) + '"> ' + label + '</label>';
        const type = field.type === 'number' || field.type === 'date' ? field.type : 'text';
        const control = field.type === 'textarea'
          ? '<textarea name="' + escapeHtml(field.key) + '" maxlength="' + (field.maxLength || 2000) + '" ' + required + '></textarea>'
          : '<input name="' + escapeHtml(field.key) + '" type="' + type + '" ' + (field.maxLength ? 'maxlength="' + field.maxLength + '"' : '') + ' ' + required + '>';
        return '<label>' + label + control + '</label>';
      }).join('');
      body.innerHTML = `
        <small>SERVICE REQUEST</small><h2>${escapeHtml(item.title)}</h2>
        <p>${escapeHtml(item.description)}</p>
        <form id="serviceRequestForm">
          <label>Request title<input name="title" maxlength="120" value="${escapeHtml(item.title)}" required></label>
          <label>Additional details<textarea name="description" maxlength="5000" placeholder="Describe what you need…"></textarea></label>
          <label>Priority<select name="priority"><option>Low</option><option ${item.defaultPriority === 'Medium' ? 'selected' : ''}>Medium</option><option ${item.defaultPriority === 'High' ? 'selected' : ''}>High</option><option ${item.defaultPriority === 'Urgent' ? 'selected' : ''}>Urgent</option></select></label>
          <h3>Service-specific details</h3>${fields}
          <button class="btn" type="submit">Create request</button>
        </form>`;
      modal.classList.remove('hide');
      $('#serviceRequestForm').addEventListener('submit', async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        const answers = {};
        for (const field of definition.fields || []) {
          const control = form.elements.namedItem(field.key);
          if (field.type === 'boolean') answers[field.key] = Boolean(control && control.checked);
          else if (control && control.value !== '') answers[field.key] = field.type === 'number' ? Number(control.value) : control.value;
        }
        try {
          const created = await api('/service-requests', { method: 'POST', body: JSON.stringify({
            catalogItemId: itemId, title: values.title, description: values.description,
            priority: values.priority, answers
          }) });
          await api('/service-requests/' + created.id + '/submit', { method: 'POST', body: '{}' });
          modal.classList.add('hide');
          notify('Service request submitted.');
          await refreshWorkspace();
        } catch (error) {
          notify(error.message);
        }
      });
    } catch (error) {
      notify(error.message);
    }
  }

  async function openRequestDetails(id) {
    try {
      const [request, events] = await Promise.all([
        api('/service-requests/' + id),
        api('/service-requests/' + id + '/events')
      ]);
      const body = $('#body');
      const modal = $('#modal');
      if (!body || !modal) return;
      body.innerHTML = `
        <small>SERVICE REQUEST SR-${request.id}</small><h2>${escapeHtml(request.title)}</h2>
        <p><b>Status:</b> ${escapeHtml(request.status)} · <b>Priority:</b> ${escapeHtml(request.priority)}</p>
        <p>${escapeHtml(request.description || 'No additional description provided.')}</p>
        <h3>Approval progress</h3>
        <p>${request.approvalProgress.decided} of ${request.approvalProgress.total} steps completed</p>
        <div class="service-approval-list">${(request.approvals || []).map((approval) => `
          <div><b>${escapeHtml(approval.label)}</b><span>${escapeHtml(approval.decision)}</span>
            ${approval.note ? '<p>' + escapeHtml(approval.note) + '</p>' : ''}
          </div>`).join('') || '<p>No approval steps required.</p>'}</div>
        <h3>Request history</h3>
        <div class="service-event-list">${(events.items || []).map((event) => `
          <p><b>${escapeHtml(event.event_type)}</b> · ${escapeHtml(event.actor_name)}<br>
          <small>${escapeHtml(event.created_at)}</small> ${escapeHtml(event.note)}</p>`).join('') || '<p>No history available.</p>'}</div>`;
      modal.classList.remove('hide');
    } catch (error) {
      notify(error.message);
    }
  }

  async function loadRequests() {
    try {
      const response = await api('/service-requests?limit=100&sort=updated');
      state.requests = response.items || [];
      renderRequests();
      $('#serviceRequestHeading').textContent = 'Your service requests';
    } catch (error) {
      notify(error.message);
    }
  }

  function init() {
    ensureWorkspace();
    const catalogButton = $('#serviceCatalogButton');
    if (catalogButton) catalogButton.addEventListener('dblclick', hideWorkspace);
    for (const selector of ['#newBtn', '#myBtn', '#allBtn']) {
      const button = $(selector);
      if (button) button.addEventListener('click', hideWorkspace);
    }
    const main = $('main');
    if (main) {
      const observer = new MutationObserver(() => {
        const section = $('#serviceCatalogSection');
        if (section && !section.hidden) return;
      });
      observer.observe(main, { childList: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
