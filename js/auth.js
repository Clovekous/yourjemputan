/* ==========================================================================
   YourJemputan — authentication (Firebase Auth, Google sign-in).

   SK.Auth.enabled  → true when js/firebase-config.js is filled in
   SK.Auth.ready()  → resolves with the signed-in user (or null) once known
   SK.Auth.isAdmin  → true when admins/{uid} exists in Firestore
                      (admins are added by hand in the Firebase console;
                      the rules make that collection read-only to clients)
   ========================================================================== */
(function () {
  'use strict';
  const SK = (window.SK = window.SK || {});
  const cfg = SK.FIREBASE_CONFIG || {};
  const enabled = !!(cfg.apiKey && cfg.projectId && window.firebase && firebase.initializeApp);

  let auth = null;
  let db = null;
  let storage = null;
  let user = null;
  let admin = false;
  let profile = null;
  const listeners = new Set();

  const ERRORS = {
    'auth/popup-closed-by-user': 'Sign-in was cancelled.',
    'auth/cancelled-popup-request': 'Sign-in was cancelled.',
    'auth/network-request-failed': 'No connection. Check your internet and try again.',
    'auth/unauthorized-domain': 'This website address is not yet authorised for sign-in (add it under Firebase → Authentication → Settings → Authorised domains).',
    'permission-denied': 'You don’t have permission to do that.',
    'username-taken': 'That username is already taken.',
    unavailable: 'The service is unreachable. Check your connection and try again.',
  };

  const readyPromise = new Promise((resolve) => {
    if (!enabled) return resolve(null);
    try {
      if (!firebase.apps.length) firebase.initializeApp(cfg);
      auth = firebase.auth();
      db = firebase.firestore ? firebase.firestore() : null;
      storage = firebase.storage ? firebase.storage() : null;
      if (storage) storage.setMaxUploadRetryTime(40000);
    } catch (e) {
      console.error('Firebase init failed', e);
      return resolve(null);
    }
    let first = true;
    auth.onAuthStateChanged(async (u) => {
      user = u;
      admin = false;
      profile = null;
      if (u && db) {
        try {
          admin = (await db.collection('admins').doc(u.uid).get()).exists;
        } catch (e) {
          admin = false;
        }
        try {
          const pd = await db.collection('users').doc(u.uid).get();
          profile = pd.exists ? pd.data() : {};
        } catch (e) {
          profile = {};
        }
        db.collection('users')
          .doc(u.uid)
          .set(
            { name: u.displayName || '', email: u.email || '', photo: u.photoURL || '', lastSeenAt: firebase.firestore.FieldValue.serverTimestamp() },
            { merge: true }
          )
          .catch(() => {});
      }
      listeners.forEach((fn) => {
        try {
          fn(user);
        } catch (e) {
          /* ignore */
        }
      });
      if (first) {
        first = false;
        resolve(user);
      }
    });
    auth.getRedirectResult().catch(() => {});
  });

  SK.Auth = {
    enabled,
    ready: () => readyPromise,
    get user() {
      return user;
    },
    get isAdmin() {
      return admin;
    },
    get db() {
      return db;
    },
    get storage() {
      return storage;
    },
    /** users/{uid} document (username, name, email). */
    get profile() {
      return profile;
    },
    get username() {
      return (profile && profile.username) || '';
    },
    USERNAME_RULE: /^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$/,
    RESERVED: ['admin', 'administrator', 'yourjemputan', 'support', 'help', 'root', 'system', 'official'],
    validateUsername(name) {
      const n = String(name || '').trim().toLowerCase();
      if (n.length < 3 || n.length > 20) return 'Use 3–20 characters.';
      if (!SK.Auth.USERNAME_RULE.test(n)) return 'Use lowercase letters, numbers, dots or underscores; start and end with a letter or number.';
      if (/[._]{2}/.test(n)) return 'Avoid two dots or underscores in a row.';
      if (SK.Auth.RESERVED.includes(n)) return 'That username is reserved.';
      return '';
    },
    async usernameAvailable(name) {
      const d = await db.collection('usernames').doc(name).get();
      return !d.exists;
    },
    /** Claim a unique username in one transaction (enforced again by firestore.rules). */
    async claimUsername(name) {
      const n = String(name || '').trim().toLowerCase();
      const err = SK.Auth.validateUsername(n);
      if (err) throw Object.assign(new Error(err), { code: 'invalid-username' });
      const ref = db.collection('usernames').doc(n);
      const uref = db.collection('users').doc(user.uid);
      await db.runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists) throw Object.assign(new Error('That username is already taken.'), { code: 'username-taken' });
        tx.set(ref, { uid: user.uid, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
        tx.set(uref, { username: n, usernameSetAt: firebase.firestore.FieldValue.serverTimestamp() }, { merge: true });
      });
      profile = Object.assign({}, profile, { username: n });
      return n;
    },
    async signIn() {
      if (!enabled) throw new Error('Sign-in is not configured.');
      const provider = new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try {
        await auth.signInWithPopup(provider);
      } catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) {
          await auth.signInWithRedirect(provider);
          return;
        }
        throw e;
      }
    },
    signOut() {
      return auth ? auth.signOut() : Promise.resolve();
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    message(e) {
      const code = e && String(e.code || '').replace(/^firestore\//, '');
      if (code === 'invalid-username') return e.message;
      return ERRORS[code] || (e && e.message) || 'Something went wrong. Please try again.';
    },
  };
})();
