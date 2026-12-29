# AURA — DHIS2, mWater, and MCDSS Interoperability & Integration Plan

**Objective:** Eliminate parallel paper-book reporting, correlate pediatric diarrhoeal spikes with shared community water infrastructure, and establish secure multi-ministerial workflows across **Ministry of Health (MoH)**, **Ministry of Water Development and Sanitation (MWDS)**, and **Ministry of Community Development and Social Services (MCDSS)**.

---

## 1. Ministry of Health (MoH) DHIS2 Integration Plan

### 1.1 Organizational Hierarchy Alignment (Levels 1–5)
AURA adopts Zambia HMIS/DHIS2's 5-level facility hierarchy directly:
- **Level 1:** National (MoH Headquarters)
- **Level 2:** Provincial (Northern Province Health Office)
- **Level 3:** District (Kasama District Health Office)
- **Level 4:** Health Facility (e.g., Kasakula Rural Health Centre)
- **Level 5:** Outreach Post (CHW residence mapped with Lat/Long GPS, e.g., Chilengwa Lesa, Kampamba, Kapongolo — each serving ~500–750 catchment population across assigned villages)

### 1.2 Preventing Parallel Reporting & Double Counting
- **4th-of-Month Verification Gate:** Per Zambia Community Malaria & iCCM protocols, CHWs submit verified monthly numbers by the **4th of each month**.
- **Built-In Facility Verification Workflow (`Dhis2RegisterPanel.tsx`):**
  1. Facility staff filter cases by **Outreach Post** and **Reporting Month (`YYYY-MM`)**.
  2. Each record starts as `Pending Verification` and is reviewed/marked `Verified · Ready for DHIS2` (or `Flagged for Review`) with reviewer timestamp (`dhis2VerifiedBy`, `dhis2VerifiedAt`).
  3. **Interim Proof-of-Concept Mode (Pre-MoH API Approval):** Health facilities generate a clean **A4 Landscape Tabular Printout (Paper / PDF)** per Outreach Post and download structured CSV/JSON so facility staff enter verified totals directly into DHIS2 without keeping separate paper CHW registers.

### 1.3 Live DHIS2 API Rollout Roadmap
- **Already Built:** `POST /api/dhis2/submit` and `buildDhis2DataValueSet()` assembling standard DHIS2 `dataValueSets` payloads (`ZM_MOH_ICCM_MALARIA_MONTHLY`, period `YYYYMM`, orgUnit UID, and 11 core indicators including `MAL_RDT_TESTED`, `MAL_RDT_POSITIVE`, `MAL_TRAVELLED_CASE`, `MAL_LOCAL_CASE`, `MAL_ACT_DISPENSED`, `MAL_RAS_PREREFERRAL`, `ICCM_PNEUMONIA`, `ICCM_DIARRHOEA`, `IMAM_SAM_MAM`, `ICCM_URGENT_REFERRALS`).
- **Pre-Go-Live Steps:**
  1. Import official MoH DHIS2 OrgUnit UIDs and CHW roster (`province`, `district`, `facility`, `outreachPost`, `fullName`, `latLong`).
  2. Map AURA `dataElement` codes to exact live MoH HMIS/DHIS2 Data Element UIDs and `categoryOptionCombo` disaggregations (age `<2m`, `2–11m`, `12–59m`; gender).
  3. Configure `DHIS2_BASE_URL`, `DHIS2_API_TOKEN` (scoped service account), and `DHIS2_ORG_UNIT_UID` after MoH approval to activate automatic verified sync.

---

## 2. mWater Integration Plan (Ministry of Water Development & Sanitation)

### 2.1 Shared Catchment Spatial Model
- Unlike CHW case dashboards (scoped to Level 5 Outreach Posts), water points in AURA's **Water Points (mWater)** module are rendered **facility-wide across the Health Facility catchment area**, reflecting the reality that residents from neighbouring outreach posts share boreholes, shallow wells, and springs.

### 2.2 Currently Implemented Framework
- **Endpoint Ready:** `GET /api/mwater/water-points` connects to `MWATER_API_URL` (authenticated via `MWATER_API_TOKEN`) and maps water point GPS coordinates (`lat`, `lng`), source type, inspection date, E. coli risk, and status (`Functional`, `Damaged`, `Contaminated`, `Disused`).
- **Catchment Proximity & Outbreak Correlation (`WaterPointsMapPanel.tsx`):**
  - Displays all water points alongside Kasakula RHC on Google Maps (`region="ZM"`).
  - Computes **nearest water point** and **nearest safe functional water point** (Haversine distance in meters/km) for any **Village**, **Patient record**, or **Custom Household GPS**.
  - Links directly with the **7-Day Diarrhoea & Water-Point Outbreak Monitor** (triggering alerts when `>= 5` weekly diarrhoea cases appear in a village).

### 2.3 Go-Live Roadmap with MWDS / mWater
1. Obtain scoped mWater API Client/Token filtered by Kasama District / Northern Province bounding box or water-scheme IDs.
2. Enable **bidirectional field feedback**: when a CHW flags a borehole as `Damaged` or `Contaminated` during an outbreak cluster, push a structured maintenance/water-testing ticket back to MWDS / Rural Water Supply & Sanitation (RWSS) teams via mWater Issues API or District WASH email webhook.
3. Capture optional household GPS pins during diarrhoea intake (with caregiver consent) for sub-village cluster mapping.

---

## 3. Future MCDSS Integration Plan (Child Protection & Social Welfare)

### 3.1 Current Safeguarding Architecture
- **TEN-4-FACESp Screening + Device Zero-Retention:** Suspected non-accidental bruising generates an anonymized alert (`MCDSS-XXXX`) restricted to the **MCDSS Social Welfare** vault and silently dispatched via Gmail (`POST /api/aura/send-alert-email`), while all bruise photos and notes are immediately wiped from the CHW's phone.

### 3.2 Future Interoperability with MCDSS Case Management Systems
1. **Direct API / ZAMRIS / Child Protection Case Management Integration:**
   - Replace interim Gmail dispatch with an authenticated **REST / Webhook or HL7 FHIR Referral** endpoint connected directly to MCDSS District Social Welfare Office (DSWO) case management portals.
2. **Two-Tier Identity Escrowing (Privacy-Safe Linkage):**
   - **Initial Alert:** Remains strictly anonymized (`village`, `age`, `bruiseLocation`, `bruiseStage`, `patterned`) to protect the child and CHW during community visits.
   - **Authorized Investigation Unlock:** When an accredited MCDSS Social Welfare Officer opens a formal investigation, a dual-authorization token (Kasakula RHC In-Charge + DSWO Officer) resolves the `MCDSS-XXXX` token to the child's household/guardian details inside the Zambia-hosted server—with every access logged in an immutable audit trail.
3. **Closed-Loop Outcome Confirmation:** Allow DSWO officers to update protective action status (`Home Safety Check Initiated`, `Child Protected / Relocated`, `Closed`) without exposing confidential social-work case notes back to community CHW devices.
