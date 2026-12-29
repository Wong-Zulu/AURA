# AURA — Comprehensive User Acceptance Test (UAT) Plan

**Document ID:** AURA-DOC-08  
**Application:** AURA (Community Child Health & Clinical Triage)  
**Target Pilot Hierarchy:** Northern Province → Kasama DHO → Kasakula Rural Health Centre → Chilengwa Lesa, Mulenga, Lukupa, and Kapongolo Outreach Posts  
**Version:** 3.0 (UAT Edition)  
**Date:** 22 December 2026  

---

## 1. Purpose & Scope

This User Acceptance Test (UAT) Plan provides structured, repeatable test cases for CHWs, Kasakula RHC clinicians, Kasama DHO information officers, and QA reviewers to validate every clinical, operational, reporting, help/training, offline-resilience, and security feature of **AURA** prior to field pilot rollout.

### 1.1 Test Environments & Endpoints
- **Development App URL:** `https://ais-dev-mj3nhhkjq53jqfuropctmm-1033065346317.europe-west2.run.app`
- **Shared App URL:** `https://ais-pre-mj3nhhkjq53jqfuropctmm-1033065346317.europe-west2.run.app`
- **Cloud Database:** Firebase Firestore — Project `gen-lang-client-0832449903`, Database `ai-studio-auracommunitychi-50782a1c-650b-43eb-80a2-fea1660f6fb0`, Workspace `/workspaces/kasakula-rhc` (auto-detect long-polling enabled)
- **Backend API Endpoints (`server.ts`):**
  - `GET /api/health`
  - `POST /api/aura/parse-narrative`
  - `POST /api/aura/parse-maternal-narrative`
  - `POST /api/aura/analyze-media` (`rdt`, `respiratory`, `oedema`; `bruise` restricted to edge-only)
  - `POST /api/aura/scan-register` (paper register OCR & tally reconciliation)
  - `POST /api/aura/nutrition-guide`
  - `POST /api/aura/validate-followup`
  - `POST /api/aura/send-alert-email`
  - `GET /api/mwater/water-points`
  - `POST /api/dhis2/submit`

### 1.2 Standard Test Accounts & Built-In Fixtures
| Fixture Type | Identifier / Credentials | Assigned Scope / Role |
|---|---|---|
| **CHW Login 1** | `mutalemwansa` (Mutale Mwansa) | Chilengwa Lesa Outreach Post · Chiba Village (640 pop.) |
| **CHW Login 2** | `bwalyachanda` (Bwalya Chanda) | Kampamba Outreach Post · Mulenga Village (580 pop.) |
| **CHW Login 3** | `chishimbamulenga` (Chishimba Mulenga) | Kapongolo Outreach Post · Milima Village (710 pop.) |
| **Cloud DB Admin** | `wongzii84@gmail.com` (Google Sign-In) | Bootstrap Admin (`admin` role on `/workspaces/kasakula-rhc`) |
| **Sample A (Malaria <3 Wks)** | Grace Mwamba (`AURA-2026-KAS-LUK-0001`) | 2 yrs Female · Lukupa Village · Clinic ACT 13 days ago |
| **Sample B (SAM Oedema)** | Daniel Kapambwe (`AURA-2026-KAS-MIL-0003`) | 9 mos Male · Milima Village · Diarrhoea, swollen feet, reddish hair |
| **Sample C (Cough & Bruise)** | Lubuto | 5 yrs Male · Mulenga Village · Coughing & forearm bruise |

### 1.3 Device & Viewport Matrix
1. **Split View** (`split`) — Desktop dual-pane simulation (CHW Phone + Kasakula RHC Dashboard side-by-side).
2. **CHW Phone** (`mobile`) — Android Chrome mobile viewport (360×800px) with touch targets, camera/mic permissions, and portrait scroll.
3. **Facility Dashboard** (`facility`) — Desktop/tablet (1280×800px+) for clinicians, WASH map, DHIS2 verification, monthly Word report, and MCDSS vault.

---

## 2. Detailed UAT Test Suites

### Suite 1: CHW Authentication, Minimalist Home, `Modules ▾` Menu & Consent

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-01** | CHW Login, Minimalist Home & `Modules ▾` Dropdown | App opened on login screen | 1. Attempt login with blank password.<br>2. Sign in as **Bwalya Chanda**.<br>3. Verify Home shows only the 3 primary buttons (**Referrals**, **Assess**, **Cases**) with no cluttered secondary cards.<br>4. Open top-bar **`Modules ▾`** dropdown and inspect badge.<br>5. Click **Logout**. | 1. Blank password blocked.<br>2. Clean minimalist Home renders outreach post badge + overdue alerts.<br>3. **`Modules ▾`** lists Scan Paper Register, Maternal Health & ANC, Commodity Stock, iCCM Refresher Guide, and AURA Field Help, with numeric badge for maternal tasks.<br>4. Logout clears active assessment state. | ☐ |
| **TC-02** | Trilingual Field Interface (`EN` · `BEM` · `NYA`) | Logged in as CHW; on **Assess** | Toggle top-bar language `EN` → `BEM` → `NYA` while viewing labels, sample narrative, and Consent script. | Labels, sample narrative, and caregiver consent script switch cleanly between English, Icibemba, and Cinyanja without losing state. | ☐ |
| **TC-03** | Mandatory Caregiver Consent Gate | On **Assess Step 1** with narration entered | Leave Consent unchecked and click both **Analyze with AI** and **Offline Zambia MoH Rules**, then check Consent and re-run. | Unchecked consent blocks both online and offline extraction; checking records timestamped consent and advances to Step 2. | ☐ |

### Suite 2: Patient Identity, Voice/Text Lookup & Continuity

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-04** | Pre-Assessment Patient Search (Text & Voice) | On **Assess Step 1** | Search `Grace` or `AURA-2026-KAS-LUK-0001`; select match; test voice search mic. | Matching child links cleanly; voice search populates query or shows graceful fallback if mic denied. | ☐ |
| **TC-05** | Duplicate / Return-Patient Detection Modal | Logged in as `bwalyachanda` | Load **Sample A (Grace)** without pre-selecting her, confirm consent, and analyse. | Confirmation modal shows existing `AURA-2026-KAS-LUK-0001`, prior visit date, village, and previous CHW/post; confirming links visit without creating a duplicate ID. | ☐ |
| **TC-06** | Dynamic Village Capture | On **Assess Step 1**, consent checked | Narrate a child from `"Fube Village"` and analyse. | Retains `Fube Village` verbatim and generates a valid new Patient ID (`AURA-2026-KAS-FUB-...`). | ☐ |

### Suite 3: Multilingual NLP Extraction & Offline Rules Fallback

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-07** | Gemini Trilingual Extraction (`/api/aura/parse-narrative`) | Valid `GEMINI_API_KEY`; online | Run **Analyze with AI** on Sample A (Bemba), Sample B (Nyanja), and Sample C (English). | Correctly extracts demographics, symptoms, and prior antimalarial flags without false positives. | ☐ |
| **TC-08** | Offline Deterministic Fallback | Click **Offline Zambia MoH Rules** (or Airplane Mode) | Run offline extraction on Bemba & Nyanja phrases (`alepolomya`, `kutsegula m'mimba`, `alekolola`, `makasa yalifimba`). | Accurately flags symptoms locally with zero network dependency. | ☐ |
| **TC-09** | Step 2 Symptom Confirmation Chips | On **Assess Step 2** | Toggle symptom chips (`Cough / Fast Breathing`, `Vomiting Everything`, `Convulsions`). | Dynamically shows/hides conditional checks (e.g., Respiratory Video) and updates Step 3 danger signs. | ☐ |

### Suite 4: Multimodal Vision & Video Diagnostics

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-10** | Malaria mRDT AI Reader | Step 2 with Fever / RDT card | Test clear positive, faint positive, damaged/missing C line, and non-cassette image. | Classifies `Positive (Pf)`, faint line warning, `Damaged / Invalid`, or `Unclear Frame` without guessing. | ☐ |
| **TC-11** | Conditional Respiratory Video Check | Step 2 with vs. without cough | Confirm card hidden when no cough; test calm breathing clip and unrelated clip. | Computes `estimatedBpm` against age cutoffs and returns `Unclear Frame` for unrelated clips. | ☐ |
| **TC-12** | IMAM MUAC Slider & Pitting Oedema Video | Sample B on Step 2 | Slide MUAC to `112mm`, `120mm`, `132mm`; test foot oedema clips. | Correctly classifies SAM/MAM/Normal; persistent pitting oedema escalates directly to SAM. | ☐ |

### Suite 5: Zambia MoH iCCM Clinical Guardrails, Dosing & Nutrition

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-13** | 3-Week Antimalarial Recheck & ACT Block | Sample A (treated 13 days ago) | Scan Positive RDT and inspect Step 3. | Prohibits oral ACT, triggers urgent referral, and deducts `0` ACT packs. | ☐ |
| **TC-14** | Young Infant (`<2 Months`) Exclusion | 6-week-old infant with fever | Complete Step 1–3 triage. | Blocks oral ACT and standard RAS; enforces immediate Kasakula RHC referral. | ☐ |
| **TC-15** | Severe Malaria Pre-Referral RAS (100mg) | Positive RDT + danger signs (24m, 48m, 84m) | Save and verify Stock tab. | Oral ACT blocked; deducts `1` RAS (`<36m`), `2` RAS (`36–71m`), or `0` RAS + urgent transfer (`>=6y`). | ☐ |
| **TC-16** | Malaria Travel History Surveillance | Positive RDT on Step 2 | Attempt advance unset, then `Travelled Case` without district, then with district. | Blocks advance until travel status (and district if travelled) is recorded. | ☐ |
| **TC-17** | Age-Band ACT Split-Pack Fulfillment | Default stock (`ACT_1x18 = 0`) | Assess uncomplicated 10-year-old RDT+ case. | Automatically plans and deducts `1× ACT 1x12 + 1× ACT 1x6`. | ☐ |
| **TC-18** | Caregiver Nutrition Counselling & Offline Guide | Step 3 for SAM/MAM (`>=6m` and `<6m`) | Load seasonal recipes, test offline fallback, and test `<6m` infant. | Shows seasonal Zambian staples + recipes for `>=6m`; strictly advises exclusive breastfeeding for `<6m`. | ☐ |

### Suite 6: Commodity Stock Ledger & CHW Feedback Loop

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-19** | Commodity Stock & Resupply Receipts | `Modules ▾ → Commodity Stock` | Log `+10 RDT` receipt from Kasakula RHC and inspect ledger. | Net balance increases by `+10` with full receipt audit metadata. | ☐ |
| **TC-20** | Referrals, Vernacular Audio & Home Visit Close | Case attended by Facility | Play Bemba/Nyanja voice order in CHW **Referrals** and click **Mark Home Visit Done**. | Audio plays cleanly; case status updates to `Follow-up Completed` and syncs across views. | ☐ |

### Suite 7: Facility Dashboard, Order Validation & Voice Orders

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-21** | Attend Referral Modal & Order Verification | Facility **Referrals** tab; Severe Malaria case | Enter mismatched order (`check breathing`) and jargon (`SpO2`), test suggested rewrite & override. | Flags mismatch/jargon warning; suggested rewrite clears warning; override sets `overriddenByStaff: true`. | ☐ |
| **TC-22** | Vernacular Audio Follow-Up Recorder | Inside **Attend Referral Modal** | Record 5s `Icibemba` voice clip, preview, save. | Audio attaches (`<=700 KB`) and plays back on CHW phone. | ☐ |
| **TC-23** | Interactive Analytics Drill-Down | Facility **Analytics** tab | Drill Outreach Post → Village → Disease/Age/Rolling 10-Day chart. | All metrics and case tables filter dynamically and reset cleanly. | ☐ |

### Suite 8: WASH / mWater Geo-Integration & Outbreak Monitor

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-24** | Water Points Map, Proximity & mWater Sync | Facility **Water Points** tab | Filter statuses, update a pin, run Haversine proximity check, click **Sync mWater**. | Pin colours and nearest safe water distances update accurately; endpoint responds cleanly. | ☐ |
| **TC-25** | 7-Day Diarrhoea Outbreak Threshold (`>=5` Cases) | Facility **Analytics** / **Water Points** | Log weekly diarrhoea cases in one village until count `>=5`. | Village triggers outbreak alert and queues silent Gmail warning. | ☐ |

### Suite 9: Child Safeguarding, Zero-Trace Privacy & Silent Gmail

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-26** | `RotatableBodyMap` & On-Device Bruise Check | Sample C in Step 2 | Select TEN-4 region, upload bruise photo, save case. | On-device screening completes (never sent to cloud AI); silent MCDSS alert triggered. | ☐ |
| **TC-27** | Zero-Device Safeguarding Retention | After TC-26 | Inspect browser `localStorage` (`aura_kasama_*` keys) and Facility **Safeguarding** tab. | Zero safeguarding photos/names remain on CHW device; Facility sees anonymised alert only. | ☐ |
| **TC-28** | Silent Gmail Alert Dispatch | Top bar **Sign in with Google** | Test queued send while signed out, connected send, and missing-scope `403`. | Sends silently to locked recipient `wonganii@wong-zulu.guru`; surfaces clear re-consent prompt if scope missing. | ☐ |

### Suite 10: DHIS2 Verification, Print Register & Weekly Dual-Excel

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-29** | 4th-of-Month Verification Workflow | Facility **DHIS2 & Print** tab | Filter Outreach Post & month; verify/flag individual and bulk records. | Statuses and `dhis2VerifiedBy`/`dhis2VerifiedAt` persist accurately. | ☐ |
| **TC-30** | Print/PDF, CSV, JSON & `/api/dhis2/submit` | Inside **DHIS2 & Print** tab | Test A4 Landscape Print Preview, CSV export, JSON download, and Stage/Submit. | Printout renders cleanly; invalid periods rejected with `400`; valid payload staged (`awaiting_moh_approval`). | ☐ |

### Suite 11: Cloud Firestore Multi-Device Sync & Security Rules

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-31** | Workspace Bootstrap & Auto-Detect Long-Polling | Signed out; fresh browser | Click **Connect Cloud DB**, sign in with `wongzii84@gmail.com`, watch console for 15s. | Zero 10s offline timeout or permission errors; displays **Cloud DB Live**. | ☐ |
| **TC-32** | Real-Time Multi-Device Sync | Two devices signed into `kasakula-rhc` | Save paediatric triage, ANC update, and register scan on Device A; update treatment on Device B. | Updates propagate in real time via `onSnapshot` without refresh. | ☐ |
| **TC-33** | Staff UID Role Onboarding | Admin modal + second Google UID | Enroll second user as `chw`. | Second user syncs clinical/register collections; `safeguardingAlerts` read remains blocked. | ☐ |
| **TC-34** | Firestore Rules Adversarial Matrix | Firebase Rules CLI / ESLint | Run `npx eslint firestore.rules` and verify negative rules checks (`DD-01`–`DD-12` + `registerScans` + `delayedArrival*` bounds). | ESLint exits `0`; all unauthorised/malformed payloads denied; legitimate staff actions allowed. | ☐ |

### Suite 12: Automated 2-Day Overdue Referrals & Weekly Dual-Excel

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-35** | 2-Day Overdue Referral Alert | Urgent referral `Pending Facility Arrival`, `date >=2d` ago | Check CHW **Home**, **Referrals**, and Facility **Referrals**. | Flags exact overdue days and sends alert email to `wonganii@wong-zulu.guru`. | ☐ |
| **TC-36** | Weekly Dual-Excel Export & Email | Facility **DHIS2 & Print** tab | Click **Export Both Excel (.xlsx)** and open both workbooks. | Downloads DHIS2 Workbook + Referred Cases Tracker Workbook including **Arrival Delay (Days)**, **Delayed Arrival Reason**, and **Delayed Arrival Details**. | ☐ |

### Suite 13: Maternal Health, WHO 8-ANC, MMS & Delivery Workflows

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-37** | Maternal Module via `Modules ▾` Menu | Logged in as CHW | Open `Modules ▾ → Maternal Health & ANC` and verify badge count. | Badge shows urgent/scheduled count; module opens cleanly without crowding Home. | ☐ |
| **TC-38** | Maternal Voice/Text Extraction | Register / Home Visit / Delivery | Test AI extraction and offline rules fallback on sample ANC narrative. | Populates GA, danger signs, and MMS fields accurately both online and offline. | ☐ |
| **TC-39** | WHO 8-ANC & UNIMMAP MMS Deduction | Maternal Register & Home Visit | Register mother, conduct visit, dispense 1 bottle MMS. | Deducts `1` from `MMS_UNIMMAP` stock and updates cumulative tablets. | ☐ |
| **TC-40** | Delivery Outcome, Stunting Risk & PNC | Maternal Delivery form | Enter `2.2 kg` LBW / `46.5 cm` newborn and submit. | Flags LBW/stunting risk, schedules 24h/3d/7d/6w PNC tasks, syncs to Facility. | ☐ |
| **TC-41** | Maternal Danger-Sign Escalation | Gmail connected | Save Home Visit with vaginal bleeding or face swelling. | Raises urgent red badge count and queues silent escalation email. | ☐ |

### Suite 14: Child Rights, iCCM Training & Tele-Consults

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-42** | Birth Certificate & Free Education Capture | Assess Step 2 for 7-year-old | Set `Not Registered` and `Not Attending School` with reason; save. | Triggers counselling reminder, persists rights metadata, flags red in Facility Directory. | ☐ |
| **TC-43** | Educational Neglect MCDSS Vault | After TC-42 / Patient History edit | Open Facility **Safeguarding** tab. | Shows anonymised `MCDSS-EDU-...` alert (zero name/ID) and queues silent email. | ☐ |
| **TC-44** | Multilingual iCCM Refresher Guide | `Modules ▾ → iCCM Refresher Guide` | Browse 7 chapters, switch `EN/BEM/NYA`, take quiz, refresh. | Content translates cleanly; chapter progress persists locally. | ☐ |
| **TC-45** | Shared URL & Offline `Retry Sync` | Shared App URL + DevTools offline | Load URL, toggle offline, save case, reconnect, click **Retry Sync**. | Clean notice shown offline; live Firestore sync resumes after reconnection. | ☐ |
| **TC-46** | Tele-Consult Sense-Check & SMS Fallback | Assess Step 3; Facility **Referrals** | Send sense-check (hold stock), copy SMS offline, reply/override from Facility, acknowledge on CHW phone. | Drug stock held until clinician decision; SMS fallback copies cleanly; status syncs bidirectionally. | ☐ |

### Suite 15: Paper Register Scanner, Delayed Arrival Reasons, Monthly Report & Field Help (NEW in v3.0)

| Test ID | Feature | Preconditions | Test Steps | Expected Result | Status |
|---|---|---|---|---|---|
| **TC-47** | Paper Register Multi-Page Scan — `Tallied` | `Modules ▾ → Scan Paper Register`; valid `GEMINI_API_KEY` | 1. Select **Passive Register** and current month.<br>2. Upload clear photos of a register page whose row sum matches bottom-of-page totals.<br>3. Click **Read & Tally Pages**. | Returns row counts across Malaria, ARI, Diarrhoea, Malnutrition, reads closing stock balances, marks **`Tallied`**, omits all patient names/NRCs, and saves to `registerScans`. | ☐ |
| **TC-48** | Paper Register Scan — Discrepancy Flagging | Same as TC-47, page with intentional math error | Run **Read & Tally Pages** on a page where handwritten bottom total differs from actual row count. | Status displays **`Discrepancy Flagged`** listing exact disease area, metric, AURA count, CHW written count, and difference so CHW/facility can verify before DHIS2 entry. | ☐ |
| **TC-49** | Paper Register Edge-Only DPA Enforcement | Toggle **Zambia DPA Edge-Only Mode** ON | Attempt `POST /api/aura/scan-register` (or scan in UI). | Server returns HTTP `403` (`EDGE_ONLY_DPA_MODE`) and blocks outbound register image egress. | ☐ |
| **TC-50** | Overdue Referral Delayed Arrival Reason Dropdown | Urgent referral `Pending Facility Arrival`, `>=2 days` elapsed | 1. Open **Attend Referral Modal** on Facility **Referrals** tab.<br>2. Attempt submit with no reason selected.<br>3. Select `No transport / transport cost` and save.<br>4. Test a second overdue case choosing `Other (specify)` with blank text, then with custom reason. | 1–2. Inline validation blocks saving until reason is selected.<br>3. Saves `delayedArrivalReason` and `arrivalDaysElapsed`; displays on referral card and Patient History.<br>4. `Other (specify)` requires custom text (`delayedArrivalOtherNote`). | ☐ |
| **TC-51** | Delayed Arrival Tracking in DHO Reports | After TC-50 (at least 1 delayed arrival saved) | 1. Export **Weekly Referred Cases Excel** and inspect both sheets + email body.<br>2. Download **Monthly 2-Page District Meeting `.docx` Report** and inspect Page 1 & Page 2. | Weekly Excel shows `Delayed Arrivals Recorded`, barrier breakdown counts, and tracker columns; Monthly Word report includes delayed arrivals row, paediatric narrative sentence, email digest breakdown, and targeted priority action. | ☐ |
| **TC-52** | Branded 2-Page Monthly District Meeting `.docx` | Facility **DHIS2 & Print** tab | Generate and open the Monthly Facility Health Report in Word / LibreOffice. | Clean 2-page layout featuring Zambia Coat of Arms, Kasakula RHC header, KPI strips, Outreach Post breakdown, Maternal/ANC/MMS, WASH/Stock, Anonymised Safeguarding, and DHO sign-off boxes (zero PII). | ☐ |
| **TC-53** | Trilingual AURA Field Help Guide (`EN` · `BEM` · `NYA`) | `Modules ▾ → AURA Field Help` | 1. Search `"RDT"`, `"offline"`, `"register"`, and `"SMS"`.<br>2. Switch **English / Icibemba / Cinyanja**.<br>3. Filter categories (`Basics`, `Triage`, `Follow-Up`, `Stock & Books`, `Fixes`).<br>4. Click **Open iCCM Refresher Guide**.<br>5. Click **Download Manual (.docx)**. | Search filters accurately; all 12 app-usage guides translate across all 3 languages; clinical link navigates to iCCM Refresher Guide; CHW Word Manual downloads cleanly. | ☐ |
| **TC-54** | Backend Hardening & Rate-Limit Smoke Check | Dev server running on port 3000 | Inspect headers on `GET /api/health` and test invalid period on `POST /api/dhis2/submit`. | `X-Powered-By` absent; `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` present; invalid DHIS2 period returns HTTP `400`. | ☐ |

---

## 3. Automated Smoke & Security Verification Commands

```bash
# 1. TypeScript static check & production bundle build
npm run lint
npm run build

# 2. Firestore security rules syntax & security linter
npx eslint firestore.rules

# 3. Security headers & health check
curl -i -s http://localhost:3000/api/health

# 4. Negative auth check on Gmail relay (must return 401)
curl -i -s -X POST http://localhost:3000/api/aura/send-alert-email \
  -H "Content-Type: application/json" \
  -d '{"alertType":"safeguarding_abuse","subject":"Test","bodyText":"Test"}'

# 5. Edge-Only DPA check on register scanner (must return 403)
curl -i -s -X POST http://localhost:3000/api/aura/scan-register \
  -H "Content-Type: application/json" \
  -H "x-aura-dpa-mode: edge-only" \
  -d '{"pages":[{"imageBase64":"dGVzdA==","mimeType":"image/jpeg"}]}'

# 6. Invalid DHIS2 period check (must return 400)
curl -i -s -X POST http://localhost:3000/api/dhis2/submit \
  -H "Content-Type: application/json" \
  -d '{"period":"bad","dataValues":[]}'
```

---

## 4. Defect Triage Rubric & UAT Sign-Off Criteria

| Severity | Definition | Go-Live Gate |
|---|---|---|
| **P0 — Blocker** | Unsafe clinical exclusion (e.g., oral ACT allowed for `<2m` or `<3 wks` repeat malaria), safeguarding photo leaked to device storage, Firestore permission failure, or unauthenticated data exposure. | **0 open P0s required** before pilot launch. |
| **P1 — Major** | Missing offline fallback, split-pack ACT miscalculation, register tally mismatch unflagged, delayed-arrival reason lost from DHO exports, or broken voice playback. | **0 open P1s required** (or signed clinical workaround). |
| **P2 — Minor** | Minor cosmetic alignment, wording tweak, or print margin polish. | Logged for next release; does not block pilot start. |

### Pilot UAT Sign-Off
| Role | Name | Signature | Date |
|---|---|---|---|
| **Kasakula RHC In-Charge / Clinical Lead** | _________________________ | ___________________ | __________ |
| **Kasama DHO Information / DHIS2 Officer** | _________________________ | ___________________ | __________ |
| **CHW Training Representative** | _________________________ | ___________________ | __________ |
| **AURA Technical / QA Lead** | _________________________ | ___________________ | __________ |
