# AURA — Technical Dossier & NLP Accuracy Benchmarking Plan

**Document Purpose:** Technical architecture specification, AI/NLP stack overview, Cloud Firestore configuration, and structured accuracy benchmarking protocol for stakeholder review and pilot evaluation.

---

## 1. System Architecture & Technology Stack

### 1.1 Application Architecture
- **Frontend SPA:** React 19 + TypeScript (`5.x` / `tsc --noEmit` via TypeScript `7.0.2` on Vite `8.3.0`) + Tailwind CSS v4 + `lucide-react` icons + SheetJS (`xlsx ^0.18.5`) for multi-sheet `.xlsx` DHIS2 and Referral Tracking workbook generation.
- **Backend API Proxy (`server.ts`):** Node.js + Express (`4.21.2`) serving both Vite dev middleware (`tsx server.ts`) and production static assets (`dist/`) on port `3000`, keeping all Gemini model keys and external integration secrets strictly server-side (`process.env`). Shared/published preview URLs serve all frontend routes cleanly via static/SPA fallback.
- **Spatial Mapping Layer:** `@vis.gl/react-google-maps` (`1.10.2`) using Google Maps JavaScript API (`APIProvider`, `Map`, `AdvancedMarker`, `Pin`, `InfoWindow`) configured for Zambia (`region="ZM"`).
- **Cloud Database & Multi-Device Sync (Firebase Auth & Cloud Firestore `firebase ^13.5.0`):**
  - **Provisioned Coordinates:** Project `gen-lang-client-0832449903`, named Firestore database `ai-studio-auracommunitychi-50782a1c-650b-43eb-80a2-fea1660f6fb0`, primary catchment workspace `/workspaces/kasakula-rhc`.
  - **Transport & Timeout Hardening (`src/firebase.ts`):** Initialized via `initializeFirestore(app, { experimentalForceLongPolling: true, ignoreUndefinedProperties: true }, firebaseConfig.firestoreDatabaseId)` (with a singleton fallback to `getFirestore`) so client connections use direct HTTP long-polling rather than WebChannel HTTP/2 streaming, eliminating 10-second `Backend didn't respond` timeouts in sandboxed/iframe preview frames and restricted proxies.
  - **Startup Probe & Offline Recovery (`src/firebase.ts`, `src/services/firestoreSync.ts`, `src/App.tsx`):** Startup calls `getDocFromServer(doc(db, 'test', 'connection'))` with automatic `enableNetwork(db)` retry on transient offline responses, single-read retry on workspace bootstrap (`ensureUserAndWorkspace`), structured `FirestoreErrorInfo` JSON error throwing (`handleFirestoreError`) for rule diagnostics, human-readable UI error formatting, and manual **Retry Sync** controls in both the top banner and Cloud Database modal.
  - **Schema & Security Rules (`/firebase-blueprint.json`, `/firestore.rules`):** Enforces Google `email_verified == true` authentication, admin-managed `/workspaces/kasakula-rhc/staff/{uid}` roles (`chw`, `facility`, `admin`), bounded array/string lengths, append-only `stockReceipts`, locked finalized cases (`Follow-up Completed` / `Verified · Ready for DHIS2`), maternal record validation (`maternalRecords`), bounded `teleConsult` sense-check records (`Awaiting Clinician Review` → `Clinician Replied` → `Acknowledged by CHW`) with offline queue + compact SMS fallback, and write-only CHW creation with facility/admin-restricted read/update on anonymized `safeguardingAlerts`.
- **Hybrid Local Persistence & Safeguarding Isolation:** Browser `localStorage` caches non-safeguarding clinical/operational states (`cases`, `patientRecords`, `maternalProfiles`, `stock`, `stockReceipts`, `waterPoints`, completed training chapters, alert/report watermarks) for immediate offline operation and automatically yields to live Firestore snapshots (`subscribeWorkspaceData`) when authenticated and authorized. Safeguarding photos/notes are never written to CHW `localStorage`.

### 1.2 Server-Side API Endpoints
| Endpoint | Purpose | Primary Engine / Upstream |
| :--- | :--- | :--- |
| `GET /api/health` | Liveness & service check | Express |
| `POST /api/aura/parse-narrative` | Extract demographics, village, danger signs & pediatric symptoms from EN/BEM/NYA text | `@google/genai` (`gemini-4-hydrogen` → fallback `gemini-3.5-flash-lite`) with JSON `responseSchema` |
| `POST /api/aura/parse-maternal-narrative` | Extract pregnancy registration, LMP/EDD, ANC history, danger signs, MMS intake & delivery outcomes from EN/BEM/NYA voice/text | `@google/genai` (`gemini-4-hydrogen` → fallback `gemini-3.5-flash-lite`) with strict JSON `responseSchema` |
| `POST /api/aura/analyze-media` | Vision analysis for RDT cassettes, respiratory rate/chest indrawing videos, pitting oedema videos, and TEN-4-FACESp bruise photos | `@google/genai` multimodal (`image/*`, `video/*`) with strict structured JSON schema |
| `POST /api/aura/nutrition-guide` | Zambia IMAM-grounded local recipe & nutrition counseling generation | `@google/genai` + curated verified fallback |
| `POST /api/aura/validate-followup` | Clinical appropriateness & CHW plain-language check for facility follow-up orders | `@google/genai` + deterministic client cross-check |
| `POST /api/aura/send-alert-email` | Silent Gmail dispatch (including MIME `.xlsx` attachments) for MCDSS abuse/educational neglect, 7-day diarrhoea outbreaks, `>=2 day` overdue referrals, maternal danger signs/deliveries, CHW tele-consult sense-checks (`tele_consult_sensecheck`), and weekly dual-Excel reports | Gmail REST API (OAuth 2.0 Bearer token) |
| `GET /api/mwater/water-points` | Pull catchment water point GPS coordinates & statuses | mWater API connector (`MWATER_API_URL`, `MWATER_API_TOKEN`) |
| `POST /api/dhis2/submit` | Submit verified monthly Outreach Post aggregates to MoH DHIS2 | DHIS2 `dataValueSets` API (`DHIS2_BASE_URL`, `DHIS2_API_TOKEN`) |

---

## 2. Hybrid AI + Deterministic Clinical Engine

AURA separates **unstructured perception** (language/vision understanding) from **clinical decision logic**:

1. **AI Perception Layer (`server.ts`):**
   - Converts free-form multilingual narration (pediatric and maternal) and clinical photos/videos into strictly typed JSON schemas (`ExtractedSymptoms`, `MaternalNarrativeExtraction`, `RdtOutcome`, `OedemaGrade`).
   - Uses `ThinkingLevel.LOW` and strict `Type` response schemas to enforce bounded outputs and minimize latency.
   - Automatic transient-error fallback (`503`/`429`) from `gemini-4-hydrogen` to `gemini-3.5-flash-lite`, plus seamless client-side deterministic fallback (`parseNarrativeLocally`, `parseMaternalNarrativeLocally`) when offline.
2. **Deterministic Clinical & Maternal Rules Layers (`src/utils/clinicalEngine.ts`, `src/utils/maternalEngine.ts`):**
   - **Pediatric iCCM (`clinicalEngine.ts`):** Computes danger signs, disease classifications, `<2 months` malaria exclusions, 21-day antimalarial recheck, age-banded ACT dosing/split-pack fulfillment, pre-referral Rectal Artesunate triggers, `>=2 day` overdue referral alerts, and `>=72 month` school-attendance educational neglect triggers purely via deterministic Zambia MoH iCCM/NMEC/IMAM and Zambia Free Education Law rules.
   - **Maternal & Newborn Continuum (`maternalEngine.ts`):** Computes LMP/EDD gestational dates, WHO 8-ANC milestone schedules, 3-day danger sign follow-up tasks, UNIMMAP MMS stock deductions, gestational-age counseling, and newborn low-birth-weight / stunting risk evaluations deterministically.
   - **Result:** The LLM *never* prescribes medications, *never* overrides age cutoffs, and *never* invents clinical thresholds.

---

## 3. Natural Language Processing (NLP) Pipeline & Bemba/Nyanja Refinement

### 3.1 Current Prototype Reality vs. Production ASR Upgrade
- **Current Prototype State:** Live microphone capture in the browser uses the Web Speech API (`SpeechRecognition`), setting `en-ZM` / `en-US` because browser speech engines lack native `bem-ZM` and `nya-ZM` acoustic models. Consequently, spoken Icibemba or Cinyanja through browser STT can produce phonetic misspellings unless typed or pre-transcribed.
- **Recommended Production Speech-to-Triage Architecture:**
  1. **Raw Audio Capture (`MediaRecorder`) + Server Multimodal Speech Processing:** Record 16kHz/Opus audio clips on the CHW phone and send audio bytes directly to the backend—eliminating browser `en-US` STT distortion.
  2. **Acoustic & ASR Model Strategy for Bemba (`bem`) & Nyanja (`ny`):**
     - **Option A (Multimodal Audio Prompting):** Pass raw audio directly to Gemini native audio/transcription with a Zambia iCCM + MNCH domain lexicon prompt containing local symptom idioms (*ukupolomya*, *kutsegula m'mimba*, *umusungu*, *impepo*, *malungo*, *makasa yalifimba*, *ukukopola*, *ukufyala*) and Kasama village/surname lists.
     - **Option B (Dedicated Fine-Tuned Low-Resource ASR):** Fine-tune **Meta MMS (`mms-1b-all` / Bemba & Nyanja adapters)** or **Whisper Large-v3 LoRA** on 50–100 hours of de-identified Kasama/Lusaka CHW role-play audio (including code-switched *Bemba + English* and *Nyanja + English*, which reflects real CHW speech).
  3. **Code-Switching Normalization Lexicon:** Maintain a curated clinical synonym dictionary mapping regional dialect variants (e.g., Northern/Kasama Bemba vs. Copperbelt Bemba; Eastern vs. Lusaka Nyanja) and phonetic misspellings (*diarhea*, *polomiya*, *chishimba*).
  4. **CHW Read-Back & One-Tap Verification Loop:** Display the extracted English summary + clickable **Detected Symptoms Confirmation Chips** (`Diarrhoea`, `Fever`, `Cough`, `Vomiting`, `Sunken Eyes`, `Convulsions`) and structured maternal form review fields—already live in AURA—so CHWs confirm intent in `<5 seconds` before triage classification.

---

## 4. NLP & Multimodal Accuracy Benchmarking Framework

> **Note:** No fabricated production accuracy figures are claimed prior to field trials. Below is the standardized validation benchmark protocol required before Kasama District deployment.

### 4.1 Evaluation Datasets to Construct (Pre-Pilot Validation)
- **Dataset A — Multilingual Clinical Vignette Corpus (`N = 300` pediatric + `N = 120` maternal narrations):**
  - Balanced across English (Zambian accents), Icibemba (Kasama dialect), and Cinyanja, including 30% code-switched phrases (e.g., *"Umwana alikwata fever ne ukupolomya"*).
  - Annotated by 2 independent Zambia MoH iCCM/MNCH clinical officers for ground-truth entities (`childName`, `ageMonths`, `village`, `12 pediatric symptoms`, `priorAntimalarial`, `lmpDate`/`eddDate`, maternal danger signs, `mmsTablets`, `deliveryOutcome`).
- **Dataset B — Multimodal Clinical Media Set (`N = 200` samples):**
  - 80 mRDT cassettes (strong positive, faint Pf bands, negative, damaged/invalid, non-RDT distractor frames).
  - 60 pediatric respiratory videos (normal vs. fast breathing by age cutoff + chest indrawing + wrong-body-part checks).
  - 60 bilateral pitting oedema clips (`0`, `+`, `++`, `+++`).

### 4.2 Benchmark Metrics & Acceptance Gates (Go-Live Thresholds)
| Evaluation Task | Primary Metric | Target Acceptance Gate | Safety Priority |
| :--- | :--- | :--- | :--- |
| **Danger Sign Recall** (pediatric & maternal/PNC) | Sensitivity (Recall) | **`>= 98%`** | Critical (zero missed severe referrals) |
| **Symptom Extraction** (`fever`, `diarrhoea`, `coughOrBreathing`, ANC danger signs) | Macro F1 Score | **`>= 92%`** (EN), **`>= 88%`** (BEM/NYA) | High (mitigated via Step 2 confirmation chips) |
| **Village & Demographics** (`village`, `ageMonths`, `eddDate`) | Exact / `±1 mo` Match | **`>= 95%`** | High (surveillance & ACT/RAS/ANC scheduling) |
| **mRDT Faint-Positive Detection** | Sensitivity / Specificity | **`>= 97%` / `>= 95%`** | Critical (avoid false-negative untreated malaria) |
| **Follow-Up Order Guardrail** | Mismatch Catch Rate | **`>= 95%`** on synthetic mismatch pairs | High (catches wrong-disease CHW orders) |
| **Bemba/Nyanja ASR Quality** | Word Error Rate (WER) & Concept Error Rate (CER) | **`<= 20%` WER / `<= 8%` Clinical CER** | Clinical CER matters more than raw spelling WER |

### 4.3 Continuous Field Error Telemetry (Privacy-Preserving)
- Log anonymized Step 2 CHW overrides (when a CHW taps a symptom chip like `+ Diarrhoea` that NLP missed) as de-identified confusion pairs to iteratively expand Bemba/Nyanja symptom rules and prompt examples without storing PII.
