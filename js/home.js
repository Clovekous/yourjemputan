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

  const CUR_KEY = 'serikad:v1:currency';
  let currency = Plans.DEFAULT_CURRENCY;
  try {
    currency = localStorage.getItem(CUR_KEY) || currency;
  } catch (e) {
    /* storage blocked */
  }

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
    Invitation.mount(back, projectFor('vintage-rose', null), { mode: 'preview', scrollRoot: back, idPrefix: 'heroback', noAnim: true, noGate: true, noFx: true });
  }
  function chipsHTML(selected) {
    return Templates.list
      .map(
        (t) =>
          `<button type="button" class="chip" role="radio" data-tpl="${t.id}" aria-checked="${t.id === selected}"><i style="background:${swatchOf(t)}" aria-hidden="true"></i>${esc(t.name)}</button>`
      )
      .join('');
  }

  /* ---------- Design gallery ---------- */
  function renderGallery() {
    const grid = $('#tgrid');
    grid.innerHTML = Templates.list
      .map(
        (t) =>
          `<button type="button" class="tcard" data-preview-tpl="${t.id}" aria-label="Preview the ${esc(t.name)} design">` +
          `<span class="tcard__art" style="background:${swatchOf(t)}22"><span class="tcard__mini"><div id="mini-${t.id}"></div></span></span>` +
          `<span class="tcard__meta"><span><h3>${esc(t.name)}</h3><p>${esc(t.description)}</p></span><span class="tcard__go" aria-hidden="true"><i data-lucide="arrow-up-right"></i></span></span>` +
          `</button>`
      )
      .join('');
    Templates.list.forEach((t) => {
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
        `<div class="plan__btns"><a class="h-btn h-btn--dark" href="${studioUrl(p.id)}">Choose ${esc(p.name)}</a>` +
        `<button type="button" class="h-btn h-btn--ghost" data-preview-plan="${p.id}">Live preview</button></div>` +
        `</article>`
      );
    }).join('');
    $$('[data-price]').forEach((el) => (el.textContent = Plans.price(el.dataset.price, currency)));
    $$('[data-cur]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cur === currency)));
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
      const cur = e.target.closest('[data-cur]');
      if (cur) {
        currency = cur.dataset.cur;
        try {
          localStorage.setItem(CUR_KEY, currency);
        } catch (err) {
          /* storage blocked */
        }
        renderPlans();
      }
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
    b.textContent = !Auth || !Auth.enabled ? 'Open studio' : Auth.user ? 'My invitations' : 'Sign in';
    b.className = 'h-btn ' + (signedIn ? 'h-btn--ghost nav__studio' : 'h-btn--dark');
    if (create) create.hidden = !signedIn;
  }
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
    if (nav && Auth && Auth.enabled && !Auth.user) {
      if (await ensureSignedIn()) renderAccountBtn();
      return;
    }
    if (await ensureSignedIn()) location.href = target;
  });
  if (Auth && Auth.enabled) {
    Auth.ready().then(renderAccountBtn);
    Auth.onChange(renderAccountBtn);
  }
  renderAccountBtn();

  bind();
  renderHero(true);
  renderHeroBack();
  renderGallery();
  renderPlans();
  icons();
})();
