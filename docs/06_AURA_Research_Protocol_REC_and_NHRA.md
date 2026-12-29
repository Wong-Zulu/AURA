# AURA — Clinical Validation & Implementation Research Protocol
*(Formatted for Institutional Research Ethics Committee [REC] Review and Onward Submission to the National Health Research Authority [NHRA], Republic of Zambia)*

---

## Document Control & Cover Information

| Field | Entry |
| :--- | :--- |
| **Full Protocol Title** | **AURA: Evaluating a Multilingual, Deterministic-Grounded Digital Triage, Surveillance, and Referral Platform for Community Health Workers in Kasama District, Northern Province, Zambia** |
| **Short Title / Acronym** | AURA Kasama Pilot Validation Study |
| **Protocol Version & Date** | Version 1.0 · `[Insert Submission Date]` |
| **Principal Investigator (PI)** | `[Insert PI Full Name, Qualifications, Institution, Email, Phone]` |
| **Co-Investigators** | `[Insert Co-Investigators: MoH Kasama DHO / Kasakula RHC / Technical Leads]` |
| **Sponsor / Funding Partner** | `[Insert Sponsoring Institution / Grant Reference]` |
| **Target Ethics Committee (REC)** | `[Insert Accredited Zambian REC, e.g., UNZABREC / ERES Converge / TDRC REC]` |
| **Regulatory Authority** | **National Health Research Authority (NHRA)**, Lusaka, Zambia (Health Research Act No. 2 of 2013) |
| **Study Site(s)** | Kasakula Rural Health Centre Catchment Area (Chilengwa Lesa, Kampamba, and Kapongolo Outreach Posts), Kasama District, Northern Province, Zambia |
| **Clinical Standard Reference** | Zambia Ministry of Health (MoH) iCCM (2024), NMEC Malaria Guidelines (2024), IMAM Guidelines (2023), and MCDSS Child Protection Protocols |

---

## List of Abbreviations

| Abbreviation | Definition |
| :--- | :--- |
| **ACT / AL** | Artemisinin-based Combination Therapy / Artemether-Lumefantrine |
| **AI** | Artificial Intelligence |
| **ARI** | Acute Respiratory Infection |
| **ASR** | Automatic Speech Recognition |
| **CHW** | Community Health Worker |
| **DHO** | District Health Office |
| **DHIS2** | District Health Information Software 2 |
| **DPA** | Zambia Data Protection Act No. 3 of 2021 |
| **DPIA** | Data Protection Impact Assessment |
| **GCP** | Good Clinical Practice |
| **iCCM** | Integrated Community Case Management |
| **IMAM** | Integrated Management of Acute Malnutrition |
| **MCDSS** | Ministry of Community Development and Social Services |
| **MoH** | Ministry of Health (Republic of Zambia) |
| **mRDT** | Malaria Rapid Diagnostic Test |
| **MUAC** | Mid-Upper Arm Circumference |
| **MWDS** | Ministry of Water Development and Sanitation |
| **NHRA** | National Health Research Authority |
| **NMEC** | National Malaria Elimination Centre |
| **ODPC** | Office of the Data Protection Commissioner |
| **OTP** | Outpatient Therapeutic Programme |
| **PI / ICF / PIS** | Principal Investigator / Informed Consent Form / Participant Information Sheet |
| **RAS** | Pre-Referral Rectal Artesunate |
| **REC** | Research Ethics Committee |
| **RHC** | Rural Health Centre |
| **SAM / MAM** | Severe Acute Malnutrition / Moderate Acute Malnutrition |

---

## 1. Background & Scientific Rationale

Under-five morbidity and mortality in rural northern Zambia remain heavily driven by preventable and treatable conditions: **malaria, pneumonia, acute watery diarrhoea, and acute malnutrition**. Under Zambia's Integrated Community Case Management (iCCM) and Community Malaria Surveillance protocols, Community Health Workers (CHWs) operating from Level 5 Outreach Posts (serving 500–750 residents each) serve as the first line of care.

Despite strong national clinical algorithms, field implementation faces persistent operational bottlenecks:
1. **Paper-Register Burden & Parallel Reporting:** CHWs maintain manual registers that must be reconciled and manually aggregated into DHIS2 by the **4th of each month**, creating delays, transcription errors, and risk of double counting.
2. **Protocol Fidelity Gaps Under Field Pressure:** Remembering age-banded ACT packs, 21-day antimalarial rechecks, strict `<2 months` exclusions, pre-referral Rectal Artesunate (RAS) indications, malaria travel-history definitions (`>=1 night` in another district in the past month), and subtle mRDT faint bands is challenging without real-time decision support.
3. **Language & Literacy Barriers:** Caregivers narrate symptoms primarily in **Icibemba** or **Cinyanja**, while clinical referral orders from health facilities are often typed in English medical terminology that CHWs may struggle to interpret during home visits.
4. **Disconnected WASH & Child Protection Signals:** Diarrhoeal clusters are rarely linked rapidly to shared catchment water-point failures (`mWater`), and suspected child abuse (`TEN-4-FACESp`) carries acute privacy risks if photos remain stored on CHW phones.

**AURA** is a digital clinical triage, stock accountability, and surveillance support tool combining constrained AI perception (multilingual symptom extraction and vision checks) with a **100% deterministic Zambia MoH clinical rules engine**, vernacular voice follow-up orders, DHIS2 verification printouts, and mWater spatial correlation. Rigorous local clinical validation and ethical oversight via REC and NHRA are essential before wider MoH adoption.

---

## 2. Study Aim, Objectives & Research Questions

### 2.1 Primary Aim
To evaluate the **clinical concordance, diagnostic safety, usability, and reporting accuracy** of AURA compared against routine Zambia MoH iCCM standard-of-care assessment by clinicians/supervisors in the Kasakula RHC catchment area.

### 2.2 Specific Objectives
1. **Clinical Triage Concordance (Primary Objective):** Measure sensitivity, specificity, and inter-rater agreement ($\kappa$) of AURA's symptom extraction, mRDT reading, respiratory/oedema checks, and deterministic iCCM classifications against independent blinded assessment by a qualified Kasakula RHC Clinical Officer.
2. **Multilingual NLP & Audio Workflow Evaluation:** Quantify symptom extraction accuracy across **English, Icibemba, and Cinyanja** narrations, and evaluate CHW comprehension of facility-recorded vernacular audio follow-up orders versus written English orders.
3. **Data Quality & DHIS2 Timeliness:** Compare completeness, accuracy, and verification readiness of AURA's monthly Outreach Post register (for the 4th-of-month DHIS2 cutoff) against legacy paper CHW registers.
4. **WASH & Safeguarding Operational Feasibility:** Assess time-to-detection of 7-day village diarrhoea clusters (`>=5 cases`), nearest functional water-point mapping (`mWater`), and compliance with zero-device-retention child-protection alerting.
5. **Acceptability & Ethical Governance:** Assess caregiver comprehension of localized digital/AI consent and acceptability among caregivers, CHWs, facility clinicians, and Kasama DHO supervisors.

---

## 3. Study Design, Safety Phasing & Setting

### 3.1 Phased Two-Stage Safety Design
Because AURA supports pediatric clinical decisions, the study employs a **two-phase safety-gated prospective design** so standard care is never delayed or compromised:
- **Phase A — Shadow / Silent Concordance Validation (Weeks 1–4):**
  - Routine care is delivered strictly per standard MoH paper/clinical protocols by the CHW and reviewed by an observing Research Clinical Officer.
  - AURA runs in parallel for concordance recording (`AI + Deterministic output` vs. `Clinical Officer Gold Standard`). AURA outputs do *not* override standard care during Phase A.
  - Transition to Phase B requires formal review by the Clinical Safety Officer confirming `>= 98%` danger-sign recall and zero unsafe dosing recommendations.
- **Phase B — Supervised Implementation & Usability Pilot (Weeks 5–12):**
  - CHWs use AURA actively with real-time supervisory oversight from Kasakula RHC, including the pre-save follow-up order guardrail, vernacular audio follow-up orders, commodity receipt tracking, and monthly DHIS2 verification printouts.

### 3.2 Study Setting
- **Hierarchy:** Northern Province → Kasama District Health Office (Level 3) → **Kasakula Rural Health Centre** (Level 4) → Level 5 Outreach Posts: **Chilengwa Lesa**, **Kampamba**, and **Kapongolo** (including surrounding villages such as Chiba, Lukupa, Milima, Mulenga, and neighbouring communities).

---

## 4. Study Population, Eligibility & Sample Size

### 4.1 Participant Groups
1. **Pediatric Patients & Caregivers:** Children aged **0 to 59 months** presenting with acute illness (fever, cough/fast breathing, diarrhoea, suspected malnutrition/oedema, or danger signs) accompanied by an adult parent/legal guardian (`>= 18 years`) able to provide informed consent.
2. **Community Health Workers (CHWs):** Trained MoH iCCM CHWs stationed at the three study Outreach Posts (`N = 3–10` across catchment expansion).
3. **Health Facility Staff & District Supervisors:** Clinical Officers, Nurses, Environmental Health Technologists (EHTs), and Health Information Officers at Kasakula RHC / Kasama DHO (`N = 6–12`).

### 4.2 Exclusion Criteria
- Children requiring immediate resuscitation / life-threatening emergencies where digital intake could cause any delay (stabilization and immediate referral take absolute precedence; retrospective record abstraction only if consented post-stabilization).
- Caregivers declining digital/AI triage consent (the child receives full standard MoH iCCM care immediately without AURA data entry).
- Note on **Infants `<2 months`:** Included for general danger-sign screening and urgent referral tracking, while **strictly excluded** from CHW oral antimalarial/ACT administration per Zambia iCCM protocol.

### 4.3 Sample Size Justification (`[Confirm with Biostatistician]`)
- **Clinical Concordance Sample (Phase A + B):** Approximately **`N = 250–350` pediatric encounters** across the three Outreach Posts over 12 weeks provides `>= 80%` power (95% CI half-width `<= 5%`) to estimate sensitivity `>= 95%` for danger signs and mRDT positive detection assuming `25–35%` malaria positivity and `15–25%` danger-sign/referral prevalence during peak transmission.
- **Qualitative Usability Sample:** Purposive sample of `15–20` caregivers, all participating CHWs, and `6–8` Kasakula RHC/DHO staff for semi-structured interviews / focus group discussions.

---

## 5. Study Procedures & Technical Safeguards

### 5.1 Caregiver Informed Consent & Enrollment
1. Before clinical assessment in AURA, the CHW selects the caregiver's preferred language (**English**, **Icibemba**, or **Cinyanja**) and explains the study using a standardized Participant Information Sheet (PIS).
2. Written/thumbprint research consent is obtained for study participation, alongside AURA's mandatory **Caregiver Digital & AI Triage Consent** gate displaying the CHW's assigned health facility dynamically.
3. Returning patients are matched by name, age, village, and persistent Patient ID (`AURA-2026-KAS-...`) with explicit CHW verification across Outreach Posts to prevent duplicate records.

### 5.2 Clinical Assessment & Anti-Hallucination Controls
- **No Unconstrained AI Prescribing:** AI models convert narration and RDT/oedema/breathing captures strictly into bounded clinical variables (`ExtractedSymptoms`, `RdtOutcome`, `OedemaGrade`).
- **CHW Verification Chips:** CHWs inspect and confirm/toggle extracted symptoms (e.g., *Diarrhoea*, *Fever*, *Cough*) prior to classification.
- **Deterministic Decision Logic:** All classifications, `<2 months` exclusions, 21-day antimalarial rechecks, age-banded ACT packs, and pre-referral Rectal Artesunate prompts are executed exclusively by deterministic Zambia MoH rule logic (`clinicalEngine.ts`), citing the corresponding MoH/NMEC/IMAM section.
- **Conditional Media Prompts:** Respiratory rate video is requested *only* when respiratory symptoms are present; wrong-type media (e.g., foot oedema clip in respiratory slot) is rejected.
- **Facility Clinical Guardrail & Vernacular Audio:** When facility clinicians enter CHW follow-up orders, AURA flags mismatches (e.g., respiratory follow-up ordered for a Severe Malaria case) and allows spoken Bemba/Nyanja voice orders so CHWs clearly understand home-visit instructions.

### 5.3 Commodity, WASH (mWater) & DHIS2 Workflows
- Monthly commodity receipts and per-case consumption (RDT, ACT packs, RAS 100mg, Amoxicillin DT, ORS+Zinc) are logged by Outreach Post.
- Facility-wide shared water points (`mWater` integration framework) correlate 7-day village diarrhoea cases (`>=5 cases` alert threshold) with nearest functional/contaminated sources.
- Facility staff verify monthly Outreach Post records prior to the **4th-of-month** DHIS2 submission window using the tabular A4 register printout and staged `dataValueSets` export.

---

## 6. Ethical Considerations, Safeguarding & Zambia DPA Compliance

### 6.1 Zambia Data Protection Act (No. 3 of 2021) & Data Residency
- **Data Residency:** Research and production databases will be hosted on servers physically located within **Zambia** (or formally authorized by the Office of the Data Protection Commissioner under Section 70 of the DPA).
- **Zero-Training & De-Identification Boundary:** Direct patient identifiers (`childName`, `caregiver`, `patientId`, household GPS) are stripped prior to any cloud AI inference; external inference APIs operate under paid zero-data-retention (no model training) terms, with deterministic rules and roadmap Edge AI running locally on-device.
- **Access Controls & Confidentiality:** CHWs view summaries scoped to their own Outreach Post; Kasakula RHC clinicians view referred cases and catchment surveillance; dataset exports for statistical analysis are fully de-identified.

### 6.2 Child Safeguarding Protocol (TEN-4-FACESp & MCDSS)
- Bruise screening follows Zambian child-protection ethics and **MCDSS** guidelines.
- **Zero Device Retention:** Any safeguarding photograph and note captured during screening is **immediately purged from the CHW device** upon encrypted transmission—preventing unauthorized access if a phone is lost or inspected in the community.
- **Anonymized Escalation:** Alerts (`MCDSS-XXXX`) transmitted to Kasama Social Welfare / RHC safeguarding leads exclude the child's name and Patient ID on initial dispatch, containing only village, age, bruise region, and stage/pattern for confidential follow-up per Zambia's Children's Code Act.

### 6.3 Adverse Events, Clinical Safety & Withdrawal
- **Safety Monitoring:** An independent **Clinical Safety Officer** (Kasama DHO / Paediatric Advisor) reviews discordant cases weekly during Phase A and bi-weekly during Phase B.
- **Reporting Timelines:** Any Serious Adverse Event (SAE), missed severe referral attributable to workflow error, or data breach is reported to the reviewing **REC** and **NHRA** within **24–72 hours** per NHRA reporting guidelines.
- **Voluntary Participation:** Caregivers and CHWs may withdraw at any time without penalty or loss of medical care.

---

## 7. Data Management & Statistical Analysis Plan

- **Primary Diagnostic Analysis:** Sensitivity, specificity, positive/negative predictive value (PPV/NPV), and Cohen's $\kappa$ comparing AURA classifications, mRDT reads, and danger-sign detection against blinded Clinical Officer assessments (stratified by language: English, Icibemba, Cinyanja).
- **NLP Metrics:** Clinical Concept Error Rate (CER), Macro F1 across the 12 core symptoms, and village/age exact-match rate.
- **Health Systems Metrics:** Proportion of Outreach Post monthly reports verified cleanly before the **4th of each month**, discrepancy rate vs. paper registers, and time-to-follow-up completion on RHC referrals.
- **Qualitative Analysis:** Audio-recorded IDIs/FGDs in Bemba/Nyanja/English transcribed, translated, and thematically analyzed (NVivo / Dedoose) for usability, caregiver trust, and voice follow-up comprehension.

---

## 8. Implementation Timeline (`16 Weeks`)

| Phase | Weeks | Key Milestone |
| :--- | :--- | :--- |
| **Regulatory & Setup** | Wk 1–3 | REC & NHRA approvals, Kasama DHO authorization, Zambia server & zero-retention setup, CHW/staff GCP & AURA training |
| **Phase A (Shadow Mode)** | Wk 4–7 | Parallel concordance validation (`~120–150` encounters) + Safety Officer interim gate review |
| **Phase B (Supervised Pilot)** | Wk 8–13 | Active CHW triage, vernacular audio follow-up, mWater mapping, and 2 monthly DHIS2 verification cycles |
| **Analysis & Reporting** | Wk 14–16 | Qualitative interviews, statistical analysis, final NHRA/MoH Technical Report & DPIA closeout |

---

## 9. Dissemination & Benefit Sharing
Study findings will be shared first with participating communities (via Kasakula RHC health committee briefings in Bemba/Nyanja), **Kasama DHO**, **Northern Province Health Office**, **Ministry of Health (MoH)**, **MWDS**, **MCDSS**, and **NHRA**, prior to peer-reviewed publication. No personally identifiable patient or caregiver data will ever be published.

---

## 10. NHRA & REC Submission Package Checklist

- [ ] Signed Cover Letter to REC Chair & NHRA Registrar
- [ ] Completed NHRA Research Application Form & Study Registration Fee Receipt
- [ ] Current Protocol (`Version 1.0`) signed by Principal Investigator
- [ ] Translated **Participant Information Sheets (PIS)** & **Informed Consent Forms (ICF)** in **English, Icibemba, and Cinyanja** (for Caregivers, CHWs, and Facility Staff)
- [ ] Investigator CVs & valid **Good Clinical Practice (GCP)** certificates
- [ ] Institutional Support / Gatekeeper Letters from **Northern Province Health Office**, **Kasama DHO**, and **Kasakula RHC**
- [ ] Supporting Technical & Governance Annexes:
  - `/docs/01_AURA_Full_Feature_Set.md`
  - `/docs/02_AURA_Technical_Dossier_and_NLP_Benchmarks.md`
  - `/docs/03_AURA_Data_Protection_Zambia_DPA_and_Clinical_Grounding.md`
  - `/docs/04_AURA_Data_Protection_Impact_Assessment_Plan.md`
  - `/docs/05_DHIS2_mWater_and_MCDSS_Integration_Plan.md`
- [ ] Qualitative Interview / Focus Group Topic Guides & Case Concordance CRF (Case Report Form)
