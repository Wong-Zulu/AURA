# AURA — Data Protection Impact Assessment (DPIA) Plan

**Framework:** Zambia Data Protection Act No. 3 of 2021 (ODPC DPIA Methodology for High-Risk Processing of Sensitive Health Data & Data of Minors)  
**Scope:** Community Health Worker (CHW) mobile triage, Kasakula RHC clinical dashboard, DHIS2 monthly reporting, mWater WASH correlation, and MCDSS anonymous safeguarding alerts.

---

## 1. DPIA Trigger Criteria
A formal DPIA is mandatory prior to live deployment in Kasama District because AURA processes:
1. **Sensitive Personal Data** (pediatric medical diagnoses, clinical photos/videos, malaria travel history).
2. **Data Concerning Vulnerable Individuals** (children under 5 / minors and suspected child-abuse victims).
3. **Emerging Technologies** (multimodal AI vision/NLP triage assistance).
4. **Cross-Agency Data Flows** (MoH Health Facilities / DHIS2, Ministry of Water Development & Sanitation / mWater, and MCDSS Social Welfare).

---

## 2. Data Flow Mapping & Inventory

| Data Category | Origin | Storage & Retention | Downstream Recipients |
| :--- | :--- | :--- | :--- |
| **Child Demographics & Patient ID** (`childName`, `age`, `gender`, `guardian`, `village`) | CHW Assessment Step 1 | Zambia-hosted MoH server (Prototype: browser `localStorage`); retained per MoH pediatric medical record schedule | Logged-in CHW Outreach Post & Kasakula RHC staff |
| **Caregiver Digital & AI Consent** (`caregiverConsent`, `consentTimestamp`) | CHW Step 1 (EN / BEM / NYA) | Linked permanently to each `VisitRecord` and `CaseItem` | MoH clinical & ODPC audit logs |
| **Routine Clinical Media** (mRDT photo, breathing video, oedema clip) | CHW Step 2 | Processed transiently by AI; compressed audit thumbnail optional inside MoH Zambia storage | Kasakula RHC reviewing clinician (if referred) |
| **Safeguarding Media & Bruise Notes** (`TEN-4-FACESp`) | CHW Step 2 (if bruise flagged) | **Zero retention on CHW device** (immediately purged post-dispatch); anonymized summary in restricted vault | MCDSS Social Welfare officer only (village + age + bruise stage; **no child name or Patient ID**) |
| **Facility Treatment & Vernacular Audio Follow-Up Orders** | Kasakula RHC Modal | Zambia-hosted MoH server; accessible only to assigned CHW & RHC | Referring CHW's Referrals screen |
| **Aggregate Surveillance Counts** | Facility DHIS2 Tab | Aggregate indicator totals only (no names, no Patient IDs) | MoH DHIS2 (`dataValueSets`) |
| **Water Point GPS & Status** | mWater API | Facility-wide WASH GIS dataset (public/utility infrastructure metadata; no PII) | Kasakula RHC & Water/District teams |

---

## 3. Risk Assessment Matrix & Mandatory Mitigations

| Risk ID | Identified Privacy / Clinical Risk | Likelihood / Impact | Planned Mitigation | Residual Risk |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | **Cross-border health data egress / AI vendor training** on Zambian children's records | Medium / High | Strip all direct identifiers (`childName`, `caregiver`, `patientId`, GPS) prior to external inference; execute Enterprise Zero-Data-Retention (ZDR) agreement; migrate vision/ASR to on-device Edge AI and host DB in Zambia Tier-3 data centre. | Low |
| **R-02** | **Loss or theft of CHW phone** exposing sensitive abuse photos or patient records | High / High | Zero-storage policy for safeguarding photos (`localStorage` purge confirmed); device-level PIN/biometric lock; short-lived OAuth tokens; remote wipe via MoH MDM. | Low |
| **R-03** | **Invalid consent due to language barrier** (caregiver does not understand English AI terms) | Medium / High | Consent prompt localized in **Icibemba**, **Cinyanja**, and **English** with dynamic facility naming; assessment blocked unless consent checkbox is tapped. | Low |
| **R-04** | **Re-identification of anonymous MCDSS alert** in small villages | Medium / Medium | Restrict MCDSS vault access via RBAC; decouple alert ID (`MCDSS-XXXX`) from clinical `Patient ID`; deliver via encrypted channel rather than open unauthenticated email. | Low–Medium |
| **R-05** | **Clinical misclassification from dialect/ASR error** | Medium / High | Interactive Step 2 **Detected Symptoms Confirmation Chips**; deterministic MoH iCCM safety rules; facility pre-save follow-up order verification + vernacular voice orders. | Low |
| **R-06** | **Double-counting or unauthorized DHIS2 edits** | Medium / Medium | Mandatory Facility Supervisor verification state (`Verified · Ready for DHIS2`) prior to the 4th-of-month submission cutoff and immutable audit trail (`dhis2VerifiedBy`, `dhis2VerifiedAt`). | Low |

---

## 4. Phased DPIA Execution & Governance Plan (Pre-Go-Live)

1. **Phase 1 — Appointment & Mapping (Weeks 1–2):**
   - Designate MoH / Project **Data Protection Officer (DPO)** and **Clinical Safety Officer**.
   - Register AURA as a health data processing system with the **Office of the Data Protection Commissioner (ODPC)** under Zambia DPA No. 3 of 2021.
2. **Phase 2 — Technical Hardening & Residency Setup (Weeks 3–6):**
   - Provision Zambia-resident PostgreSQL/FHIR/DHIS2 staging infrastructure.
   - Implement server-side PII redaction proxy and Enterprise ZDR AI endpoints.
   - Replace prototype Gmail OAuth alerting with MoH/MCDSS encrypted webhook/SMTP relay.
3. **Phase 3 — Community & Ethics Consultation (Weeks 7–8):**
   - Test Icibemba/Cinyanja consent comprehension with caregivers and CHWs in Kasama District.
   - Submit DPIA + Clinical Safety Case to **Kasama DHO**, **MoH Information & Research Ethics / NHRA** (if structured evaluation/study is conducted).
4. **Phase 4 — Pilot Audit & Periodic Review (Post-Launch Quarterly):**
   - Quarterly audit of consent completion rates (`100%` target), safeguarding purge integrity, RBAC access logs, and DPIA re-assessment before scaling beyond Kasama District.
