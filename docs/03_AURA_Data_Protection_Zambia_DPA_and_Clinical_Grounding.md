# AURA — Data Protection, Zambia DPA Compliance, Edge AI & Clinical Grounding

**Applicable Legislation:** Republic of Zambia **Data Protection Act No. 3 of 2021** (DPA), Guidelines of the **Office of the Data Protection Commissioner (ODPC)**, and Ministry of Health (MoH) Patient Data & NHRA Research Governance Standards.

---

## 1. Alignment with Zambia's Data Protection Act (No. 3 of 2021)

Under the Zambia Data Protection Act (2021), pediatric medical symptoms, diagnostic images/videos, and safeguarding flags constitute **Sensitive Personal Data** (health data + data of minors), requiring heightened safeguards:

| DPA Requirement | How AURA Addresses It (Prototype & Go-Live Architecture) |
| :--- | :--- |
| **Lawful Basis & Explicit Informed Consent (Part III / Sensitive Data)** | Mandatory pre-triage **Caregiver Digital & AI Triage Consent Gate** localized in English, Icibemba, and Cinyanja with dynamic Health Facility naming and timestamp logging (`caregiverConsent`, `consentTimestamp`). |
| **Purpose Limitation & Data Minimization** | Only variables required for iCCM triage, commodity accountability, DHIS2 reporting, and mWater correlation are collected. Safeguarding alerts strip all child names/IDs before transmission to MCDSS. |
| **Data Residency & Cross-Border Transfer Controls (Section 70)** | Zambia's DPA requires sensitive personal data (especially public health records) to be **stored and processed on servers located inside Zambia** unless strict cross-border conditions and ODPC authorization are met. See Section 2 below for AURA's residency & Edge AI strategy. |
| **Special Protection for Minors & Safeguarding** | Safeguarding photos (`TEN-4-FACESp`) are **never stored** in CHW device storage (`localStorage`); they are immediately purged post-dispatch and isolated from routine clinic tables. |
| **Role-Based Access Control (RBAC)** | CHW accounts see only their Outreach Post summary data (while able to attend cross-catchment patients); Facility staff see RHC clinical referrals & DHIS2 verification; MCDSS vault holds anonymized protection records. |

---

## 2. Data Residency, Edge AI & Zero AI Model Training Retention

A critical concern when using foundation AI models is preventing **sensitive Zambian patient health records** from leaving national borders or being retained by external AI providers for model training.

### 2.1 Current Prototype vs. Production Residency Architecture
- **Prototype Status (Current Demo):** Runs as an Express + React web application using `@google/genai` server-side API calls with an explicit fallback to local deterministic rules (`parseNarrativeLocally`). Patient records are currently stored in the browser's `localStorage` for demonstration.
- **Production Go-Live Residency Architecture (3-Tier Defense):**
  1. **Primary Database Hosted in Zambia:** Production clinical records, Patient IDs, and audio follow-up files must be persisted exclusively on **MoH-approved / ZICTA-certified Tier-3 data centres inside Zambia** (e.g., Smart Zambia Institute / MoH National Data Centre) or an approved regional sovereign health cloud under formal ODPC Section 70 authorization.
  2. **Zero-Retention Enterprise AI APIs + De-Identification Proxy:**
     - **PII Stripping Before External Inference:** Strip `childName`, `caregiver`, `patientId`, and exact village/household GPS *before* calling any cloud inference API—sending only anonymized clinical descriptors (e.g., `"24-month-old child, fever, diarrhoea"`). Real identities are re-attached inside the Zambia-hosted server (`resolvePatientIdentity`).
     - **Enterprise Zero-Data-Retention (ZDR) Agreements:** Production deployment must use paid **Enterprise / Vertex AI** contracts with explicit **zero data retention and zero training opt-out** (unlike consumer free-tier keys), ensuring prompts/images are processed transiently in memory and never used to train external foundation models.
  3. **True Edge AI (On-Device Execution for Offline & Zero-Egress Zones):**
     - **Already Implemented Deterministically on Edge (`clinicalEngine.ts`):** All clinical classification, danger-sign logic, age-dosing calculations (ACT/RAS/ORS/Amoxicillin), 21-day malaria history lookup, and offline Bemba/Nyanja/English keyword symptom extraction execute **100% locally in the client browser/device** with zero network traffic.
     - **Production On-Device ML Models (Roadmap):**
       - **RDT & Oedema Vision:** Export quantized **MobileNetV3 / YOLOv8-nano (ONNX / TFLite / TensorFlow.js)** models (`<15 MB`) bundled inside an offline Android/PWA CHW app so RDT band reading and pitting oedema checks run completely offline on the CHW's phone without uploading photos off-device.
       - **On-Device Voice & Symptom Extraction:** Run quantized **Whisper-tiny / Meta MMS Bemba-Nyanja adapter** (`llama.cpp` / ONNX Runtime Mobile) locally on mid-range CHW Android tablets/phones for clinics without reliable mobile connectivity—achieving true zero-cloud-egress Edge AI.

---

## 3. Clinical Grounding & Anti-Hallucination Proof: Deterministic AI vs. RAG

AURA guarantees it does not hallucinate diagnoses, drug dosages, or illegal treatments through a **Neuro-Symbolic Separation of Concerns**:

### 3.1 Why Pure LLM / Pure RAG Is Insufficient for Clinical Safety
- **Pure LLM Risk:** Unconstrained generative text can invent dosages, miss `<2 month` exclusions, or suggest oral ACT for severe malaria.
- **Standard RAG Alone Risk:** Even when retrieving WHO/MoH PDF chunks into an LLM prompt, an LLM generating free-text treatment plans can still miscalculate weight/age split-packs or drop a mandatory pre-referral step under token pressure.

### 3.2 AURA's Hybrid Architecture (Structured Perception + Deterministic Clinical Rules + Guideline Citations)
1. **Constrained AI Perception Only:** AI (`server.ts`) is restricted to extracting structured boolean/numeric facts (`fever: true/false`, `coughOrBreathing: true/false`, `rdtResult`, `ageMonths`) under strict `Type` JSON schemas.
2. **100% Deterministic Guideline Engine (`clinicalEngine.ts`):**
   - Every clinical decision is computed by auditable, unit-testable TypeScript rule trees directly encoding:
     - **MoH-iCCM-2024 §2.1:** General Danger Signs (`convulsions`, `vomitingEverything`).
     - **NMEC-Malaria-2024 §3.2:** Mandatory mRDT testing, 21-day prior antimalarial recheck, and age-banded ACT packs (`1x6`, `1x12`, `1x18`, `1x24`) including combined split-pack logic.
     - **MoH-iCCM-2024 §3.4:** Strict `<2 months` malaria treatment exclusion and Severe Malaria **Rectal Artesunate (RAS)** pre-referral mandate (forbidding oral ACT).
     - **MoH-iCCM-2024 §4.1:** Age-stratified ARI/pneumonia fast-breathing thresholds (`>=50 bpm` for 2–11m; `>=40 bpm` for 12–59m) + chest indrawing referral.
     - **MoH-IMAM-2023 §1.4:** MUAC cutoffs (`<115 mm` SAM, `115–124 mm` MAM) and bilateral pitting oedema staging.
     - **MCDSS-CP-2024 §5.0:** TEN-4-FACESp safeguarding rule triggers.
3. **Verifiable Guideline Citations (`ragCitations`):** Every case attaches explicit section citations to the exact MoH/WHO protocol rule that fired, giving clinical auditors full traceability from symptom inputs → guideline rule → clinical output.
4. **Facility Human-in-the-Loop Guardrail:** Even facility-authored CHW follow-up orders undergo pre-save clinical mismatch verification (`/api/aura/validate-followup` + `validateFollowUpOrderLocally`) before reaching the CHW.
