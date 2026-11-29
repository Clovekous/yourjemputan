/* ==========================================================================
   YourJemputan — admin dashboard (admin.html).

   Flow: customer submits a design → sends its Design ID to the admin on
   WhatsApp and pays → admin finds the ID here → Activate with an end date.
   Every write here is re-checked by firestore.rules (admins/{uid} only).
   ========================================================================== */
(function () {
  'use strict';
  const SK = window.SK;
  const { esc, icons, copyText } = SK.util;
  const { Auth, Repo, Plans, Templates, UI } = SK;
  const $ = (s, r = document) => r.querySelector(s);
  const main = $('#adm-main');

  const S = { rows: [], users: {}, filter: 'pending', q: '', plan: '', loading: false };
  const DAY = 864e5;
  const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  /* ---------- Gates ---------- */
  function screen(title, text, extra = '') {
    main.innerHTML = `<section class="adm-gate"><h1>${esc(title)}</h1><p>${text}</p>${extra}</section>`;
    icons();
  }
  function renderUser() {
    const u = Auth.user;
    $('#adm-user').innerHTML = u
      ? `<span class="adm-user"><strong>${esc(u.displayName || '')}</strong><small>${esc(u.email || '')}</small></span>` +
        `<a class="sk-btn sk-btn--sm" href="studio.html"><i data-lucide="pen-line" aria-hidden="true"></i>Studio</a>` +
        `<button type="button" class="sk-btn sk-btn--sm sk-btn--ghost" id="adm-out"><i data-lucide="log-out" aria-hidden="true"></i>Sign out</button>`
      : '';
    const out = $('#adm-out');
    if (out) out.addEventListener('click', () => Auth.signOut().then(() => location.reload()));
    icons();
  }

  async function start() {
    if (!Auth.enabled) {
      return screen(
        'Admin needs Firebase',
        'The admin dashboard works once Firebase is configured in <code>js/firebase-config.js</code> and the security rules are deployed. See the README for the steps.'
      );
    }
    await Auth.ready();
    if (!Auth.user) {
      screen(
        'Admin sign-in',
        'Sign in with the Google account that has admin access.',
        `<button type="button" class="sk-btn sk-btn--primary" id="adm-in"><i data-lucide="log-in" aria-hidden="true"></i>Sign in with Google</button><p class="adm-err" id="adm-err" role="alert"></p>`
      );
      $('#adm-in').addEventListener('click', async () => {
        try {
          await Auth.signIn();
          location.reload();
        } catch (e) {
          $('#adm-err').textContent = Auth.message(e);
        }
      });
      return;
    }
    renderUser();
    if (!Auth.isAdmin) {
      return screen(
        'This account isn’t an admin',
        `To grant admin access, open Firebase console → Firestore → create collection <code>admins</code> → add a document whose ID is this user’s UID below (any field, e.g. <code>email</code>). Then reload.`,
        `<div class="adm-uid"><code>${esc(Auth.user.uid)}</code><button type="button" class="sk-btn sk-btn--sm" id="adm-copy"><i data-lucide="copy" aria-hidden="true"></i>Copy UID</button></div>`
      );
    }
    renderShell();
    await load();
  }
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#adm-copy')) {
      const ok = await copyText(Auth.user.uid);
      UI.toast(ok ? 'UID copied.' : 'Copy failed — select it manually.', { type: ok ? 'success' : 'error' });
    }
  });

  /* ---------- Data ---------- */
  function renderWa() {
    const el = $('#adm-wa');
    if (!el) return;
    const n = Plans.PAYMENT.adminWhatsApp;
    el.innerHTML = n
      ? `<i data-lucide="message-circle" aria-hidden="true"></i>Payment WhatsApp: <strong>+${esc(n)}</strong>`
      : `<i data-lucide="triangle-alert" aria-hidden="true"></i>No payment WhatsApp number set — customers can’t message you yet. <button type="button" class="adm-link" id="adm-wa-set">Set it now</button>`;
    icons();
    const set = $('#adm-wa-set');
    if (set) set.addEventListener('click', openSettings);
  }
  /** Show or hide designs from customers (homepage gallery and studio pickers). */
  async function openDesigns() {
    const Templates = SK.Templates;
    const used = {};
    S.rows.forEach((r) => (used[r.templateId] = (used[r.templateId] || 0) + 1));
    const rows = Templates.list
      .map((t) => {
        const shown = !Templates.isHidden(t.id);
        const n = used[t.id] || 0;
        return (
          `<div class="adm-design">` +
          `<button type="button" class="adm-design__thumb" data-preview-design="${esc(t.id)}" aria-label="Preview ${esc(t.name)}" title="Preview ${esc(t.name)}">` +
          `<span class="adm-design__mini" data-mini="${esc(t.id)}"></span><span class="adm-design__zoom"><i data-lucide="maximize-2" aria-hidden="true"></i>Preview</span></button>` +
          `<label class="adm-design__foot">` +
          `<span class="adm-design__text"><strong>${esc(t.name)}</strong><small>${n ? `${n} invitation${n === 1 ? ' uses' : 's use'} this` : 'Not used yet'} · ${t.tier === 'premium' ? 'Premium' : 'Free'}</small></span>` +
          `<span class="sk-switch"><input type="checkbox" data-design="${esc(t.id)}"${shown ? ' checked' : ''} aria-label="Show ${esc(t.name)} to customers"><span></span></span>` +
          `</label></div>`
        );
      })
      .join('');
    let hiddenIds = null;
    const v = await UI.modal({
      title: 'Designs',
      size: 'sk-modal--lg',
      body:
        `<p class="fld__hint" style="margin:0 0 12px">Switch a design off to hide it from the homepage and the studio. Invitations already using it keep working and keep their design.</p>` +
        `<div class="adm-designs">${rows}</div><p class="adm-err" id="des-err" role="alert"></p>`,
      onOpen: (wrap) => {
        wrap.querySelectorAll('[data-mini]').forEach((el) => {
          const p = SK.Model.newProject(el.dataset.mini, 'ms');
          p.music.enabled = false;
          el.style.setProperty('--inv-vh', '640px');
          el.innerHTML = SK.Invitation.render(p, { mode: 'preview', coverOnly: true, noAnim: true, idPrefix: 'adm' + el.dataset.mini });
        });
        icons();
        wrap.addEventListener('click', (e) => {
          const b = e.target.closest('[data-preview-design]');
          if (b) previewDesign(b.dataset.previewDesign, wrap);
        });
      },
      actions: [
        { label: 'Cancel', value: null },
        {
          label: 'Save designs',
          value: 'ok',
          variant: 'sk-btn--gold',
          onClick: (wrap) => {
            const off = [...wrap.querySelectorAll('[data-design]')].filter((x) => !x.checked).map((x) => x.dataset.design);
            if (off.length >= Templates.list.length) {
              $('#des-err', wrap).textContent = 'Keep at least one design visible to customers.';
              return false;
            }
            hiddenIds = off;
            return true;
          },
        },
      ],
    });
    if (v !== 'ok' || !hiddenIds) return;
    try {
      await Repo.adminSaveSettings({ hiddenTemplates: hiddenIds });
      Plans.applySettings({ hiddenTemplates: hiddenIds });
      UI.toast(hiddenIds.length ? `${hiddenIds.length} design${hiddenIds.length === 1 ? '' : 's'} hidden from customers.` : 'All designs are visible to customers.');
    } catch (e) {
      UI.toast('Could not save designs. ' + Auth.message(e), { type: 'error', duration: 8000 });
    }
  }

  /** Full, scrollable phone-size preview of a design with sample wording. */
  function previewDesign(id, host = document.body) {
    const t = SK.Templates.get(id);
    const ov = document.createElement('div');
    ov.className = 'adm-pv';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', t.name + ' preview');
    ov.innerHTML =
      `<div class="adm-pv__panel"><div class="adm-pv__head"><div><strong>${esc(t.name)}</strong><small>${esc(t.description)}</small></div>` +
      `<button type="button" class="sk-icon-btn" data-pv-close aria-label="Close preview"><i data-lucide="x" aria-hidden="true"></i></button></div>` +
      `<div class="adm-pv__phone"><div class="adm-pv__screen" id="adm-pv-screen"></div></div>` +
      `<p class="adm-pv__hint">Sample wording · scroll to see every section</p></div>`;
    host.appendChild(ov);
    const screen = ov.querySelector('#adm-pv-screen');
    screen.style.setProperty('--inv-vh', screen.clientHeight + 'px');
    const p = SK.Model.newProject(id, 'ms');
    p.music.enabled = false;
    SK.Invitation.mount(screen, p, { mode: 'preview', scrollRoot: screen, reset: true, guest: 'Dayang Nurul & Keluarga', idPrefix: 'admpv' });
    icons();
    const close = () => {
      window.removeEventListener('keydown', onKey, true);
      if (SK.Music) SK.Music.stop(true);
      ov.remove();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        // Close only the preview, not the Designs window underneath
        e.stopImmediatePropagation();
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKey, true);
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-pv-close]')) close();
    });
    ov.querySelector('[data-pv-close]').focus();
  }

  async function openSettings() {
    const cur = Plans.PAYMENT;
    const body =
      `<div class="fld"><label for="set-wa">Payment WhatsApp number</label><input class="sk-input" id="set-wa" type="tel" inputmode="tel" placeholder="+673 712 3456" value="${cur.adminWhatsApp ? '+' + esc(cur.adminWhatsApp) : ''}">` +
      `<p class="fld__hint">Customers tap “Send to admin on WhatsApp” and their design ID goes to this number. Include the country code (Brunei +673, Malaysia +60).</p></div>` +
      `<div class="fld" style="margin-top:12px"><label for="set-name">Business name in the message</label><input class="sk-input" id="set-name" maxlength="60" value="${esc(cur.businessName || 'YourJemputan')}"></div>` +
      `<p class="adm-err" id="set-err" role="alert"></p>`;
    let data = null;
    const v = await UI.modal({
      title: 'Site settings',
      body,
      actions: [
        { label: 'Cancel', value: null },
        {
          label: 'Save settings',
          value: 'ok',
          variant: 'sk-btn--gold',
          onClick: (wrap) => {
            const digits = $('#set-wa', wrap).value.replace(/[^\d]/g, '');
            if (digits.length < 7 || digits.length > 15) {
              $('#set-err', wrap).textContent = 'Enter a full number with country code, e.g. +673 712 3456.';
              return false;
            }
            data = { adminWhatsApp: digits, businessName: $('#set-name', wrap).value.trim() || 'YourJemputan' };
            return true;
          },
        },
      ],
    });
    if (v !== 'ok' || !data) return;
    try {
      await Repo.adminSaveSettings(data);
      Plans.applySettings(data);
      renderWa();
      UI.toast('Settings saved. Customers now message +' + data.adminWhatsApp + '.');
    } catch (e) {
      UI.toast('Could not save settings. ' + Auth.message(e) + ' (Did you publish the updated Firestore rules?)', { type: 'error', duration: 8000 });
    }
  }

  async function load() {
    S.loading = true;
    Plans.applySettings(await Repo.getSettings());
    renderWa();
    $('#adm-rows').innerHTML = `<div class="adm-empty"><div class="sk-boot__ring"></div></div>`;
    try {
      const [rows, users] = await Promise.all([Repo.adminList(), Auth.db.collection('users').get()]);
      S.users = {};
      users.forEach((d) => (S.users[d.id] = d.data()));
      S.rows = rows;
    } catch (e) {
      $('#adm-rows').innerHTML = `<div class="adm-empty"><p>Could not load invitations. ${esc(Auth.message(e))}</p></div>`;
      S.loading = false;
      return;
    }
    S.loading = false;
    renderStats();
    renderRows();
  }
  const usernameOf = (r) => (S.users[r.ownerId] && S.users[r.ownerId].username) || r.ownerUsername || '';

  /* ---------- Layout ---------- */
  const TABS = [
    ['pending', 'Awaiting activation'],
    ['active', 'Live'],
    ['ending', 'Ending in 14 days'],
    ['expired', 'Expired'],
    ['draft', 'Drafts'],
    ['all', 'All'],
  ];
  function renderShell() {
    main.innerHTML =
      `<div class="adm-head"><div><h1>Invitations</h1><p>Find a design by its ID from the customer’s WhatsApp message, confirm payment, then activate it with an end date.</p></div>` +
      `<div class="adm-head__btns"><button type="button" class="sk-btn" id="adm-designs"><i data-lucide="layout-template" aria-hidden="true"></i>Designs</button>` +
      `<button type="button" class="sk-btn" id="adm-settings"><i data-lucide="settings" aria-hidden="true"></i>Settings</button>` +
      `<button type="button" class="sk-btn" id="adm-reload"><i data-lucide="refresh-cw" aria-hidden="true"></i>Refresh</button></div></div>` +
      `<p class="adm-wa" id="adm-wa"></p>` +
      `<div class="adm-stats" id="adm-stats"></div>` +
      `<div class="adm-bar">` +
      `<label class="adm-search"><i data-lucide="search" aria-hidden="true"></i><input type="search" class="sk-input" id="adm-q" placeholder="Design ID (YJ-…), @username, email or couple" aria-label="Search invitations"></label>` +
      `<select class="sk-select" id="adm-plan" aria-label="Filter by package"><option value="">All packages</option>${Plans.PLANS.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}<option value="none">No package</option></select>` +
      `</div>` +
      `<div class="sk-seg adm-tabs" role="tablist" id="adm-tabs">${TABS.map(([k, l]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.filter === k}">${esc(l)}<span class="adm-count" data-count="${k}"></span></button>`).join('')}</div>` +
      `<div class="adm-table" id="adm-rows" role="table" aria-label="Invitations"></div>`;
    icons();
    $('#adm-reload').addEventListener('click', load);
    $('#adm-settings').addEventListener('click', openSettings);
    $('#adm-designs').addEventListener('click', openDesigns);
    $('#adm-q').addEventListener('input', (e) => {
      S.q = e.target.value.trim().toLowerCase();
      if (S.q && S.filter !== 'all' && /^yj-|^@/.test(S.q)) S.filter = 'all';
      syncTabs();
      renderRows();
    });
    $('#adm-plan').addEventListener('change', (e) => {
      S.plan = e.target.value;
      renderRows();
    });
    $('#adm-tabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (!b) return;
      S.filter = b.dataset.tab;
      syncTabs();
      renderRows();
    });
    $('#adm-rows').addEventListener('click', onRowAction);
  }
  function syncTabs() {
    document.querySelectorAll('#adm-tabs [data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === S.filter)));
  }
  const endingSoon = (r) => r.status === 'active' && r.activation && r.activation.expiresAt && r.activation.expiresAt - Date.now() < 14 * DAY;
  function inTab(r, tab) {
    if (tab === 'all') return true;
    if (tab === 'ending') return endingSoon(r);
    return r.status === tab;
  }
  function renderStats() {
    const count = (fn) => S.rows.filter(fn).length;
    const revenue = {};
    S.rows
      .filter((r) => (r.status === 'active' || r.status === 'expired') && Plans.get(r.plan))
      .forEach((r) => {
        const p = Plans.get(r.plan);
        revenue.BND = (revenue.BND || 0) + p.price.BND;
      });
    const stats = [
      ['Awaiting activation', count((r) => r.status === 'pending'), 'clock'],
      ['Live now', count((r) => r.status === 'active'), 'radio'],
      ['Ending in 14 days', count(endingSoon), 'hourglass'],
      ['Customers', Object.keys(S.users).length, 'users'],
      ['Activated value', revenue.BND ? 'B$' + revenue.BND : 'B$0', 'wallet'],
    ];
    $('#adm-stats').innerHTML = stats
      .map(([l, v, ic]) => `<div class="adm-stat"><i data-lucide="${ic}" aria-hidden="true"></i><span>${esc(l)}</span><strong>${esc(String(v))}</strong></div>`)
      .join('');
    TABS.forEach(([k]) => {
      const el = document.querySelector(`[data-count="${k}"]`);
      if (el) el.textContent = S.rows.filter((r) => inTab(r, k)).length;
    });
    icons();
  }
  function statusChip(r) {
    const map = { draft: ['Draft', ''], pending: ['Awaiting activation', 'sk-badge--gold'], active: ['Live', 'sk-badge--success'], expired: ['Expired', 'sk-badge--danger'] };
    const [l, c] = map[r.status] || map.draft;
    return `<span class="sk-badge sk-badge--dot ${c}">${l}</span>`;
  }
  function renderRows() {
    const q = S.q.replace(/^@/, '');
    const rows = S.rows
      .filter((r) => inTab(r, S.filter))
      .filter((r) => !S.plan || (S.plan === 'none' ? !r.plan : r.plan === S.plan))
      .filter((r) => !q || [r.code, usernameOf(r), r.ownerEmail, r.ownerName, r.couple, r.name].some((v) => String(v || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.publishedAt || b.updatedAt) - (a.publishedAt || a.updatedAt));
    if (!rows.length) {
      $('#adm-rows').innerHTML = `<div class="adm-empty"><p>${S.q ? 'No invitation matches “' + esc(S.q) + '”.' : 'Nothing here yet.'}</p></div>`;
      return;
    }
    $('#adm-rows').innerHTML =
      `<div class="adm-row adm-row--head" role="row"><span role="columnheader">Design ID</span><span role="columnheader">Couple</span><span role="columnheader">Customer</span><span role="columnheader">Package</span><span role="columnheader">Status</span><span role="columnheader"><span class="sk-sr">Actions</span></span></div>` +
      rows
        .map((r) => {
          const plan = Plans.get(r.plan);
          const user = usernameOf(r);
          const tpl = Templates.get(r.templateId);
          const exp = r.activation && r.activation.expiresAt;
          const actions = [];
          if (r.status === 'pending') actions.push(`<button type="button" class="sk-btn sk-btn--sm sk-btn--gold" data-act="activate" data-id="${r.id}"><i data-lucide="badge-check" aria-hidden="true"></i>Activate</button>`);
          if (r.status === 'active')
            actions.push(
              `<button type="button" class="sk-btn sk-btn--sm" data-act="expiry" data-id="${r.id}"><i data-lucide="calendar-clock" aria-hidden="true"></i>End date</button>`,
              `<button type="button" class="sk-btn sk-btn--sm sk-btn--ghost" data-act="deactivate" data-id="${r.id}">Deactivate</button>`
            );
          if (r.status === 'expired') actions.push(`<button type="button" class="sk-btn sk-btn--sm sk-btn--gold" data-act="activate" data-id="${r.id}"><i data-lucide="calendar-plus" aria-hidden="true"></i>Extend</button>`);
          if (r.status !== 'draft') actions.push(`<a class="sk-icon-btn sk-icon-btn--sm" href="invitation.html?id=${encodeURIComponent(r.id)}" target="_blank" rel="noopener" aria-label="Preview ${esc(r.couple || r.name)}" title="Preview"><i data-lucide="external-link" aria-hidden="true"></i></a>`);
          else actions.push(`<span class="adm-muted">Not submitted</span>`);
          actions.push(
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm adm-del" data-act="remove" data-id="${r.id}" aria-label="Delete ${esc(r.code || r.couple || r.name || 'invitation')}" title="Delete invitation"><i data-lucide="trash-2" aria-hidden="true"></i></button>`
          );
          return (
            `<div class="adm-row" role="row">` +
            `<span role="cell" data-l="Design ID"><button type="button" class="adm-code" data-act="copy" data-code="${esc(r.code)}" title="Copy ID">${esc(r.code || '—')}</button></span>` +
            `<span role="cell" data-l="Couple"><strong>${esc(r.couple || r.name || 'Untitled')}</strong><small>${esc(tpl.name)} · wedding ${esc(r.weddingDate ? r.weddingDate.split('-').reverse().join('/') : '—')}</small></span>` +
            `<span role="cell" data-l="Customer"><strong>${user ? '@' + esc(user) : '<em>no username</em>'}</strong><small>${esc(r.ownerEmail || '')}</small></span>` +
            `<span role="cell" data-l="Package">${plan ? `<strong>${esc(plan.name)}</strong><small>${esc(Plans.price(plan.id))}</small>` : '<span class="adm-muted">None chosen</span>'}</span>` +
            `<span role="cell" data-l="Status">${statusChip(r)}<small>${
              r.status === 'active' ? 'until ' + esc(fmtDate(exp)) : r.status === 'expired' ? 'ended ' + esc(fmtDate(exp)) : r.publishedAt ? 'submitted ' + esc(fmtDate(r.publishedAt)) : 'edited ' + esc(fmtDate(r.updatedAt))
            }</small></span>` +
            `<span role="cell" class="adm-actions">${actions.join('')}</span>` +
            `</div>`
          );
        })
        .join('');
    icons();
  }

  /* ---------- Actions ---------- */
  function defaultEnd(r) {
    const base = r.weddingDate ? new Date(r.weddingDate + 'T00:00:00') : new Date();
    const d = new Date(Math.max(base.getTime(), Date.now()) + 30 * DAY);
    return d;
  }
  async function askEndDate(r, { activating }) {
    const current = r.activation && r.activation.expiresAt && r.activation.expiresAt > Date.now() ? new Date(r.activation.expiresAt) : defaultEnd(r);
    const plan = Plans.get(r.plan);
    const user = usernameOf(r);
    const today = isoDay(new Date());
    const quick = [
      ['1 month after wedding', r.weddingDate ? new Date(new Date(r.weddingDate + 'T00:00:00').getTime() + 30 * DAY) : null],
      ['3 months', new Date(Date.now() + 91 * DAY)],
      ['6 months', new Date(Date.now() + 182 * DAY)],
      ['1 year', new Date(Date.now() + 365 * DAY)],
    ].filter(([, d]) => d && d > new Date());
    let chosen = isoDay(current);
    const body =
      `<dl class="adm-sum"><div><dt>Design ID</dt><dd><code>${esc(r.code)}</code></dd></div><div><dt>Customer</dt><dd>${user ? '@' + esc(user) : esc(r.ownerEmail)}</dd></div>` +
      `<div><dt>Couple</dt><dd>${esc(r.couple || r.name)}</dd></div><div><dt>Package</dt><dd>${plan ? esc(plan.name + ' · ' + Plans.price(plan.id, 'BND')) : 'None chosen'}</dd></div></dl>` +
      `<div class="fld"><label for="adm-end">Live until (end date)</label><input type="date" class="sk-input" id="adm-end" min="${today}" value="${chosen}"></div>` +
      `<div class="fld-actions">${quick.map(([l, d]) => `<button type="button" class="sk-btn sk-btn--sm" data-quick="${isoDay(d)}">${esc(l)}</button>`).join('')}</div>` +
      (activating ? `<label class="adm-check"><input type="checkbox" id="adm-paid"> Payment received on WhatsApp for <strong>${esc(r.code)}</strong></label>` : '') +
      `<p class="adm-err" id="adm-merr" role="alert"></p>`;
    const v = await UI.modal({
      title: activating ? (r.status === 'expired' ? 'Extend invitation' : 'Activate invitation') : 'Change end date',
      body,
      actions: [
        { label: 'Cancel', value: null },
        {
          label: activating ? 'Activate' : 'Save end date',
          value: 'ok',
          variant: 'sk-btn--gold',
          onClick: (wrap) => {
            const val = $('#adm-end', wrap).value;
            const err = $('#adm-merr', wrap);
            if (!val || val < today) {
              err.textContent = 'Choose an end date from today onwards.';
              return false;
            }
            if (activating && !$('#adm-paid', wrap).checked) {
              err.textContent = 'Tick “Payment received” to confirm before activating.';
              return false;
            }
            chosen = val;
            return true;
          },
        },
      ],
      onOpen: (wrap) =>
        wrap.addEventListener('click', (e) => {
          const q = e.target.closest('[data-quick]');
          if (q) $('#adm-end', wrap).value = q.dataset.quick;
        }),
    });
    if (v !== 'ok') return null;
    return new Date(chosen + 'T23:59:59');
  }

  /** Deleting is permanent, so the admin types the design ID to confirm. */
  async function confirmRemove(r) {
    const code = r.code || 'DELETE';
    const live = r.status === 'active';
    const v = await UI.modal({
      title: 'Delete invitation?',
      body:
        `<dl class="adm-sum"><div><dt>Design ID</dt><dd><code>${esc(r.code || '—')}</code></dd></div><div><dt>Couple</dt><dd>${esc(r.couple || r.name || 'Untitled')}</dd></div>` +
        `<div><dt>Customer</dt><dd>${usernameOf(r) ? '@' + esc(usernameOf(r)) : esc(r.ownerEmail || '—')}</dd></div><div><dt>Status</dt><dd>${statusChip(r)}</dd></div></dl>` +
        `<p class="adm-warn">${live ? '<strong>This invitation is live.</strong> Its link will stop working for every guest. ' : ''}The design, its public link, guest RSVPs and wishes are removed for good. The customer will no longer see it in their studio. This can’t be undone.</p>` +
        `<div class="fld"><label for="adm-del-code">Type <strong>${esc(code)}</strong> to confirm</label><input class="sk-input" id="adm-del-code" autocomplete="off" spellcheck="false"></div>` +
        `<p class="adm-err" id="adm-merr" role="alert"></p>`,
      actions: [
        { label: 'Cancel', value: null },
        {
          label: 'Delete permanently',
          value: 'ok',
          variant: 'sk-btn--danger',
          onClick: (wrap) => {
            if ($('#adm-del-code', wrap).value.trim().toUpperCase() === code.toUpperCase()) return true;
            $('#adm-merr', wrap).textContent = `Type ${code} exactly to delete.`;
            return false;
          },
        },
      ],
      onOpen: (wrap) => setTimeout(() => $('#adm-del-code', wrap).focus(), 50),
    });
    return v === 'ok';
  }

  async function onRowAction(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'copy') {
      const ok = await copyText(b.dataset.code);
      UI.toast(ok ? `Copied ${b.dataset.code}.` : 'Copy failed.', { type: ok ? 'success' : 'error' });
      return;
    }
    const r = S.rows.find((x) => x.id === b.dataset.id);
    if (!r) return;
    try {
      if (b.dataset.act === 'activate') {
        const end = await askEndDate(r, { activating: true });
        if (!end) return;
        b.classList.add('is-loading');
        await Repo.adminActivate(r.id, end);
        UI.toast(`${r.code} is live until ${fmtDate(end.getTime())}.`);
      } else if (b.dataset.act === 'expiry') {
        const end = await askEndDate(r, { activating: false });
        if (!end) return;
        b.classList.add('is-loading');
        await Repo.adminSetExpiry(r.id, end);
        UI.toast(`End date for ${r.code} set to ${fmtDate(end.getTime())}.`);
      } else if (b.dataset.act === 'deactivate') {
        const ok = await UI.confirm({
          title: 'Deactivate invitation?',
          message: `Guests will no longer be able to open ${r.code}. The customer keeps their design and you can activate it again later.`,
          confirmText: 'Deactivate',
          danger: true,
        });
        if (!ok) return;
        await Repo.adminDeactivate(r.id);
        UI.toast(`${r.code} deactivated.`, { type: 'info' });
      } else if (b.dataset.act === 'remove') {
        if (!(await confirmRemove(r))) return;
        b.classList.add('is-loading');
        await Repo.adminRemove(r.id);
        S.rows = S.rows.filter((x) => x.id !== r.id);
        UI.toast(`${r.code || 'Invitation'} deleted.`, { type: 'info' });
      }
    } catch (err) {
      UI.toast('Action failed. ' + Auth.message(err), { type: 'error', duration: 6000 });
      return;
    }
    await load();
  }

  start().catch((e) => screen('Something went wrong', esc(Auth.message(e))));
})();
