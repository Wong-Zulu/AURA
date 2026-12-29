# AURA Deployment & Cloud Database Architecture Guide

**Document ID:** AURA-DOC-07  
**Version:** 1.0 (Live Cloud Database & Play Store Distribution Roadmap)  
**Target Catchment Pilot:** Kasakula RHC & Child Outreach Posts (Kasama District, Northern Province, Zambia)

---

## 1. Web URL vs. Google Play Store Deployment

AURA is currently running as a **live responsive Web App / Progressive Web App (PWA) candidate**, which means CHWs and facility officers can open the hosted web URL directly in Chrome on Android phones and clinic laptops without waiting for Play Store review. When you are ready to distribute AURA via the **Google Play Store**, two standard packaging paths are available:

### Option A: Trusted Web Activity (TWA) via Google Bubblewrap (Fastest for Pilot & NHRA Study)
1. **Prerequisites:** Configure a `manifest.json` (app name, 512×512 adaptive icons, `display: "standalone"`, `start_url: "/"`) and HTTPS hosting on your production domain (e.g., `aura.moh.gov.zm` or a dedicated research subdomain).
2. **Wrap with Bubblewrap:**
   - Run `npx @bubblewrap/cli init --manifest=https://<your-domain>/manifest.json`
   - Run `npx @bubblewrap/cli build` to generate a signed Android App Bundle (`.aab`).
3. **Digital Asset Links:** Host `.well-known/assetlinks.json` containing the app signing SHA-256 fingerprint so Chrome launches AURA full-screen without an address bar.
4. **Benefits:** Instant clinical bug-fixes and WHO/MoH rule updates deploy to the web backend without forcing rural CHWs with low mobile data to download large APK updates from the Play Store.

### Option B: Capacitor Native Shell (Recommended for Offline-First Production Rollout)
1. Install Capacitor (`@capacitor/core`, `@capacitor/android`) around the Vite `dist/` bundle (`npm run build && npx cap sync android`).
2. Opens full Android Studio project for `.aab` signing and allows native Android APIs (background SQLite/IndexedDB persistence, native camera/microphone permissions, biometric lock, and future Edge TFLite/Whisper models).

### Google Play Console Compliance Checklist (Health App)
Because AURA processes pediatric health assessments, Google Play requires:
- **Health Apps Declaration:** Declare Clinical Decision Support / Community Health Management category and provide ethics/MoH study authorization documentation.
- **Data Safety Form:** Disclose collected clinical fields, encryption in transit (TLS 1.3), encryption at rest, caregiver consent capture, and non-retention of child safeguarding images.
- **Distribution Track:** During NHRA/REC pilot testing at Kasakula RHC, publish on a **Closed Testing Track** (restricted by CHW Google account emails or managed Google Play) before opening a national MoH production track.

---

## 2. Live Multi-Device Cloud Database Architecture (Firebase Firestore)

Previously, prototype data lived only in each browser's `localStorage`. AURA is now connected to a dedicated **Cloud Firestore** database with **Firebase Google Authentication**, enabling live two-way sync between CHW phones in the field and clinician computers at Kasakula Rural Health Centre.

### Provisioned Project Coordinates & Client Transport
- **Firebase Project ID:** `gen-lang-client-0832449903`
- **Named Firestore Database ID:** `ai-studio-auracommunitychi-50782a1c-650b-43eb-80a2-fea1660f6fb0`
- **Primary Catchment Workspace Document:** `/workspaces/kasakula-rhc`
- **SDK Transport Configuration (`src/firebase.ts`):** Uses `initializeFirestore` with `experimentalForceLongPolling: true` and `ignoreUndefinedProperties: true`, plus `getDocFromServer` probe recovery (`enableNetwork`) to bypass 10-second WebChannel streaming hangs inside sandboxed/iframe networks and restricted proxies.

### Firestore Collections & Data Model
All operational health data is scoped under `/workspaces/{workspaceId}` (`kasakula-rhc`):

| Collection Path | Purpose | Key Access & Integrity Rules |
|---|---|---|
| `/users/{userId}` | Authenticated Google user profile (`uid`, `email`, `displayName`) | Readable/writable strictly by the owning verified user or admin |
| `/admins/{adminUid}` | Global system administrator registry | Managed strictly by bootstrap admin |
| `/workspaces/kasakula-rhc` | Catchment workspace metadata & one-time `seeded` guard | Owner/admin writable; team readable |
| `/workspaces/kasakula-rhc/staff/{staffUid}` | Authorized CHWs & Facility Officers (`chw` \| `facility` \| `admin`, `outreachPost`) | Owner/admin controls who has access to the catchment |
| `/workspaces/kasakula-rhc/cases/{caseId}` | Pediatric iCCM triage encounters, referrals, CHW-to-Facility tele-consult sense-checks (`teleConsult`), follow-up orders, vernacular audio notes (<=700 KB), birth registration, school attendance, DHIS2 verification | Workspace staff only; `Follow-up Completed` and `Verified · Ready for DHIS2` locked from non-admin modification |
| `/workspaces/kasakula-rhc/patients/{patientId}` | Longitudinal child directory, birth registration & school-going fields, and encounter timeline (`visits[]`) | Workspace staff only; immutable `patientId` & creation timestamps |
| `/workspaces/kasakula-rhc/maternalRecords/{maternalId}` | Maternal pregnancy registrations, WHO 8-ANC schedules, UNIMMAP MMS tablet totals, danger signs & delivery/PNC outcomes | Workspace staff only; bounded `visits[]` & `pastPregnancies[]` arrays with server timestamps |
| `/workspaces/kasakula-rhc/stock/{sku}` | CHW commodity balances (`RDT`, `ACT_1x6..1x24`, `RAS_100`, `AMOX_250`, `ORS_ZINC`, `MMS_UNIMMAP`) | Workspace staff only; integers bounded `0..10000` |
| `/workspaces/kasakula-rhc/stockReceipts/{receiptId}` | Monthly resupply ledger entries | Append-only (`update` disabled for all users; `delete` admin-only) |
| `/workspaces/kasakula-rhc/waterPoints/{waterPointId}` | mWater & manually inspected catchment water points | Workspace staff only; GPS lat/lng range validated |
| `/workspaces/kasakula-rhc/safeguardingAlerts/{alertId}` | **Strictly anonymized** MCDSS physical abuse & educational neglect alerts (no child name, no Patient ID, no photo URLs) | CHWs can `create` only; `read`/`update` strictly restricted to `facility`/`admin` roles |

---

## 3. How to Access & Manage the Database Directly in the Backend

You can inspect, search, filter, edit, or delete live records directly through the Google Firebase Console backend:

1. **Open the Live Firestore Database Data Viewer:**  
   [Open Kasakula RHC Firestore Data Console](https://console.firebase.google.com/project/gen-lang-client-0832449903/firestore/databases/ai-studio-auracommunitychi-50782a1c-650b-43eb-80a2-fea1660f6fb0/data)
   - Make sure you are signed in to Google with the project owner / bootstrap admin account (`wongzii84@gmail.com`).
   - Expand **`workspaces`** -> **`kasakula-rhc`** -> select **`cases`**, **`patients`**, **`stock`**, **`stockReceipts`**, **`waterPoints`**, **`safeguardingAlerts`**, or **`staff`**.

2. **View Signed-In Accounts (Firebase Authentication):**  
   [Open Firebase Authentication Users](https://console.firebase.google.com/project/gen-lang-client-0832449903/authentication/users)
   - Shows every CHW or facility officer who has signed in via Google, along with their **User UID** and email verification status.

3. **Authorize Another Device / Colleague:**
   - **Same Account Multi-Device Test:** Click **Connect Cloud DB** in the top bar of AURA on both your phone and laptop and sign in with `wongzii84@gmail.com` — both devices sync immediately in real time.
   - **Separate Google Accounts (Multi-User Team):** Have your CHW or facility clinician click **Connect Cloud DB** on their device; if they are not yet authorized, AURA displays their Firebase UID. Click **Cloud DB Live** in your admin session -> enter their Email, UID, Role (`chw` or `facility`), and Outreach Post -> click **Authorize Staff UID** (or manually add a document under `/workspaces/kasakula-rhc/staff/{uid}` in Firebase Console).

4. **Security Rules Audit:**  
   Live database security rules are stored in `/firestore.rules` and verified via `@firebase/eslint-plugin-security-rules`. You can also review or inspect rules directly in the **Rules** tab of the Firestore Console.

5. **Optional Upgrade for Server-Side Exports / Admin SDK CLI:**  
   This project currently runs on Google's **Starter Tier** (no billing card required), where security is enforced directly through client Firebase Auth + hardened `firestore.rules`. If the Ministry of Health or research team later needs automated nightly server-side Admin SDK scripts, Cloud Functions, or BigQuery exports, you can upgrade ("grow out") the project to a standard billed Google Cloud project in Cloud Console (`https://console.cloud.google.com/docs/starter-tier`).

---

## 4. Production Zambia Data Residency Roadmap (Post-Pilot Scale)

To satisfy **Zambia's Data Protection Act No. 3 of 2021** strict in-country health data residency mandates prior to national MoH rollout:
- Export verified pilot schemas to a **self-hosted or in-country PostgreSQL 16 + PostGIS** cluster hosted inside Zambia (e.g., **Smart Zambia Institute / ZAMTEL Data Centre** or approved MoH infrastructure).
- Mirror the workspace/role isolation and append-only audit logs implemented in `firestore.rules` using PostgreSQL **Row-Level Security (RLS)** policies keyed by `facility_id` and `staff_role`.
- Retain **anonymous-only** MCDSS safeguarding dispatch (`village`, `age_bracket`, `bruise_location`, `bruise_stage`, `patterned`) with automatic client-side memory wipe on CHW devices.
