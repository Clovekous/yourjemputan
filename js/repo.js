/* ==========================================================================
   YourJemputan — data repository.

   One async interface, two backends:
   - Cloud (Firebase): Firestore + Storage, per Google account.
   - Local (demo):    browser localStorage/IndexedDB when Firebase isn't set up.

   Firestore layout (see firestore.rules):
     invitations/{id}  owner's draft + status + activation (admin-only fields)
     published/{id}    public snapshot; readable only while active & not expired
       rsvps/{rid}     guest replies (create: anyone while live; read: owner/admin)
       wishes/{wid}    guest wishes (public read only when status == 'approved')
     planners/{id}     Gold wedding planner for invitation {id}
       members/{uid}   people the owner shared it with (role: view | edit)
     plannerShares/{token}  share links: opening one adds you as a member
     admins/{uid}      admin accounts (created by hand in the console)

   Status: draft → pending (owner published, awaiting admin) → active (admin
   activated with an end date) → expired (end date passed, computed).
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const { Storage, Assets, Model, util } = SK;

  const plain = (o) => JSON.parse(JSON.stringify(o));
  const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : null);

  /** Derive the status customers and admins see. */
  function effectiveStatus(status, activation) {
    if (status === 'active' && activation && activation.expiresAt && ms(activation.expiresAt) < Date.now()) return 'expired';
    return status || 'draft';
  }

  const PLANNER_KEY = 'serikad:v1:planner:';

  /* ---------------------------------------------------------------- Local */
  const Local = {
    mode: 'local',
    async list() {
      return Storage.listProjects().map((s) => Object.assign({ status: s.status || 'draft' }, s));
    },
    async get(id) {
      return Storage.getProject(id);
    },
    async create(p) {
      return Storage.saveProject(p);
    },
    async save(p) {
      return Storage.saveProject(p);
    },
    async remove(id) {
      Storage.deleteProject(id);
      try {
        localStorage.removeItem(PLANNER_KEY + id);
      } catch (e) {
        /* storage blocked */
      }
      Assets.gc(Storage.allAssetIds());
    },
    async duplicate(id) {
      return Storage.duplicateProject(id);
    },
    async publish(p) {
      const snap = plain(p);
      delete snap.published;
      snap.status = 'active';
      p.published = { at: Date.now(), data: snap };
      p.publishedAt = p.published.at;
      p.status = 'active';
      p.activation = { active: true, expiresAt: null };
      const res = Storage.saveProject(p);
      return { ok: res.ok, status: 'active', quota: res.quota };
    },
    async unpublish(p) {
      p.published = null;
      p.publishedAt = null;
      p.status = 'draft';
      p.activation = null;
      return Storage.saveProject(p);
    },
    getLastId: () => Storage.getLastProjectId(),
    setLastId: (id) => Storage.setLastProjectId(id),
    async getPublished(id) {
      const p = Storage.getProject(id);
      if (!p || !p.published) return { missing: true };
      return { data: Model.migrate(p.published.data), active: true, expiresAt: null };
    },
    async getDraft(id) {
      return Storage.getProject(id);
    },
    async sharePreview(p) {
      p.previewToken = p.id;
      return { token: p.id };
    },
    async stopPreview(p) {
      p.previewToken = null;
    },
    async getPreview(token) {
      const p = Storage.getProject(token);
      if (!p || p.previewToken !== token) return { missing: true };
      return { data: Model.migrate(p), updatedAt: p.updatedAt };
    },
    async addEntry(kind, inviteId, entry) {
      return Storage.addEntry(kind === 'rsvp' ? 'rsvp' : 'wishes', inviteId, entry);
    },
    async approvedWishes(inviteId) {
      return Storage.listEntries('wishes', inviteId).filter((w) => w.status === 'approved');
    },
    async getSettings() {
      return null;
    },
    async getPlanner(id) {
      try {
        return JSON.parse(localStorage.getItem(PLANNER_KEY + id) || 'null');
      } catch (e) {
        return null;
      }
    },
    async savePlanner(id, state) {
      try {
        localStorage.setItem(PLANNER_KEY + id, JSON.stringify(state));
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
  };

  /* ---------------------------------------------------------------- Cloud */
  const fsv = () => firebase.firestore.FieldValue;
  const db = () => SK.Auth.db;
  const uid = () => SK.Auth.user && SK.Auth.user.uid;
  const invCol = () => db().collection('invitations');
  const pubCol = () => db().collection('published');
  const prevCol = () => db().collection('previews');
  const plCol = () => db().collection('planners');
  const shCol = () => db().collection('plannerShares');
  const seCol = () => db().collection('plannerSeats');
  /** Long random token for draft-preview links (not guessable, not the invitation id). */
  function previewToken() {
    const a = new Uint8Array(18);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => b.toString(36).padStart(2, '0')).join('').slice(0, 30);
  }
  /** What a draft-preview link shows: the draft, minus its own sharing token. */
  function previewOf(p) {
    const d = draftOf(p);
    delete d.previewToken;
    return d;
  }

  function draftOf(p) {
    const d = plain(p);
    ['published', 'status', 'activation', 'publishedAt'].forEach((k) => delete d[k]);
    d.assetUrls = Assets.urlsFor(Model.collectAssetIds(p));
    return d;
  }
  function fromDoc(doc) {
    const x = doc.data();
    const p = Model.migrate(x.draft || {});
    p.id = doc.id;
    p.status = x.status || 'draft';
    p.activation = x.activation ? { active: !!x.activation.active, expiresAt: ms(x.activation.expiresAt), activatedAt: ms(x.activation.activatedAt) } : null;
    p.publishedAt = ms(x.publishedAt);
    p.published = p.publishedAt ? { at: p.publishedAt } : null;
    p.updatedAt = ms(x.updatedAt) || p.updatedAt;
    Assets.register(p.assetUrls);
    return p;
  }
  function summaryOf(doc) {
    const x = doc.data();
    const activation = x.activation ? { active: !!x.activation.active, expiresAt: ms(x.activation.expiresAt) } : null;
    return {
      id: doc.id,
      code: x.code || '',
      name: x.name,
      templateId: x.templateId,
      plan: x.plan || null,
      status: effectiveStatus(x.status, activation),
      activation,
      updatedAt: ms(x.updatedAt) || Date.now(),
      publishedAt: ms(x.publishedAt),
    };
  }

  const Cloud = {
    mode: 'cloud',
    async list() {
      const q = await invCol().where('ownerId', '==', uid()).get();
      return q.docs.map(summaryOf).sort((a, b) => b.updatedAt - a.updatedAt);
    },
    async get(id) {
      try {
        const d = await invCol().doc(id).get();
        return d.exists ? fromDoc(d) : null;
      } catch (e) {
        return null;
      }
    },
    async create(p) {
      const u = SK.Auth.user;
      await invCol()
        .doc(p.id)
        .set({
          ownerId: u.uid,
          ownerEmail: u.email || '',
          ownerName: u.displayName || '',
          ownerUsername: SK.Auth.username || '',
          code: p.code || '',
          name: p.name || '',
          templateId: p.templateId,
          plan: p.plan || null,
          status: 'draft',
          createdAt: fsv().serverTimestamp(),
          updatedAt: fsv().serverTimestamp(),
          draft: draftOf(p),
        });
      p.status = 'draft';
      return { ok: true };
    },
    async save(p) {
      try {
        await invCol()
          .doc(p.id)
          .update({ name: p.name || '', code: p.code || '', templateId: p.templateId, plan: p.plan || null, updatedAt: fsv().serverTimestamp(), draft: draftOf(p) });
        // Keep a shared draft preview in step with the draft (best effort).
        if (p.previewToken) prevCol().doc(p.previewToken).update({ data: previewOf(p), updatedAt: fsv().serverTimestamp() }).catch(() => {});
        return { ok: true };
      } catch (e) {
        if (e && e.code === 'not-found') return Cloud.create(p);
        return { ok: false, error: e };
      }
    },
    async remove(id) {
      seCol().doc(id).delete().catch(() => {});
      db().collection('planners').doc(id).delete().catch(() => {});
      shCol()
        .where('ownerId', '==', uid())
        .where('plannerId', '==', id)
        .get()
        .then((q) => q.docs.forEach((d) => d.ref.delete().catch(() => {})))
        .catch(() => {});
      try {
        await pubCol().doc(id).delete();
      } catch (e) {
        /* may not exist */
      }
      try {
        const d = await invCol().doc(id).get();
        const token = d.exists && d.data().draft && d.data().draft.previewToken;
        if (token) await prevCol().doc(token).delete();
      } catch (e) {
        /* no preview */
      }
      await invCol().doc(id).delete();
    },
    async duplicate(id) {
      const src = await Cloud.get(id);
      if (!src) return null;
      const copy = plain(src);
      copy.id = util.uid('inv');
      copy.name = (src.name || 'Invitation') + ' (copy)';
      copy.slug = (src.slug || 'jemputan') + '-' + copy.id.slice(-4);
      copy.published = null;
      copy.publishedAt = null;
      copy.activation = null;
      copy.previewToken = null;
      copy.createdAt = copy.updatedAt = Date.now();
      await Cloud.create(copy);
      return copy;
    },
    /** Owner submits the current design. Admin activation makes it public. */
    async publish(p) {
      const snap = draftOf(p);
      const pubSnap = previewOf(p); // guests never see the draft-preview token
      const ref = pubCol().doc(p.id);
      let exists = false;
      try {
        exists = (await ref.get()).exists;
      } catch (e) {
        exists = false; // a missing doc reads as permission-denied under the rules
      }
      if (exists) await ref.update({ data: pubSnap, updatedAt: fsv().serverTimestamp() });
      else await ref.set({ ownerId: uid(), data: pubSnap, active: false, expiresAt: null, updatedAt: fsv().serverTimestamp() });
      const nextStatus = p.status === 'active' ? 'active' : 'pending';
      await invCol().doc(p.id).update({ status: nextStatus, publishedAt: fsv().serverTimestamp(), updatedAt: fsv().serverTimestamp(), draft: snap });
      p.status = nextStatus;
      p.publishedAt = Date.now();
      p.published = { at: p.publishedAt };
      return { ok: true, status: nextStatus };
    },
    async unpublish(p) {
      await pubCol().doc(p.id).delete().catch(() => {});
      await invCol().doc(p.id).update({ status: 'draft', publishedAt: null, updatedAt: fsv().serverTimestamp() });
      p.status = 'draft';
      p.published = null;
      p.publishedAt = null;
      return { ok: true };
    },
    getLastId: () => {
      try {
        return localStorage.getItem('yj:last:' + uid());
      } catch (e) {
        return null;
      }
    },
    setLastId: (id) => {
      try {
        localStorage.setItem('yj:last:' + uid(), id);
      } catch (e) {
        /* ignore */
      }
    },
    async getPublished(id) {
      try {
        const d = await pubCol().doc(id).get();
        if (!d.exists) return { missing: true };
        const x = d.data();
        const data = Model.migrate(x.data || {});
        data.id = id;
        Assets.register(data.assetUrls);
        return { data, active: !!x.active, expiresAt: ms(x.expiresAt) };
      } catch (e) {
        return { denied: true, error: e };
      }
    },
    async getDraft(id) {
      return Cloud.get(id);
    },
    /** Share the draft by link: creates (or refreshes) its preview copy. Caller saves p. */
    async sharePreview(p) {
      if (!p.previewToken) p.previewToken = previewToken();
      await prevCol().doc(p.previewToken).set({ ownerId: uid(), invitationId: p.id, data: previewOf(p), updatedAt: fsv().serverTimestamp() });
      return { token: p.previewToken };
    },
    async stopPreview(p) {
      if (p.previewToken) await prevCol().doc(p.previewToken).delete();
      p.previewToken = null;
    },
    async getPreview(token) {
      try {
        const d = await prevCol().doc(token).get();
        if (!d.exists) return { missing: true };
        const data = Model.migrate(d.data().data || {});
        Assets.register(data.assetUrls);
        return { data, updatedAt: ms(d.data().updatedAt) };
      } catch (e) {
        return { missing: true, error: e };
      }
    },
    async addEntry(kind, inviteId, entry) {
      const col = pubCol().doc(inviteId).collection(kind === 'rsvp' ? 'rsvps' : 'wishes');
      const rec = Object.assign({}, entry, { createdAt: fsv().serverTimestamp() });
      if (kind !== 'rsvp') rec.status = 'pending';
      try {
        const ref = await col.add(rec);
        return { id: ref.id };
      } catch (e) {
        return null;
      }
    },
    async approvedWishes(inviteId) {
      try {
        const q = await pubCol().doc(inviteId).collection('wishes').where('status', '==', 'approved').limit(100).get();
        return q.docs.map((d) => d.data()).sort((a, b) => (ms(b.createdAt) || 0) - (ms(a.createdAt) || 0));
      } catch (e) {
        return [];
      }
    },

    async getSettings() {
      try {
        const d = await db().collection('settings').doc('site').get();
        return d.exists ? d.data() : null;
      } catch (e) {
        return null;
      }
    },

    /** Wedding planner (Gold): stored as one JSON string per invitation. */
    async getPlanner(id) {
      const d = await plCol().doc(id).get();
      return d.exists ? JSON.parse(d.data().json || 'null') : null;
    },
    /** { exists, ownerId, state } — readable by the owner and by members. */
    async plannerDoc(id) {
      const d = await plCol().doc(id).get();
      if (!d.exists) return { exists: false };
      const x = d.data();
      return { exists: true, ownerId: x.ownerId, state: JSON.parse(x.json || 'null') };
    },
    /** The owner writes the whole document; an editor updates it and keeps the owner's id. */
    async savePlanner(id, state, { ownerId, rev } = {}) {
      const u = SK.Auth.user;
      const rec = {
        json: JSON.stringify(state),
        updatedAt: fsv().serverTimestamp(),
        updatedBy: u.uid,
        updatedByName: (u.displayName || u.email || '').slice(0, 80),
        rev: rev || '',
      };
      try {
        if (!ownerId || ownerId === u.uid) await plCol().doc(id).set(Object.assign({ ownerId: u.uid }, rec));
        else await plCol().doc(id).update(rec);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
    /** Live updates from other people editing the same planner. Returns an unsubscribe function. */
    watchPlanner(id, cb) {
      return plCol()
        .doc(id)
        .onSnapshot(
          (d) => d.exists && !d.metadata.hasPendingWrites && cb(d.data()),
          () => {}
        );
    },
    /** Seating-only copy (tables + guests) for people with a seating-only link. */
    async saveSeating(id, json, { ownerId } = {}) {
      try {
        await seCol().doc(id).set({ ownerId: ownerId || uid(), json, updatedAt: fsv().serverTimestamp() });
        return { ok: true };
      } catch (e) {
        return { ok: false, error: e };
      }
    },
    async getSeating(id) {
      const d = await seCol().doc(id).get();
      if (!d.exists) return { exists: false };
      const x = d.data();
      return { exists: true, ownerId: x.ownerId, state: JSON.parse(x.json || 'null') };
    },
    watchSeating(id, cb) {
      return seCol()
        .doc(id)
        .onSnapshot(
          (d) => d.exists && cb(d.data()),
          () => {}
        );
    },
    /** This person's current role on a shared planner (as the owner last set it), or null. */
    async myPlannerRole(id) {
      try {
        const d = await plCol().doc(id).collection('members').doc(uid()).get();
        return d.exists ? d.data().role || null : null;
      } catch (e) {
        return null;
      }
    },
    async listPlannerShares(id) {
      const q = await shCol().where('ownerId', '==', uid()).where('plannerId', '==', id).get();
      return q.docs.map((d) => Object.assign({ token: d.id }, d.data()));
    },
    async createPlannerShare(id, role) {
      const token = previewToken();
      const u = SK.Auth.user;
      await shCol().doc(token).set({ plannerId: id, ownerId: u.uid, ownerName: (u.displayName || u.email || '').slice(0, 80), role, createdAt: fsv().serverTimestamp() });
      return token;
    },
    async deletePlannerShare(token) {
      await shCol().doc(token).delete();
    },
    async getPlannerShare(token) {
      try {
        const d = await shCol().doc(token).get();
        return d.exists ? d.data() : null;
      } catch (e) {
        return null;
      }
    },
    /** Opening a share link: record this person as a member with the link's role. */
    async joinPlanner(id, token, role) {
      const u = SK.Auth.user;
      await plCol().doc(id).collection('members').doc(u.uid).set({
        role,
        token,
        name: (u.displayName || '').slice(0, 80),
        email: (u.email || '').slice(0, 120),
        joinedAt: fsv().serverTimestamp(),
      });
    },
    async listPlannerMembers(id) {
      const q = await plCol().doc(id).collection('members').get();
      return q.docs.map((d) => Object.assign({ uid: d.id }, d.data()));
    },
    async setPlannerMemberRole(id, memberUid, role) {
      await plCol().doc(id).collection('members').doc(memberUid).update({ role });
    },
    async removePlannerMember(id, memberUid) {
      await plCol().doc(id).collection('members').doc(memberUid).delete();
    },

    /* ----- Admin (enforced by firestore.rules, not by this code) ----- */
    async adminSaveSettings(data) {
      await db()
        .collection('settings')
        .doc('site')
        .set(Object.assign({}, data, { updatedAt: fsv().serverTimestamp(), updatedBy: uid() }), { merge: true });
    },
    async adminList() {
      const q = await invCol().get();
      return q.docs.map((doc) => {
        const x = doc.data();
        const s = summaryOf(doc);
        const c = (x.draft && x.draft.content) || {};
        return Object.assign(s, {
          ownerEmail: x.ownerEmail || '',
          ownerName: x.ownerName || '',
          weddingDate: (c.details && c.details.date) || '',
          couple: c.couple ? `${c.couple.brideNick || ''} & ${c.couple.groomNick || ''}` : '',
          rawStatus: x.status || 'draft',
          code: x.code || (x.draft && x.draft.code) || '',
          ownerId: x.ownerId,
          ownerUsername: x.ownerUsername || '',
        });
      });
    },
    async adminActivate(id, expiresDate) {
      const exp = firebase.firestore.Timestamp.fromDate(expiresDate);
      const pub = await pubCol().doc(id).get();
      if (!pub.exists) throw new Error('The customer has not published this invitation yet.');
      const batch = db().batch();
      batch.update(pubCol().doc(id), { active: true, expiresAt: exp, activatedAt: fsv().serverTimestamp(), activatedBy: uid() });
      batch.update(invCol().doc(id), {
        status: 'active',
        activation: { active: true, expiresAt: exp, activatedAt: fsv().serverTimestamp(), activatedBy: uid() },
      });
      await batch.commit();
    },
    async adminSetExpiry(id, expiresDate) {
      const exp = firebase.firestore.Timestamp.fromDate(expiresDate);
      const batch = db().batch();
      batch.update(pubCol().doc(id), { expiresAt: exp });
      batch.update(invCol().doc(id), { 'activation.expiresAt': exp });
      await batch.commit();
    },
    async adminDeactivate(id) {
      const batch = db().batch();
      batch.update(pubCol().doc(id), { active: false });
      batch.update(invCol().doc(id), { status: 'pending', 'activation.active': false });
      await batch.commit();
    },
    /** Permanently delete an invitation: its public copy, guest RSVPs and wishes, and the customer's design. */
    async adminRemove(id) {
      const pub = pubCol().doc(id);
      for (const sub of ['rsvps', 'wishes']) {
        const snap = await pub.collection(sub).get();
        for (let i = 0; i < snap.docs.length; i += 400) {
          const batch = db().batch();
          snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }
      const batch = db().batch();
      batch.delete(pub);
      batch.delete(invCol().doc(id));
      await batch.commit();
    },
  };

  SK.Repo = {
    get backend() {
      return SK.Auth && SK.Auth.enabled ? Cloud : Local;
    },
    effectiveStatus,
  };
  [
    'list', 'get', 'create', 'save', 'remove', 'duplicate', 'publish', 'unpublish', 'getLastId', 'setLastId',
    'getPublished', 'getDraft', 'sharePreview', 'stopPreview', 'getPreview', 'addEntry', 'approvedWishes', 'getSettings', 'getPlanner', 'savePlanner', 'plannerDoc', 'watchPlanner', 'listPlannerShares', 'createPlannerShare', 'deletePlannerShare', 'getPlannerShare', 'joinPlanner', 'saveSeating', 'getSeating', 'watchSeating', 'myPlannerRole', 'listPlannerMembers', 'setPlannerMemberRole', 'removePlannerMember', 'adminList', 'adminActivate', 'adminSetExpiry', 'adminDeactivate', 'adminSaveSettings', 'adminRemove',
  ].forEach((k) => {
    SK.Repo[k] = (...args) => {
      const b = SK.Repo.backend;
      if (!b[k]) return Promise.reject(new Error('Not available in local demo mode.'));
      return b[k](...args);
    };
  });
  Object.defineProperty(SK.Repo, 'mode', { get: () => SK.Repo.backend.mode });
})();
