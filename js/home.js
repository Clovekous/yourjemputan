/* ==========================================================================
   YourJemputan — home page.
   Live invitations (same renderer as the studio) in the hero, design
   gallery and package preview. Choosing a package opens the studio with a
   new invitation on that package.
   ========================================================================== */
(function () {
  'use strict';
  const SK = window.SK;
  const { esc, clone, icons } = SK.util;
  const { Templates, Model, Plans, Invitation, Music } = SK;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const currency = Plans.DEFAULT_CURRENCY;

  /* One sample couple for every preview on this page. */
  const BASE = Model.newProject('luxury-gold', 'ms');
  BASE.music.enabled = false;

  function projectFor(templateId, planId, { music = false } = {}) {
    const p = clone(BASE);
    Templates.applyTemplate(p, templateId);
    p.music.enabled = music;
    if (planId) Plans.applyToProject(p, planId);
    return p;
  }
  const swatchOf = (t) => {
    const dark = ['malay-traditional', 'islamic-classic'].includes(t.id);
    return dark ? t.theme.primary : t.theme.background;
  };
  const studioUrl = (planId, templateId) =>
    `studio.html?new=1&plan=${encodeURIComponent(planId)}${templateId ? '&template=' + encodeURIComponent(templateId) : ''}`;

  function setVh(el) {
    el.style.setProperty('--inv-vh', el.clientHeight + 'px');
  }

  /* ---------- Hero ---------- */
  let heroTpl = 'luxury-gold';
  function renderHero(reset = true) {
    const screen = $('#hero-screen');
    setVh(screen);
    Invitation.mount(screen, projectFor(heroTpl, null), { mode: 'preview', scrollRoot: screen, reset, guest: 'Dayang Nurul & Keluarga', idPrefix: 'hero' });
    if (reset) screen.scrollTop = 0;
    $$('.chip', $('#hero-chips')).forEach((c) => c.setAttribute('aria-checked', String(c.dataset.tpl === heroTpl)));
  }
  function renderHeroBack() {
    const back = $('#hero-back');
    setVh(back);
    const vis = Templates.visible();
    const backTpl = (vis.find((t) => t.id === 'vintage-rose') || vis[1] || vis[0]).id;
    Invitation.mount(back, projectFor(backTpl, null), { mode: 'preview', scrollRoot: back, idPrefix: 'heroback', noAnim: true, noGate: true, noFx: true });
  }
  function chipsHTML(selected) {
    return Templates.visible()
      .map(
        (t) =>
          `<button type="button" class="chip" role="radio" data-tpl="${t.id}" aria-checked="${t.id === selected}"><i style="background:${swatchOf(t)}" aria-hidden="true"></i>${esc(t.name)}</button>`
      )
      .join('');
  }

  /* ---------- Design gallery ---------- */
  function renderGallery() {
    const grid = $('#tgrid');
    grid.innerHTML = Templates.visible()
      .map(
        (t) =>
          `<button type="button" class="tcard" data-preview-tpl="${t.id}" aria-label="Preview the ${esc(t.name)} design">` +
          `<span class="tcard__art" style="background:${swatchOf(t)}22"><span class="tcard__mini"><div id="mini-${t.id}"></div></span></span>` +
          `<span class="tcard__meta"><span><h3>${esc(t.name)}</h3><p>${esc(t.description)}</p></span><span class="tcard__go" aria-hidden="true"><i data-lucide="arrow-up-right"></i></span></span>` +
          `</button>`
      )
      .join('');
    Templates.visible().forEach((t) => {
      const el = document.getElementById('mini-' + t.id);
      el.style.setProperty('--inv-vh', '640px');
      el.innerHTML = Invitation.render(projectFor(t.id, null), { mode: 'preview', coverOnly: true, noAnim: true, idPrefix: 'mini' + t.id });
    });
  }

  /* ---------- Packages ---------- */
  function renderPlans() {
    $('#plans').innerHTML = Plans.PLANS.map((p) => {
      const list = Plans.FEATURES.map((f) => {
        const on = p.features.includes(f.id);
        return `<li class="${on ? '' : 'is-off'}"><i data-lucide="${on ? 'circle-check' : 'circle-x'}" aria-hidden="true"></i><span>${esc(f.label)}<span class="sk-sr">${on ? ' — included' : ' — not included'}</span></span>${
          on && f.soon ? '<span class="plan__soon">Soon</span>' : ''
        }</li>`;
      }).join('');
      return (
        `<article class="plan${p.popular ? ' plan--pop' : ''}" aria-labelledby="plan-${p.id}">` +
        (p.popular ? `<span class="plan__tag">Most popular</span>` : '') +
        `<h3 class="plan__name" id="plan-${p.id}">${esc(p.name)}</h3>` +
        `<p class="plan__price"><strong>${esc(Plans.price(p.id, currency))}</strong><span>per card</span></p>` +
        `<p class="plan__blurb">${esc(p.blurb)}</p>` +
        `<ul class="plan__list">${list}</ul>` +
        (Plans.has(p.id, 'planner') ? `<a class="plan__extra" href="planner.html?demo=1">See the wedding planner</a>` : '') +
        `<div class="plan__btns"><a class="h-btn h-btn--dark" href="${studioUrl(p.id)}">Choose ${esc(p.name)}</a>` +
        `<button type="button" class="h-btn h-btn--ghost" data-preview-plan="${p.id}">Live preview</button></div>` +
        `</article>`
      );
    }).join('');
    $$('[data-price]').forEach((el) => (el.textContent = Plans.price(el.dataset.price, currency)));
    icons();
  }

  /* ---------- Live preview dialog ---------- */
  const pv = { plan: 'gold', tpl: 'luxury-gold', returnTo: null };

  function renderPv(reset = true) {
    Music.stop();
    $('#pv-plans').innerHTML = Plans.PLANS.map(
      (p) => `<button type="button" role="radio" data-pv-plan="${p.id}" aria-pressed="${p.id === pv.plan}" aria-checked="${p.id === pv.plan}">${esc(p.name)} · ${esc(Plans.price(p.id, currency))}</button>`
    ).join('');
    $('#pv-tpls').innerHTML = chipsHTML(pv.tpl);
    $('#pv-feats').innerHTML = Plans.FEATURES.map((f) => {
      const on = Plans.has(pv.plan, f.id);
      return `<li class="${on ? '' : 'is-off'}"><i data-lucide="${on ? 'check' : 'x'}" aria-hidden="true"></i>${esc(f.label)}${on && f.soon ? ' <small>(soon)</small>' : ''}</li>`;
    }).join('');
    const plan = Plans.get(pv.plan);
    const choose = $('#pv-choose');
    choose.textContent = `Choose ${plan.name} · ${Plans.price(plan.id, currency)}`;
    choose.href = studioUrl(plan.id, pv.tpl);
    $('#pv-title').textContent = `${plan.name} preview`;
    const screen = $('#pv-screen');
    setVh(screen);
    Invitation.mount(screen, projectFor(pv.tpl, pv.plan), { mode: 'preview', scrollRoot: screen, reset, guest: 'Awang Hafiz & Keluarga', idPrefix: 'pv' });
    if (reset) screen.scrollTop = 0;
    icons();
  }
  function openPv({ plan, tpl } = {}) {
    if (plan) pv.plan = plan;
    if (tpl) pv.tpl = tpl;
    pv.returnTo = document.activeElement;
    $('#pv').hidden = false;
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => {
      renderPv(true);
      $('#pv-close').focus();
    });
  }
  function closePv() {
    Music.stop();
    $('#pv').hidden = true;
    $('#pv-screen').innerHTML = '';
    document.documentElement.style.overflow = '';
    if (pv.returnTo && pv.returnTo.focus) pv.returnTo.focus();
  }

  /* ---------- Wiring ---------- */
  function bind() {
    $('#hero-chips').innerHTML = chipsHTML(heroTpl);
    $('#hero-chips').addEventListener('click', (e) => {
      const c = e.target.closest('[data-tpl]');
      if (!c || c.dataset.tpl === heroTpl) return;
      Music.stop();
      heroTpl = c.dataset.tpl;
      renderHero(true);
    });
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-preview-tpl]');
      if (t) return openPv({ tpl: t.dataset.previewTpl });
      const p = e.target.closest('[data-preview-plan]');
      if (p) return openPv({ plan: p.dataset.previewPlan });
    });
    $('#pv-close').addEventListener('click', closePv);
    $('#pv').addEventListener('mousedown', (e) => {
      if (e.target.id === 'pv') closePv();
    });
    $('#pv-plans').addEventListener('click', (e) => {
      const b = e.target.closest('[data-pv-plan]');
      if (!b) return;
      pv.plan = b.dataset.pvPlan;
      renderPv(true);
    });
    $('#pv-tpls').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tpl]');
      if (!b) return;
      pv.tpl = b.dataset.tpl;
      renderPv(true);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || $('#pv').hidden) return;
      const lb = $('#pv-screen .inv-lightbox');
      if (lb && !lb.hidden) return;
      closePv();
    });
    const nav = $('.nav');
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    $('#year').textContent = new Date().getFullYear();
  }

  /* ---------- Sign-in (Google) before choosing a package ---------- */
  const Auth = SK.Auth;
  /** Signed out: only "Sign in". Signed in: "My invitations" + "Create invitation". */
  function renderAccountBtn() {
    const b = $('#nav-account');
    const create = $('#nav-create');
    if (!b) return;
    const signedIn = !Auth || !Auth.enabled || !!Auth.user;
    if (signedIn) {
      const u = Auth && Auth.user;
      const initial = esc(((u && (u.displayName || u.email)) || 'Y').trim().charAt(0).toUpperCase());
      const photo = u && u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : initial;
      b.innerHTML = `<span class="acct__avatar" aria-hidden="true">${photo}</span><span>My invitations</span><i data-lucide="chevron-down" aria-hidden="true"></i>`;
      b.className = 'h-btn h-btn--ghost acct__btn';
      icons();
    } else {
      b.textContent = 'Sign in';
      b.className = 'h-btn h-btn--dark';
      closeMenu();
    }
    if (create) create.hidden = !signedIn;
  }

  /* ---------- "My invitations" menu ---------- */
  const STATUS = {
    draft: ['Draft', ''],
    pending: ['Awaiting activation', 'is-pending'],
    active: ['Live', 'is-live'],
    expired: ['Expired', 'is-expired'],
  };
  let menuRows = [];
  const menuOpen = () => !$('#acct-menu').hidden;

  function tileStyle(templateId) {
    const t = Templates.get(templateId);
    const dark = ['malay-traditional', 'islamic-classic'].includes(t.id);
    return `background:${dark ? t.theme.primary : t.theme.background};color:${dark ? t.theme.accent : t.theme.primary};font-family:${Templates.fontStack(t.theme.scriptFont)}`;
  }
  function menuHead() {
    const u = Auth && Auth.user;
    if (!u) return '';
    const user = Auth.username ? '@' + Auth.username : u.email || '';
    return `<div class="acct__head"><strong>${esc(u.displayName || 'My account')}</strong><small>${esc(user)}</small></div>`;
  }
  function rowHTML(r) {
    const st = r.status || 'draft';
    const [label, cls] = STATUS[st] || STATUS.draft;
    const plan = Plans.get(r.plan);
    const name = r.name || 'Untitled invitation';
    return (
      `<li class="acct__row">` +
      `<a class="acct__open" href="studio.html?id=${encodeURIComponent(r.id)}">` +
      `<span class="acct__tile" style="${tileStyle(r.templateId)}" aria-hidden="true">${esc(name.charAt(0).toUpperCase())}</span>` +
      `<span class="acct__info"><strong>${esc(name)}</strong>` +
      `<small><span class="acct__status ${cls}">${esc(label)}</span>${plan ? ' · ' + esc(plan.name) : ''} · ${esc(SK.util.timeAgo(r.updatedAt))}</small></span></a>` +
      (plan && Plans.has(plan.id, 'planner')
        ? `<a class="acct__del" href="planner.html?id=${encodeURIComponent(r.id)}" aria-label="Wedding planner for ${esc(name)}" title="Wedding planner"><i data-lucide="clipboard-list" aria-hidden="true"></i></a>`
        : '') +
      (st === 'draft'
        ? `<button type="button" class="acct__del" data-del="${esc(r.id)}" aria-label="Delete draft ${esc(name)}" title="Delete draft"><i data-lucide="trash-2" aria-hidden="true"></i></button>`
        : '') +
      `</li>`
    );
  }
  function renderMenu(state) {
    const menu = $('#acct-menu');
    let body;
    if (state === 'loading') body = `<div class="acct__empty"><span class="acct__spin" aria-hidden="true"></span>Loading your invitations…</div>`;
    else if (state === 'error') body = `<div class="acct__empty">Couldn’t load your invitations. <button type="button" class="acct__link" data-retry>Try again</button></div>`;
    else if (!menuRows.length) body = `<div class="acct__empty"><strong>No invitations yet</strong>Choose a package to start your first kad jemputan.</div>`;
    else {
      const drafts = menuRows.filter((r) => (r.status || 'draft') === 'draft').length;
      body =
        `<p class="acct__label">Your invitations · ${menuRows.length}</p>` +
        `<ul class="acct__list">${menuRows.map(rowHTML).join('')}</ul>` +
        (drafts ? `<p class="acct__note">Unused drafts can be deleted. Submitted and live invitations are kept safe.</p>` : '');
    }
    menu.innerHTML =
      menuHead() +
      body +
      `<div class="acct__foot"><a class="h-btn h-btn--dark acct__new" href="#packages" data-new><i data-lucide="plus" aria-hidden="true"></i>New invitation</a>` +
      (Auth && Auth.enabled && Auth.user ? `<button type="button" class="acct__link" data-signout>Sign out</button>` : '') +
      `</div>`;
    icons();
  }
  async function loadMenu() {
    renderMenu('loading');
    try {
      menuRows = await SK.Repo.list();
      renderMenu();
    } catch (e) {
      renderMenu('error');
    }
  }
  function openMenu() {
    const menu = $('#acct-menu');
    menu.hidden = false;
    $('#nav-account').setAttribute('aria-expanded', 'true');
    loadMenu();
  }
  function closeMenu() {
    const menu = $('#acct-menu');
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    $('#nav-account').setAttribute('aria-expanded', 'false');
  }
  async function deleteDraft(id, btn) {
    const r = menuRows.find((x) => x.id === id);
    if (!r) return;
    const ok = await SK.UI.confirm({
      title: 'Delete this draft?',
      message: `“${r.name || 'Untitled invitation'}” will be permanently deleted. This can’t be undone.`,
      confirmText: 'Delete draft',
      danger: true,
    });
    if (!ok) return;
    btn.disabled = true;
    try {
      await SK.Repo.remove(id);
      menuRows = menuRows.filter((x) => x.id !== id);
      renderMenu();
      SK.UI.toast('Draft deleted.', { type: 'info' });
    } catch (e) {
      btn.disabled = false;
      SK.UI.toast('Couldn’t delete the draft. Please try again.', { type: 'error' });
    }
  }
  $('#acct-menu').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) return deleteDraft(del.dataset.del, del);
    if (e.target.closest('[data-retry]')) return loadMenu();
    if (e.target.closest('[data-signout]')) {
      closeMenu();
      return Auth.signOut().then(() => SK.UI.toast('Signed out.', { type: 'info' }));
    }
    if (e.target.closest('[data-new]')) closeMenu();
  });
  document.addEventListener('click', (e) => {
    if (menuOpen() && !e.target.closest('#acct') && !e.target.closest('.sk-modal-backdrop')) closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen() && !document.querySelector('.sk-modal-backdrop')) {
      closeMenu();
      $('#nav-account').focus();
    }
  });
  async function ensureSignedIn() {
    if (!Auth || !Auth.enabled) return true;
    await Auth.ready();
    if (Auth.user) return true;
    try {
      await Auth.signIn();
      return !!Auth.user;
    } catch (e) {
      if (SK.UI) SK.UI.toast(Auth.message(e), { type: 'error' });
      return false;
    }
  }
  document.addEventListener('click', async (e) => {
    const nav = e.target.closest('#nav-account');
    const choose = e.target.closest('a[href^="studio.html"]');
    if (!nav && !choose) return;
    e.preventDefault();
    const target = choose ? choose.getAttribute('href') : 'studio.html';
    if (nav) {
      if (Auth && Auth.enabled && !Auth.user) {
        if (await ensureSignedIn()) renderAccountBtn();
        return;
      }
      return menuOpen() ? closeMenu() : openMenu();
    }
    if (await ensureSignedIn()) location.href = target;
  });
  if (Auth && Auth.enabled) {
    Auth.ready().then(renderAccountBtn);
    Auth.onChange(renderAccountBtn);
  }
  renderAccountBtn();

  /** Designs hidden by the admin (site settings) disappear from the gallery and pickers. */
  async function loadSiteSettings() {
    if (!SK.Repo || SK.Repo.mode !== 'cloud') return;
    try {
      if (Auth && Auth.ready) await Auth.ready();
      const settings = await SK.Repo.getSettings();
      if (!settings) return;
      Plans.applySettings(settings);
      const first = Templates.firstVisible().id;
      if (Templates.isHidden(heroTpl)) heroTpl = first;
      if (Templates.isHidden(pv.tpl)) pv.tpl = first;
      $('#hero-chips').innerHTML = chipsHTML(heroTpl);
      renderHero(true);
      renderHeroBack();
      renderGallery();
      icons();
    } catch (e) {
      /* keep showing every design if settings can't load */
    }
  }

  bind();
  renderHero(true);
  renderHeroBack();
  renderGallery();
  renderPlans();
  icons();
  loadSiteSettings();
})();
