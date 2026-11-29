/* ==========================================================================
   YourJemputan — Firebase web configuration.

   Paste the config from Firebase console → Project settings → Your apps →
   Web app → "SDK setup and configuration" (Config). These values are
   PUBLIC identifiers, safe to commit to GitHub — access is controlled by
   firestore.rules and storage.rules, never by hiding this file.

   While apiKey/projectId are empty the site runs in LOCAL DEMO MODE:
   no sign-in, data stays in the visitor's browser.
   ========================================================================== */
window.SK = window.SK || {};
window.SK.FIREBASE_CONFIG = {
  apiKey: 'AIzaSyA7n-dogM_uexg2H1urtWLoQoPYhr24X_U',
  authDomain: 'yourjemputan.firebaseapp.com',
  projectId: 'yourjemputan',
  storageBucket: 'yourjemputan.firebasestorage.app',
  messagingSenderId: '509067232986',
  appId: '1:509067232986:web:d4e5e75504280c4348c7e3',
};

/* --------------------------------------------------------------------------
   Photo & music hosting — Cloudinary (free plan).
   Firebase Storage needs the paid Blaze plan, so uploads go to Cloudinary.

   1. Sign up free at https://cloudinary.com
   2. Dashboard → copy your "Cloud name" into cloudName below.
   3. Settings → Upload → Upload presets → Add upload preset:
        Signing mode: Unsigned · Folder: yourjemputan
        Allowed formats: jpg, jpeg, png, webp, gif, mp3, m4a, aac, ogg, wav
        Max file size: 10 MB · Incoming transformation: c_limit,w_2000,h_2000
      Save, then copy the preset name into uploadPreset below.
   Both values are public identifiers, safe to commit.
   -------------------------------------------------------------------------- */
window.SK.CLOUDINARY = {
  cloudName: 'p0grmj99',
  uploadPreset: 'yourjemputan_upload',
};
