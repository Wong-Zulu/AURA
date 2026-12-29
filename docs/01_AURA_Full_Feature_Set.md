# AURA — Full Feature Set Specification

**Document ID:** AURA-DOC-01  
**Version:** 3.0 (Updated 22 December 2026)  
**Application:** AURA (Community Child Health, Maternal Continuity & Clinical Triage)  
**Target Setting:** Zambia Ministry of Health (MoH) Integrated Community Case Management (iCCM), Maternal/Newborn Health (MNCH), & Community Malaria Surveillance (Level 1 National → Level 2 Provincial → Level 3 District → Level 4 Health Facility → Level 5 Outreach Post)  
**Pilot Reference Hierarchy:** Northern Province → Kasama DHO → Kasakula Rural Health Centre → Chilengwa Lesa, Mulenga, Lukupa, and Kapongolo Outreach Posts

---

## 1. Community Health Worker (CHW) Mobile Application

### 1.1 Minimalist Home Screen, `Modules ▾` Menu & Trilingual Access
- **Child-First Minimalist Home Screen:** Focused 3-button primary launchpad (**Referrals**, **Assess**, **Cases**) paired with the Outreach Post identity badge (assigned Outreach Post, catchment population, DHIS2 GPS) and overdue referral alerts—keeping the main screen uncluttered for rapid rural triage.
- **Consolidated Top-Bar `Modules ▾` Dropdown:** Houses secondary and scheduled CHW tools without crowding the home screen, showing a live numeric badge for maternal/ANC tasks (red for urgent danger signs/deliveries when >0, teal for scheduled tasks):
  - **Scan Paper Register** — Page-by-page CHW paper register OCR and DHIS2 monthly tally reconciliation.
  - **Maternal Health & ANC** — WHO 8-ANC pregnancy continuum, UNIMMAP MMS, home visits, and delivery/PNC workflows.
  - **Commodity Stock** — Real-time balances, dispensing log, and monthly resupply receipts.
  - **iCCM Refresher Guide** — Offline clinical training chapters (`EN` · `BEM` · `NYA`) with completion counter (`X/7 chapters`).
  - **AURA Field Help** — Offline, searchable app usage quick-reference guide (`EN` · `BEM` · `NYA`) with one-tap download of the branded English CHW Training Manual (`.docx`).
- **CHW Directory Login:** Dropdown selection of registered CHWs mapped to DHIS2 Level 5 Outreach Posts (with password entry and reset request flow) and one-tap **Logout** clearing in-progress draft state.
- **Trilingual Field Interface (`EN` · `BEM` · `NYA`):** Instant top-bar toggle across **English**, **Icibemba**, and **Cinyanja**, dynamically translating field labels, the Caregiver Consent script, the iCCM Refresher Guide, and the AURA Field Help Guide.

### 1.2 Patient Identity, Search & Longitudinal Continuity
- **Text & Voice Patient Lookup on Assessment Screen:** Search catchment patients by Child Name or persistent Patient ID (`AURA-2026-KAS-...`) before starting a new triage.
- **Duplicate / Return-Patient Detection:** Prompts confirmation when a voice/text narration matches an existing child, displaying the prior visit date, village, and previous CHW/Outreach Post to prevent duplicate IDs.
- **Dynamic Village Capture & Deterministic ID Generation:** Captures any spoken or typed village name verbatim and generates structured catchment Patient IDs.

### 1.3 Caregiver Informed Consent & Ethical Triage Gate
- **Mandatory Digital & AI Consent Card:** Localized in English, Icibemba, and Cinyanja, referencing the CHW's assigned Health Facility (*Kasakula RHC*). Records timestamped caregiver consent (`caregiverConsent`, `consentTimestamp`) before extraction can proceed.

### 1.4 Multimodal Child Assessment & iCCM Triage Workflow (3-Step Flow)
- **Step 1 — Narrative Capture & Symptom Extraction:**
  - Live voice dictation or text entry in English, Icibemba, or Cinyanja.
  - Server-proxied AI extraction (`POST /api/aura/parse-narrative`) with pre-egress PII redaction (`sanitizeNarrativeForCloud`) and automatic offline deterministic fallback (`parseNarrativeLocally`).
- **Step 2 — Targeted Clinical Checks, Guardrails & Child Rights Verification:**
  - **Interactive Symptom Confirmation Chips:** Review and toggle extracted symptoms (`Diarrhoea / Loose Stools`, `Fever`, `Cough / Fast Breathing`, `Vomiting Everything`, `Sunken Eyes`, `Convulsions`).
  - **Malaria mRDT AI Reader:** Validates Control (`C`) and Test (`T`) bands, flags faint positives, detects damaged/invalid cassettes, and rejects unclear/non-cassette frames.
  - **Zambia iCCM Malaria Guardrails:**
    - **Automatic 3-Week Antimalarial Recheck:** Detects antimalarials dispensed within 21 days and blocks repeat oral ACT.
    - **Under-2-Months Exclusion:** Blocks oral ACT and standard RAS in infants `<2 months`, mandating urgent RHC referral.
    - **Severe Malaria Pre-Referral Protocol:** Prohibits oral ACT for danger signs and confirms pre-referral **Rectal Artesunate (RAS 100mg)** dosing by age band.
    - **Malaria Travel History Surveillance:** Classifies positive cases as `Travelled Case` (with destination district) or `Local Case` per Zambia's 1-month / 1-night rule.
  - **Conditional Respiratory Video Check:** Prompted only when respiratory symptoms are active; estimates breaths/min against age-specific cutoffs, screens chest indrawing, and rejects mismatched clips.
  - **Nutrition & Dehydration Screening (IMAM):** MUAC slider (`mm`) + bilateral pitting oedema AI video check (`Absent / + / ++ / +++ / Unclear Frame`).
  - **Physical Safeguarding Screening (MCDSS TEN-4-FACESp):** Rotatable body map + on-device bruise screening (strictly restricted to Edge-Only processing — never sent to cloud AI).
  - **Child Rights — Birth Registration & Free Education Tracking:** Captures birth certificate status/reference and school attendance (`>=6 years`); marking a school-age child `Not Attending School` triggers a confidential **MCDSS Educational Neglect** alert.
- **Step 3 — Deterministic Classification, Stock Deduction & Tele-Consult:**
  - Computes severity classification, danger signs, **age-band ACT dosing** (`1x6`, `1x12`, `1x18`, `1x24`) with automatic split-pack fulfillment, **ORS + Zinc** / **Amoxicillin DT** / **RAS 100mg** deductions, and seasonal **Caregiver Nutrition Counseling** (`POST /api/aura/nutrition-guide` + offline Zambia MoH guide).
  - **Consult Health Facility (Tele-Consult Sense-Check):** Allows doubtful CHWs to pause stock deductions, send observations and an optional Bemba/Nyanja/English voice note to Kasakula RHC, and fall back to compact **Copy SMS Consult** / **Send Low-Signal SMS** offline.

### 1.5 CHW Paper Register Scanner & DHIS2 Monthly Reconciliation (`Modules ▾`)
- **Multi-Page HD Photo Capture (`RegisterScanModule`):** Supports photographing or uploading 1–10 pages of **Passive Registers** or **Active Registers** per reporting month (`YYYY-MM`).
- **Dual-Count Audit (`POST /api/aura/scan-register`):**
  - Independently counts individual patient rows into **AURA Totals** across **Malaria**, **ARI / Respiratory**, **Diarrhoea**, and **Malnutrition** (`Total & U5 Tests`, `Total & U5 Positives`, `Total & U5 Treatments`, `Referrals`, `Travelled Cases`).
  - Reads the CHW's handwritten bottom-of-page totals (`chwWrittenTotals`) and closing commodity stock balances (`RDT`, `ACT`, `RAS`, `Amoxicillin`, `ORS+Zinc`, `UNIMMAP MMS`).
  - Strictly instructed to **omit patient names, caregiver names, phone numbers, and NRC IDs** from OCR output.
- **Automatic Reconciliation & Discrepancy Prompts:**
  - Displays **`Tallied`** with a ready-to-verify DHIS2 summary when all counts match.
  - Flags **`Discrepancy Flagged`** highlighting exact disease area, metric, AURA count, CHW written count, and difference for facility review before DHIS2 entry.
- **Cloud Sync & Edge-Only Compliance:** Saves scans to `workspaces/kasakula-rhc/registerScans` and honours **Zambia DPA Edge-Only Mode** (returns `403 EDGE_ONLY_DPA_MODE` when cloud vision egress is disabled).

### 1.6 Maternal Health, WHO 8-ANC, MMS & Delivery Workflows (`Modules ▾`)
- **Pregnancy Registration:** Captures woman profile, GA calculation (`LMP`, `EDD`, `Weeks`, `Months`, or `Unknown GA`), risk factors, and EDD projection.
- **Pregnancy Home Visit:** Tracks WHO 8-ANC milestones, 11 maternal danger signs, migration/refusal toggling, miscarriage/abortion condition cards, daily **UNIMMAP MMS** adherence and stock deduction (`MMS_UNIMMAP`), LLIN, iron-folate, deworming, HIV testing, and TT immunisation.
- **Delivery & PNC Workflow:** Tracks maternal outcome (including deceased lock/undo), multi-baby birth weight/length with automated LBW/stunting-risk flags, BCG/Polio vaccines, EBF, maternal/newborn PNC danger signs, and 24h/3d/7d/6w PNC schedules.
- **Voice Narration & Silent Alerts:** Supports voice/text extraction (`POST /api/aura/parse-maternal-narrative` + offline fallback) and silent email escalation (`wonganii@wong-zulu.guru`) for danger signs and high-risk deliveries.

### 1.7 Multilingual iCCM Refresher Guide & AURA Field Help Guide (`Modules ▾`)
- **iCCM Refresher Guide (`ChwTrainingModule`):** 7 offline clinical chapters grounded in Zambia MoH iCCM, National Malaria Treatment Guidelines, and 2025 STG (Ed. 6), with interactive self-check quizzes and local progress tracking in **English**, **Icibemba**, and **Cinyanja**.
- **AURA Field Help Guide (`AuraHelpGuide`):** Dedicated **app-usage** quick reference in **English**, **Icibemba**, and **Cinyanja** with instant keyword search, category filters (`Basics`, `Triage`, `Follow-Up`, `Stock & Books`, `Fixes`), numbered step-by-step guides, "If it does not work" recovery tips, quick jump to the clinical iCCM Refresher Guide, and a direct **Download Manual (.docx)** button for the branded English CHW Training Manual.

### 1.8 CHW Referrals, Follow-Up Orders & Commodity Stock
- **Referrals & Tele-Consults Screen:** Tracks pending referrals, overdue `>=2 day` alerts, active Tele-Consult replies (with SMS fallback offline), written Kasakula RHC orders, playable vernacular voice orders, and one-tap **Mark Home Visit Done**.
- **Outreach Post Cases & Analytics:** Scoped to the logged-in CHW's Outreach Post with village breakdowns and searchable histories.
- **Commodity Stock Ledger:** Tracks opening balance, monthly receipts (`+ Log Resupply Receipt`), dispensed doses, held tele-consult quantities, and current net balance.

---

## 2. Health Facility Dashboard (Kasakula RHC & District Oversight)

### 2.1 Referral Queue, Overdue Delayed Arrival Tracking & Vernacular Voice Orders
- **Tele-Consult Sense-Check Review Queue:** Clinicians confirm, override/downgrade, or escalate CHW sense-checks and push written or spoken vernacular guidance straight to the CHW phone.
- **Live Referral Management & Overdue Alerts:** Automatically flags urgent referrals pending arrival for `>=2 days` and triggers silent DHO email notifications.
- **Overdue Referral Delayed Arrival Reason Capture:** When an overdue referred patient (`>=2 days`) finally arrives at Kasakula RHC, the **Attend Referral Modal** requires the clinician to record *why* the patient arrived late using a structured dropdown combo box plus an **`Other (specify)`** free-text field:
  - *No transport / transport cost*
  - *Patient started feeling better*
  - *Did not think condition warranted facility care*
  - *Condition worsened, preventing travel*
  - *Long distance / difficult road or weather*
  - *Caregiver unavailable / family commitments*
  - *Visited traditional healer / pharmacy first*
  - *Other (specify)*
  - Saved locally, inside longitudinal **Patient History**, and synced to Cloud Firestore (`delayedArrivalReason`, `delayedArrivalOtherNote`, `arrivalDaysElapsed`). Displayed directly on the facility referral card and aggregated in District Health Office reports.
- **Pre-Save Follow-Up Order Verification & Voice Recorder:** Checks written CHW orders locally and via `/api/aura/validate-followup` for diagnosis match and plain-language clarity, plus records playable Bemba/Nyanja/English voice orders (`MediaRecorder`).

### 2.2 Facility Maternal & ANC Surveillance Tab
- **Catchment-Wide Maternal Oversight:** Tracks active/high-risk pregnancies, UNIMMAP MMS coverage, active danger signs, deliveries, and overdue ANC/PNC tasks across all Outreach Posts.

### 2.3 Epidemiological Analytics & Catchment Directory
- **7-Day Diarrhoea & Water-Point Outbreak Monitor:** Grouped by Outreach Post → Village; alerts on `>=5` weekly diarrhoea cases with silent Gmail dispatch.
- **Interactive Drill-Down Charts:** Outreach Post → Village → Condition/Age/Rolling 10-Day **Cases Per Day** trend.
- **Catchment Patient Directory:** Searchable facility-wide table with longitudinal visit timelines (including delayed arrival reasons), birth registration editing, and school attendance flags.

### 2.4 Catchment Water Points Map (mWater Framework)
- **Interactive Google Maps WASH Layer:** Tracks `Functional`, `Damaged`, `Contaminated`, and `Disused` water points with Haversine proximity calculations to villages/households and `GET /api/mwater/water-points` sync endpoint.

### 2.5 DHIS2 Verification, Automated Weekly Dual-Excel & Monthly 2-Page District Word Report
- **4th-of-Month Verification & Paper Register Integration:** Filter, verify, or flag cases (`Pending Verification` → `Verified · Ready for DHIS2` / `Flagged for Review`), reconcile scanned CHW paper registers, print A4 landscape monthly registers, export CSV/JSON, and stage submissions via `POST /api/dhis2/submit`.
- **Weekly Dual-Excel Report Package (`.xlsx`):** Downloads or emails (`wonganii@wong-zulu.guru`):
  1. **DHIS2 Aggregate Workbook** (`DHIS2 Summary Indicators` + `DHIS2 Case Register`).
  2. **Referred Cases Tracker Workbook** (`Referral Status Summary` + `Referred Cases Tracker`), now including **`Arrival Delay (Days)`**, **`Delayed Arrival Reason`**, **`Delayed Arrival Details`**, and summary counts broken down by delay barrier.
- **Monthly 2-Page District Health Meeting Word Report (`.docx`):** Generates a print-ready, Republic of Zambia Coat of Arms–branded 2-page `.docx` brief covering Executive Summary, Paediatric iCCM & **Delayed Referral Arrivals** barrier breakdown, Tele-Consults, Maternal/ANC/MMS, WASH & Stock Health, Anonymised Child Rights & Safeguarding aggregates (zero PII), prioritised DHO action items (automatically incorporating top referral delay barriers), and Facility/DHO sign-off boxes.

### 2.6 Child Safeguarding & Zero-Trace Privacy Vault
- **Restricted MCDSS Social Welfare Vault:** Facility/admin-only tab holding anonymised alerts for **physical abuse (TEN-4-FACESp)** and **educational neglect (Free Education Law)** with zero photo or child-name retention on CHW devices.

---

## 3. Cloud Sync, Privacy Mode & Security Foundations
- **Firebase Auth & Cloud Firestore (`workspaces/kasakula-rhc`):** Real-time multi-device sync across `cases`, `patients`, `maternalRecords`, `stock`, `stockReceipts`, `waterPoints`, `registerScans`, `staff`, and `safeguardingAlerts`. Configured with `experimentalAutoDetectLongPolling: true`, promise-deduplicated connectivity checks, and `Retry Sync` recovery.
- **Zambia DPA Edge-Only Mode:** Header flag (`x-aura-dpa-mode: edge-only`) blocks outbound cloud AI inference across narrative, maternal, media, and register-scan endpoints so processing stays strictly on-device.
- **Backend Hardening (`server.ts`):** Disabled `X-Powered-By`, standard defensive response headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), per-IP `/api/*` rate limiting, public HTTPS host validation on mWater/DHIS2 endpoints, bounded payload caps, pre-egress PII redaction, and locked Gmail alert recipient (`wonganii@wong-zulu.guru`). See **`AURA-DOC-13`** for full security architecture and penetration test plan.
