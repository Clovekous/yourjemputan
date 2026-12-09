/* ==========================================================================
   YourJemputan — Invitation Studio controller.

   State flow: every edit goes through commit() / mutate(), which records
   undo history, re-renders the live preview on the next frame and queues an
   autosave. Panels are generated from small schema objects, so adding a
   field is one line in contentSchema() / styleSchema().
   ========================================================================== */
(function () {
  'use strict';
  const SK = window.SK;
  const { esc, uid, clone, getPath, setPath, debounce, icons, timeAgo } = SK.util;
  const { Model, Templates, Storage, Assets, UI, Validate, Invitation, Music, Repo } = SK;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const SETUP = {
    details: { label: 'Wedding details', icon: 'pen-line', sub: 'Language, title, date & time' },
    theme: { label: 'Theme', icon: 'palette', sub: 'Template, colours & fonts' },
    music: { label: 'Background music', icon: 'music', sub: 'Plays after guests open the invitation' },
  };
  const IMG_MAX_BYTES = 15 * 1024 * 1024;
  const AUDIO_MAX_BYTES = 10 * 1024 * 1024;
  const HISTORY_LIMIT = 100;

  const S = {
    project: null,
    selected: 'details',
    tab: 'content',
    device: 'mobile',
    mview: window.matchMedia('(max-width: 960px)').matches ? 'sections' : 'edit',
    past: [],
    future: [],
    lastKey: null,
    lastTime: 0,
    saveState: 'saved',
    lastSaved: Date.now(),
    openItems: new Set(),
    listDefs: {},
    fspDevice: 'mobile',
    musicQuery: '',
    musicCat: '',
    durations: {},
    scale: 1,
  };
  const el = {};

  /* ======================================================================
     History, commits and saving
     ====================================================================== */
  const snapshot = () => JSON.stringify(S.project);

  function pushHistory(json = snapshot()) {
    S.past.push(json);
    if (S.past.length > HISTORY_LIMIT) S.past.shift();
    S.future = [];
  }

  /** Set one value. Rapid edits to the same field merge into one undo step. */
  function commit(path, value, { coalesce = true, panel = false, left = false } = {}) {
    const now = Date.now();
    if (!(coalesce && S.lastKey === path && now - S.lastTime < 1500)) pushHistory();
    S.lastKey = path;
    S.lastTime = now;
    setPath(S.project, path, value);
    changed({ panel, left });
  }

  /** Apply a structural change as a single undo step. Return false from fn to cancel. */
  function mutate(fn, { panel = true, left = true } = {}) {
    const before = snapshot();
    if (fn(S.project) === false) return false;
    pushHistory(before);
    S.lastKey = null;
    changed({ panel, left });
    return true;
  }

  function changed({ panel = false, left = false } = {}) {
    S.project.updatedAt = Date.now();
    setSave('dirty');
    autosave();
    schedulePreview();
    renderToolbar();
    if (left) renderLeft();
    if (panel) renderRight({ keepScroll: true });
  }

  function restore(json) {
    const keep = { id: S.project.id, published: S.project.published, publishedAt: S.project.publishedAt, status: S.project.status };
    S.project = Object.assign(Model.migrate(JSON.parse(json)), keep);
  }
  function undo() {
    if (!S.past.length) return;
    S.future.push(snapshot());
    restore(S.past.pop());
    S.lastKey = null;
    afterTimeTravel();
  }
  function redo() {
    if (!S.future.length) return;
    S.past.push(snapshot());
    restore(S.future.pop());
    S.lastKey = null;
    afterTimeTravel();
  }
  function afterTimeTravel() {
    if (!Model.SECTIONS[S.selected] && !SETUP[S.selected]) S.selected = 'details';
    S.project.updatedAt = Date.now();
    setSave('dirty');
    autosave();
    renderAll();
  }

  async function saveNow({ manual = false } = {}) {
    if (!S.project) return false;
    autosave.cancel();
    setSave('saving');
    const stamp = S.project.updatedAt;
    let res;
    try {
      res = await Repo.save(S.project);
    } catch (e) {
      res = { ok: false, error: e };
    }
    const cloud = Repo.mode === 'cloud';
    if (res && res.ok) {
      S.lastSaved = Date.now();
      setSave(S.project.updatedAt > stamp ? 'dirty' : 'saved');
      if (manual)
        UI.toast(
          cloud ? 'Draft saved to your account.' : Storage.persistent ? 'Draft saved on this device (demo mode).' : 'Saved for this session only — this browser blocks storage.',
          { type: cloud || Storage.persistent ? 'success' : 'warning' }
        );
    } else {
      setSave('error');
      UI.toast(
        res && res.quota
          ? 'Browser storage is full. Remove some photos or older invitations, then save again.'
          : cloud
          ? 'Could not save to your account. ' + SK.Auth.message(res && res.error)
          : 'Your draft could not be saved. Please try again.',
        { type: 'error', duration: 6500 }
      );
    }
    return !!(res && res.ok);
  }
  const autosave = debounce(() => saveNow(), 700);

  function setSave(state) {
    S.saveState = state;
    renderSaveStatus();
  }
  function renderSaveStatus() {
    if (!el.status) return;
    const map = {
      saved: ['check', 'Saved ' + timeAgo(S.lastSaved)],
      saving: ['loader', 'Saving…'],
      dirty: ['circle-dot', 'Unsaved changes'],
      error: ['circle-alert', 'Not saved'],
    };
    const [ic, text] = map[S.saveState] || map.saved;
    el.status.dataset.state = S.saveState;
    el.status.innerHTML = `<i data-lucide="${ic}" aria-hidden="true"></i><span class="tb__status-text">${esc(text)}</span>`;
    el.status.title = S.saveState === 'saved' ? 'Saved on this device ' + timeAgo(S.lastSaved) : text;
    icons();
  }

  /* ======================================================================
     Package locks
     ====================================================================== */
  const allowed = (feature) => SK.Plans.has(S.project.plan, feature);
  const secAllowed = (id) => SK.Plans.sectionAllowed(S.project.plan, id);
  /** Upgrade prompt shown in place of a feature the package doesn't include. */
  function lockHTML(feature) {
    const pl = SK.Plans.minPlanFor(feature);
    if (!pl) return '';
    return (
      `<div class="fld-note fld-note--lock"><i data-lucide="lock" aria-hidden="true"></i><div>` +
      `<strong>${esc(SK.Plans.featureLabel(feature))}</strong> is included in the ${esc(pl.name)} package${pl.id === 'gold' ? '' : ' and above'}.` +
      `<button type="button" class="sk-btn sk-btn--sm sk-btn--primary" data-action="upgrade" data-arg="${pl.id}"><i data-lucide="sparkles" aria-hidden="true"></i>Upgrade to ${esc(pl.name)} · ${esc(SK.Plans.price(pl.id))}</button>` +
      `</div></div>`
    );
  }
  function upgradeTo(planId) {
    const pl = SK.Plans.get(planId);
    if (!pl) return;
    mutate((p) => {
      p.plan = planId;
    });
    UI.toast(`Package changed to ${pl.name}. You pay when you publish.`, { type: 'success' });
  }

  /** Wedding planner (Gold): save the draft, then open its planner; otherwise offer Gold. */
  async function openPlanner(e) {
    e.preventDefault();
    if (!allowed('planner')) {
      const pl = SK.Plans.minPlanFor('planner');
      if (!pl) return;
      const ok = await UI.confirm({
        title: `Upgrade to ${pl.name}?`,
        message: `The wedding planner (budget, checklist, vendors, berian baskets, guests and seating) is included in the ${pl.name} package (${SK.Plans.price(pl.id)}). You only pay when you publish.`,
        confirmText: `Upgrade to ${pl.name}`,
      });
      if (ok) upgradeTo(pl.id);
      return;
    }
    await saveNow();
    location.href = 'planner.html?id=' + encodeURIComponent(S.project.id);
  }

  /* ======================================================================
     Rendering
     ====================================================================== */
  function renderAll() {
    renderToolbar();
    renderLeft();
    renderRight();
    renderPreview();
  }

  function renderToolbar() {
    const p = S.project;
    if (document.activeElement !== el.name) el.name.value = p.name || '';
    el.undo.disabled = !S.past.length;
    el.redo.disabled = !S.future.length;
    const st = Repo.effectiveStatus(p.status, p.activation);
    const edits = p.published && p.updatedAt > (p.publishedAt || 0) + 1500;
    const until = p.activation && p.activation.expiresAt ? new Date(p.activation.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const label = {
      draft: 'Draft',
      pending: 'Awaiting activation',
      active: Repo.mode === 'cloud' ? (until ? 'Live until ' + until : 'Live') : 'Published',
      expired: 'Expired',
    }[st] || 'Draft';
    el.pubBadge.className = 'sk-badge sk-badge--dot ' + ({ active: 'sk-badge--success', pending: 'sk-badge--gold', expired: 'sk-badge--danger' }[st] || '');
    const plan = SK.Plans && SK.Plans.get(p.plan);
    el.pubBadge.textContent = label + (edits ? ' · unpublished edits' : '') + (plan ? ' · ' + plan.name : '');
    el.publishLabel.textContent = p.published ? 'Update' : 'Publish';
    $$('[data-device]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.device === S.device)));
  }

  /* ---------- Left panel ---------- */
  function renderLeft() {
    const p = S.project;
    const tpl = Templates.get(p.templateId);
    const th = p.theme;
    const item = (id, m, extra = '') =>
      `<button type="button" class="pl__item" data-select="${id}" aria-current="${S.selected === id}"><i data-lucide="${m.icon}" aria-hidden="true"></i><span>${esc(m.label)}</span>${extra}</button>`;
    const initial = esc((p.content.couple.brideNick || 'S').charAt(0));
    el.left.innerHTML =
      `<div class="pl__scroll">` +
      `<div class="pl__group"><div class="pl__title-row"><p class="pl__title">Start here</p></div>` +
      Object.entries(SETUP).map(([id, m]) => item(id, m)).join('') +
      `</div>` +
      `<div class="pl__group"><div class="pl__title-row"><p class="pl__title" id="sec-title">Sections</p><span class="pl__hint">Drag to reorder</span></div>` +
      `<div class="pl__sec"><span class="pl__lock" title="The cover always opens the invitation"><i data-lucide="lock" aria-hidden="true"></i></span>${item('cover', Model.SECTIONS.cover)}</div>` +
      `<ol class="pl__list" id="sec-list" aria-labelledby="sec-title">` +
      p.order
        .map((id) => {
          const m = Model.SECTIONS[id];
          const locked = !secAllowed(id);
          const vis = p.sections[id].visible && !locked;
          const need = locked ? SK.Plans.minPlanFor(SK.Plans.sectionFeature(id)) : null;
          return (
            `<li class="pl__sec${vis ? '' : ' is-hidden'}${locked ? ' is-locked' : ''}" data-id="${id}">` +
            `<button type="button" class="pl__handle" data-handle aria-label="Reorder ${esc(m.label)} — press arrow up or down" title="Drag to reorder"><i data-lucide="grip-vertical" aria-hidden="true"></i></button>` +
            item(id, m, locked ? `<span class="pl__pkg">${esc(need ? need.name : '')}</span>` : '') +
            (locked
              ? `<button type="button" class="pl__eye" data-locked="${id}" aria-label="${esc(m.label)} needs the ${esc(need ? need.name : '')} package" title="Needs ${esc(need ? need.name : '')}"><i data-lucide="lock" aria-hidden="true"></i></button>`
              : `<button type="button" class="pl__eye" data-vis="${id}" aria-pressed="${vis}" aria-label="${vis ? 'Hide' : 'Show'} ${esc(m.label)}" title="${vis ? 'Hide section' : 'Show section'}"><i data-lucide="${vis ? 'eye' : 'eye-off'}" aria-hidden="true"></i></button>`) +
            `</li>`
          );
        })
        .join('') +
      `</ol></div></div>` +
      `<div class="pl__foot"><button type="button" class="pl__tpl" data-select="theme">` +
      `<span class="pl__tpl-swatch" style="background:${esc(th.background)};color:${esc(th.primary)};font-family:${esc(Templates.fontStack(th.scriptFont))}" aria-hidden="true">${initial}</span>` +
      `<span><strong>${esc(tpl.name)}</strong><small>Change template & colours</small></span><i data-lucide="chevron-right" aria-hidden="true"></i></button></div>`;
    icons();
  }

  /* ---------- Right panel ---------- */
  const isSection = (id) => !!Model.SECTIONS[id];

  function renderRight({ keepScroll = false } = {}) {
    const prevBody = $('.pr__body', el.right);
    const top = keepScroll && prevBody ? prevBody.scrollTop : 0;
    const id = S.selected;
    const sec = isSection(id);
    const meta = sec ? Model.SECTIONS[id] : SETUP[id];
    const locked = sec && !secAllowed(id);
    const vis = sec && S.project.sections[id].visible && !locked;
    const groups = sec && S.tab === 'style' ? styleSchema(id) : contentSchema(id);
    S.listDefs = {};
    const sub = sec ? (id === 'cover' ? 'First screen guests see' : locked ? 'Not in your package' : vis ? 'Visible on the invitation' : 'Hidden from the invitation') : meta.sub;
    el.right.innerHTML =
      `<button type="button" class="pr__back" data-action="mview" data-arg="sections"><i data-lucide="chevron-left" aria-hidden="true"></i>All sections</button>` +
      `<div class="pr__head"><span class="pr__icon"><i data-lucide="${meta.icon}" aria-hidden="true"></i></span>` +
      `<div class="pr__titles"><h2 id="pr-title">${esc(meta.label)}</h2><p>${esc(sub)}</p></div>` +
      (sec && id !== 'cover'
        ? `<span class="sk-switch" title="${locked ? 'Not in your package' : vis ? 'Visible' : 'Hidden'}"><input type="checkbox" data-action-change="toggle-vis" ${vis ? 'checked' : ''}${locked ? ' disabled' : ''} aria-label="Show ${esc(meta.label)} on the invitation"><span></span></span>`
        : '') +
      `</div>` +
      (sec
        ? `<div class="pr__tabs"><div class="sk-seg sk-seg--full" role="tablist" aria-label="Settings type">` +
          `<button type="button" role="tab" data-tab="content" aria-selected="${S.tab === 'content'}"><i data-lucide="type" aria-hidden="true"></i>Content</button>` +
          `<button type="button" role="tab" data-tab="style" aria-selected="${S.tab === 'style'}"><i data-lucide="paintbrush" aria-hidden="true"></i>Style</button></div></div>`
        : '') +
      `<div class="pr__body" role="${sec ? 'tabpanel' : 'region'}" aria-labelledby="pr-title">${
        locked ? `<div class="fg">${lockHTML(SK.Plans.sectionFeature(id))}<p class="fg__desc" style="margin-top:8px">You can still prepare this section; guests only see it on the right package.</p></div>` : ''
      }${groups.map(groupHTML).join('')}</div>` +
      stepsHTML(id);
    icons();
    mountThumbs(el.right);
    if (S.selected === 'music') {
      loadDurations();
      updatePlayer();
    }
    const body = $('.pr__body', el.right);
    if (body) body.scrollTop = top;
  }

  /* ---------- Guided steps: Back / Next through the whole invitation ---------- */
  function stepOrder() {
    const p = S.project;
    return ['details', 'theme', 'cover', ...p.order.filter((sid) => p.sections[sid].visible && secAllowed(sid)), 'music'];
  }
  function stepLabel(sid) {
    const m = isSection(sid) ? Model.SECTIONS[sid] : SETUP[sid];
    return m ? m.label : '';
  }
  function stepsHTML(id) {
    const order = stepOrder();
    const i = order.indexOf(id);
    const prev = i > 0 ? order[i - 1] : null;
    const next = i >= 0 && i < order.length - 1 ? order[i + 1] : null;
    return (
      `<div class="pr__steps">` +
      (prev
        ? `<button type="button" class="sk-btn sk-btn--ghost pr__prev" data-action="go" data-arg="${prev}" aria-label="Back to ${esc(stepLabel(prev))}"><i data-lucide="chevron-left" aria-hidden="true"></i>Back</button>`
        : `<span></span>`) +
      `<button type="button" class="sk-btn pr__peek" data-action="mview" data-arg="preview"><i data-lucide="eye" aria-hidden="true"></i>See preview</button>` +
      (next
        ? `<button type="button" class="sk-btn sk-btn--primary pr__next" data-action="go" data-arg="${next}"><span>Next: ${esc(stepLabel(next))}</span><i data-lucide="chevron-right" aria-hidden="true"></i></button>`
        : `<button type="button" class="sk-btn sk-btn--gold pr__next" data-action="publish-now"><span>Ready? Publish</span><i data-lucide="send" aria-hidden="true"></i></button>`) +
      (i >= 0 ? `<span class="pr__progress" aria-hidden="true"><i style="width:${Math.round(((i + 1) / order.length) * 100)}%"></i></span>` : '') +
      `</div>`
    );
  }

  /* ---------- Field rendering ---------- */
  const fid = (path) => 'f-' + String(path).replace(/[^\w]/g, '-');

  /** Fine-tuning groups start folded so each panel shows the essentials first. */
  const COLLAPSED = new Set(['Typography', 'Opening & motion', 'Reset', 'Layout', 'Background', 'Entrance animation']);
  const openGroups = new Set();
  const groupKey = (g) => `${S.selected}:${S.tab}:${g.title}`;

  function groupHTML(g) {
    if (g.showIf && !g.showIf(S.project)) return '';
    const fold = g.title && (g.advanced || COLLAPSED.has(g.title));
    if (g.feature && !allowed(g.feature)) {
      return fold
        ? foldHTML(g, lockHTML(g.feature))
        : `<fieldset class="fg">${g.title ? `<legend>${esc(g.title)}</legend>` : ''}${lockHTML(g.feature)}</fieldset>`;
    }
    const inner = g.fields.map(fieldHTML).join('');
    if (!inner.trim()) return '';
    if (fold) return foldHTML(g, inner);
    return `<fieldset class="fg">${g.title ? `<legend>${esc(g.title)}</legend>` : ''}${g.desc ? `<p class="fg__desc">${esc(g.desc)}</p>` : ''}${inner}</fieldset>`;
  }

  function foldHTML(g, inner) {
    const key = groupKey(g);
    return (
      `<details class="fg fg--fold" data-fold="${esc(key)}"${openGroups.has(key) ? ' open' : ''}>` +
      `<summary><span>${esc(g.title)}</span><i data-lucide="chevron-down" aria-hidden="true"></i></summary>` +
      `<div class="fg__inner">${g.desc ? `<p class="fg__desc">${esc(g.desc)}</p>` : ''}${inner}</div></details>`
    );
  }

  function withPath(f, base) {
    const out = Object.assign({}, f);
    if (f.key) out.path = base + '.' + f.key;
    if (f.fields) out.fields = f.fields.map((x) => withPath(x, base));
    return out;
  }

  function rangeFmt(f, v) {
    if (f.fmt === 'px') return Math.round(v) + 'px';
    if (f.fmt === 'pct') return Math.round(v * 100) + '%';
    if (f.fmt === 'lh') return +v >= 1 ? (+v).toFixed(2).replace(/0$/, '') + '×' : 'Design';
    if (f.fmt === 'ls') return +v > 0 ? '+' + Math.round(v * 100) + '%' : 'Design';
    if (f.fmt === 'sec') return (+v).toFixed(1).replace(/\.0$/, '') + 's';
    if (f.fmt === 'guests') return v + (v === 1 ? ' guest' : ' guests');
    return String(v);
  }

  function fieldHTML(f) {
    if (f.showIf && !f.showIf(S.project)) return '';
    if (f.feature && !allowed(f.feature)) return f.lockNote === false ? '' : lockHTML(f.feature);
    const p = S.project;
    const v = f.path ? getPath(p, f.path) : undefined;
    const id = f.path ? fid(f.path) : uid('f');
    const label = esc(f.label || '');
    const hintTxt = typeof f.hint === 'function' ? f.hint(p) : f.hint;
    const hint = hintTxt ? `<p class="fld__hint" id="${id}-hint">${esc(hintTxt)}</p>` : '';
    const errMsg = f.validate ? Validate[f.validate](v) : '';
    const err = f.validate ? `<p class="fld__err" id="${id}-err">${esc(errMsg)}</p>` : '';
    const described = [hintTxt ? id + '-hint' : '', f.validate ? id + '-err' : ''].filter(Boolean).join(' ');
    const attrs =
      `id="${id}" data-path="${esc(f.path || '')}"` +
      (f.validate ? ` data-validate="${f.validate}"` : '') +
      (f.rerender ? ' data-rerender' : '') +
      (f.isLabel ? ' data-label-field' : '') +
      (described ? ` aria-describedby="${described}"` : '') +
      (errMsg ? ' aria-invalid="true"' : '');

    switch (f.type) {
      case 'text':
      case 'url':
      case 'tel':
      case 'date':
      case 'time':
        return (
          `<div class="fld"><label for="${id}">${label}</label>` +
          `<input class="sk-input" type="${f.type}" ${attrs} value="${esc(v ?? '')}"${f.max ? ` maxlength="${f.max}"` : ''}${
            f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''
          }${f.type === 'url' ? ' inputmode="url" spellcheck="false"' : ''}${f.type === 'tel' ? ' inputmode="tel"' : ''}>` +
          hint + err + `</div>`
        );
      case 'textarea':
        return (
          `<div class="fld"><label for="${id}">${label}</label>` +
          `<textarea class="sk-textarea" ${attrs} rows="${f.rows || 3}"${f.max ? ` maxlength="${f.max}"` : ''}${
            f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''
          }>${esc(v ?? '')}</textarea>` +
          hint + err + `</div>`
        );
      case 'select':
        return (
          `<div class="fld"><label for="${id}">${label}</label><select class="sk-select" ${attrs}>` +
          f.options.map((o) => `<option value="${esc(o.value)}"${String(v) === String(o.value) ? ' selected' : ''}>${esc(o.label)}</option>`).join('') +
          `</select>${hint}</div>`
        );
      case 'font': {
        const kinds = [...new Set(Templates.FONTS.map((x) => x.kind))];
        return (
          `<div class="fld"><label for="${id}">${label}</label><select class="sk-select" ${attrs} style="font-family:${esc(Templates.fontStack(v))};font-size:15px">` +
          (f.allowDefault ? `<option value=""${v ? '' : ' selected'}>Design default</option>` : '') +
          kinds
            .map(
              (k) =>
                `<optgroup label="${k}">${Templates.FONTS.filter((x) => x.kind === k)
                  .map((x) => `<option value="${esc(x.name)}" style="font-family:${esc(Templates.fontStack(x.name))}"${x.name === v ? ' selected' : ''}>${esc(x.name)}</option>`)
                  .join('')}</optgroup>`
            )
            .join('') +
          `</select>${hint}</div>`
        );
      }
      case 'toggle':
        return (
          `<div class="fld--toggle"><div><label for="${id}">${label}</label>${hint}</div>` +
          `<span class="sk-switch"><input type="checkbox" ${attrs} data-kind="bool"${v ? ' checked' : ''}><span></span></span></div>`
        );
      case 'seg':
        return (
          `<div class="fld"><span class="fld__label" id="${id}-l">${label}</span>` +
          `<div class="sk-seg sk-seg--full" role="radiogroup" aria-labelledby="${id}-l">` +
          f.options
            .map(
              (o) =>
                `<label title="${esc(o.label)}"><input type="radio" name="${id}" value="${esc(o.value)}" data-path="${esc(f.path)}"${f.rerender ? ' data-rerender' : ''}${
                  String(v) === String(o.value) ? ' checked' : ''
                }>${o.icon ? `<i data-lucide="${o.icon}" aria-hidden="true"></i>` : ''}<span${o.iconOnly ? ' class="sk-sr"' : ''}>${esc(o.label)}</span></label>`
            )
            .join('') +
          `</div>${hint}</div>`
        );
      case 'range': {
        const num = Number.isFinite(+v) ? +v : f.min;
        const pct = Math.min(100, Math.max(0, ((num - f.min) / (f.max - f.min)) * 100));
        return (
          `<div class="fld"><div class="fld__label-row"><label for="${id}">${label}</label><output class="fld__value" id="${id}-out" for="${id}">${esc(rangeFmt(f, num))}</output></div>` +
          `<input type="range" class="sk-range" ${attrs} data-kind="num" data-fmt="${f.fmt || ''}" min="${f.min}" max="${f.max}" step="${f.step}" value="${num}" style="--pct:${pct}%">${hint}</div>`
        );
      }
      case 'color':
        return (
          `<div class="fld"><label for="${id}">${label}</label><div class="color-fld">` +
          `<input type="color" value="${esc(v)}" data-path="${esc(f.path)}" data-color-pair="${id}" aria-label="${label} — colour picker">` +
          `<input class="sk-input" ${attrs.replace(/data-validate="[^"]*"/, '')} data-validate="hex" value="${esc(String(v || '').toUpperCase())}" maxlength="7" spellcheck="false" autocomplete="off"></div>` +
          `<p class="fld__err" id="${id}-err"></p>${hint}</div>`
        );
      case 'image':
        return imageFieldHTML(f, v, id, label, hint);
      case 'gallery':
        return galleryHTML();
      case 'audio':
        return audioHTML();
      case 'list':
        return listHTML(f);
      case 'templates':
        return `<div class="tpl-grid">${Templates.visible(p.templateId).map((t) => templateCard(t, p.templateId === t.id, 'template')).join('')}</div>`;
      case 'palettes':
        return (
          `<div class="pal-row">` +
          Templates.PALETTES.map(
            (pl, i) =>
              `<button type="button" class="pal" data-action="palette" data-arg="${i}" title="Apply ${esc(pl.name)}"><span class="pal__sw" aria-hidden="true">${[pl.background, pl.surface, pl.accent, pl.primary]
                .map((c) => `<i style="background:${c}"></i>`)
                .join('')}</span><span>${esc(pl.name)}</span></button>`
          ).join('') +
          `</div>`
        );
      case 'custom':
        return f.html(p);
      case 'note':
        return `<div class="fld-note${f.backend ? ' fld-note--backend' : ''}"><i data-lucide="${f.icon || 'info'}" aria-hidden="true"></i><div>${f.html}</div></div>`;
      case 'actions':
        return (
          `<div class="fld-actions">` +
          f.buttons
            .filter((b) => !b.showIf || b.showIf(p))
            .map(
              (b) =>
                `<button type="button" class="sk-btn sk-btn--sm ${b.variant || ''}" data-action="${b.action}"${b.arg != null ? ` data-arg="${esc(b.arg)}"` : ''}><i data-lucide="${b.icon}" aria-hidden="true"></i>${esc(
                  typeof b.label === 'function' ? b.label(p) : b.label
                )}</button>`
            )
            .join('') +
          `</div>`
        );
      case 'row':
        return `<div class="fld-row">${f.fields.map(fieldHTML).join('')}</div>`;
      default:
        return '';
    }
  }

  function imageFieldHTML(f, v, id, label, hint) {
    const url = Assets.url(v);
    const info = Assets.info(v);
    const alphaAttr = f.alpha ? ' data-alpha="1"' : '';
    const input = `<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden data-file="image" data-path="${esc(f.path)}" data-max="${f.maxPx || 1600}"${alphaAttr} aria-label="${label}">`;
    if (url)
      return (
        `<div class="fld"><span class="fld__label">${label}</span><div class="img-fld" data-drop="image" data-path="${esc(f.path)}" data-max="${f.maxPx || 1600}"${alphaAttr}>` +
        `<div class="img-prev"><img src="${esc(url)}" alt="${label} preview"><div class="img-prev__meta">` +
        (info ? `<small>${esc(info.name || 'Uploaded image')} · ${SK.util.formatBytes(info.size || 0)}</small>` : '') +
        `<div class="fld-actions"><button type="button" class="sk-btn sk-btn--sm" data-action="img-pick"><i data-lucide="replace" aria-hidden="true"></i>Replace</button>` +
        `<button type="button" class="sk-btn sk-btn--sm sk-btn--ghost" data-action="img-remove" data-arg="${esc(f.path)}"><i data-lucide="trash-2" aria-hidden="true"></i>Remove</button></div></div></div>` +
        input + `</div>${hint}</div>`
      );
    return (
      `<div class="fld"><span class="fld__label">${label}</span><div class="img-fld" data-drop="image" data-path="${esc(f.path)}" data-max="${f.maxPx || 1600}"${alphaAttr}>` +
      `<button type="button" class="img-drop" data-action="img-pick"><i data-lucide="image-up" aria-hidden="true"></i><strong>Upload image</strong><small>Drop a file or click · JPG, PNG, WebP · max 15 MB</small></button>` +
      input + `</div>${hint}</div>`
    );
  }

  function galleryHTML() {
    const photos = S.project.content.gallery.photos;
    const max = Model.LIMITS.gallery;
    return (
      `<div class="fld"><div class="fld__label-row"><span class="fld__label">Photos</span><span class="fld__value">${photos.length} / ${max}</span></div>` +
      `<div class="gal-grid" data-drop="gallery">` +
      photos
        .map((ph, i) => {
          const src = ph.assetId ? Assets.url(ph.assetId) : ph.sample ? Invitation.sampleArt(ph.sample, S.project.theme) : '';
          return (
            `<div class="gal-item">${src ? `<img src="${esc(src)}" alt="Gallery photo ${i + 1}">` : ''}${ph.sample ? '<span class="gal-item__badge">Sample</span>' : ''}` +
            `<div class="gal-item__tools"><button type="button" data-action="gal-move" data-arg="-1" data-index="${i}" aria-label="Move photo ${i + 1} earlier"${i === 0 ? ' disabled' : ''}><i data-lucide="chevron-left" aria-hidden="true"></i></button>` +
            `<button type="button" data-action="gal-remove" data-index="${i}" aria-label="Remove photo ${i + 1}"><i data-lucide="trash-2" aria-hidden="true"></i></button>` +
            `<button type="button" data-action="gal-move" data-arg="1" data-index="${i}" aria-label="Move photo ${i + 1} later"${i === photos.length - 1 ? ' disabled' : ''}><i data-lucide="chevron-right" aria-hidden="true"></i></button></div></div>`
          );
        })
        .join('') +
      (photos.length < max
        ? `<button type="button" class="gal-add" data-action="gal-pick"><i data-lucide="image-plus" aria-hidden="true"></i>Add photos</button>`
        : '') +
      `<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden data-file="gallery" aria-label="Add gallery photos"></div>` +
      `<p class="fld__hint">Drop several photos at once. Large images are resized automatically.</p></div>`
    );
  }

  function audioHTML() {
    const m = S.project.music;
    const info = Assets.info(m.assetId);
    const input = `<input type="file" accept="audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav,audio/webm" hidden data-file="audio" aria-label="Upload audio">`;
    if (info) {
      const playing = Music.state === 'playing' && Music.current && Music.current.key === 'upload';
      return (
        `<div class="trk" data-drop="audio"><span class="trk__text"><strong>${esc(info.name || 'Your audio')}</strong><small>${SK.util.formatBytes(info.size || 0)} · ${/^https:/.test(info.url || '') ? 'uploaded' : 'stored on this device'}</small></span>` +
        `<button type="button" class="sk-icon-btn${playing ? ' is-playing' : ''}" data-action="music-test" aria-label="${playing ? 'Stop' : 'Play'} your audio"><i data-lucide="${playing ? 'square' : 'play'}" aria-hidden="true"></i></button></div>` +
        `<div class="fld-actions"><button type="button" class="sk-btn sk-btn--sm" data-action="audio-pick"><i data-lucide="replace" aria-hidden="true"></i>Replace</button>` +
        `<button type="button" class="sk-btn sk-btn--sm sk-btn--ghost" data-action="audio-remove"><i data-lucide="trash-2" aria-hidden="true"></i>Remove</button></div>${input}`
      );
    }
    return (
      `<div class="img-fld" data-drop="audio"><button type="button" class="img-drop" data-action="audio-pick"><i data-lucide="file-audio" aria-hidden="true"></i><strong>Upload audio</strong><small>MP3, M4A, OGG or WAV · max 10 MB</small></button>${input}</div>` +
      `<p class="fld__hint">Only upload music you have the right to use.</p>`
    );
  }

  function listHTML(f) {
    S.listDefs[f.path] = f;
    const items = getPath(S.project, f.path) || [];
    return (
      `<div class="lst">` +
      items
        .map((it, i) => {
          const label = it[f.labelKey] || `${f.fallback} ${i + 1}`;
          const off = f.toggleKey && it[f.toggleKey] === false;
          const sub = f.sub ? f.sub(it) : '';
          const open = S.openItems.has(it.id);
          return (
            `<details class="li${off ? ' is-off' : ''}" data-item="${esc(it.id)}" data-fallback="${esc(f.fallback + ' ' + (i + 1))}"${open ? ' open' : ''}>` +
            `<summary><i data-lucide="chevron-right" class="li__chev" aria-hidden="true"></i><span class="li__text"><span class="li__label">${esc(label)}</span>${sub ? `<span class="li__sub">${esc(sub)}</span>` : ''}</span><span class="li__tools">` +
            (f.toggleKey
              ? `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-action="list-toggle" data-arg="${f.path}" data-index="${i}" aria-label="${off ? 'Show' : 'Hide'} ${esc(label)}" title="${off ? 'Show on invitation' : 'Hide from invitation'}"><i data-lucide="${off ? 'eye-off' : 'eye'}" aria-hidden="true"></i></button>`
              : '') +
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-action="list-move" data-arg="${f.path}" data-index="${i}" data-dir="-1" aria-label="Move ${esc(label)} up"${i === 0 ? ' disabled' : ''}><i data-lucide="arrow-up" aria-hidden="true"></i></button>` +
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-action="list-move" data-arg="${f.path}" data-index="${i}" data-dir="1" aria-label="Move ${esc(label)} down"${i === items.length - 1 ? ' disabled' : ''}><i data-lucide="arrow-down" aria-hidden="true"></i></button>` +
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-action="list-remove" data-arg="${f.path}" data-index="${i}" aria-label="Remove ${esc(label)}"><i data-lucide="trash-2" aria-hidden="true"></i></button>` +
            `</span></summary><div class="li__body">` +
            f.fields.map((sf) => fieldHTML(withPath(Object.assign({}, sf, { isLabel: sf.key === f.labelKey }), `${f.path}.${i}`))).join('') +
            `</div></details>`
          );
        })
        .join('') +
      (items.length < f.max
        ? `<button type="button" class="sk-btn sk-btn--sm" data-action="list-add" data-arg="${f.path}"><i data-lucide="plus" aria-hidden="true"></i>${esc(f.addLabel)}</button>`
        : `<p class="fld__hint">Maximum of ${f.max} reached.</p>`) +
      `</div>`
    );
  }

  function templateCard(t, pressed, action, withDesc = false) {
    return (
      `<button type="button" class="tpl-card" data-action="${action}" data-arg="${t.id}" aria-pressed="${pressed}" aria-label="${esc(t.name)} template">` +
      `<span class="tpl-thumb tpl-thumb--live" aria-hidden="true"><span class="tpl-thumb__frame" data-thumb="${t.id}"></span>` +
      (Templates.isHidden(t.id)
        ? `<span class="sk-badge tpl-card__tier" title="Hidden from customers by the admin. This invitation can keep using it.">Hidden</span></span>`
        : `<span class="sk-badge tpl-card__tier${t.tier === 'premium' ? ' sk-badge--gold' : ''}">${t.tier === 'premium' ? 'Premium' : 'Free'}</span></span>`) +
      `<span class="tpl-card__meta"><strong>${esc(t.name)}</strong>${pressed ? '<i data-lucide="check" aria-hidden="true"></i>' : ''}</span>` +
      (withDesc ? `<span class="tpl-card__desc">${esc(t.description)}</span>` : '') +
      `</button>`
    );
  }
  /** Render real cover previews (the actual published design) into template cards. */
  function mountThumbs(root) {
    $$('[data-thumb]', root).forEach((elT) => {
      const proj = clone(S.project);
      Templates.applyTemplate(proj, elT.dataset.thumb);
      elT.style.setProperty('--inv-vh', '640px');
      elT.innerHTML = Invitation.render(proj, { mode: 'preview', coverOnly: true, noAnim: true, idPrefix: 'th-' + elT.dataset.thumb });
    });
  }

  /* ---------- Music library UI ---------- */
  const fmtClock = (sec) => {
    if (!isFinite(sec) || sec <= 0) return '0:00';
    const m = Math.floor(sec / 60);
    return m + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
  };
  function musicModeHTML(p) {
    const mode = !p.music.enabled ? 'none' : ['upload', 'youtube', 'soundcloud', 'audiocom'].includes(p.music.source) ? p.music.source : 'library';
    const opt = (v, ic, label) =>
      `<button type="button" data-action="music-mode" data-arg="${v}" aria-pressed="${mode === v}"><i data-lucide="${ic}" aria-hidden="true"></i>${label}</button>`;
    return (
      `<div class="fld"><span class="fld__label" id="mm-l">Music</span><div class="music-modes" role="group" aria-labelledby="mm-l">` +
      opt('youtube', 'youtube', 'YouTube') + opt('soundcloud', 'cloud', 'SoundCloud') + opt('audiocom', 'audio-lines', 'audio.com') + opt('upload', 'upload', 'Upload') + opt('library', 'library', 'Library') + opt('none', 'volume-x', 'No music') +
      `</div><p class="fld__hint">Music starts only after a guest opens the invitation, as browsers require.</p></div>`
    );
  }
  function trackRow(tr) {
    const L = SK.MusicLibrary;
    const p = S.project;
    const ok = L.playable(tr);
    const sel = p.music.trackId === tr.id;
    const playing = Music.state === 'playing' && Music.current && Music.current.key === tr.id;
    const dur = S.durations[tr.id];
    return (
      `<div class="mtrk${sel ? ' is-selected' : ''}${ok ? '' : ' is-soon'}">` +
      `<button type="button" class="mtrk__play" data-action="track-preview" data-arg="${tr.id}"${ok ? '' : ' disabled'} aria-label="${playing ? 'Pause' : 'Preview'} ${esc(tr.title)}"><i data-lucide="${playing ? 'pause' : 'play'}" aria-hidden="true"></i></button>` +
      `<span class="mtrk__text"><strong>${esc(tr.title)}</strong><small>${esc(tr.composer)} · ${esc(tr.mood)}</small><small class="mtrk__cat">${esc(tr.category)}</small></span>` +
      `<span class="mtrk__meta">${ok ? `<span data-dur="${tr.id}">${dur ? fmtClock(dur) : '—'}</span>` : '<span class="sk-badge">Coming soon</span>'}</span>` +
      (ok ? `<button type="button" class="sk-btn sk-btn--sm${sel ? ' sk-btn--primary' : ''}" data-action="track-select" data-arg="${tr.id}" aria-pressed="${sel}">${sel ? 'Selected' : 'Use'}</button>` : '') +
      `</div>`
    );
  }
  function musicListHTML() {
    const L = SK.MusicLibrary;
    const tpl = Templates.get(S.project.templateId);
    const list = L.search(S.musicQuery, S.musicCat);
    const rec = !S.musicQuery && !S.musicCat ? L.recommendedFor(tpl.id) : [];
    return (
      (rec.length ? `<p class="mlib__group">Recommended for ${esc(tpl.name)}</p>${rec.map(trackRow).join('')}<p class="mlib__group">All music · ${list.length}</p>` : `<p class="mlib__group">${list.length} track${list.length === 1 ? '' : 's'}</p>`) +
      (list.length ? list.map(trackRow).join('') : `<p class="fld__hint">No tracks match “${esc(S.musicQuery)}”.</p>`)
    );
  }
  function musicLibraryHTML() {
    const L = SK.MusicLibrary;
    return (
      `<div class="mlib">` +
      `<label class="mlib__search"><i data-lucide="search" aria-hidden="true"></i><input type="search" class="sk-input" placeholder="Search title, composer or mood" value="${esc(S.musicQuery)}" data-music-search aria-label="Search music"></label>` +
      `<div class="mlib__cats" role="group" aria-label="Music category">${['', ...L.CATEGORIES]
        .map((c) => `<button type="button" class="mlib__cat" data-action="music-cat" data-arg="${esc(c)}" aria-pressed="${S.musicCat === c}">${esc(c || 'All')}</button>`)
        .join('')}</div>` +
      `<div class="mlib__list" id="mlib-list">${musicListHTML()}</div></div>`
    );
  }
  function playerHTML() {
    return (
      `<div class="mplayer" id="mplayer" hidden><button type="button" class="mtrk__play" data-action="player-toggle" aria-label="Pause"><i data-lucide="pause" aria-hidden="true"></i></button>` +
      `<div class="mplayer__main"><span class="mplayer__title" id="mplayer-title"></span>` +
      `<input type="range" class="sk-range" id="mplayer-seek" min="0" max="1000" value="0" data-music-seek aria-label="Playback position">` +
      `<span class="mplayer__time" id="mplayer-time">0:00 / 0:00</span></div></div>`
    );
  }
  function loadDurations() {
    $$('[data-dur]', el.right).forEach((elD) => {
      const id = elD.dataset.dur;
      if (S.durations[id]) return;
      const tr = SK.MusicLibrary.find(id);
      if (!tr || !tr.src) return;
      const a = new Audio();
      a.preload = 'metadata';
      a.addEventListener('loadedmetadata', () => {
        S.durations[id] = a.duration;
        $$(`[data-dur="${id}"]`, el.right).forEach((x) => (x.textContent = fmtClock(a.duration)));
      });
      a.src = tr.src;
    });
  }
  function updatePlayer() {
    const box = document.getElementById('mplayer');
    if (!box) return;
    const cur = Music.current;
    box.hidden = !cur;
    if (!cur) return;
    const tr = SK.MusicLibrary.find(cur.key);
    const info = Assets.info(S.project.music.assetId);
    document.getElementById('mplayer-title').textContent = tr
      ? `${tr.title} — ${tr.composer}`
      : /^yt:/.test(cur.key)
        ? 'YouTube song'
        : /^sc:/.test(cur.key)
        ? 'SoundCloud song'
        : (info && info.name) || 'Your audio';
    const pr = Music.progress();
    const seek = document.getElementById('mplayer-seek');
    if (document.activeElement !== seek) {
      const v = pr.duration ? Math.round((pr.time / pr.duration) * 1000) : 0;
      seek.value = v;
      seek.style.setProperty('--pct', v / 10 + '%');
    }
    document.getElementById('mplayer-time').textContent = `${fmtClock(pr.time)} / ${fmtClock(pr.duration)}`;
    const btn = box.querySelector('[data-action="player-toggle"]');
    const playing = Music.state === 'playing';
    if (btn.dataset.state !== String(playing)) {
      btn.dataset.state = String(playing);
      btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
      btn.innerHTML = `<i data-lucide="${playing ? 'pause' : 'play'}" aria-hidden="true"></i>`;
      icons();
    }
  }
  function animAllHTML(p) {
    const counts = {};
    p.order.forEach((id) => {
      const a = p.sections[id].style.animation;
      counts[a] = (counts[a] || 0) + 1;
    });
    const common = Object.keys(counts).sort((x, y) => counts[y] - counts[x])[0];
    return (
      `<div class="fld"><label for="anim-all">Section transitions</label><div class="fld-inline"><select id="anim-all" class="sk-select">` +
      Templates.ANIMATIONS.map((o) => `<option value="${o.value}"${o.value === common ? ' selected' : ''}>${esc(o.label)}</option>`).join('') +
      `</select><button type="button" class="sk-btn sk-btn--sm" data-action="apply-anim-all">Apply to all</button></div>` +
      `<p class="fld__hint">Each section can also be fine-tuned in its own Style tab.</p></div>`
    );
  }

  /* ======================================================================
     Panel schemas
     ====================================================================== */
  const goBtn = (section, text) => `<button type="button" class="sk-btn sk-btn--sm" data-action="go" data-arg="${section}" style="margin-top:8px">${esc(text)}</button>`;

  function contentSchema(id) {
    const p = S.project;
    const lang = p.language === 'en' ? 'en' : 'ms';
    switch (id) {
      case 'details':
        return [
          {
            title: 'Package',
            desc: 'Your package decides which features are included. You pay when you publish; you can change it until then.',
            fields: [
              {
                type: 'seg', path: 'plan', label: 'Package', rerender: true,
                options: SK.Plans.PLANS.map((pl) => ({ value: pl.id, label: `${pl.name} · ${SK.Plans.price(pl.id)}` })),
                hint: (pp) => {
                  const pl = SK.Plans.get(pp.plan);
                  return pl ? pl.blurb : 'Choose a package before publishing.';
                },
              },
            ],
          },
          {
            title: 'Invitation',
            fields: [
              { type: 'text', path: 'name', label: 'Invitation name', max: 80, validate: 'required', hint: 'For your dashboard only — guests don’t see it.' },
              {
                type: 'seg', path: 'language', label: 'Invitation language', rerender: true,
                options: [{ value: 'ms', label: 'Bahasa Melayu' }, { value: 'en', label: 'English' }],
                hint: 'Sets buttons, labels and date format (e.g. Sabtu, 20 Mac 2027).',
              },
              { type: 'text', path: 'content.details.title', label: 'Wedding title', max: 60, placeholder: 'Walimatul Urus' },
            ],
          },
          {
            title: 'Date & time',
            fields: [
              { type: 'date', path: 'content.details.date', label: 'Wedding date', validate: 'required' },
              {
                type: 'row',
                fields: [
                  { type: 'time', path: 'content.details.time', label: 'Starts', validate: 'required' },
                  { type: 'time', path: 'content.details.endTime', label: 'Ends' },
                ],
              },
              {
                type: 'select', path: 'content.details.timezone', label: 'Time zone',
                options: [
                  { value: 'Asia/Brunei', label: 'Brunei Darussalam (GMT+8)' },
                  { value: 'Asia/Kuala_Lumpur', label: 'Peninsular Malaysia (GMT+8)' },
                  { value: 'Asia/Kuching', label: 'Sabah & Sarawak (GMT+8)' },
                ],
                hint: 'Used by the countdown and calendar invites.',
              },
              {
                type: 'toggle', path: 'content.details.showHijri', label: 'Show Hijri date',
                hint: (pp) => {
                  const h = Invitation.hijri(pp.content.details.date, lang);
                  return h ? 'Shown as ' + h : 'Shown on event cards';
                },
              },
            ],
          },
          {
            title: 'Extras',
            fields: [
              { type: 'text', path: 'content.details.hashtag', label: 'Wedding hashtag', max: 40, placeholder: '#SarahAdamBersatu' },
              { type: 'text', path: 'content.details.dressCode', label: 'Dress code', max: 80, placeholder: 'e.g. Sedondon pastel' },
            ],
          },
          {
            title: 'Wording',
            desc: 'Replace greetings, headings and closing words with defaults in the selected language. Names, dates and places stay.',
            fields: [{ type: 'actions', buttons: [{ action: 'apply-wording', icon: 'languages', label: (pp) => (pp.language === 'en' ? 'Use English wording' : 'Use Bahasa Melayu wording') }] }],
          },
        ];

      case 'cover':
        return [
          {
            title: 'Cover text',
            fields: [
              { type: 'text', path: 'content.cover.eyebrow', label: 'Small heading', max: 40, placeholder: 'Walimatul Urus' },
              { type: 'text', path: 'content.cover.guestLabel', label: 'Guest greeting', max: 60 },
              { type: 'text', path: 'content.cover.buttonText', label: 'Open button text', max: 30, validate: 'required', hint: 'Shown on the opening screen, e.g. Buka Jemputan.' },
              { type: 'toggle', path: 'content.cover.showDate', label: 'Show wedding date' },
              { type: 'note', html: `The names on the cover are the couple’s nicknames.<br>${goBtn('couple', 'Edit names')}` },
            ],
          },
          {
            title: 'Cover photo',
            desc: Templates.get(p.templateId).coverPhoto === 'arch'
              ? 'This template shows the photo in an arched frame above the names.'
              : 'This template places the photo behind the names with a soft overlay.',
            fields: [{ type: 'image', path: 'content.cover.imageId', label: 'Cover photo', maxPx: 1800 }],
          },
          {
            title: 'Wedding logo',
            desc: 'Have your own wedding logo or monogram? Upload it and it replaces the design’s monogram on the cover and closing.',
            fields: [
              { type: 'image', path: 'content.cover.logoId', label: 'Logo', maxPx: 900, alpha: true, hint: 'A plain white background is removed automatically. A transparent PNG works too.' },
              { type: 'range', path: 'content.cover.logoScale', label: 'Logo size', min: 0.5, max: 2, step: 0.05, fmt: 'pct', showIf: (pp) => !!pp.content.cover.logoId },
            ],
          },
          {
            title: 'Personal greeting',
            fields: [{ type: 'note', html: 'Each guest can see their own name on the cover. Try it with <strong>Preview → Preview as guest</strong>. Personalised share links arrive with publishing in Phase 4.' }],
          },
        ];

      case 'intro':
        return [
          {
            title: 'Islamic greeting',
            fields: [
              { type: 'toggle', path: 'content.intro.showBismillah', label: 'Show Bismillah', hint: 'Arabic calligraphy at the top of the announcement.' },
              { type: 'text', path: 'content.intro.greeting', label: 'Opening greeting', max: 120 },
            ],
          },
          {
            title: 'Invitation wording',
            fields: [
              { type: 'textarea', path: 'content.intro.hosts', label: 'Hosts (parents)', rows: 6, max: 1500, hint: 'One name per line. Use “&” between partners, and leave an empty line between families.' },
              {
                type: 'seg', path: 'content.intro.hostsAlign', label: 'Hosts alignment',
                options: [
                  { value: 'left', label: 'Left', icon: 'align-left', iconOnly: true },
                  { value: 'center', label: 'Centre', icon: 'align-center', iconOnly: true },
                  { value: 'right', label: 'Right', icon: 'align-right', iconOnly: true },
                  { value: 'justify', label: 'Justify', icon: 'align-justify', iconOnly: true },
                ],
              },
              { type: 'range', path: 'content.intro.hostsSize', label: 'Hosts text size', min: 0.7, max: 1.6, step: 0.05, fmt: 'pct' },
              { type: 'font', path: 'content.intro.hostsFont', label: 'Hosts font', allowDefault: true },
              { type: 'textarea', path: 'content.intro.wording', label: 'Invitation message', rows: 5, max: 600 },
            ],
          },
          {
            title: 'Quranic verse',
            fields: [
              { type: 'toggle', path: 'content.intro.showVerse', label: 'Show verse', rerender: true },
              { type: 'textarea', path: 'content.intro.verse', label: 'Verse translation', rows: 4, max: 600, showIf: (pp) => pp.content.intro.showVerse },
              { type: 'text', path: 'content.intro.verseRef', label: 'Reference', max: 60, showIf: (pp) => pp.content.intro.showVerse },
            ],
          },
        ];

      case 'couple': {
        const person = (who, title) => ({
          title,
          fields: [
            { type: 'text', path: `content.couple.${who}Name`, label: 'Full name', max: 90, validate: 'required', placeholder: who === 'bride' ? 'Nur Sarah Aqilah binti Haji Ismail' : 'Muhammad Adam Haziq bin Abdul Rahman' },
            { type: 'text', path: `content.couple.${who}Nick`, label: 'Nickname (shown on cover)', max: 24, validate: 'required' },
            { type: 'text', path: `content.couple.${who}Father`, label: 'Father’s name', max: 90 },
            { type: 'text', path: `content.couple.${who}Mother`, label: 'Mother’s name', max: 90 },
            { type: 'image', path: `content.couple.${who}PhotoId`, label: 'Photo', maxPx: 900, hint: 'Optional. A monogram is shown when empty.' },
          ],
        });
        return [
          {
            title: 'Section',
            fields: [
              { type: 'text', path: 'content.couple.heading', label: 'Heading', max: 60 },
              {
                type: 'seg', path: 'content.couple.nameOrder', label: 'Name order',
                options: [{ value: 'bride-first', label: 'Bride first' }, { value: 'groom-first', label: 'Groom first' }],
                hint: 'Usually the hosting family’s child is named first.',
              },
            ],
          },
          person('bride', 'Bride'),
          person('groom', 'Groom'),
        ];
      }

      case 'event':
        return [
          { title: 'Section', fields: [{ type: 'text', path: 'content.events.heading', label: 'Heading', max: 60 }] },
          {
            title: 'Events',
            desc: 'Akad nikah, bersanding, menyambut menantu… Hidden events stay saved.',
            fields: [
              {
                type: 'list', path: 'content.events.items', max: Model.LIMITS.events, labelKey: 'title', fallback: 'Event', toggleKey: 'visible', addLabel: 'Add event',
                sub: (it) => (it.date ? Invitation.fmtDate(it.date, 'en', false) : ''),
                newItem: (pp) => ({ id: uid('ev'), title: '', date: pp.content.details.date, start: '', end: '', venue: '', address: '', note: '', visible: true }),
                fields: [
                  { key: 'title', type: 'text', label: 'Event name', max: 60, validate: 'required', placeholder: 'Majlis Akad Nikah' },
                  { key: 'date', type: 'date', label: 'Date', validate: 'date' },
                  { type: 'row', fields: [{ key: 'start', type: 'time', label: 'Starts' }, { key: 'end', type: 'time', label: 'Ends' }] },
                  { key: 'venue', type: 'text', label: 'Venue', max: 80 },
                  { key: 'address', type: 'textarea', label: 'Address', rows: 2, max: 200 },
                  { key: 'note', type: 'text', label: 'Note', max: 100, placeholder: 'e.g. After Isyak prayer' },
                ],
              },
            ],
          },
          { title: 'Below the events', fields: [{ type: 'note', html: `Dress code and hashtag are shown here when filled in.<br>${goBtn('details', 'Edit in Wedding details')}` }] },
        ];

      case 'countdown':
        return [
          {
            title: 'Countdown',
            fields: [
              { type: 'text', path: 'content.countdown.heading', label: 'Heading', max: 60 },
              { type: 'text', path: 'content.countdown.note', label: 'Message below timer', max: 100 },
              { type: 'toggle', feature: 'calendar', path: 'content.countdown.showCalendar', label: 'Show “Add to calendar” buttons', hint: 'Google Calendar link and an .ics file for Apple & Outlook.' },
              {
                type: 'note',
                html: `Counting down to <strong>${esc(Invitation.fmtDate(p.content.details.date, 'en'))}${p.content.details.time ? ', ' + esc(Invitation.fmtTime(p.content.details.time, 'en')) : ''}</strong>.<br>${goBtn('details', 'Change date & time')}`,
              },
            ],
          },
        ];

      case 'schedule':
        return [
          { title: 'Section', fields: [{ type: 'text', path: 'content.schedule.heading', label: 'Heading', max: 60 }] },
          {
            title: 'Programme',
            fields: [
              {
                type: 'list', path: 'content.schedule.items', max: Model.LIMITS.schedule, labelKey: 'title', fallback: 'Item', addLabel: 'Add item',
                sub: (it) => Invitation.fmtTime(it.time, 'en'),
                newItem: () => ({ id: uid('sc'), time: '', title: '', desc: '' }),
                fields: [
                  { key: 'time', type: 'time', label: 'Time' },
                  { key: 'title', type: 'text', label: 'Activity', max: 80, validate: 'required' },
                  { key: 'desc', type: 'text', label: 'Details (optional)', max: 120 },
                ],
              },
            ],
          },
        ];

      case 'gallery':
        return [
          {
            title: 'Section',
            fields: [
              { type: 'text', path: 'content.gallery.heading', label: 'Heading', max: 60 },
              {
                type: 'seg', path: 'content.gallery.layout', label: 'Layout',
                options: [
                  { value: 'editorial', label: 'Editorial', icon: 'layout-panel-top', iconOnly: true },
                  { value: 'grid', label: 'Grid', icon: 'layout-grid', iconOnly: true },
                  { value: 'masonry', label: 'Masonry', icon: 'layout-dashboard', iconOnly: true },
                  { value: 'slideshow', label: 'Slideshow', icon: 'gallery-horizontal-end', iconOnly: true },
                  { value: 'carousel', label: 'Carousel', icon: 'gallery-horizontal', iconOnly: true },
                ],
                hint: 'Editorial · Grid · Masonry · Slideshow (crossfade) · Carousel',
              },
            ],
          },
          {
            title: 'Photos',
            fields: [
              { type: 'gallery' },
              {
                type: 'actions',
                buttons: [{ action: 'gal-clear-samples', icon: 'eraser', label: 'Remove sample photos', showIf: (pp) => pp.content.gallery.photos.some((x) => x.sample) }],
              },
            ],
          },
        ];

      case 'location':
        return [
          {
            title: 'Venue',
            fields: [
              { type: 'text', path: 'content.location.heading', label: 'Heading', max: 60 },
              { type: 'text', path: 'content.location.venue', label: 'Venue name', max: 80, validate: 'required' },
              { type: 'textarea', path: 'content.location.address', label: 'Full address', rows: 3, max: 250 },
              { type: 'text', path: 'content.location.note', label: 'Parking or directions note', max: 140 },
            ],
          },
          {
            title: 'Navigation links',
            fields: [
              { type: 'url', path: 'content.location.mapsUrl', label: 'Google Maps link', validate: 'url', placeholder: 'https://maps.app.goo.gl/…' },
              { type: 'url', path: 'content.location.wazeUrl', label: 'Waze link', validate: 'url', placeholder: 'https://waze.com/ul?…' },
              { type: 'actions', buttons: [{ action: 'maps-from-address', icon: 'wand-sparkles', label: 'Create links from address' }] },
              { type: 'note', html: 'For the exact pin, open the venue in Google Maps or Waze, tap <strong>Share</strong> and paste the link here.' },
            ],
          },
        ];

      case 'rsvp':
        return [
          {
            title: 'RSVP form',
            fields: [
              { type: 'text', path: 'content.rsvp.heading', label: 'Heading', max: 60 },
              { type: 'textarea', path: 'content.rsvp.note', label: 'Message to guests', rows: 3, max: 300 },
              { type: 'date', path: 'content.rsvp.deadline', label: 'Reply-by date', validate: 'date' },
              { type: 'range', path: 'content.rsvp.maxGuests', label: 'Maximum guests per reply', min: 1, max: 10, step: 1, fmt: 'guests' },
            ],
          },
          {
            title: 'Collecting replies',
            fields: [
              {
                type: 'note', backend: true, icon: 'database',
                html: 'Guests fill in name, attendance, number of guests, phone and a message. The preview never records replies. Collecting replies from every guest’s phone into your RSVP list needs the Supabase backend (Phase 4); the RSVP dashboard with search, filters and CSV export comes in Phase 3.',
              },
            ],
          },
        ];

      case 'guestbook':
        return [
          {
            title: 'Guestbook',
            fields: [
              { type: 'text', path: 'content.guestbook.heading', label: 'Heading', max: 60 },
              { type: 'textarea', path: 'content.guestbook.note', label: 'Message to guests', rows: 3, max: 300 },
            ],
          },
          {
            title: 'Moderation',
            fields: [
              {
                type: 'note', backend: true, icon: 'shield-check',
                html: 'New wishes wait for your approval; only approved wishes appear publicly. All guest text is sanitised. The wishes shown in the preview are labelled samples. Approving, hiding and deleting wishes arrives with the dashboard (Phase 3) and backend (Phase 4).',
              },
            ],
          },
        ];

      case 'contact':
        return [
          { title: 'Section', fields: [{ type: 'text', path: 'content.contact.heading', label: 'Heading', max: 60 }] },
          {
            title: 'Contacts',
            desc: 'Guests can WhatsApp or call directly from the invitation.',
            fields: [
              {
                type: 'list', path: 'content.contact.items', max: Model.LIMITS.contacts, labelKey: 'name', fallback: 'Contact', addLabel: 'Add contact',
                sub: (it) => it.phone || '',
                newItem: () => ({ id: uid('ct'), name: '', role: '', phone: '' }),
                fields: [
                  { key: 'name', type: 'text', label: 'Name', max: 50, validate: 'required' },
                  { key: 'role', type: 'text', label: 'Relationship', max: 50, placeholder: 'e.g. Bapa pengantin' },
                  { key: 'phone', type: 'tel', label: 'Phone (international format)', max: 20, validate: 'phone', placeholder: '+673 712 3456' },
                ],
              },
            ],
          },
        ];

      case 'closing':
        return [
          {
            title: 'Closing',
            fields: [
              { type: 'text', path: 'content.closing.heading', label: 'Heading', max: 60 },
              { type: 'textarea', path: 'content.closing.message', label: 'Thank-you message', rows: 4, max: 500 },
              { type: 'textarea', path: 'content.closing.doa', label: 'Doa', rows: 4, max: 500 },
              { type: 'textarea', path: 'content.closing.signoff', label: 'Sign-off', rows: 2, max: 160 },
              { type: 'toggle', path: 'content.closing.showHashtag', label: 'Show hashtag' },
            ],
          },
        ];

      case 'theme':
        return [
          { title: 'Template', desc: 'Switching keeps all your wording and photos, and can be undone.', fields: [{ type: 'templates' }] },
          {
            title: 'Colours',
            fields: [
              { type: 'palettes' },
              { type: 'color', path: 'theme.primary', label: 'Primary — headings & buttons' },
              { type: 'color', path: 'theme.accent', label: 'Accent — ornaments & details' },
              { type: 'color', path: 'theme.background', label: 'Background' },
              { type: 'color', path: 'theme.surface', label: 'Alternate sections & cards' },
              { type: 'color', path: 'theme.text', label: 'Text' },
            ],
          },
          {
            title: 'Typography',
            fields: [
              { type: 'font', path: 'theme.scriptFont', label: 'Couple names' },
              { type: 'font', path: 'theme.displayFont', label: 'Headings' },
              { type: 'font', path: 'theme.bodyFont', label: 'Body text' },
              { type: 'range', path: 'theme.fontScale', label: 'Overall text size', min: 0.85, max: 1.2, step: 0.01, fmt: 'pct' },
            ],
          },
          {
            title: 'Opening & motion',
            fields: [
              { type: 'select', feature: 'effects', path: 'theme.opening', label: 'Opening sequence', options: Templates.OPENINGS, hint: 'Guests first see the monogram, names, date and their own name, then tap the open button.' },
              { type: 'toggle', feature: 'effects', lockNote: false, path: 'theme.motion.enabled', label: 'Animations', rerender: true, hint: 'Turn off for a still, classic card. Reduced-motion settings are always respected.' },
              {
                type: 'row', feature: 'effects', lockNote: false, showIf: (pp) => pp.theme.motion && pp.theme.motion.enabled !== false,
                fields: [
                  { type: 'select', path: 'theme.motion.speed', label: 'Speed', options: Templates.SPEEDS },
                  { type: 'select', path: 'theme.motion.intensity', label: 'Intensity', options: Templates.INTENSITIES },
                ],
              },
              { type: 'custom', feature: 'effects', lockNote: false, html: animAllHTML, showIf: (pp) => pp.theme.motion && pp.theme.motion.enabled !== false },
              { type: 'select', feature: 'effects', lockNote: false, path: 'theme.effect', label: 'Decorative particles', options: Templates.EFFECTS },
              { type: 'toggle', path: 'theme.decor', label: 'Decorative animations', hint: 'Foil shimmer, the opening button’s glow and other gentle accents.' },
              { type: 'toggle', path: 'theme.foil', label: 'Gold foil names', hint: 'Shimmering gold lettering for the couple’s names.' },
              { type: 'toggle', path: 'theme.paper', label: 'Paper texture', hint: 'A soft printed-paper grain over the whole card.' },
            ],
          },
          {
            title: 'Reset',
            desc: 'Restore the template’s original colours, fonts and every section’s style.',
            fields: [{ type: 'actions', buttons: [{ action: 'reset-theme', icon: 'rotate-ccw', label: 'Reset to template defaults' }] }],
          },
        ];

      case 'music':
        return [
          { title: 'Background music', feature: 'song', fields: [{ type: 'custom', html: musicModeHTML }] },
          {
            title: 'Music library',
            showIf: (pp) => allowed('song') && pp.music.enabled && !['upload', 'youtube', 'soundcloud', 'audiocom'].includes(pp.music.source),
            fields: [
              { type: 'custom', html: musicLibraryHTML },
              {
                type: 'note', icon: 'info',
                html: 'The catalogue is ready; recordings are being licensed. Tracks marked <strong>Coming soon</strong> become selectable once their audio is added. Classical titles are public-domain compositions, so any recording still needs its own licence. Until then, choose <strong>Upload</strong>.',
              },
            ],
          },
          {
            title: 'YouTube song',
            desc: 'Paste the song’s YouTube link, then choose which part plays.',
            showIf: (pp) => allowed('song') && pp.music.enabled && pp.music.source === 'youtube',
            fields: [
              { type: 'url', path: 'music.youtubeUrl', label: 'YouTube link', validate: 'youtube', placeholder: 'https://youtu.be/…', rerender: true },
              {
                type: 'row',
                fields: [
                  { type: 'text', path: 'music.ytStart', label: 'Start at', validate: 'clock', placeholder: '0:00', max: 8 },
                  { type: 'text', path: 'music.ytEnd', label: 'End at', validate: 'clock', placeholder: 'End of song', max: 8 },
                ],
              },
              {
                type: 'note', icon: 'info',
                html: 'Use minutes:seconds, e.g. <strong>0:45</strong> to <strong>2:10</strong>. Leave “End at” empty to play to the end. Turn on <strong>Loop the track</strong> below to repeat that part. Some videos block playback on other websites; if yours won’t play, try another upload of the same song.',
              },
            ],
          },
          {
            title: 'SoundCloud song',
            desc: 'Paste the song’s SoundCloud link, then choose which part plays.',
            showIf: (pp) => allowed('song') && pp.music.enabled && pp.music.source === 'soundcloud',
            fields: [
              { type: 'url', path: 'music.soundcloudUrl', label: 'SoundCloud link', validate: 'soundcloud', placeholder: 'https://soundcloud.com/artist/song', rerender: true },
              {
                type: 'row',
                fields: [
                  { type: 'text', path: 'music.ytStart', label: 'Start at', validate: 'clock', placeholder: '0:00', max: 8 },
                  { type: 'text', path: 'music.ytEnd', label: 'End at', validate: 'clock', placeholder: 'End of song', max: 8 },
                ],
              },
              {
                type: 'note', icon: 'info',
                html: 'In SoundCloud, tap <strong>Share</strong> then <strong>Copy link</strong>. Use a single track, not a playlist or profile. Times are minutes:seconds, e.g. <strong>0:45</strong> to <strong>2:10</strong>. Some tracks block playback on other websites or play only a 30-second preview; use the test button below to check yours.',
              },
            ],
          },
          {
            title: 'audio.com song',
            desc: 'Shows a small music player below your cover.',
            showIf: (pp) => allowed('song') && pp.music.enabled && pp.music.source === 'audiocom',
            fields: [
              { type: 'textarea', path: 'music.audiocomEmbed', label: 'Embed code', validate: 'audiocom', rows: 5, max: 2000, placeholder: '<iframe src="https://audio.com/embed/…' },
              {
                type: 'note', icon: 'info',
                html: 'On audio.com, open the song, tap <strong>Share</strong> then <strong>Embed</strong>, and paste the whole code here. Guests press play themselves: audio.com songs can’t start automatically, loop or fade. Use the full-screen preview to try it.',
              },
            ],
          },
          { title: 'Your audio', showIf: (pp) => allowed('song') && pp.music.enabled && pp.music.source === 'upload', fields: [{ type: 'audio' }] },
          {
            title: 'Playback',
            showIf: (pp) => allowed('song') && pp.music.enabled && pp.music.source !== 'audiocom',
            fields: [
              { type: 'custom', html: playerHTML },
              { type: 'range', path: 'music.volume', label: 'Volume', min: 0.1, max: 1, step: 0.05, fmt: 'pct' },
              { type: 'toggle', path: 'music.loop', label: 'Loop the track' },
              { type: 'toggle', path: 'music.fade', label: 'Fade in and out', rerender: true, hint: 'Music rises gently at the start, fades out before the end, and fades back in each time it loops.' },
              { type: 'range', path: 'music.fadeIn', label: 'Opening fade', min: 0.5, max: 8, step: 0.5, fmt: 'sec', showIf: (pp) => pp.music.fade !== false },
              { type: 'range', path: 'music.fadeOut', label: 'Ending fade', min: 0.5, max: 8, step: 0.5, fmt: 'sec', showIf: (pp) => pp.music.fade !== false },
              {
                type: 'actions',
                buttons: [
                  {
                    action: 'music-test', icon: 'headphones', label: () => (Music.state === 'playing' ? 'Stop test' : 'Test as a guest hears it'),
                    showIf: (pp) => Invitation.musicPlayable(pp),
                  },
                ],
              },
            ],
          },
        ];
      default:
        return [];
    }
  }

  function styleSchema(id) {
    const base = `sections.${id}.style`;
    return [
      {
        title: 'Visibility',
        showIf: () => id !== 'cover',
        fields: [{ type: 'toggle', path: `sections.${id}.visible`, label: 'Show this section', hint: 'Hidden sections keep their content.' }],
      },
      {
        title: 'Layout',
        fields: [
          {
            type: 'seg', path: `${base}.align`, label: 'Text alignment',
            options: [
              { value: 'left', label: 'Left', icon: 'align-left', iconOnly: true },
              { value: 'center', label: 'Centre', icon: 'align-center', iconOnly: true },
              { value: 'right', label: 'Right', icon: 'align-right', iconOnly: true },
              { value: 'justify', label: 'Justify', icon: 'align-justify', iconOnly: true },
            ],
          },
          { type: 'range', path: `${base}.spacing`, label: 'Section spacing', min: 16, max: 128, step: 4, fmt: 'px', showIf: () => id !== 'cover' },
        ],
      },
      {
        title: 'Text',
        fields: [
          { type: 'range', path: `${base}.fontScale`, label: 'Text size', min: 0.7, max: 1.5, step: 0.01, fmt: 'pct' },
          { type: 'range', path: `${base}.lineHeight`, label: 'Line spacing', min: 0.95, max: 2.4, step: 0.05, fmt: 'lh', hint: 'Space between lines of text. All the way left keeps the design’s spacing.' },
          { type: 'range', path: `${base}.letterSpacing`, label: 'Letter spacing', min: 0, max: 0.3, step: 0.01, fmt: 'ls', hint: 'Space between letters. All the way left keeps the design’s spacing.' },
          { type: 'font', path: `${base}.headingFont`, label: 'Heading font', allowDefault: true },
          { type: 'font', path: `${base}.bodyFont`, label: 'Body text font', allowDefault: true },
          { type: 'font', path: `${base}.scriptFont`, label: 'Names font', allowDefault: true, hint: 'Used for the couple’s names in this section.' },
        ],
      },
      {
        title: 'Background',
        fields: [
          {
            type: 'seg', path: `${base}.bgType`, label: 'Background', rerender: true,
            options: [{ value: 'default', label: 'Template' }, { value: 'color', label: 'Colour' }, { value: 'image', label: 'Image' }],
          },
          { type: 'color', path: `${base}.bgColor`, label: 'Background colour', showIf: (pp) => pp.sections[id].style.bgType === 'color', hint: 'Text switches to light or dark automatically if needed.' },
          { type: 'image', path: `${base}.bgImageId`, label: 'Background image', maxPx: 1800, showIf: (pp) => pp.sections[id].style.bgType === 'image' },
          { type: 'range', path: `${base}.overlay`, label: 'Overlay strength', min: 0, max: 0.95, step: 0.05, fmt: 'pct', showIf: (pp) => pp.sections[id].style.bgType === 'image', hint: 'A wash of the background colour keeps text readable.' },
        ],
      },
      {
        title: 'Entrance animation',
        feature: 'effects',
        fields: [
          { type: 'select', path: `${base}.animation`, label: 'Animation', options: Templates.ANIMATIONS },
          { type: 'actions', buttons: [{ action: 'replay', icon: 'play', label: 'Preview animation' }] },
        ],
      },
      {
        title: 'Reset',
        fields: [{ type: 'actions', buttons: [{ action: 'reset-style', icon: 'rotate-ccw', label: 'Reset section style' }] }],
      },
    ];
  }

  /* ======================================================================
     Live preview & device frames
     ====================================================================== */
  let previewFrame = 0;
  function schedulePreview() {
    if (previewFrame) return;
    previewFrame = requestAnimationFrame(() => {
      previewFrame = 0;
      renderPreview();
    });
  }

  function renderPreview({ reset = false } = {}) {
    if (!el.screen) return;
    Invitation.mount(el.screen, S.project, {
      mode: 'editor',
      scrollRoot: el.screen,
      selected: isSection(S.selected) ? S.selected : null,
      onSelect: (id) => {
        select(id, { scroll: false });
        if (isMobile()) setMview('edit');
      },
      idPrefix: 'ed',
      reset,
    });
    const url = $('#dev-url');
    if (url) url.textContent = 'yourjemputan.com/invite/' + (S.project.slug || 'jemputan');
  }

  function buildDevice() {
    const mobile = S.device === 'mobile';
    el.stage.innerHTML = mobile
      ? `<div class="device-sizer" id="sizer"><div class="device device--mobile" id="device"><div class="device__screen"><div class="device__island" aria-hidden="true"></div><div class="device__scroll" id="screen" tabindex="0" aria-label="Invitation preview"></div></div></div></div>`
      : `<div class="device-sizer" id="sizer"><div class="device device--desktop" id="device"><div class="device__bar" aria-hidden="true"><div class="device__dots"><i></i><i></i><i></i></div><div class="device__url"><i data-lucide="lock"></i><span id="dev-url"></span></div></div><div class="device__screen"><div class="device__scroll" id="screen" tabindex="0" aria-label="Invitation preview"></div></div></div></div>`;
    el.screen = $('#screen');
    fitDevice();
    renderPreview({ reset: true });
    icons();
  }

  function fitDevice() {
    const sizer = $('#sizer');
    const device = $('#device');
    if (!sizer || !device) return;
    const W = Math.max(200, el.stage.clientWidth - 40);
    const H = Math.max(200, el.stage.clientHeight - 40);
    let s;
    if (S.device === 'mobile') {
      s = Math.min(1, W / 414, H / 860);
      device.style.width = '414px';
      device.style.height = '860px';
      sizer.style.width = 414 * s + 'px';
      sizer.style.height = 860 * s + 'px';
    } else {
      const dw = 1280;
      s = Math.min(1, W / dw);
      device.style.width = dw + 'px';
      device.style.height = H / s + 'px';
      sizer.style.width = dw * s + 'px';
      sizer.style.height = H + 'px';
    }
    device.style.transform = `scale(${s})`;
    S.scale = s;
    if (el.screen) el.screen.style.setProperty('--inv-vh', el.screen.clientHeight + 'px');
    el.meta.textContent = `${S.device === 'mobile' ? 'Mobile · 390 px' : 'Desktop · 1280 px'} · ${Math.round(s * 100)}%`;
  }

  function setDevice(d) {
    if (S.device === d) return;
    S.device = d;
    renderToolbar();
    buildDevice();
  }

  /* ======================================================================
     Selection & mobile views
     ====================================================================== */
  const isMobile = () => window.matchMedia('(max-width: 960px)').matches;

  function select(id, { scroll = true } = {}) {
    if (!isSection(id) && !SETUP[id]) return;
    const changedSel = S.selected !== id;
    S.selected = id;
    if (!isSection(id)) S.tab = 'content';
    $$('[data-select]', el.left).forEach((b) => b.setAttribute('aria-current', String(b.dataset.select === id)));
    if (changedSel) renderRight();
    if (el.screen) {
      $$('.inv-sec', el.screen).forEach((s) => s.classList.toggle('is-selected', s.dataset.sec === id));
      if (scroll && isSection(id)) Invitation.scrollTo(el.screen, id);
    }
  }

  function setMview(v) {
    S.mview = v;
    el.studio.dataset.mview = v;
    $$('[data-mview]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mview === v)));
    if (v === 'preview') requestAnimationFrame(fitDevice);
  }

  /* ======================================================================
     Section operations
     ====================================================================== */
  function toggleVisibility(id) {
    if (!secAllowed(id)) return upgradePrompt(id);
    mutate((p) => {
      p.sections[id].visible = !p.sections[id].visible;
    });
    const m = Model.SECTIONS[id];
    UI.toast(`${m.label} ${S.project.sections[id].visible ? 'shown' : 'hidden'}.`, { type: 'info', actionLabel: 'Undo', onAction: undo, duration: 2800 });
  }

  /** A locked section was clicked: offer the package that includes it. */
  async function upgradePrompt(id) {
    const feature = SK.Plans.sectionFeature(id);
    const pl = SK.Plans.minPlanFor(feature);
    if (!pl) return;
    const ok = await UI.confirm({
      title: `Upgrade to ${pl.name}?`,
      message: `${SK.Plans.featureLabel(feature)} is included in the ${pl.name} package (${SK.Plans.price(pl.id)}). You only pay when you publish.`,
      confirmText: `Upgrade to ${pl.name}`,
    });
    if (ok) upgradeTo(pl.id);
  }

  function moveSection(id, dir) {
    const ok = mutate(
      (p) => {
        const i = p.order.indexOf(id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= p.order.length) return false;
        [p.order[i], p.order[j]] = [p.order[j], p.order[i]];
      },
      { panel: false }
    );
    if (ok) {
      const h = $(`[data-id="${id}"] [data-handle]`, el.left);
      if (h) h.focus();
    }
  }

  function startDrag(e, handle) {
    if (e.button !== undefined && e.button !== 0) return;
    const li = handle.closest('li');
    const list = li.parentElement;
    e.preventDefault();
    try {
      handle.setPointerCapture(e.pointerId);
    } catch (err) {
      /* older browsers */
    }
    li.classList.add('is-dragging');
    const start = [...list.children].map((x) => x.dataset.id).join();
    const move = (ev) => {
      const y = ev.clientY;
      const others = [...list.children].filter((x) => x !== li);
      const before = others.find((sib) => {
        const r = sib.getBoundingClientRect();
        return y < r.top + r.height / 2;
      });
      if (before) {
        if (li.nextElementSibling !== before) list.insertBefore(li, before);
      } else if (list.lastElementChild !== li) list.appendChild(li);
    };
    const up = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', up);
      handle.removeEventListener('pointercancel', up);
      li.classList.remove('is-dragging');
      const order = [...list.children].map((x) => x.dataset.id);
      if (order.join() !== start) {
        mutate((p) => {
          p.order = order;
        }, { panel: false });
        UI.toast('Section order updated.', { type: 'success', actionLabel: 'Undo', onAction: undo, duration: 2600 });
      }
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up);
    handle.addEventListener('pointercancel', up);
  }

  /* ======================================================================
     Uploads
     ====================================================================== */
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Couldn’t read “${file.name}”. Try a JPG or PNG.`));
      img.src = URL.createObjectURL(file);
    });
  }

  /** Validate, downscale and re-encode an image before storing it. */
  async function storeImage(file, maxPx, { alpha = false } = {}) {
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) throw new Error(`“${file.name}” isn’t a supported image. Use JPG, PNG or WebP.`);
    if (file.size > IMG_MAX_BYTES) throw new Error(`“${file.name}” is larger than 15 MB.`);
    let src;
    try {
      src = await createImageBitmap(file);
    } catch (e) {
      src = await loadImage(file);
    }
    const w = src.width;
    const h = src.height;
    const s = Math.min(1, maxPx / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * s);
    canvas.height = Math.round(h * s);
    const ctx = canvas.getContext('2d');
    if (!alpha) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    const keyed = alpha && Invitation.knockOutWhite(ctx, canvas.width, canvas.height);
    // Logos keep their transparent background (PNG); photos become compact JPEGs
    const blob = await new Promise((r) => (alpha ? canvas.toBlob(r, 'image/png') : canvas.toBlob(r, 'image/jpeg', 0.84)));
    const out = blob && (keyed || blob.size < file.size || s < 1) ? blob : file;
    return Assets.put(out, { name: file.name });
  }

  async function onImageFiles(zone, files) {
    const list = [...files];
    if (!list.length) return;
    const kind = zone.dataset.drop;
    zone.classList.add('is-busy');
    try {
      if (kind === 'image') {
        const path = zone.dataset.path;
        const id = await storeImage(list[0], +zone.dataset.max || 1600, { alpha: zone.dataset.alpha === '1' });
        commit(path, id, { coalesce: false, panel: true });
        UI.toast('Image uploaded.');
      } else if (kind === 'gallery') {
        const photos = S.project.content.gallery.photos;
        const room = Model.LIMITS.gallery - photos.length;
        if (room <= 0) {
          UI.toast(`The gallery holds up to ${Model.LIMITS.gallery} photos. Remove one to add more.`, { type: 'warning' });
          return;
        }
        const ids = [];
        const errors = [];
        for (const f of list.slice(0, room)) {
          try {
            ids.push(await storeImage(f, 1400));
          } catch (err) {
            errors.push(err.message);
          }
        }
        if (ids.length)
          mutate((p) => {
            ids.forEach((id) => p.content.gallery.photos.push({ id: uid('ph'), assetId: id, sample: null }));
          }, { left: false });
        if (errors.length) UI.toast(errors[0], { type: 'error', duration: 5000 });
        if (list.length > room) UI.toast(`Added ${ids.length} — the gallery holds up to ${Model.LIMITS.gallery} photos.`, { type: 'warning' });
        else if (ids.length) UI.toast(`${ids.length} photo${ids.length > 1 ? 's' : ''} added.`);
      }
    } catch (err) {
      UI.toast(err.message || 'Upload failed.', { type: 'error', duration: 5000 });
    } finally {
      if (zone.isConnected) zone.classList.remove('is-busy');
    }
  }

  async function onAudioFile(file, zone) {
    if (!file) return;
    if (!/^audio\//.test(file.type)) return UI.toast('Please choose an audio file (MP3, M4A, OGG or WAV).', { type: 'error' });
    if (file.size > AUDIO_MAX_BYTES) return UI.toast('Audio files must be 10 MB or smaller.', { type: 'error' });
    if (zone) zone.classList.add('is-busy');
    try {
      const id = await Assets.put(file, { name: file.name });
      Music.stop();
      mutate((p) => {
        p.music.assetId = id;
        p.music.source = 'upload';
      }, { left: false });
      UI.toast('Audio uploaded.');
    } catch (e) {
      UI.toast((e && e.message) || 'The audio file could not be stored.', { type: 'error', duration: 5000 });
    } finally {
      if (zone && zone.isConnected) zone.classList.remove('is-busy');
    }
  }

  /* ======================================================================
     Panel interactions
     ====================================================================== */
  function showFieldError(input, msg) {
    const err = document.getElementById(input.id + '-err');
    if (err) err.textContent = msg;
    if (msg) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function readValue(t) {
    if (t.dataset.kind === 'bool') return t.checked;
    if (t.dataset.kind === 'num') return parseFloat(t.value);
    return t.value;
  }

  function onPanelInput(e) {
    const t = e.target;
    if (t.hasAttribute('data-music-search')) {
      S.musicQuery = t.value;
      const list = document.getElementById('mlib-list');
      if (list) {
        list.innerHTML = musicListHTML();
        icons();
        loadDurations();
      }
      return;
    }
    if (t.hasAttribute('data-music-seek')) {
      Music.seek(+t.value / 1000);
      t.style.setProperty('--pct', +t.value / 10 + '%');
      return;
    }
    const path = t.dataset.path;
    if (!path || t.type === 'radio' || t.type === 'checkbox' || t.tagName === 'SELECT' || t.type === 'file') return;

    if (t.type === 'color') {
      const txt = document.getElementById(t.dataset.colorPair);
      if (txt) {
        txt.value = t.value.toUpperCase();
        showFieldError(txt, '');
      }
      commit(path, t.value.toLowerCase());
      return;
    }
    if (t.dataset.validate === 'hex') {
      let v = t.value.trim();
      if (v && v[0] !== '#') v = '#' + v;
      const msg = Validate.hex(v);
      showFieldError(t, msg);
      if (msg) return;
      const picker = t.parentElement.querySelector('input[type="color"]');
      if (picker) picker.value = v.toLowerCase();
      commit(path, v.toLowerCase());
      return;
    }
    if (t.dataset.validate) showFieldError(t, Validate[t.dataset.validate](t.value));
    if (t.type === 'range') {
      const out = document.getElementById(t.id + '-out');
      const v = parseFloat(t.value);
      if (out) out.textContent = rangeFmt({ fmt: t.dataset.fmt }, v);
      t.style.setProperty('--pct', ((v - +t.min) / (+t.max - +t.min)) * 100 + '%');
      if (path === 'music.volume') Music.setVolume(v);
    }
    const value = readValue(t);
    if (path === 'name') el.name.value = value;
    if (t.hasAttribute('data-label-field')) {
      const li = t.closest('.li');
      if (li) li.querySelector('.li__label').textContent = value || li.dataset.fallback;
    }
    commit(path, value, { left: /brideNick$/.test(path) });
  }

  function onPanelChange(e) {
    const t = e.target;
    if (t.dataset.file) return onFileInput(t);
    if (t.dataset.actionChange === 'toggle-vis') return toggleVisibility(S.selected);
    const path = t.dataset.path;
    if (!path) return;
    if (!(t.type === 'radio' || t.type === 'checkbox' || t.tagName === 'SELECT')) {
      if (path === 'name' && !t.value.trim()) {
        el.name.value = t.value = 'Untitled invitation';
        commit('name', t.value, { coalesce: false });
      }
      if (t.hasAttribute('data-rerender')) renderRight({ keepScroll: true });
      return;
    }
    if (t.type === 'radio' && !t.checked) return;
    const value = readValue(t);
    const isVis = /^sections\.\w+\.visible$/.test(path) || path === 'plan';
    commit(path, value, { coalesce: false, left: isVis, panel: !!t.dataset.rerender || isVis });
    if (t.tagName === 'SELECT' && t.classList.contains('sk-select') && /Font$/.test(path)) t.style.fontFamily = Templates.fontStack(value);
    if (/\.style\.animation$/.test(path)) setTimeout(() => Invitation.replay(el.screen, S.selected), 60);
    if (path === 'language') {
      const name = value === 'en' ? 'English' : 'Bahasa Melayu';
      UI.toast(`Labels and dates now in ${name}.`, {
        type: 'info',
        actionLabel: 'Also switch wording',
        duration: 7000,
        onAction: () => {
          mutate((p) => Model.applyWording(p, value));
          UI.toast('Wording updated.', { actionLabel: 'Undo', onAction: undo });
        },
      });
    }
    if (path === 'music.enabled' && !value) Music.stop();
    if (path === 'music.source' || path === 'music.soundcloudUrl' || path === 'music.trackId') Music.stop();
  }

  function onFileInput(input) {
    const files = input.files;
    if (!files || !files.length) return;
    const kind = input.dataset.file;
    if (kind === 'audio') onAudioFile(files[0], input.closest('[data-drop]'));
    else onImageFiles(input.closest('[data-drop]'), files);
    input.value = '';
  }

  async function onPanelClick(e) {
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      S.tab = tab.dataset.tab;
      renderRight();
      const b = $(`[data-tab="${S.tab}"]`, el.right);
      if (b) b.focus();
      return;
    }
    const b = e.target.closest('[data-action]');
    if (!b) return;
    if (b.closest('summary') || b.closest('label')) e.preventDefault();
    const action = b.dataset.action;
    const arg = b.dataset.arg;
    const idx = +b.dataset.index;
    const p = S.project;

    switch (action) {
      case 'go':
        S.tab = 'content';
        select(arg);
        if (isMobile()) setMview('edit');
        {
          const body = $('.pr__body', el.right);
          if (body) body.scrollTop = 0;
        }
        return;
      case 'mview':
        setMview(arg);
        return;
      case 'publish-now':
        publish();
        return;
      case 'upgrade':
        upgradeTo(arg);
        return;
      case 'img-pick':
      case 'gal-pick':
      case 'audio-pick': {
        const zone = b.closest('.fld, .fg') || el.right;
        const input = $('input[type="file"]', zone);
        if (input) input.click();
        return;
      }
      case 'img-remove':
        commit(arg, null, { coalesce: false, panel: true });
        UI.toast('Image removed.', { type: 'info', actionLabel: 'Undo', onAction: undo });
        return;
      case 'gal-remove':
        mutate((pp) => {
          pp.content.gallery.photos.splice(idx, 1);
        }, { left: false });
        UI.toast('Photo removed.', { type: 'info', actionLabel: 'Undo', onAction: undo });
        return;
      case 'gal-move':
        mutate((pp) => {
          const a = pp.content.gallery.photos;
          const j = idx + +arg;
          if (j < 0 || j >= a.length) return false;
          [a[idx], a[j]] = [a[j], a[idx]];
        }, { left: false });
        return;
      case 'gal-clear-samples':
        mutate((pp) => {
          pp.content.gallery.photos = pp.content.gallery.photos.filter((x) => !x.sample);
        }, { left: false });
        UI.toast('Sample photos removed.', { type: 'info', actionLabel: 'Undo', onAction: undo });
        return;
      case 'audio-remove':
        Music.stop();
        mutate((pp) => {
          pp.music.assetId = null;
        }, { left: false });
        return;
      case 'list-add': {
        const def = S.listDefs[arg];
        const items = getPath(p, arg);
        if (!def || items.length >= def.max) return;
        const item = def.newItem(p);
        S.openItems.add(item.id);
        mutate((pp) => {
          getPath(pp, arg).push(item);
        }, { left: false });
        const li = $(`[data-item="${item.id}"] input, [data-item="${item.id}"] textarea`, el.right);
        if (li) li.focus();
        return;
      }
      case 'list-remove': {
        const items = getPath(p, arg);
        const def = S.listDefs[arg];
        const label = (items[idx] && def && items[idx][def.labelKey]) || 'this item';
        const ok = await UI.confirm({ title: 'Remove item?', message: `“${label}” will be removed from the invitation.`, confirmText: 'Remove', danger: true });
        if (!ok) return;
        mutate((pp) => {
          getPath(pp, arg).splice(idx, 1);
        }, { left: false });
        UI.toast('Item removed.', { type: 'info', actionLabel: 'Undo', onAction: undo });
        return;
      }
      case 'list-move':
        mutate((pp) => {
          const a = getPath(pp, arg);
          const j = idx + +b.dataset.dir;
          if (j < 0 || j >= a.length) return false;
          [a[idx], a[j]] = [a[j], a[idx]];
        }, { left: false });
        return;
      case 'list-toggle':
        mutate((pp) => {
          const it = getPath(pp, arg)[idx];
          it.visible = it.visible === false;
        }, { left: false });
        return;
      case 'template': {
        if (arg === p.templateId) return;
        const prev = Templates.get(p.templateId).name;
        Music.stop();
        mutate((pp) => Templates.applyTemplate(pp, arg));
        UI.toast(`Switched to ${Templates.get(arg).name}.`, { actionLabel: `Back to ${prev}`, onAction: undo, duration: 5000 });
        return;
      }
      case 'palette': {
        const pl = Templates.PALETTES[+arg];
        if (!pl) return;
        mutate((pp) => {
          ['primary', 'accent', 'background', 'surface', 'text'].forEach((k) => (pp.theme[k] = pl[k]));
        });
        UI.toast(`${pl.name} palette applied.`, { actionLabel: 'Undo', onAction: undo });
        return;
      }
      case 'reset-theme': {
        const tpl = Templates.get(p.templateId);
        const ok = await UI.confirm({
          title: 'Reset to template defaults?',
          message: `Colours, fonts and every section’s style return to the original ${tpl.name} design. Your wording, photos and section order stay. You can undo this.`,
          confirmText: 'Reset',
        });
        if (!ok) return;
        mutate((pp) => Templates.applyTemplate(pp, pp.templateId));
        UI.toast('Theme reset to template defaults.', { actionLabel: 'Undo', onAction: undo });
        return;
      }
      case 'reset-style': {
        const ok = await UI.confirm({ title: 'Reset section style?', message: 'Alignment, spacing, text size, background and animation return to the template defaults for this section.', confirmText: 'Reset' });
        if (!ok) return;
        mutate((pp) => {
          pp.sections[S.selected].style = Templates.defaultStyle(pp.templateId, S.selected);
        });
        UI.toast('Section style reset.', { actionLabel: 'Undo', onAction: undo });
        return;
      }
      case 'replay':
        Invitation.scrollTo(el.screen, S.selected);
        setTimeout(() => Invitation.replay(el.screen, S.selected), 350);
        return;
      case 'apply-wording': {
        const lang = p.language;
        const ok = await UI.confirm({
          title: lang === 'en' ? 'Use English wording?' : 'Use Bahasa Melayu wording?',
          message: 'Greetings, headings, invitation message and closing words will be replaced with the default text. Names, dates and places stay. You can undo this.',
          confirmText: 'Replace wording',
        });
        if (!ok) return;
        mutate((pp) => Model.applyWording(pp, lang));
        UI.toast('Wording updated.', { actionLabel: 'Undo', onAction: undo });
        return;
      }
      case 'maps-from-address': {
        const l = p.content.location;
        const q = [l.venue, l.address].filter(Boolean).join(', ').replace(/\s+/g, ' ').trim();
        if (!q) return UI.toast('Add the venue name or address first.', { type: 'warning' });
        mutate((pp) => {
          pp.content.location.mapsUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
          pp.content.location.wazeUrl = 'https://waze.com/ul?q=' + encodeURIComponent(q) + '&navigate=yes';
        }, { left: false });
        UI.toast('Map links created from the address.');
        return;
      }
      case 'track-preview': {
        const tr = SK.MusicLibrary.find(arg);
        if (!tr || !tr.src) return;
        const same = Music.current && Music.current.key === arg;
        if (same && Music.state === 'playing') Music.pause();
        else if (same && Music.state === 'paused') Music.resume();
        else Music.playUrl(tr.src, { key: arg, volume: p.music.volume, loop: false, fade: true });
        return;
      }
      case 'track-select':
        mutate((pp) => {
          pp.music.trackId = arg;
          pp.music.source = 'library';
          pp.music.enabled = true;
        }, { left: false });
        return;
      case 'music-mode':
        Music.stop(true);
        mutate((pp) => {
          if (arg === 'none') pp.music.enabled = false;
          else {
            pp.music.enabled = true;
            pp.music.source = arg;
          }
        }, { left: false });
        return;
      case 'music-cat':
        S.musicCat = arg || '';
        renderRight({ keepScroll: true });
        return;
      case 'player-toggle':
        if (Music.state === 'playing') Music.pause();
        else if (Music.state === 'paused') Music.resume();
        return;
      case 'music-test':
        if (Music.state === 'playing') Music.stop();
        else Music.play({ music: Object.assign({}, p.music, { enabled: true }) });
        return;
      case 'apply-anim-all': {
        const sel = document.getElementById('anim-all');
        if (!sel) return;
        const v = sel.value;
        mutate((pp) => {
          Object.keys(pp.sections).forEach((k) => {
            if (k !== 'cover') pp.sections[k].style.animation = v;
          });
        }, { left: false });
        if (el.screen) el.screen.scrollTop = 0;
        renderPreview({ reset: true });
        UI.toast('Transition applied to every section.', { actionLabel: 'Undo', onAction: undo });
        return;
      }
      default:
        return;
    }
  }

  function syncMusicButtons() {
    if (S.selected !== 'music') return;
    $$('[data-action="track-preview"]', el.right).forEach((b) => {
      const on = Music.state === 'playing' && Music.current && Music.current.key === b.dataset.arg;
      if (b.dataset.on === String(on)) return;
      b.dataset.on = String(on);
      b.innerHTML = `<i data-lucide="${on ? 'pause' : 'play'}" aria-hidden="true"></i>`;
    });
    $$('[data-action="music-test"]', el.right).forEach((b) => {
      b.innerHTML = `<i data-lucide="headphones" aria-hidden="true"></i>${Music.state === 'playing' ? 'Stop test' : 'Test as a guest hears it'}`;
    });
    icons();
    updatePlayer();
  }

  /* ======================================================================
     Projects, new invitations, publishing, preview
     ====================================================================== */
  async function openProject(p) {
    Music.stop();
    S.project = Model.migrate(p);
    S.past = [];
    S.future = [];
    S.lastKey = null;
    S.openItems = new Set();
    S.lastSaved = p.updatedAt || Date.now();
    S.saveState = 'saved';
    Repo.setLastId(p.id);
    try {
      const u = new URL(location.href);
      ['new', 'plan', 'template', 'lang'].forEach((k) => u.searchParams.delete(k));
      u.searchParams.set('id', p.id);
      history.replaceState(null, '', u.href);
    } catch (e) {
      /* sandboxed contexts may block history */
    }
    await Assets.load(Model.collectAssetIds(S.project));
    if (!isSection(S.selected) && !SETUP[S.selected]) S.selected = 'details';
    renderToolbar();
    renderLeft();
    renderRight();
    renderSaveStatus();
    if (el.screen) {
      el.screen.scrollTop = 0;
      renderPreview({ reset: true });
    }
  }

  function swatch(templateId) {
    const t = Templates.get(templateId);
    const dark = t.id === 'malay-traditional' || t.id === 'islamic-classic';
    return `background:${dark ? t.theme.primary : t.theme.background};color:${dark ? t.theme.accent : t.theme.primary};font-family:${Templates.fontStack(t.theme.scriptFont)}`;
  }

  const STATUS_LABEL = { draft: 'Draft', pending: 'Awaiting activation', active: 'Live', expired: 'Expired' };
  function statusText(sm) {
    const st = sm.status || 'draft';
    if (st === 'active' && Repo.mode !== 'cloud') return 'Published';
    if (st === 'active' && sm.activation && sm.activation.expiresAt)
      return 'Live until ' + new Date(sm.activation.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return STATUS_LABEL[st] || 'Draft';
  }

  async function openProjects() {
    saveNow();
    let list = [];
    try {
      list = await Repo.list();
    } catch (e) {
      UI.toast('Could not load your invitations. ' + SK.Auth.message(e), { type: 'error' });
      return;
    }
    const where = Repo.mode === 'cloud' ? 'in your account' : 'in this browser (demo mode)';
    const body =
      `<div class="dlg-head-row"><p>${list.length} invitation${list.length === 1 ? '' : 's'} ${where}.</p>` +
      `<button type="button" class="sk-btn sk-btn--primary sk-btn--sm" data-pact="new"><i data-lucide="plus" aria-hidden="true"></i>New invitation</button></div>` +
      `<ul class="proj-list">` +
      list
        .map((sm) => {
          const t = Templates.get(sm.templateId);
          const cur = sm.id === S.project.id;
          return (
            `<li class="proj${cur ? ' is-current' : ''}"><span class="proj__sw" style="${esc(swatch(sm.templateId))}" aria-hidden="true">${esc((sm.name || 'S').charAt(0))}</span>` +
            `<span class="proj__text"><strong>${esc(sm.name || 'Untitled invitation')}</strong><small>${esc(t.name)} · ${esc(statusText(sm))} · edited ${esc(timeAgo(sm.updatedAt || Date.now()))}</small></span>` +
            `<span class="proj__tools">` +
            (cur ? `<span class="sk-badge sk-badge--gold">Editing</span>` : `<button type="button" class="sk-btn sk-btn--sm" data-pact="open" data-id="${esc(sm.id)}">Open</button>`) +
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-pact="dup" data-id="${esc(sm.id)}" aria-label="Duplicate ${esc(sm.name)}" title="Duplicate"><i data-lucide="copy" aria-hidden="true"></i></button>` +
            `<button type="button" class="sk-icon-btn sk-icon-btn--sm" data-pact="del" data-id="${esc(sm.id)}" aria-label="Delete ${esc(sm.name)}" title="Delete"><i data-lucide="trash-2" aria-hidden="true"></i></button>` +
            `</span></li>`
          );
        })
        .join('') +
      `</ul>`;

    UI.modal({
      title: 'My invitations',
      body,
      size: 'sk-modal--lg',
      actions: [{ label: 'Close', value: null }],
      onOpen: (wrap, close) => {
        wrap.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-pact]');
          if (!b) return;
          const id = b.dataset.id;
          const act = b.dataset.pact;
          if (act === 'new') {
            close(null);
            newInvitation();
          } else if (act === 'open') {
            close(null);
            await saveNow();
            const p = await Repo.get(id);
            if (!p) return UI.toast('That invitation could not be opened.', { type: 'error' });
            await openProject(p);
            UI.toast(`Opened “${p.name}”.`);
          } else if (act === 'dup') {
            close(null);
            let c = null;
            try {
              c = await Repo.duplicate(id);
            } catch (err) {
              c = null;
            }
            if (!c) return UI.toast('Could not duplicate this invitation.', { type: 'error' });
            UI.toast(`Created “${c.name}”.`, { actionLabel: 'Open copy', onAction: async () => openProject(await Repo.get(c.id)) });
            openProjects();
          } else if (act === 'del') {
            close(null);
            const sm = list.find((x) => x.id === id);
            const ok = await UI.confirm({
              title: 'Delete invitation?',
              message: `“${sm ? sm.name : 'This invitation'}” will be permanently deleted${sm && sm.status !== 'draft' ? ', and its public link will stop working' : ''}. This can’t be undone.`,
              confirmText: 'Delete',
              danger: true,
            });
            if (!ok) return openProjects();
            if (id === S.project.id) autosave.cancel();
            try {
              await Repo.remove(id);
            } catch (err) {
              return UI.toast('Could not delete. ' + SK.Auth.message(err), { type: 'error' });
            }
            if (id === S.project.id) {
              const rest = await Repo.list();
              let next = rest.length ? await Repo.get(rest[0].id) : null;
              if (!next) {
                next = Model.newProject('luxury-gold', 'ms');
                next.plan = S.project.plan || null;
                await Repo.create(next);
              }
              await openProject(next);
            }
            UI.toast('Invitation deleted.');
            openProjects();
          }
        });
      },
    });
  }

  async function newInvitation() {
    let chosen = S.project && !Templates.isHidden(S.project.templateId) ? S.project.templateId : Templates.firstVisible().id;
    let lang = 'ms';
    let planChoice = (S.project && SK.Plans.get(S.project.plan) && S.project.plan) || 'gold';
    const body =
      `<p class="sk-modal__text" style="margin-bottom:14px">Pick a starting design. It comes with sample wording you can edit, and you can switch templates at any time.</p>` +
      `<div class="tpl-grid tpl-grid--lg">${Templates.visible().map((t) => templateCard(t, t.id === chosen, 'pick-template', true)).join('')}</div>` +
      `<div class="fld" style="margin-top:16px"><span class="fld__label">Package</span>${packageCardsHTML(planChoice)}</div>` +
      `<div class="fld" style="margin-top:16px"><span class="fld__label" id="nl-l">Language</span><div class="sk-seg" role="radiogroup" aria-labelledby="nl-l">` +
      `<label><input type="radio" name="nl" value="ms" checked>Bahasa Melayu</label><label><input type="radio" name="nl" value="en">English</label></div></div>`;
    const v = await UI.modal({
      title: 'New invitation',
      size: 'sk-modal--lg',
      body,
      actions: [{ label: 'Cancel', value: null }, { label: 'Create invitation', value: 'create', variant: 'sk-btn--primary', icon: 'plus' }],
      onOpen: (wrap) => {
        mountThumbs(wrap);
        wrap.addEventListener('click', (e) => {
          const pk = e.target.closest('[data-pk]');
          if (pk) {
            planChoice = pk.dataset.pk;
            $$('[data-pk]', wrap).forEach((c) => c.setAttribute('aria-checked', String(c === pk)));
            return;
          }
          const b = e.target.closest('[data-action="pick-template"]');
          if (!b) return;
          chosen = b.dataset.arg;
          $$('[data-action="pick-template"]', wrap).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        });
        wrap.addEventListener('change', (e) => {
          if (e.target.name === 'nl') lang = e.target.value;
        });
      },
    });
    if (v !== 'create') return;
    await saveNow();
    const p = Model.newProject(chosen, lang);
    p.plan = planChoice;
    let res;
    try {
      res = await Repo.create(p);
    } catch (e) {
      res = { ok: false, error: e };
    }
    if (!res || !res.ok) UI.toast('The new invitation could not be saved yet. ' + SK.Auth.message(res && res.error), { type: 'warning', duration: 6000 });
    S.selected = 'details';
    await openProject(p);
    UI.toast(`New ${Templates.get(chosen).name} invitation created.`);
  }

  function publishedUrl() {
    try {
      const u = new URL('invitation.html', location.href);
      u.search = '';
      u.searchParams.set('id', S.project.id);
      return u.href;
    } catch (e) {
      return 'invitation.html?id=' + encodeURIComponent(S.project.id);
    }
  }

  async function publish() {
    await saveNow();
    const p = S.project;
    const issues = Model.publishIssues(p);
    if (!SK.Plans.get(p.plan)) issues.unshift({ section: 'details', message: 'Choose your package (Bronze, Silver or Gold) in Wedding details.' });
    if (issues.length) {
      await UI.modal({
        title: 'A few details are needed',
        body:
          `<p class="sk-modal__text">Fix these before publishing:</p><ul class="issue-list">` +
          issues
            .map((i) => `<li><i data-lucide="circle-alert" aria-hidden="true"></i><span>${esc(i.message)}</span><button type="button" class="sk-btn sk-btn--sm" data-go="${esc(i.section)}">Fix</button></li>`)
            .join('') +
          `</ul>`,
        actions: [{ label: 'Close', value: null }],
        onOpen: (wrap, close) =>
          wrap.addEventListener('click', (e) => {
            const b = e.target.closest('[data-go]');
            if (!b) return;
            close(null);
            S.tab = 'content';
            select(b.dataset.go);
            if (isMobile()) setMview('edit');
          }),
      });
      return;
    }
    const cloud = Repo.mode === 'cloud';
    const st = Repo.effectiveStatus(p.status, p.activation);
    const already = !!p.published;
    const intro = cloud
      ? {
          draft: 'Ready to go live? Submit your design, then send its ID to our admin on WhatsApp to pay. After payment we activate your link and set how long it stays live.',
          pending: 'Your invitation is awaiting payment and activation. Submitting again replaces the version under review — then message our admin on WhatsApp if you haven’t yet.',
          active: 'Your invitation is live. Publishing replaces what guests see with your latest changes.',
          expired: 'This invitation’s live period has ended. You can still update the saved version; contact YourJemputan to extend it.',
        }[st]
      : already
      ? 'Publishing replaces the live version with your latest changes.'
      : 'Guests will see exactly what your preview shows now. Later edits stay in your draft until you publish again.';
    const checks = cloud
      ? [
          ['circle-check', 'A frozen snapshot of this version is saved to your account'],
          st === 'active' ? ['circle-check', 'Guests see the update straight away'] : ['clock', 'Goes live once activated by YourJemputan'],
          ['link', 'Your guest link stays the same after every update'],
        ]
      : [
          ['circle-check', 'A frozen snapshot of this version is saved'],
          ['info', 'Demo mode: the link works in this browser only'],
        ];
    const body =
      `<p class="sk-modal__text">${esc(intro)}</p>` +
      (cloud ? `<p class="pay-inline">Design ID <strong>${esc(p.code)}</strong>${SK.Auth.username ? ` · @${esc(SK.Auth.username)}` : ''}</p>` : '') +
      `<ul class="check-list">${checks.map(([ic, t]) => `<li${ic !== 'circle-check' ? ' class="is-todo"' : ''}><i data-lucide="${ic}" aria-hidden="true"></i><span>${esc(t)}</span></li>`).join('')}</ul>`;
    const actions = [{ label: 'Cancel', value: null }];
    if (already) actions.push({ label: 'Unpublish', value: 'unpublish', variant: 'sk-btn--ghost' });
    actions.push({
      label: cloud ? (st === 'active' ? 'Publish update' : st === 'pending' ? 'Resubmit' : 'Submit for activation') : already ? 'Publish update' : 'Publish',
      value: 'publish',
      variant: 'sk-btn--gold',
      icon: 'send',
    });
    const v = await UI.modal({ title: cloud && st === 'draft' ? 'Submit for activation?' : already ? 'Publish changes?' : 'Publish invitation?', body, actions });

    if (v === 'unpublish') {
      const ok = await UI.confirm({
        title: 'Unpublish invitation?',
        message: 'Guests will no longer be able to open the link. Your design stays saved as a draft.' + (cloud && st === 'active' ? ' Re-activating later may need YourJemputan’s help.' : ''),
        confirmText: 'Unpublish',
        danger: true,
      });
      if (!ok) return;
      try {
        await Repo.unpublish(p);
      } catch (e) {
        return UI.toast('Could not unpublish. ' + SK.Auth.message(e), { type: 'error' });
      }
      renderToolbar();
      UI.toast('Invitation unpublished — it is a draft again.', { type: 'info' });
      return;
    }
    if (v !== 'publish') return;

    el.publish.classList.add('is-loading');
    let res;
    try {
      res = await Repo.publish(p);
    } catch (e) {
      res = { ok: false, error: e };
    }
    el.publish.classList.remove('is-loading');
    if (!res || !res.ok) {
      UI.toast('Publishing failed. ' + SK.Auth.message(res && res.error), { type: 'error', duration: 6500 });
      return;
    }
    p.updatedAt = p.publishedAt || Date.now();
    setSave('saved');
    renderToolbar();
    showShare(res.status);
  }

  function previewUrl(token) {
    try {
      const u = new URL('invitation.html', location.href);
      u.search = '';
      u.searchParams.set('preview', token);
      return u.href;
    } catch (e) {
      return 'invitation.html?preview=' + encodeURIComponent(token);
    }
  }

  /** Share the draft (e.g. with your partner) by a private link that follows your edits. */
  async function shareDraft() {
    if (!S.project) return;
    const btn = $('#btn-share-draft');
    btn.classList.add('is-loading');
    let token;
    try {
      await saveNow();
      token = (await Repo.sharePreview(S.project)).token;
      await Repo.save(S.project); // remember the token with the draft
    } catch (e) {
      btn.classList.remove('is-loading');
      return UI.toast('Could not create the preview link. ' + SK.Auth.message(e), { type: 'error', duration: 6500 });
    }
    btn.classList.remove('is-loading');
    const cloud = Repo.mode === 'cloud';
    const url = previewUrl(token);
    const [a, b] = Invitation.couplePair(S.project.content);
    const wa = 'https://wa.me/?text=' + encodeURIComponent(`Draf jemputan ${a.nick} & ${b.nick} — tengok dan bagi pendapat:\n${url}`);
    const v = await UI.modal({
      title: 'Share your draft',
      body:
        `<p class="sk-modal__text">Anyone with this link can view your draft. Perfect for your partner or family to review before you publish. It updates as you keep editing, and RSVPs and wishes are switched off.</p>` +
        `<div class="link-box"><code>${esc(url)}</code><button type="button" class="sk-btn sk-btn--sm" data-copy><i data-lucide="copy" aria-hidden="true"></i>Copy</button></div>` +
        `<div class="fld-actions"><a class="sk-btn sk-btn--sm" href="${esc(url)}" target="_blank" rel="noopener"><i data-lucide="external-link" aria-hidden="true"></i>Open preview</a>` +
        (cloud ? `<a class="sk-btn sk-btn--sm" href="${esc(wa)}" target="_blank" rel="noopener"><i data-lucide="message-circle" aria-hidden="true"></i>Share on WhatsApp</a>` : '') +
        `</div>` +
        (cloud ? '' : `<div class="fld-note fld-note--backend" style="margin-top:14px"><i data-lucide="info" aria-hidden="true"></i><div>Demo mode: this link works in this browser only.</div></div>`),
      actions: [
        { label: 'Stop sharing', value: 'stop', variant: 'sk-btn--ghost' },
        { label: 'Done', value: null, variant: 'sk-btn--primary' },
      ],
      onOpen: (wrap) =>
        wrap.addEventListener('click', async (e) => {
          if (!e.target.closest('[data-copy]')) return;
          const ok = await SK.util.copyText(url);
          UI.toast(ok ? 'Link copied.' : 'Could not copy — select the link and copy it manually.', { type: ok ? 'success' : 'error' });
        }),
    });
    if (v !== 'stop') return;
    try {
      await Repo.stopPreview(S.project);
      await Repo.save(S.project);
      UI.toast('Draft link turned off. Share again any time for a new link.', { type: 'info' });
    } catch (e) {
      UI.toast('Could not turn off the link. ' + SK.Auth.message(e), { type: 'error' });
    }
  }

  function showShare(status) {
    const url = publishedUrl();
    const cloud = Repo.mode === 'cloud';
    const live = !cloud || status === 'active';
    const [a, b] = Invitation.couplePair(S.project.content);
    const wa = 'https://wa.me/?text=' + encodeURIComponent(`Jemputan Walimatul Urus ${a.nick} & ${b.nick}\n${url}`);
    const pay = cloud && !live ? SK.Plans.paymentLink(S.project, { username: SK.Auth.username }) : '';
    UI.modal({
      title: live ? 'Your invitation is live' : 'Submitted for activation',
      body:
        `<p class="sk-modal__text">${
          live
            ? cloud
              ? 'Guests can open this link on any phone.'
              : 'The published version is saved and opens on its own, without editor controls.'
            : 'Your design is saved. To go live, send your design ID to our admin on WhatsApp and complete payment there. Once paid, we activate your link — you can keep editing anytime, even after it’s live.'
        }</p>` +
        (cloud && !live
          ? `<div class="pay-box"><span>Design ID</span><strong>${esc(S.project.code)}</strong><small>${esc(SK.Plans.get(S.project.plan) ? SK.Plans.get(S.project.plan).name + ' · ' + SK.Plans.price(S.project.plan) : 'No package chosen yet')}</small>` +
            (pay
              ? `<a class="sk-btn sk-btn--wa sk-btn--block" href="${esc(pay)}" target="_blank" rel="noopener"><i data-lucide="message-circle" aria-hidden="true"></i>Send to admin on WhatsApp</a>`
              : `<p class="fld__hint">The admin WhatsApp number isn’t set yet (js/plans.js → PAYMENT.adminWhatsApp). Share your design ID with YourJemputan to arrange payment.</p>`) +
            `</div>`
          : '') +
        `<div class="link-box"><code>${esc(url)}</code><button type="button" class="sk-btn sk-btn--sm" data-copy><i data-lucide="copy" aria-hidden="true"></i>Copy</button></div>` +
        `<div class="fld-actions"><a class="sk-btn sk-btn--sm" href="${esc(url)}" target="_blank" rel="noopener"><i data-lucide="external-link" aria-hidden="true"></i>${live ? 'Open invitation' : 'Preview your submission'}</a>` +
        (live && cloud ? `<a class="sk-btn sk-btn--sm" href="${esc(wa)}" target="_blank" rel="noopener"><i data-lucide="message-circle" aria-hidden="true"></i>Share on WhatsApp</a>` : '') +
        `</div>` +
        (cloud ? '' : `<div class="fld-note fld-note--backend" style="margin-top:14px"><i data-lucide="info" aria-hidden="true"></i><div>Demo mode: this link works in this browser only. Connect Firebase (see README) for links that work for every guest.</div></div>`),
      actions: [{ label: 'Done', value: null, variant: 'sk-btn--primary' }],
      onOpen: (wrap) =>
        wrap.addEventListener('click', async (e) => {
          const btn = e.target.closest('[data-copy]');
          if (!btn) return;
          const ok = await SK.util.copyText(url);
          UI.toast(ok ? 'Link copied.' : 'Could not copy — select the link and copy it manually.', { type: ok ? 'success' : 'error' });
        }),
    });
  }

  /* ---------- Account & sign-in ---------- */
  const GOOGLE_G =
    '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function signInGate() {
    return new Promise((resolve) => {
      const boot = $('#boot');
      boot.innerHTML =
        `<div class="sk-gate" role="dialog" aria-labelledby="gate-t"><div class="sk-gate__card">` +
        `<span class="sk-brand"><svg class="sk-brand__mark" viewBox="0 0 28 28" aria-hidden="true"><circle cx="11" cy="16" r="7" fill="none" stroke="#a8844f" stroke-width="1.8"/><circle cx="17" cy="16" r="7" fill="none" stroke="#1f1b16" stroke-width="1.8"/><path d="M14 3.5l2.4 3.2h-4.8z" fill="#a8844f"/></svg><span>YourJemputan</span></span>` +
        `<h1 id="gate-t">Sign in to start designing</h1>` +
        `<p>Your invitations are saved securely to your account, so you can continue on any device.</p>` +
        `<button type="button" class="sk-btn sk-gate__google" id="gate-google">${GOOGLE_G}<span>Continue with Google</span></button>` +
        `<p class="sk-gate__err" id="gate-err" role="alert"></p>` +
        `<a class="sk-gate__back" href="index.html">Back to home</a></div></div>`;
      const btn = $('#gate-google');
      btn.focus();
      btn.addEventListener('click', async () => {
        btn.classList.add('is-loading');
        $('#gate-err').textContent = '';
        try {
          await SK.Auth.signIn();
        } catch (e) {
          $('#gate-err').textContent = SK.Auth.message(e);
        }
        btn.classList.remove('is-loading');
      });
      const off = SK.Auth.onChange((u) => {
        if (!u) return;
        off();
        boot.innerHTML = '<div class="sk-boot__inner"><div class="sk-boot__ring"></div><span>Opening your studio…</span></div>';
        resolve(u);
      });
    });
  }

  /** Package cards (shared by the start-up gate and the new-invitation dialog). */
  function packageCardsHTML(selected) {
    return (
      `<div class="pk-grid" role="radiogroup" aria-label="Package">` +
      SK.Plans.PLANS.map((pl) => {
        const feats = SK.Plans.FEATURES.filter((f) => pl.features.includes(f.id) && !f.soon).slice(-4);
        return (
          `<button type="button" class="pk${pl.popular ? ' pk--pop' : ''}" role="radio" aria-checked="${pl.id === selected}" data-pk="${pl.id}">` +
          (pl.popular ? '<span class="pk__tag">Most popular</span>' : '') +
          `<span class="pk__name">${esc(pl.name)}</span><span class="pk__price">${esc(SK.Plans.price(pl.id))}<small> per card</small></span>` +
          `<span class="pk__blurb">${esc(pl.blurb)}</span>` +
          `<span class="pk__feats">${pl.features.length} features incl. ${feats.map((f) => esc(f.label)).join(', ')}</span>` +
          `</button>`
        );
      }).join('') +
      `</div>`
    );
  }

  /** Customers choose a package before they can design. */
  function packageGate() {
    return new Promise((resolve) => {
      const boot = $('#boot');
      let chosen = 'gold';
      boot.innerHTML =
        `<div class="sk-gate"><div class="sk-gate__card sk-gate__card--wide" role="dialog" aria-labelledby="pk-t">` +
        `<h1 id="pk-t">Choose your package</h1>` +
        `<p>Pick the package that fits your majlis. You can upgrade any time before you publish, and you only pay when you’re ready to go live.</p>` +
        packageCardsHTML(chosen) +
        `<button type="button" class="sk-btn sk-btn--primary sk-btn--block" id="pk-go">Continue with Gold</button>` +
        `<a class="sk-gate__back" href="index.html#packages">Compare packages in detail</a></div></div>`;
      const go = $('#pk-go');
      boot.addEventListener('click', function onPick(e) {
        const card = e.target.closest('[data-pk]');
        if (card) {
          chosen = card.dataset.pk;
          $$('[data-pk]', boot).forEach((c) => c.setAttribute('aria-checked', String(c === card)));
          go.textContent = 'Continue with ' + SK.Plans.get(chosen).name;
          return;
        }
        if (e.target.closest('#pk-go')) {
          boot.removeEventListener('click', onPick);
          boot.innerHTML = '<div class="sk-boot__inner"><div class="sk-boot__ring"></div><span>Opening your studio…</span></div>';
          resolve(chosen);
        }
      });
      go.focus();
    });
  }

  /** First sign-in: choose a unique username (admins identify customers by it). */
  function usernameGate() {
    return new Promise((resolve) => {
      const boot = $('#boot');
      const u = SK.Auth.user;
      const suggestion = String((u.email || '').split('@')[0] || '')
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, '')
        .replace(/^[._]+|[._]+$/g, '')
        .slice(0, 20);
      boot.innerHTML =
        `<div class="sk-gate" role="dialog" aria-labelledby="ug-t"><form class="sk-gate__card" id="ug-form" novalidate>` +
        `<h1 id="ug-t">Choose your username</h1>` +
        `<p>This is your unique YourJemputan ID. Our team uses it to find your invitations and confirm your package. It can’t be changed later.</p>` +
        `<label class="sk-gate__field" for="ug-name"><span>@</span><input id="ug-name" class="sk-input" maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(suggestion)}" aria-describedby="ug-hint ug-err" required></label>` +
        `<p class="sk-gate__hint" id="ug-hint">3–20 characters: lowercase letters, numbers, dots or underscores.</p>` +
        `<p class="sk-gate__err" id="ug-err" role="alert"></p>` +
        `<button type="submit" class="sk-btn sk-btn--primary sk-btn--block" id="ug-go"><i data-lucide="check" aria-hidden="true"></i>Save username</button>` +
        `<button type="button" class="sk-gate__back" id="ug-out">Sign out</button></form></div>`;
      icons();
      const input = $('#ug-name');
      const errEl = $('#ug-err');
      input.focus();
      input.addEventListener('input', () => {
        input.value = input.value.toLowerCase().replace(/[^a-z0-9._]/g, '');
        errEl.textContent = '';
      });
      $('#ug-out').addEventListener('click', async () => {
        await SK.Auth.signOut();
        location.href = 'index.html';
      });
      $('#ug-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        const msg = SK.Auth.validateUsername(name);
        if (msg) {
          errEl.textContent = msg;
          input.setAttribute('aria-invalid', 'true');
          return;
        }
        const btn = $('#ug-go');
        btn.classList.add('is-loading');
        try {
          await SK.Auth.claimUsername(name);
          boot.innerHTML = '<div class="sk-boot__inner"><div class="sk-boot__ring"></div><span>Opening your studio…</span></div>';
          resolve(name);
        } catch (err) {
          errEl.textContent = SK.Auth.message(err);
          input.setAttribute('aria-invalid', 'true');
        }
        btn.classList.remove('is-loading');
      });
    });
  }

  function renderAccount() {
    const b = $('#btn-account');
    if (!b) return;
    const u = SK.Auth && SK.Auth.user;
    if (u && u.photoURL) b.innerHTML = `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">`;
    else b.innerHTML = u ? `<span>${esc((u.displayName || u.email || '?').charAt(0).toUpperCase())}</span>` : '<i data-lucide="user-round" aria-hidden="true"></i>';
    b.setAttribute('aria-label', u ? 'Account: ' + (u.email || u.displayName) : 'Account');
    icons();
  }

  async function openAccount() {
    const u = SK.Auth && SK.Auth.user;
    if (!u) {
      UI.modal({
        title: 'Demo mode',
        body: '<p class="sk-modal__text">Sign-in, cloud saving and admin activation turn on once Firebase is configured in <strong>js/firebase-config.js</strong> (see the README). Until then your designs are saved in this browser only.</p>',
        actions: [{ label: 'Close', value: null, variant: 'sk-btn--primary' }],
      });
      return;
    }
    const v = await UI.modal({
      title: 'Your account',
      size: 'sk-modal--sm',
      body:
        `<div class="acct"><div class="acct__pic">${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : esc((u.displayName || '?').charAt(0))}</div>` +
        `<div><strong>${esc(u.displayName || 'Signed in')}</strong><small>@${esc(SK.Auth.username)} · ${esc(u.email || '')}</small></div></div>` +
        (SK.Auth.isAdmin ? `<a class="sk-btn sk-btn--block" href="admin.html" style="margin-top:14px"><i data-lucide="shield-check" aria-hidden="true"></i>Admin dashboard</a>` : ''),
      actions: [{ label: 'Close', value: null }, { label: 'Sign out', value: 'out', variant: 'sk-btn--danger', icon: 'log-out' }],
    });
    if (v === 'out') {
      await saveNow();
      await SK.Auth.signOut();
      location.href = 'index.html';
    }
  }

  /* ---------- Full-screen preview ---------- */
  function openPreview() {
    saveNow();
    Music.stop();
    S.fspDevice = isMobile() ? 'mobile' : S.device;
    el.fsp.hidden = false;
    document.body.classList.add('fsp-open');
    renderFsp(true);
    $('#fsp-close').focus();
  }
  function renderFsp(reset) {
    el.fsp.dataset.view = S.fspDevice;
    $$('[data-fsp-device]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.fspDevice === S.fspDevice)));
    el.fspScroll.style.setProperty('--inv-vh', el.fspScroll.clientHeight + 'px');
    Invitation.mount(el.fspScroll, S.project, { mode: 'preview', scrollRoot: el.fspScroll, reset, guest: el.fspGuest.value, idPrefix: 'pv' });
    if (reset) el.fspScroll.scrollTop = 0;
  }
  function closePreview() {
    Music.stop();
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    el.fsp.hidden = true;
    document.body.classList.remove('fsp-open');
    el.fspScroll.innerHTML = '';
    el.previewBtn.focus();
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.fsp.requestFullscreen();
    } catch (e) {
      UI.toast('Full screen isn’t available in this browser view.', { type: 'info' });
    }
  }

  function showShortcuts() {
    const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
    UI.modal({
      title: 'Keyboard shortcuts',
      size: 'sk-modal--sm',
      body:
        `<dl class="kbd-list">` +
        `<dt><kbd>${mod}</kbd> <kbd>Z</kbd></dt><dd>Undo</dd>` +
        `<dt><kbd>${mod}</kbd> <kbd>Shift</kbd> <kbd>Z</kbd></dt><dd>Redo</dd>` +
        `<dt><kbd>${mod}</kbd> <kbd>S</kbd></dt><dd>Save draft</dd>` +
        `<dt><kbd>${mod}</kbd> <kbd>Enter</kbd></dt><dd>Open full-screen preview</dd>` +
        `<dt><kbd>↑</kbd> <kbd>↓</kbd></dt><dd>Move a section (focus its drag handle)</dd>` +
        `<dt><kbd>Esc</kbd></dt><dd>Close preview or dialog</dd></dl>`,
      actions: [{ label: 'Close', value: null }],
    });
  }

  /* ======================================================================
     Wiring
     ====================================================================== */
  function bind() {
    // Toolbar
    el.name.addEventListener('input', () => {
      commit('name', el.name.value);
      const f = document.getElementById(fid('name'));
      if (f) f.value = el.name.value;
    });
    el.name.addEventListener('change', () => {
      if (!el.name.value.trim()) {
        el.name.value = 'Untitled invitation';
        commit('name', el.name.value, { coalesce: false });
      }
    });
    el.name.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') el.name.blur();
    });
    el.undo.addEventListener('click', undo);
    el.redo.addEventListener('click', redo);
    $$('[data-device]').forEach((b) => b.addEventListener('click', () => setDevice(b.dataset.device)));
    el.previewBtn.addEventListener('click', openPreview);
    $('#btn-share-draft').addEventListener('click', shareDraft);
    $('#btn-planner').addEventListener('click', openPlanner);
    $('#btn-save').addEventListener('click', () => saveNow({ manual: true }));
    el.publish.addEventListener('click', publish);
    $('#btn-projects').addEventListener('click', openProjects);
    $('#btn-help').addEventListener('click', showShortcuts);
    const home = $('#tb-home');
    if (home)
      home.addEventListener('click', async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (S.saveState === 'dirty' || S.saveState === 'saving') await saveNow();
        Music.stop();
        location.href = home.href;
      });
    const acct = $('#btn-account');
    if (acct) acct.addEventListener('click', openAccount);

    // Left panel
    el.left.addEventListener('click', (e) => {
      const vis = e.target.closest('[data-vis]');
      if (vis) return toggleVisibility(vis.dataset.vis);
      const lk = e.target.closest('[data-locked]');
      if (lk) return upgradePrompt(lk.dataset.locked);
      const s = e.target.closest('[data-select]');
      if (s) {
        select(s.dataset.select);
        if (isMobile()) setMview('edit');
      }
    });
    el.left.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-handle]');
      if (h) startDrag(e, h);
    });
    el.left.addEventListener('keydown', (e) => {
      const h = e.target.closest('[data-handle]');
      if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      moveSection(h.closest('li').dataset.id, e.key === 'ArrowUp' ? -1 : 1);
    });

    // Right panel
    el.right.addEventListener('input', onPanelInput);
    el.right.addEventListener('change', onPanelChange);
    el.right.addEventListener('click', onPanelClick);
    el.right.addEventListener(
      'toggle',
      (e) => {
        const d = e.target;
        if (!d.dataset || !d.dataset.fold) return;
        if (d.open) openGroups.add(d.dataset.fold);
        else openGroups.delete(d.dataset.fold);
      },
      true
    );
    el.right.addEventListener(
      'toggle',
      (e) => {
        const d = e.target;
        if (!d.matches || !d.matches('details[data-item]')) return;
        if (d.open) S.openItems.add(d.dataset.item);
        else S.openItems.delete(d.dataset.item);
      },
      true
    );
    el.right.addEventListener('dragover', (e) => {
      const z = e.target.closest('[data-drop]');
      if (!z) return;
      e.preventDefault();
      z.classList.add('is-over');
    });
    el.right.addEventListener('dragleave', (e) => {
      const z = e.target.closest('[data-drop]');
      if (z && !z.contains(e.relatedTarget)) z.classList.remove('is-over');
    });
    el.right.addEventListener('drop', (e) => {
      const z = e.target.closest('[data-drop]');
      if (!z) return;
      e.preventDefault();
      z.classList.remove('is-over');
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      if (z.dataset.drop === 'audio') onAudioFile(files[0], z);
      else onImageFiles(z, files);
    });

    // Canvas
    $('#cv-top').addEventListener('click', () => el.screen && el.screen.scrollTo({ top: 0, behavior: 'smooth' }));
    $('#cv-replay').addEventListener('click', () => {
      if (el.screen) el.screen.scrollTop = 0;
      renderPreview({ reset: true });
    });
    $('#cv-full').addEventListener('click', openPreview);
    new ResizeObserver(() => fitDevice()).observe(el.stage);

    // Mobile tabs
    $$('[data-mview]').forEach((b) => b.addEventListener('click', () => setMview(b.dataset.mview)));

    // Full-screen preview
    $('#fsp-close').addEventListener('click', closePreview);
    $('#fsp-full').addEventListener('click', toggleFullscreen);
    $$('[data-fsp-device]').forEach((b) =>
      b.addEventListener('click', () => {
        S.fspDevice = b.dataset.fspDevice;
        el.fsp.dataset.view = S.fspDevice;
        requestAnimationFrame(() => renderFsp(false));
      })
    );
    el.fspGuest.addEventListener('input', debounce(() => renderFsp(false), 250));
    new ResizeObserver(() => {
      if (!el.fsp.hidden) el.fspScroll.style.setProperty('--inv-vh', el.fspScroll.clientHeight + 'px');
    }).observe(el.fspScroll);

    // Global keys
    document.addEventListener('keydown', (e) => {
      if (document.querySelector('.sk-modal-backdrop')) return;
      if (e.key === 'Escape' && !el.fsp.hidden) {
        const lb = el.fspScroll.querySelector('.inv-lightbox');
        if (lb && !lb.hidden) return;
        closePreview();
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      const typing = e.target.matches('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]), textarea');
      if (k === 's') {
        e.preventDefault();
        saveNow({ manual: true });
      } else if (k === 'enter') {
        e.preventDefault();
        if (el.fsp.hidden) openPreview();
      } else if (k === 'z' && !typing && el.fsp.hidden) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (k === 'y' && !typing && el.fsp.hidden) {
        e.preventDefault();
        redo();
      }
    });

    window.addEventListener('beforeunload', () => {
      if (S.saveState === 'dirty') saveNow();
      Music.stop();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && S.saveState === 'dirty') saveNow();
    });
    Music.subscribe(syncMusicButtons);
    setInterval(() => {
      if (S.selected === 'music' && Music.current) updatePlayer();
    }, 300);
    setInterval(() => {
      if (S.saveState === 'saved') renderSaveStatus();
    }, 20000);
  }

  async function boot() {
    Object.assign(el, {
      studio: $('#studio'),
      left: $('#panel-left'),
      right: $('#panel-right'),
      stage: $('#stage'),
      meta: $('#cv-meta'),
      name: $('#inv-name'),
      status: $('#save-status'),
      pubBadge: $('#pub-badge'),
      undo: $('#btn-undo'),
      redo: $('#btn-redo'),
      previewBtn: $('#btn-preview'),
      publish: $('#btn-publish'),
      publishLabel: $('#btn-publish-label'),
      fsp: $('#fsp'),
      fspScroll: $('#fsp-scroll'),
      fspGuest: $('#fsp-guest'),
    });
    setMview(S.mview);
    await Assets.init();

    if (SK.Auth && SK.Auth.enabled) {
      await SK.Auth.ready();
      if (!SK.Auth.user) await signInGate();
      if (!SK.Auth.username) await usernameGate();
      SK.Auth.onChange((u) => {
        if (!u) location.href = 'index.html';
      });
    }
    renderAccount();

    let params = new URLSearchParams();
    try {
      params = new URLSearchParams(location.search);
    } catch (e) {
      /* sandboxed */
    }
    // Site settings first: they decide which designs customers can pick
    if (Repo.mode === 'cloud') SK.Plans.applySettings(await Repo.getSettings());
    const id = params.get('id');
    let p = id ? await Repo.get(id) : null;
    let fromPackage = null;
    if (!p && params.get('new') === '1') {
      const planId = SK.Plans && SK.Plans.get(params.get('plan')) ? params.get('plan') : null;
      const tplId = Templates.visible().some((t) => t.id === params.get('template')) ? params.get('template') : Templates.firstVisible().id;
      p = Model.newProject(tplId, params.get('lang') === 'en' ? 'en' : 'ms');
      p.plan = planId;
      await Repo.create(p).catch(() => null);
      fromPackage = planId;
    }
    if (!p) {
      const last = Repo.getLastId();
      p = last ? await Repo.get(last) : null;
    }
    if (!p) {
      const list = await Repo.list().catch(() => []);
      p = list.length ? await Repo.get(list[0].id) : null;
    }
    if (!p) {
      p = Model.newProject(Templates.firstVisible().id, 'ms');
      await Repo.create(p).catch(() => null);
    }

    if (!SK.Plans.get(p.plan)) {
      p.plan = await packageGate();
      await Repo.save(p).catch(() => null);
    }

    bind();
    await openProject(p);
    buildDevice();
    icons();
    if (Repo.mode === 'local') Assets.gc(Storage.allAssetIds());

    const boot = $('#boot');
    boot.classList.add('is-done');
    setTimeout(() => boot.remove(), 400);

    if (fromPackage) {
      const pl = SK.Plans.get(fromPackage);
      UI.toast(`${pl.name} package selected. Design freely — payment is only needed when you publish.`, { type: 'info', duration: 6000 });
    }
    if (Repo.mode === 'local') {
      UI.toast('Demo mode: designs are saved in this browser. Sign-in and cloud saving turn on once Firebase is configured.', { type: 'info', duration: 7000 });
    } else if (!Storage.persistent) {
      UI.toast('This browser view blocks storage, so edits last until you close the page.', { type: 'warning', duration: 7000 });
    } else if (Assets.mode !== 'idb') {
      UI.toast('Uploaded photos and audio last until you close the page in this browser view.', { type: 'warning', duration: 7000 });
    }
  }

  function bootFailed() {
    const b = document.getElementById('boot');
    if (!b) return;
    b.innerHTML =
      '<div class="sk-boot__inner" role="alert"><strong style="color:#1f1b16">The studio could not start.</strong>' +
      '<span>Part of the app did not load. Check your connection and reload.</span>' +
      '<button type="button" class="sk-btn sk-btn--primary" onclick="location.reload()">Reload</button></div>';
  }
  function start() {
    if (!Model || !Templates || !Storage || !Assets || !UI || !Invitation || !Music || !Repo) return bootFailed();
    boot().catch((e) => {
      console.error(e);
      bootFailed();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
