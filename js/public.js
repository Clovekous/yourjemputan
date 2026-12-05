/* ==========================================================================
   YourJemputan — standalone invitation page (invitation.html).

   ?id=<invitation>   → the published version (Firebase: only while active
                         and before its end date; owner/admin can always view)
   ?preview=<token>   → a draft the couple shared for review (no RSVPs/wishes)
   ?to=<guest name>   → personalised greeting on the opening screen
   ========================================================================== */
(function () {
  'use strict';
  const SK = window.SK;
  const { esc } = SK.util;
  const root = document.getElementById('pub-root');

  function setMeta(selector, attr, value) {
    const m = document.querySelector(selector);
    if (m) m.setAttribute(attr, value);
  }
  function message(title, text) {
    root.innerHTML = `<main class="pub-empty"><div><h1>${esc(title)}</h1><p>${esc(text)}</p></div></main>`;
  }
  const fmt = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

  function setHead(data) {
    const [a, b] = SK.Invitation.couplePair(data.content);
    const title = `${data.content.details.title || 'Walimatul Urus'} · ${a.nick} & ${b.nick}`;
    document.title = title;
    document.documentElement.lang = data.language === 'en' ? 'en' : 'ms';
    setMeta('meta[property="og:title"]', 'content', title);
    document.body.style.background = data.theme.background;
  }

  /** A draft shared by the couple for review: always the latest saved version. */
  async function showPreview(token, params) {
    if (SK.Auth && SK.Auth.enabled) await SK.Auth.ready();
    await SK.Assets.init();
    const res = await SK.Repo.getPreview(token);
    if (res.missing) return message('Pratonton tidak ditemui', 'This draft preview link has expired or was turned off. Please ask for a new link.');
    const data = res.data;
    if (SK.Repo.mode === 'local') await SK.Assets.load(SK.Model.collectAssetIds(data));
    setHead(data);
    const host = document.createElement('div');
    root.innerHTML = `<div class="pub-banner" role="note">Draft preview — a work in progress, not the final invitation. RSVP and wishes are switched off.</div>`;
    root.appendChild(host);
    SK.Invitation.mount(host, data, { mode: 'preview', scrollRoot: null, guest: params.get('to') || '', wishes: [], idPrefix: 'pub' });
  }

  async function start() {
    let params;
    try {
      params = new URLSearchParams(location.search);
    } catch (e) {
      params = new URLSearchParams();
    }
    const previewTok = params.get('preview');
    if (previewTok) return showPreview(previewTok, params);
    const id = params.get('id');
    if (!id) return message('Jemputan tidak ditemui', 'This link is incomplete. Please ask the couple to send it again.');

    if (SK.Auth && SK.Auth.enabled) await SK.Auth.ready();
    await SK.Assets.init();
    const res = await SK.Repo.getPublished(id);

    if (res.missing) return message('Jemputan tidak ditemui', 'This invitation could not be found. Please check the link with the couple.');
    if (res.denied) {
      return message(
        'Jemputan belum tersedia',
        'This invitation isn’t available right now. It may not be activated yet, or its sharing period has ended. Please contact the couple.'
      );
    }
    const data = res.data;
    const now = Date.now();
    const expired = res.expiresAt && res.expiresAt < now;
    const ownerView = !res.active || expired; // only owner/admin can read inactive ones
    if (SK.Repo.mode === 'local') await SK.Assets.load(SK.Model.collectAssetIds(data));

    const [a, b] = SK.Invitation.couplePair(data.content);
    const title = `${data.content.details.title || 'Walimatul Urus'} · ${a.nick} & ${b.nick}`;
    const desc = `${SK.Invitation.fmtDate(data.content.details.date, data.language === 'en' ? 'en' : 'ms')} · ${data.content.location.venue || ''}`.trim();
    document.title = title;
    document.documentElement.lang = data.language === 'en' ? 'en' : 'ms';
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', desc);
    document.body.style.background = data.theme.background;

    const wishes = (await SK.Repo.approvedWishes(id)).map((w) => ({ name: w.name, message: w.message }));
    const host = document.createElement('div');
    root.innerHTML = ownerView
      ? `<div class="pub-banner" role="note">${
          expired ? `Ended ${esc(fmt(res.expiresAt))} — guests can no longer open this link.` : 'Awaiting activation — only you can see this preview. Guests see it once it’s activated.'
        }</div>`
      : '';
    root.appendChild(host);
    SK.Invitation.mount(host, data, { mode: ownerView ? 'preview' : 'public', scrollRoot: null, guest: params.get('to') || '', wishes, idPrefix: 'pub' });
  }

  start().catch((e) => {
    console.error(e);
    message('Something went wrong', 'The invitation could not be displayed. Please refresh the page.');
  });
})();
