# AURA — Community Health Worker (CHW) User Training Manual

**Document ID:** AURA-DOC-12  
**Language:** English (Trainer & CHW Workshop Edition)  
**Target Audience:** Community Health Workers (CHWs), CHW Supervisors, and Kasakula RHC Facility Trainers  
**Pilot Catchment:** Northern Province → Kasama DHO → Kasakula Rural Health Centre → Chilengwa Lesa, Mulenga, Lukupa, and Kapongolo Outreach Posts  
**Version:** 1.0  
**Date:** 22 December 2026  

---

## Welcome to AURA

**AURA** helps you assess sick children, support pregnant mothers and newborns, track referrals, manage your medicine stock, and check your monthly paper registers—even when there is no mobile internet signal.

Remember two golden rules whenever you use AURA:
1. **The child always comes first.** If a child has a danger sign or you are unsure of a result, refer promptly or use **Consult Health Facility**—never delay care because of the phone.
2. **AURA supports your clinical training—it does not replace your judgement.** Always read caregiver consent first and verify symptoms carefully before saving.

---

## Module 1: Getting Ready & Navigating the App

### 1.1 Suggested Workshop Agenda (Half-Day CHW Training)
| Time | Session | Activity |
|---|---|---|
| 08:30 – 09:00 | Welcome & Phone Setup | Sign in, switch languages (`EN` / `BEM` / `NYA`), explore Home & `Modules ▾`. |
| 09:00 – 10:15 | Child Triage (Steps 1–3) | Consent, patient search, voice/offline input, RDT & video checks, safety alerts. |
| 10:15 – 10:30 | Tea Break | — |
| 10:30 – 11:15 | Referrals & Tele-Consult | Overdue referrals, voice orders, **Consult Health Facility**, offline SMS fallback. |
| 11:15 – 12:00 | Maternal ANC, Stock & Books | ANC/MMS visits, logging resupply receipts, scanning paper register pages. |
| 12:00 – 12:30 | Privacy, Field Help & Practice | Zero-trace safeguarding rule, **AURA Field Help**, practical competency check. |

### 1.2 Signing In & Logging Out
1. Open AURA on your assigned Android phone or tablet (Chrome browser).
2. Select **your name** from the CHW dropdown list. Check that your assigned **Outreach Post** matches your catchment.
3. Enter your **password** and tap **Sign In**.
4. When you finish using a shared device, always tap **Logout** in the top bar so the next person cannot see your active work.

> **Need to reset a forgotten password?** Ask the Kasakula RHC In-Charge or your CHW Supervisor. Never share your password with anyone else.

### 1.3 Switching Languages (`EN` / `BEM` / `NYA`)
Tap the language button in the top bar anytime to switch between:
- **`EN`** — English
- **`BEM`** — Icibemba
- **`NYA`** — Cinyanja

Switching languages immediately updates field labels, the **Caregiver Consent script**, the **iCCM Refresher Guide**, and **AURA Field Help**—without erasing your current form.

### 1.4 Knowing Your Screen Layout
Your **Home** screen is intentionally simple so you can find what you need in seconds:

| Button / Menu | Location | What You Use It For |
|---|---|---|
| **Assess** | Home Screen | Start a new sick-child assessment (Steps 1 → 2 → 3). |
| **Referrals** | Home Screen | See referred children, overdue `2+ day` alerts, Tele-Consult replies, and voice orders from Kasakula RHC. |
| **Cases** | Home Screen | Review children you have seen, search histories, and view Outreach Post counts. |
| **`Modules ▾`** | Top Bar | Open **Scan Paper Register**, **Maternal Health & ANC**, **Commodity Stock**, **iCCM Refresher Guide**, and **AURA Field Help**. |

> **Tip:** Look at the small **number badge** on **`Modules ▾`**. A **red number** means you have urgent maternal or newborn tasks due today. A **teal number** shows scheduled routine ANC/PNC visits.

---

## Module 2: Assessing a Sick Child (The 3-Step Workflow)

### Step 1: Search Patient, Read Consent & Capture the Story
1. Tap **Assess** on the Home screen.
2. **Search first** at the top of Step 1 if the child may have visited before. Type the child's name (or Patient ID `AURA-2026-KAS-...`) and tap the matching child so their past visits stay linked.
   - *Why this matters:* Linking returning children lets AURA warn you automatically if the child already received malaria medicine in the past **3 weeks (21 days)**.
3. **Read Caregiver Consent aloud** in English, Icibemba, or Cinyanja, then tick the **Consent** checkbox once the caregiver agrees. AURA will not let you continue without consent.
4. **Tell the story:**
   - Tap the **microphone** button and speak clearly close to the phone (away from wind or crowd noise), **OR** type a short note directly.
   - Read the text carefully and fix any misheard name, age, village, or symptom word.
5. **Run extraction:**
   - With internet signal: tap **Analyze with AI**.
   - With **no internet / low data / slow network**: tap **Offline Zambia MoH Rules**. AURA works completely offline and applies the same safety checks.
6. If AURA asks **"Is this the same child?"**, compare the village, last visit date, and previous CHW name before tapping **Yes, same child** or **No, new child**.

### Step 2: Check Symptoms, Photos, Travel History & Child Rights
Review every section carefully—never skip past a highlighted prompt:

1. **Symptom Confirmation Chips:** Tap chips to confirm or correct what the child has (`Fever`, `Diarrhoea / Loose Stools`, `Cough / Fast Breathing`, `Vomiting Everything`, `Sunken Eyes`, `Convulsions`).
2. **Malaria mRDT Photo Check** *(when fever/malaria is suspected)*:
   - Place the cassette **flat in bright daylight** with no shadows across the window.
   - Keep both the **C (Control)** and **T (Test)** zones sharp inside the photo frame.
   - If AURA reports **`Unclear Frame`**, retake the photo in better light.
   - If AURA reports **`Damaged / Invalid`** (for example, missing C line or blood-flooded strip), repeat the test with a new cassette.
3. **Prior Malaria Medicine (<3 Weeks):** Tick this box if the caregiver reports the child took Coartem/ACT, DHAp, quinine, or artesunate at any clinic, pharmacy, or home within the last **21 days**.
4. **Malaria Travel History** *(required for every Positive mRDT)*:
   - Choose **`Travelled Case`** if the child slept **at least 1 night in another district** in the past **1 month**, and type the district name.
   - Otherwise choose **`Local Case`**.
5. **Respiratory Video Check** *(shown only when cough or breathing signs are ticked)*:
   - Keep the child calm and record the bare chest/upper abdomen steadily so AURA can count breaths per minute and check for chest indrawing.
   - Never upload an unrelated photo or clip—AURA will flag **`Unclear Frame`** and refuse to guess.
6. **Nutrition & Hydration (IMAM):**
   - Adjust the **MUAC slider** (mm) if measured: `<115 mm` = SAM; `115–124 mm` = MAM.
   - For the **Foot Oedema clip**, press both thumbs gently on top of the child's feet, release, and record for 3–5 seconds.
7. **Child Rights Verification:**
   - Record **Birth Certificate Status** (`Registered`, `Birth Notification Only`, `Not Registered`, or `Unknown`).
   - For children aged **6 years and older**, record **School Attendance**. Selecting **`Not Attending School`** discreetly notifies Kasama MCDSS Social Welfare so the family can receive support under Zambia's free education policy.

### Step 3: Review Action Plan, Safety Warnings & Save
Check AURA's classification carefully before handing over medicine:
- **Red Warnings (Urgent Referral):**
  - Infants **under 2 months (`<2m`)**: Do **NOT** give oral ACT or standard RAS. Refer immediately to Kasakula RHC.
  - **Prior antimalarial `<3 weeks`:** Do **NOT** repeat oral ACT. Refer urgently.
  - **Severe Malaria (convulsions, vomiting everything):** Do **NOT** give oral ACT. Confirm pre-referral **Rectal Artesunate (RAS 100mg)** per age band and refer immediately.
- **ACT Split-Pack Guidance:** If **`ACT 1x18`** is out of stock (`0`), AURA automatically shows a combined split-pack option (for example, `1× ACT 1x12 + 1× ACT 1x6`).
- **Nutrition Advice:** For SAM or MAM children under 6 months, advise **exclusive breastfeeding only**. For children 6 months and older, share the local Kasama seasonal food tips and recipes shown.
- Tap **Save, Sync & Update Stock** when you are ready to record the visit and deduct medicines.

> **Practice Exercise 1 (Role Play):** Pair up with another CHW. One person acts as a caregiver bringing a 2-year-old girl from Lukupa Village who has fever and took Coartem 13 days ago. Complete Steps 1–3 using **Offline Zambia MoH Rules**. Confirm that AURA blocks oral ACT and deducts `0` ACT packs.

---

## Module 3: Asking Kasakula RHC for Help ("Consult Health Facility")

Use **Consult Health Facility** in **Step 3** whenever something feels doubtful—for example, if you disagree with a fast-breathing count or are uncertain about a faint mRDT line.

1. **Before** tapping *Save, Sync & Update Stock*, tap **Consult Health Facility**.
2. Select the **area you are unsure about** (e.g., *Fast Breathing / Chest Indrawing* or *mRDT Reading*).
3. Type a short question **or** record a brief **Icibemba / Cinyanja / English voice note**.
4. Tap **Send Sense-Check**. AURA **holds your drug stock** (no ACT or Amoxicillin deducted yet) until the clinician replies.
5. **If you have no internet:** Open **Referrals** and tap **Copy SMS Consult** or **Send Low-Signal SMS** to send a short text message straight to Kasakula RHC.
6. When the clinician replies, read or play their voice message in **Referrals**, follow the final guidance, and tap **Acknowledge Clinician Sense-Check**.

---

## Module 4: Managing Referrals, Overdue Alerts & Voice Orders

1. Tap **Referrals** on the Home screen daily.
2. Look first for **red `Overdue (2+ days)` banners**. These are urgent referrals who have not yet arrived at Kasakula RHC after 2 days. Contact or visit the caregiver to help them travel urgently.
   - *Note:* When an overdue patient finally reaches Kasakula RHC, the facility clinician records the **reason for the delayed arrival** (for example, no transport, feeling better, or worsening condition) so Kasama DHO can plan better support for your catchment.
3. Once Kasakula RHC treats a referred child, you will see:
   - **Kasakula RHC Treatment Notes**
   - **Written Follow-Up Orders** (in plain English)
   - **Playable Voice Order** (in Icibemba, Cinyanja, or English—turn your phone volume up to listen!)
4. Visit the child's home, follow the instructions, and tap **Mark Home Visit Done** to close the referral loop.

---

## Module 5: Maternal Health, ANC & UNIMMAP MMS

Open **`Modules ▾ → Maternal Health & ANC`**.

| Tab Inside ANC | What to Do |
|---|---|
| **Tasks** | Check every morning for urgent danger-sign follow-ups, due ANC visits, or newborn PNC visits. |
| **Register** | Add a newly identified pregnant woman using LMP, EDD, weeks/months pregnant, or unknown-GA criteria. |
| **Home Visit** | Track the **WHO 8-ANC schedule**, check the 11 pregnancy danger signs, confirm LLIN/HIV/TT/deworming, and dispense **30-tablet UNIMMAP MMS bottles** (auto-deducted from Stock). |
| **Delivery** | Record maternal outcome, baby birth weight and length, BCG/Birth Polio vaccines, breastfeeding within 1 hour, and any newborn danger signs. |

> **Remember:** Voice dictation works across Registration, Home Visit, and Delivery forms too! Danger signs and home/unattended deliveries automatically alert Kasakula RHC.

---

## Module 6: Scanning Paper Registers for DHIS2 Reconciliation

At the end of the month, AURA helps you double-check your paper **Passive Register** or **Active Register** totals before submitting to Kasakula RHC:

1. Open **`Modules ▾ → Scan Paper Register`**.
2. Choose **Passive Register** or **Active Register** and pick the correct **Reporting Month (`YYYY-MM`)**.
3. Lay each page flat in **bright daylight** (avoid shadows across handwritten digits).
4. Photograph or upload **1 to 10 pages** in order, including the **bottom-of-page totals box** and your **closing stock balances**.
5. Tap **Read & Tally Pages**.
6. AURA counts the patient rows independently and compares them to your handwritten totals across **Malaria**, **ARI / Respiratory**, **Diarrhoea**, and **Malnutrition**:
   - **`Tallied` (Green):** Your written totals match AURA's row count! Your summary is ready for facility verification and DHIS2 entry.
   - **`Discrepancy Flagged` (Amber):** Check the listed line(s) showing AURA's count vs. your written count, recount your book carefully, and correct before submitting.

> **Privacy Check:** AURA is instructed **never** to copy patient names, caregiver names, phone numbers, or NRC numbers from your paper register photos.

---

## Module 7: Managing Commodity Stock & Monthly Receipts

1. Open **`Modules ▾ → Commodity Stock`**.
2. Review **Opening Balance**, **Received**, **Dispensed**, and **Net Balance** for every item (`RDT`, `Coartem 1x6/12/18/24`, `RAS 100mg`, `Amoxicillin DT`, `ORS+Zinc`, and `UNIMMAP MMS`).
3. Whenever Kasakula RHC issues new supplies to you:
   - Tap **+ Log Resupply Receipt**.
   - Select the item, enter the exact quantity received and source (e.g., *Kasakula RHC*), and save.
4. Keep an eye on **low-stock** or **zero-stock** lines and report them early to Kasakula RHC before you run out.

---

## Module 8: Safeguarding, Privacy & Keeping Children Safe

- **Always use AURA's built-in safeguarding screen** when you suspect physical harm (`TEN-4-FACESp` body map). **Never** take photos of injured children into your personal phone gallery or share them on WhatsApp.
- **Why does the safeguarding photo disappear right after saving?** That is **by design!** AURA immediately wipes the photo and sensitive details from your phone after sending a confidential, anonymised alert to Kasakula RHC and Kasama MCDSS Social Welfare.
- **Do not write patient names in SMS fallbacks.** Use only the case code and clinical question when sending a low-signal SMS.

---

## Module 9: Quick Troubleshooting ("If You Get Stuck...")

You can open **`Modules ▾ → AURA Field Help`** anytime offline (in English, Icibemba, or Cinyanja) and search by keyword. Here is a quick pocket summary:

| Problem | What To Do Immediately |
|---|---|
| **No internet / data finished** | Keep working! Tap **Offline Zambia MoH Rules** during assessments. Save cases locally; tap **Retry Sync** in **Cloud DB** once signal returns. |
| **Microphone will not start** | Check phone browser mic permission, or type a short note directly into the text box. |
| **Camera blurry / `Unclear Frame`** | Move into natural daylight, wipe the lens, hold phone flat and steady, and retake. |
| **Cannot move from Step 2 to Step 3** | Scroll up to check for a highlighted **Malaria Travel History** or required field prompt. |
| **Cannot hear facility voice order** | Raise your phone's media volume and wait a few seconds for the clip to load. |
| **Register tally shows `Discrepancy Flagged`** | Recount the specific row/disease column listed in the alert box and confirm handwriting is clear. |
| **Safeguarding photo vanished** | Normal safety feature—it was wiped from your device after alerting Kasakula RHC / MCDSS. |
| **Need clinical dosing help (not app help)** | Open **`Modules ▾ → iCCM Refresher Guide`** (7 offline chapters with quizzes in EN/BEM/NYA). |

---

## Trainer Sign-Off & Practical Competency Checklist

Trainees should demonstrate each skill independently before independent field use:

| Competency Check | Demonstrated? |
|---|---|
| 1. Signs in, switches language (`EN`/`BEM`/`NYA`), and navigates `Modules ▾` menu | ☐ Yes  ☐ Retry |
| 2. Reads caregiver consent aloud and links a returning child without creating a duplicate ID | ☐ Yes  ☐ Retry |
| 3. Runs **Offline Zambia MoH Rules** and confirms Step 2 symptom chips + travel history | ☐ Yes  ☐ Retry |
| 4. Recognises `<2m`, `<3 weeks prior ACT`, and severe malaria `RAS` warnings | ☐ Yes  ☐ Retry |
| 5. Uses **Consult Health Facility** and knows how to copy the **Low-Signal SMS** fallback | ☐ Yes  ☐ Retry |
| 6. Plays a facility voice order in **Referrals** and closes a completed home visit | ☐ Yes  ☐ Retry |
| 7. Logs an ANC/MMS visit and records a **Commodity Stock** resupply receipt | ☐ Yes  ☐ Retry |
| 8. Photographs a paper register page clearly and reads **`Tallied`** vs. **`Discrepancy Flagged`** | ☐ Yes  ☐ Retry |
| 9. Explains why safeguarding photos are wiped from the device immediately | ☐ Yes  ☐ Retry |

**CHW Name:** _______________________________  **Outreach Post:** _____________________  
**Trainer / RHC In-Charge:** ___________________  **Date:** ______________  **Signature:** _______________
