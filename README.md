# YourJemputan — Digital Wedding Invitation Studio

A no-code builder for digital wedding invitations (Brunei & Malaysia), built with
HTML, CSS and vanilla JavaScript.

## Run it

Any static server works (file:// also works in Chrome, but a server is closer to production):

```bash
python3 -m http.server 8080
# open http://localhost:8080/studio.html
```

## Phase status

| Phase | Scope | Status |
|---|---|---|
| 1 | Studio: live preview, templates, customisation, undo/redo, autosave | **Done** |
| 2 | Landing page, template gallery, customer dashboard | Next |
| 3 | RSVP & guestbook management, CSV export | Planned (public forms already render) |
| 4 | Supabase auth, database, storage, public publishing by slug | Planned |
| 5 | Admin dashboard, plans, payments | Planned |
| 6 | Testing, hardening, deployment | Planned |

### Works now (this device only)
- Three-panel studio, mobile tab layout, phone/desktop preview frames, full-screen preview
- 6 templates: Luxury Gold, Minimalist Ivory, Garden Floral, Traditional Malay, Modern Editorial, Classic Islamic
- Every field in Section 7 of the brief, BM/English labels and date formats, Hijri date
- Colours, palettes, fonts, text size, per-section alignment, spacing, background, animation
- Drag-and-drop (and keyboard) section ordering, show/hide, reset to template defaults
- Image uploads (resized client-side), gallery up to 12 photos, audio upload (music library: add tracks to TRACKS in js/invitation.js)
- Undo/redo (100 steps), autosave to localStorage, assets in IndexedDB
- Local publish: frozen snapshot viewable at `invitation.html?id=…`; `?to=Name` personalises the cover

### Needs the backend (Phase 4)
- Public links for guests on other devices, custom slugs, QR, WhatsApp share
- Collecting RSVP replies and wishes from guests' phones (forms are preview-only in the studio)

## Structure

```
index.html           home page (designs, features, packages)
studio.html          editor
planner.html         wedding planner (Gold package): ?id=<invitation>, ?s=<share link> or ?demo=1
invitation.html      standalone published invitation
css/styles.css       design tokens + shared UI components
css/studio.css       editor layout
css/templates.css    invitation base styles + one block per template
js/app.js            utilities, toasts, dialogs, validators
js/templates.js      template definitions (presentation only), fonts, palettes
js/art.js            painted SVG artwork (florals, gold frames, lanterns)
assets/art/          public-domain botanical paintings used by the designs (see CREDITS.md)
js/plans.js          packages: prices (BND) and features — edit prices here
js/music.js          music library catalogue (30 entries; add `src` + licence to activate a track)
js/home.js           home page
js/model.js          invitation JSON shape, sample content, migrations, publish checks
js/storage.js        localStorage projects + IndexedDB assets (swap for Supabase in Phase 4)
js/invitation.js     renderer shared by preview and public page, countdown, music
js/studio.js         editor controller (schemas → panels, history, autosave, uploads)
js/public.js         boots invitation.html
js/planner.js        wedding planner: budget, checklist, vendors, berian baskets, guests (up to 600 pax), seating around the pelamin
css/planner.css      wedding planner styles
assets/images, assets/music   reserved for real assets
```

Invitation data never stores design; templates never store content. Supabase keys will
be anon-only with Row Level Security — never a service-role key in the frontend.

## Design system (v2)

- **Templates** (js/templates.js): each sets palette, fonts, monogram style, cover artwork, opening sequence,
  particle effect, motion speed/intensity and default section transition.
- **Opening sequences**: doors, envelope, curtain, arch, fade — monogram, names, date, guest name and
  “Buka Jemputan”; music starts on that tap, then the page glides into the announcement.
- **Motion presets**: fade, upward reveal, blur-to-focus, masked text, cinematic zoom, floral bloom, arch reveal,
  watercolour reveal, slide; staggered per line, line-drawn dividers, speed/intensity controls, reduced-motion safe.
- **Sections** are stationery compositions (classic date block, ruled countdown, fine-line timeline,
  letterpress reply card, guestbook entries, monogram closing). Gallery: editorial, grid, masonry, slideshow, carousel.

## Where data lives

| What | Where |
|---|---|
| Website code, templates, music catalogue, package prices | **GitHub** (this repository; can be hosted free on GitHub Pages) |
| Customer accounts, usernames, invitation designs, RSVPs, wishes | **Firebase** (Auth, Firestore), private to each Google account |
| Uploaded photos & music | **Cloudinary** free plan, unsigned upload preset (see `js/firebase-config.js`) |
| Admin accounts | Firestore `admins/{uid}` — added by hand in the Firebase console, never in code |

Without Firebase configured, the site runs in **demo mode** (no sign-in, data stays in the browser).

## Firebase setup (one time, ~15 minutes)

1. **Create a project** at https://console.firebase.google.com (Spark free plan is fine to start).
2. **Authentication → Sign-in method → Google → Enable.**
   Then **Settings → Authorised domains**: add your site's domain (e.g. `yourname.github.io`).
3. **Firestore Database → Create database** (production mode, region `asia-southeast1` Singapore is closest to Brunei).
4. Photo uploads use **Cloudinary** (free) instead of Firebase Storage, which needs the paid Blaze plan. Fill in `SK.CLOUDINARY` in `js/firebase-config.js` — the steps are in that file.
5. **Project settings → Your apps → Web app (`</>`)** → copy the config into `js/firebase-config.js`.
6. **Deploy the security rules** (they enforce ownership, admin-only activation, end dates and unique usernames):
   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add          # pick your project
   firebase deploy --only firestore:rules,storage
   ```
7. **Make yourself admin:** sign in once on the site, open `admin.html` — it shows your UID with a copy button.
   In Firestore create collection `admins` → document ID = that UID → field `email` (any value). Reload `admin.html`.
8. **Admin WhatsApp number:** set `PAYMENT.adminWhatsApp` in `js/plans.js` (digits only, e.g. `6737123456`).

### Customer → payment → activation flow

1. Customer signs in with Google, chooses a unique **username** (first time), picks a package and designs.
2. **Publish → Submit for activation** saves a snapshot and shows the **Design ID** (e.g. `YJ-7K3Q9P`) with a
   **Send to admin on WhatsApp** button (message includes ID, @username, package, price, couple and date).
3. After payment on WhatsApp, the admin searches the ID in `admin.html`, ticks *Payment received*,
   sets the **end date**, and clicks **Activate**. The guest link works until that date.
4. Customers can keep editing; **Publish update** pushes changes to the live link. Admin can change the end date,
   extend expired invitations, or deactivate.

## GitHub Pages hosting

Push this folder to a GitHub repository, then **Settings → Pages → Deploy from branch → `main` / root**.
The site is served at `https://<user>.github.io/<repo>/` — add that domain to Firebase *Authorised domains*.
The Firebase web config is public by design; security comes from `firestore.rules` and `storage.rules`.
