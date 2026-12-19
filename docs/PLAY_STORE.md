# Vignan AI on Google Play

Vignan AI is a mobile-first web app (PWA). The simplest Play Store route is a Trusted Web Activity (TWA):
a thin Android shell that opens your HTTPS site full screen. You can build the AAB with Android Studio,
Bubblewrap or PWABuilder. Policies change often: recheck everything in Play Console before you submit.

## 1. Before you build the AAB
- Deploy the site on HTTPS on its own domain (the API and frontend behind one origin, see docker-compose.yml).
- Set `NEXT_PUBLIC_SUPPORT_EMAIL`, SMTP settings (needed for password reset and the web deletion link), VAPID keys.
- The manifest (`/manifest.webmanifest`) already has PNG icons, a maskable icon, shortcuts and portrait mode.
- Test on a real phone: install, offline page, camera in Crop Doctor, notifications, account deletion.

## 2. Build the AAB (TWA)
- Target API level: Google Play requires new apps and updates to target **Android 16 (API 36)** from 31 Aug 2026.
- With Bubblewrap: `npm i -g @bubblewrap/cli`, `bubblewrap init --manifest https://YOUR-DOMAIN/manifest.webmanifest`,
  choose a package name such as `in.yourcompany.vignanai`, then `bubblewrap build`. Check that the generated project targets API 36.
- With Android Studio: create a project from a TWA template (androidbrowserhelper), set `targetSdk 36`, your start URL `/home?source=pwa`,
  and build a signed bundle (Build > Generate Signed Bundle).
- Enrol in Play App Signing. After the first upload, copy the **app signing key SHA-256** from Play Console
  (Test and release > App signing) and run:
  `python scripts/make_assetlinks.py in.yourcompany.vignanai AA:BB:...` then redeploy the frontend so
  `https://YOUR-DOMAIN/.well-known/assetlinks.json` is live. Without it Chrome shows an address bar.

## 3. Play Console items
- **Account deletion:** in-app path is Profile > Delete account. Web link to enter in Play Console:
  `https://YOUR-DOMAIN/delete-account` (works without the app; needs SMTP configured).
- **Privacy policy URL:** `https://YOUR-DOMAIN/privacy`. Replace the draft with text reviewed by a lawyer.
- **Ads declaration:** the app shows announcements in the home hero. Own announcements are labelled "Vignan AI". Paid ones show
  "Ad". Answer "Yes, contains ads" if you sell hero placements. No ad SDK or ad-tracking is included.
- **Data safety form (draft answers, confirm against your final build):**
  Collected: name, email, approximate and precise location (farm, optional evidence GPS), photos (crop photos), app activity
  (price alerts, ledger, calendar), device or push token. Purposes: app functionality, account management. Encrypted in transit: yes.
  Users can request deletion: yes. Not sold. Shared with service providers: weather, maps and sign-in providers listed in the Privacy Policy.
- **App access:** reviewers need a login. Create demo accounts (a farmer with a saved farm, and an officer) and enter them under App access.
- **Government information:** the app shows public data (IMD, Agmarknet prices, scheme links). State in the listing that Vignan AI is not a
  government app and is not affiliated with any government body, and name the sources.
- **Permissions used by the web app:** camera (Crop Doctor), location (optional), notifications (optional). A TWA needs no extra native permissions.
- **Content rating, target audience (adults), store listing, 512 px icon (`icon-512.png`), feature graphic and phone screenshots** are filled in the Console.
- Use closed testing first. New personal developer accounts must meet Google's closed-testing requirements before production.

## 4. Release checklist
1. Run `npm run build`, backend tests, and set `APP_ENV=production` (hides the sample-price tool).
2. Replace seed scheme `verified` dates after an officer checks each official link.
3. Add real Telugu reviews to the disease knowledge base before turning on guidance.
4. Do not enable chemical advice until entries with named sources are approved by a second reviewer.
