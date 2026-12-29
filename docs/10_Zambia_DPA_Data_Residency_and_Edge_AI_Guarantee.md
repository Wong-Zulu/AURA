# AURA — Zambia Data Protection Act (2021), In-Country Data Residency & Edge AI Guarantee

**Document ID:** AURA-DOC-10  
**Version:** 1.0 (Data Sovereignty, Zero Model-Training Controls & Edge AI Architecture)  
**Applicable Law:** Republic of Zambia **Data Protection Act No. 3 of 2021** (Sections 12, 14, 70 & 71) and Office of the Data Protection Commissioner (**ODPC**) Guidelines  
**Target Catchment:** Kasakula Rural Health Centre & 40 CHWs (Kasama District, Northern Province, Zambia)  
**Prepared:** December 2026

---

## 1. Executive Summary: Honest Technical Position & Guarantees

Because **there are currently no hyperscale foundation-model (LLM/GPU) servers physically located inside Zambia**, any health application that relies purely on unguarded cloud AI risks transmitting Zambian children's Sensitive Personal Data across national borders.

AURA resolves this challenge through **strict architectural separation** and **On-Device Edge AI**:

1. **Recommended Default — PII-Stripped Cloud Assist (`zambiaDpaEdgeMode = false`):** By default, AURA uses **Gemini clinical vision and multilingual NLP** for high-accuracy Malaria RDT reading, 60-second respiratory rate & chest in-drawing video detection, pitting oedema video grading, and Bemba/Nyanja symptom extraction—while **automatically stripping all PII** (names, villages, phone numbers, NRC IDs) locally before any cloud call, and keeping **faces out of respiratory/oedema frames**.
2. **Safeguarding Bruise Photos NEVER Leave the Device:** Even in Cloud Assist mode, `TEN-4-FACESp` child bruising photos are permanently locked to **100% on-device Edge analysis** (`analyzeBruiseOnDevice`) and blocked at the server (`403 EDGE_ONLY_SAFEGUARDING`), with zero photo retention in browser storage.
3. **Automatic PII De-Identification & Local Re-Attachment (`piiSanitizer.ts` + `server.ts`):** AURA extracts and stores child, caregiver, maternal, and village names locally on the device, sends only anonymised clinical phrases (e.g. *"[PATIENT_NAME], 2 yrs, fever and watery stools"*) for cloud analysis, and falls back seamlessly to the **Offline Zambia MoH Rules Engine** if connectivity drops.
4. **One-Tap Zero-Egress Edge Mode & Production DB Residency:** CHWs can switch to **On-Device Edge AI (Zero Cloud Egress)** with one tap in ultra-restricted scenarios. In addition, while this preview environment uses Cloud Firestore outside Zambia for multi-device testing, **live Ministry of Health (MoH) production must host the operational database inside Zambia** (e.g. Smart Zambia Institute / MoH National Data Centre in Lusaka) and run Gemini through **Google Cloud Vertex AI Enterprise Zero Data Retention** under Zambia DPA Section 70/71.

---

## 2. Where Every Piece of Data Lives & Travels (Prototype vs. Production)

| Data Layer | Current Preview / Pilot Environment | Live MoH Production Guarantee (Zambia DPA §70) | Cross-Border Status |
|---|---|---|---|
| **Patient Identity & Medical Records** (`cases`, `patients`, `maternalRecords`) | Google Cloud Firestore (multi-device pilot sync outside Zambia) | **Self-hosted PostgreSQL + DHIS2 inside Zambia** (Smart Zambia / MoH Lusaka Tier-3 Data Centre) | **100% Inside Zambia** in production |
| **Safeguarding Bruise Photos (`TEN-4-FACESp`)** | **100% On-Device RAM only** (`analyzeBruiseOnDevice`); zero upload; purged post-dispatch | **100% On-Device RAM only**; anonymised text alert (`village + age + stage`, zero child name/ID) sent to MCDSS | **Never leaves device** |
| **Child Videos (Respiratory & Pitting Oedema)** | **PII-Stripped Cloud Assist** (chest-only / feet-only clips, **no face**, zero PII attached) for accurate AI reading | **Vertex AI Enterprise ZDR** (zero retention/training, face-free framing) until Phase 2 native TFLite models are validated | **De-identified clinical media only (Zero PII)** |
| **Voice/Text Clinical Narratives** | **PII-Stripped Cloud Assist** (`piiSanitizer.ts` strips names/villages/phones/NRCs locally before cloud NLP) | **PII-Stripped Vertex AI ZDR** + automatic **Offline MoH Rules** fallback | **Zero PII leaves Zambia** |
| **DHIS2 Monthly Surveillance & Reports** | Aggregate indicator counts only (`Dhis2RegisterPanel` / 2-page `.docx` report) | Submitted directly to **MoH Zambia DHIS2** instance inside Lusaka | **100% Inside Zambia** |

---

## 3. Edge AI Implementation for Child Images & Videos

To answer directly whether AURA implements Edge AI for **child bruising images**, **pitting oedema videos**, and **fast-breathing / chest in-drawing videos**:

### 3.1 What Runs 100% On-Device Today (`src/utils/edgeVision.ts` & `clinicalEngine.ts`)
1. **Child Bruising Images (`analyzeBruiseOnDevice`):**
   - Processes captured frames exclusively inside offscreen HTML5 Canvas RAM on the CHW's phone (`zero bytes uploaded`).
   - Evaluates RGB-to-HSV colour-space ratios to estimate bruise healing stage (`Purple-Blue 1–3 days`, `Green-Brown 4–7 days`, `Yellow-Orange 7–10 days`) and luminance edge contrast for suspected patterned marks, then clears the Canvas buffer from memory.
2. **Fast-Breathing & Chest In-Drawing Videos (`analyzeRespiratoryOnDevice`):**
   - When `On-Device Edge AI` mode is active, samples frames directly from the local video blob in browser memory (never transmitted over the network), tracks periodic chest-region luminance oscillation cycles to estimate breaths/min, and enforces **Zambia MoH iCCM 2024 §4.1** age cutoffs (`>=60` for `<2m`, `>=50` for `2–11m`, `>=40` for `12–59m`) alongside CHW confirmation of subcostal chest in-drawing.
3. **Bilateral Pitting Oedema Videos (`analyzeOedemaOnDevice`):**
   - Keeps the 5-second foot-press video strictly inside handset memory (`zero upload`) and guides the CHW through the **MoH IMAM 2023 §1.4** 3-second thumb test and grade selection (`Absent 0`, `Mild +`, `Moderate ++`, `Severe +++`).
4. **Deterministic Clinical Classification & Dosing (`clinicalEngine.ts` & `maternalEngine.ts`):**
   - Every malaria ACT split-pack rule, `<2 months` RAS exclusion, MUAC/oedema SAM/MAM threshold, WHO 8-ANC schedule, and local Bemba/Nyanja symptom parser runs **100% offline in local TypeScript**.

### 3.2 Honest Distinction: Lightweight Browser Edge vs. Phase 2 Native TFLite/ONNX
- **Current Browser Edge Assist:** Uses deterministic Canvas colour-space and frame-luminance signal analysis paired with mandatory CHW visual confirmation. It guarantees **zero image/video upload**, but is an assistive screen rather than an autonomous deep-learning diagnostic classifier.
- **Phase 2 Native Android Edge ML (Capacitor APK Rollout):** For full autonomous offline computer vision and vernacular ASR without internet connectivity, AURA's Capacitor native roadmap bundles:
  - Quantized **MobileNetV3 / YOLOv8-nano (`.tflite` / `.onnx`, <15 MB)** for offline RDT band reading, bilateral pitting oedema indentation tracking, and respiratory chest-wall excursion counting; and
  - Quantized **Whisper-tiny / Meta MMS Icibemba-Cinyanja** speech-to-text running natively on mid-range Android handsets.

---

## 4. How to Guarantee Data Is NEVER Used to Train Global AI Models

Since no external LLM GPU clusters exist inside Zambia today, whenever **optional cloud AI** is invoked (for complex Icibemba/Cinyanja phrasing or cloud RDT verification), **four interlocking controls** guarantee both Zambia DPA compliance and **zero AI model training**:

### Control 1: De-Identification Before Cross-Border Inference (`piiSanitizer.ts` + `server.ts`)
Before any text leaves the Zambia-hosted proxy or CHW handset, `sanitizeNarrativeForCloud` strips:
- Child, caregiver, and maternal names -> `[PATIENT_NAME]`
- Village and compound names -> `[VILLAGE]`
- Zambian mobile numbers (`+260...`, `097/096/095...`) -> `[PHONE]`
- Zambian National Registration Card (NRC) numbers -> `[NRC_ID]`
- Specific village locations from nutrition-guide prompts (replaced with `"Kasama District, Northern Province, Zambia"`)

Because no living child or mother can be identified from an anonymised symptom phrase alone, **no Personal Data or PII crosses Zambian borders**.

### Control 2: Enterprise Vertex AI Contract (Zero Data Retention & Zero Training)
Free or consumer AI Studio keys are **strictly for pre-pilot prototyping**. For live MoH production:
1. Migrate the server endpoint (`server.ts`) to **Google Cloud Vertex AI** (`{ vertexai: true, project, location: 'global' }`) under a formal **Google Cloud Enterprise Data Processing Addendum (CDPA)**.
2. **Contractual Zero-Training Guarantee:** Under Google Cloud Enterprise / Vertex AI terms, customer prompts, clinical outputs, and media are **never used to train or fine-tune Google foundation models** and are **never reviewed by human annotators**.
3. **Zero Data Retention (ZDR):** Enable stateless, zero-retention inference so payloads are processed strictly in volatile GPU memory and discarded immediately after returning the JSON response.

### Control 3: Strict Zambia Hosting for Operational Databases (Smart Zambia / MoH)
Replace the prototype Firestore cloud sync (`firebase-applet-config.json`) with an **in-country PostgreSQL + FHIR + DHIS2 stack** hosted at the **Smart Zambia Institute / MoH National Data Centre** (or a ZICTA-licensed Lusaka Tier-3 data centre). All identifiable patient directories, referral histories, maternal records, and audio notes remain physically inside Zambia.

### Control 4: Formal ODPC Section 70/71 Authorisation & Audit Logging
Under **Section 70 & Section 71 of the Zambia Data Protection Act (No. 3 of 2021)**:
- File AURA's **Data Protection Impact Assessment (DPIA)** (`AURA-DOC-04`) with the **Office of the Data Protection Commissioner (ODPC)**.
- Document that: (a) all PII and primary health records remain physically inside Zambia, (b) safeguarding images and child videos stay on-device via Edge AI, and (c) any external Vertex AI call is both **de-identified** and covered by an **Enterprise Zero-Training / Zero-Data-Retention DPA**.

---

## 5. Summary Compliance Matrix for MoH & ODPC Sign-Off

| Question | AURA Architectural Answer |
|---|---|
| **Can PII leave Zambia?** | **No.** All names, villages, NRC IDs, and phones are stripped prior to any optional cloud inference (`piiSanitizer.ts`), and production databases reside in Lusaka (Smart Zambia / MoH). |
| **Do child bruise photos leave the phone?** | **Never.** Locked permanently to 100% On-Device Edge processing (`analyzeBruiseOnDevice`) + server-side `403 EDGE_ONLY_SAFEGUARDING` block. |
| **Do oedema & breathing videos leave the phone?** | **Only de-identified (chest-only / feet-only, zero face, zero PII)** in default Cloud Assist for high clinical accuracy; or **never** when switched to On-Device Edge AI mode. |
| **Can external providers train AI on our data?** | **No.** Production cloud inference uses **Vertex AI Enterprise Zero Data Retention** (contractually prohibited from model training) on de-identified payloads only. |
