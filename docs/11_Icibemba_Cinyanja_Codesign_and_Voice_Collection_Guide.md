# AURA Icibemba & Cinyanja Co-Design Workshop, Phrase Capture Templates & Voice Recording SOP

**Document ID:** AURA-DOC-11  
**Version:** 1.0 (Field Linguistics Co-Design & Zero-PII Voice Collection Protocol)  
**Target Languages:** Rural Kasama Icibemba (`bem`) & Cinyanja (`nya`) including natural English code-switching  
**Target Site:** Kasakula Rural Health Centre & Kasama District Outreach Posts, Northern Province, Zambia  
**Prepared:** December 2026

---

## 1. Purpose & Cost-Conscious Upgrade Strategy

AURA currently supports **English, Icibemba, and Cinyanja** through offline symptom keyword matching (`clinicalEngine.ts` / `maternalEngine.ts`) and cloud narrative extraction. However, the live microphone button currently relies on the mobile browser's built-in speech recogniser, which only listens for English (`en-ZM`) rather than native Bemba or Nyanja speech.

Before investing in paid Speech-to-Text (STT) infrastructure, this workshop lets your clinical team **dramatically improve AURA's local language accuracy at $0 software cost**:

| Approach | How It Works | Upfront / Monthly Cost | Best Role in AURA |
|---|---|---|---|
| **1. Co-Design Phrase Lexicon + Offline Rules** *(Immediate, $0)* | Feed 100–200 verified Kasama Bemba/Nyanja symptom & negation phrases into `clinicalEngine.ts` and Gemini prompts | **$0** | Strengthens **both offline triage and cloud NLP** immediately |
| **2. Bilingual Quick-Tap Symptom Chips** *(Immediate, $0)* | Tap English/Bemba/Nyanja symptom badges alongside typing/dictation | **$0** | Zero-error fallback in noisy clinic yards |
| **3. Multimodal Gemini Audio Clip Parsing** *(Online)* | Record a 15–45s audio note (`MediaRecorder`) and send to Gemini / Vertex AI audio endpoint | Free on sandbox; low pay-as-you-go per-clip cost in production | Handles spoken Bemba/Nyanja + code-switching without a separate STT server |
| **4. Open-Source Meta MMS (`bem`/`nya`) or Fine-Tuned Whisper** | Run open-source ASR models locally on a laptop or self-hosted GPU server | **$0 software licence**; ~$30–$100/mo server GPU if hosted for 40 CHWs | Ideal when **100% in-country / offline audio transcription** is required |

---

## 2. How to Arrange the Co-Design Session

### 2.1 Recommended Participants (6–8 People Maximum)
Keeping the group small ensures every dialect nuance is heard without overwhelming the note-taker:
- **3–4 Active CHWs** from different Kasakula outreach posts (mixing younger and older CHWs, male and female, representing rural Kasama Icibemba and any Nyanja-speaking households).
- **1 Facility Clinical Officer / Senior Nurse** (validates exact clinical meaning against Zambia MoH iCCM/IMAM definitions).
- **1 Maternal / ANC Nurse or Midwife** (validates pregnancy, danger-sign, MMS, and postnatal expressions).
- **1 Workshop Facilitator & 1 Digital Note-Taker** (manages timing, captures audio clips, and logs exact spellings).

### 2.2 Venue, Materials & Privacy Rules
- **Venue:** One quiet room at Kasakula RHC (for clear baseline voice recordings) plus 15 minutes on a sheltered outdoor veranda (to record realistic clinic background noise samples).
- **Equipment:** 2 Android smartphones (similar to what CHWs will carry in the field), 1 laptop for typing into the capture templates, printed copies of **Templates A–C**, pens, and a clock/timer.
- **Strict Zambia DPA Privacy Rule:** **NEVER record real caregivers or real sick children during this workshop, and NEVER speak real names or villages in training audio.** All recordings must be fictional CHW roleplays using anonymous test labels (`"Child Test 1"`, `"Village Alpha"`).

### 2.3 Suggested 1-Day Schedule (or Two Half-Days)

| Time Block | Session Focus | Concrete Output |
|---|---|---|
| **08:30–09:00** | Welcome, AURA Demo & Privacy Briefing | Participants test current AURA voice/text triage and sign volunteer voice consent |
| **09:00–10:30** | **Paediatric iCCM & Nutrition Phrases** (Template A) | Verified Bemba & Nyanja idioms for fever, diarrhoea, fast breathing, oedema, MUAC, and bruising |
| **10:30–11:00** | *Tea Break* | — |
| **11:00–12:15** | **Negations, Modifiers & 21-Day Drug History** (Template C) | Exact ways mothers say *"no fever"*, *"not vomiting"*, *"started 3 days ago"*, *"took Coartem last week"* |
| **12:15–13:15** | **Maternal ANC, MMS & Delivery Terms** (Template B) | Expressions for the 11 maternal danger signs, reduced fetal movement, and delivery outcomes |
| **13:15–14:00** | *Lunch* | — |
| **14:00–15:30** | **Structured Roleplay Voice Recording** (Section 4 SOP) | 60–100 clean + realistic-noise audio clips paired with verbatim transcripts & JSON labels |
| **15:30–16:00** | Review & Prioritisation | Top 20 error-prone phrases flagged for immediate addition to AURA |

---

## 3. Critical Linguistic & Clinical Pitfalls to Look Out For

During the workshop, facilitators should actively probe for these five common failure points in rural Zambian health NLP:

1. **Rural Kasama Bemba vs. Urban "Town Bemba":** Textbook or Lusaka-influenced phrases may miss older caregivers' phrasing in villages like Chiba, Lukupa, Milima, or Fube. Always ask: *"How would an elderly grandmother in your village describe this symptom to you?"*
2. **Natural Code-Switching:** CHWs rarely speak pure Bemba or pure Nyanja when reporting cases; they mix local verbs with English clinical nouns (*"Umwana ali na fever ukufuma mailo, alepolomya watery stools, twamupima RDT..."*). **Capture both pure vernacular and realistic mixed speech**—do not ask CHWs to speak artificially formal language.
3. **Negations (Preventing False Danger Signs):** Naive keyword matching breaks if `"vomiting"` appears in *"tapali ukubwesha"* (*no vomiting*) or *"haatambika"* (*not vomiting*). Capture **every common negative prefix/word** (`tapali`, `takwaba`, `tabwesha`, `palibe`, `sakatambika`, `ayi`).
4. **Symptom Confusion & Overlapping Terms:**
   - Distinguish **vomiting everything** (*ukubwesha fyonse* / *kusanza chilichonse*) from mild spitting up or **diarrhoea** (*ukupolomya* / *kutsegula m'mimba*).
   - Distinguish **convulsions/fits** (*ukushikimana* / *umusamfu* / *kugwa nkhokwe*) from ordinary shivering due to fever/chills (*ukututuma ku mpepo*).
   - Capture respectful euphemisms around **vaginal bleeding**, **stillbirth/miscarriage**, **reduced fetal movement**, and **non-accidental child bruising / physical abuse**.
5. **Duration, Age & Prior Medication Clues:** Ensure phrases accurately separate *"started 2 days ago"* from *"2 years old"*, and capture how caregivers refer to antimalarials obtained earlier from shops or neighbours (*"Coartem"*, *"umuti wa malungo"*, *"mankhwala a malungo"*).

---

## 4. Phrase Capture Templates (Print or Digital Sheet)

### Template A: Paediatric iCCM, Malnutrition & Safeguarding Phrase Sheet

*Instructions: Fill in every local way a mother or CHW expresses each concept in Kasama rural Icibemba and Cinyanja (including mixed English phrases). Record both positive ("present") and negative ("absent") expressions.*

| Clinical Field | Clinical Meaning (MoH iCCM) | Kasama Icibemba Phrases (Include Idioms) | Cinyanja Phrases (Include Idioms) | How Caregivers Say It Is ABSENT (Negation) |
|---|---|---|---|---|
| **Fever** | Hot body / malaria suspicion | *Alikwata impepo / umubili ulekaba* | *Ali ndi malungo / thupi likutentha* | *Takwaba impepo / thupi silikutentha* |
| **Diarrhoea** | 3+ watery/loose stools in 24h | *Alepolomya / ukufumya amenshi* | *Akutsegula m'mimba / amadzi* | *Talepolomya / mimba yakwe ili bwino* |
| **Vomiting Everything** | Cannot keep fluids/food down | *Alebwesha fyonse / tapwisha amenshi* | *Akusanza chilichonse / sakhoza kumwa* | *Tabwesha / alemwa bwino* |
| **Convulsions** | Seizures / fits (danger sign) | *Umwana aleshikimana / umusamfu* | *Wachita nkhokwe / kugwa* | *Tashikimene / palibe nkhokwe* |
| **Fast Breathing / Cough** | Elevated respiratory rate or cough | *Alekoola / alepema lubilo-lubilo* | *Akukhosomola / akupuma mofulumira* | *Talepema lubilo / kupuma kuli bwino* |
| **Chest In-Drawing** | Lower chest pulls in on inhalation | *Icifuba cileingila mukati* | *Chifuwa chikulowa mkati* | *Icifuba tacileingila* |
| **Sunken Eyes** | Dehydration sign | *Amenso yaya mukati / yafubama* | *Maso alowa mkati* | *Amenso yali bwino* |
| **Bilateral Pitting Oedema** | Swelling of both feet (SAM) | *Amolu nayafimba / yali na menshi* | *Miyendo yatupa* | *Amolu tayafimbile* |
| **Thin / Reddish Hair** | Kwashiorkor / malnutrition sign | *Umushishi waba uwakashika / wacepa* | *Tsitsi lofiira / loonda* | *Umushishi uli bwino* |
| **Prior Antimalarial (21d)** | Took Coartem/ACT in last 3 wks | *Alinwene umuti wa malungo* | *Anamwa mankhwala a malungo* | *Tanwene umuti wa malungo* |
| **Suspicious Bruise** | Unexplained / patterned bruise | *Alikwata icilonda / ukufimba pa mubili* | *Ali ndi chikwapu / bala* | *Takwaba ifilonda* |

---

### Template B: Maternal Health (ANC, MMS & Delivery) Phrase Sheet

| Maternal Concept | Standard CHT / MoH Meaning | Kasama Icibemba Phrases | Cinyanja Phrases | Notes / Local Taboos |
|---|---|---|---|---|
| **Vaginal Bleeding** | Antepartum / postpartum haemorrhage | *Alefumya umulopa / ukulenga* | *Akutaya magazi* | Often whispered; capture gentle phrasing |
| **Severe Headache / Fits** | Pre-eclampsia / eclampsia danger | *Umutwe ulekalipa sana / ukushikimana* | *Mutu ukuwawa kwambiri / nkhokwe* | Distinguish mild tiredness vs. severe headache |
| **Reduced Fetal Movement** | Baby stopped kicking / moving | *Umwana talebulungana / taleenda munda* | *Mwana sakugunda / sakuyenda m'mimba* | Critical 3rd-trimester red flag |
| **Breaking of Water** | Rupture of membranes | *Amenshi yafuma / yapona* | *Madzi aphwasuka / achoka* | Capture phrasing before labour pains start |
| **Swelling Face & Hands** | Pre-eclampsia oedema sign | *Ichinso na maboko nafimba* | *Nkhope ndi manja zatupa* | Differentiate from mild foot swelling |
| **Taking Daily MMS** | Multiple Micronutrient Supplementation | *Alenwa imiti ya mwana cila bushiku* | *Akumwa mapilisi a mwana tsiku lililonse* | Distinguish MMS vs. iron/folate |
| **Newborn Danger Signs** | Cord infection, poor feeding, yellow skin | *Umukombo ulebomba / takonka* | *Chombo chavunda / sakuyamwa* | Note umbilical cord & jaundice words |

---

### Template C: Modifiers, Numbers, Age & Negation Capture Sheet

| Category | English Reference | Kasama Icibemba Variants | Cinyanja Variants | Example Full Sentence |
|---|---|---|---|---|
| **Age (Weeks / Months / Years)** | *6 weeks / 9 months / 2 years* | *Imilungu mutanda / imyeshi cinekonse / myaka ibili* | *Masabata sikisi / miyezi naini / zaka ziwiri* | *"Umwana wa myeshi mutanda..."* |
| **Symptom Duration** | *Since yesterday / 3 days* | *Ukufuma mailo / inshiku shitatu* | *Kuyambira dzulo / masiku atatu* | *"Alepolomya ukufuma mailo..."* |
| **Negation Words** | *No / Not / Without / Never* | *Tapali, takwaba, te-, ta-* | *Palibe, ayi, sa-, si-* | *"Ali na impepo lelo tabwesha"* |
| **Gender / Kinship** | *Boy / Girl / Son / Daughter* | *Umwaume / umwanakashi* | *Wamwamuna / wamkazi* | *"Umwana wandi umwanakashi..."* |

---

## 5. Standard Operating Procedure (SOP) for Voice Training Recordings

Use this procedure to collect **60–100 high-quality, zero-PII benchmark & training clips** during the workshop so AURA can be tested and tuned accurately on real rural speech.

### 5.1 Audio Quality & Recording Rules
1. **Format & Length:** Record at **16 kHz+ mono** (`.wav`, `.m4a`, or `.webm` via standard Android voice recorder or AURA capture). Keep each clip **15–45 seconds** long (one complete patient scenario per file).
2. **Mic Placement:** Hold the phone **15–20 cm** from the speaker's mouth, angled slightly off-centre (`~30°`) to avoid wind and breath pops.
3. **Environment Split:** Record **70% of clips indoors** (clear acoustic reference) and **30% on a shaded clinic veranda** (realistic background birds, distant footsteps, or quiet chatter) so models learn real-world robustness.
4. **Zero-PII Requirement:** **Do NOT speak real child names, caregiver names, NRC numbers, or real household locations.** Use fictional test names printed on the scenario card (e.g., *"Child A"*, *"Patient Mwansa"*, *"Test Village 1"*).

### 5.2 Twelve Standard Roleplay Scenarios (Record Each in Bemba, Nyanja & Mixed-Code)

1. **S01 — Uncomplicated Malaria:** 2-year-old boy with fever since yesterday, no danger signs, no recent Coartem.
2. **S02 — Malaria with Recent ACT (21-Day Rule):** 3-year-old girl with fever, took Coartem 10 days ago at a clinic.
3. **S03 — Fast Breathing Pneumonia:** 9-month-old infant with cough and fast breathing for 2 days, no vomiting or convulsions.
4. **S04 — Severe Pneumonia (Chest In-Drawing):** 14-month-old child with cough, difficulty breathing, and lower chest pulling inward.
5. **S05 — Diarrhoea with Dehydration:** 18-month-old with watery stools since morning and sunken eyes, able to drink.
6. **S06 — Severe Danger Signs (Urgent Referral):** 11-month-old vomiting everything and had a convulsion last night.
7. **S07 — Young Infant (<2 Months) Exclusion:** 5-week-old newborn with fever and poor feeding.
8. **S08 — Malnutrition (Oedema + Poor Appetite):** 2-year-old with swollen feet, thin reddish hair, and swollen belly.
9. **S09 — Safeguarding / Unexplained Bruise:** 4-year-old with repeated bruise marks on the upper back/ear and conflicting caregiver story.
10. **S10 — Negation Stress Test (Critical):** Child with cough ONLY — caregiver explicitly states *"no fever, no diarrhoea, no vomiting"*.
11. **S11 — Maternal ANC Registration & Risk:** 28-year-old mother, 6 months pregnant, taking MMS daily, history of high blood pressure.
12. **S12 — Maternal Danger Sign (Urgent):** Pregnant woman with severe headache, blurred vision/swollen face, and reduced fetal movement.

### 5.3 File Naming & Audio Metadata Log Template

Name every audio file strictly as:
`{LANG}_{SPEAKER_ID}_{SCENARIO_ID}_{NOISE}_{TAKE}.m4a`  
*(Example: `BEM_SPK02_S03_QUIET_01.m4a`, `NYA_SPK04_S10_OUTDOOR_01.m4a`)*

Log every clip in a spreadsheet matching the columns below (one row per audio file):

| Audio Filename | Speaker ID & Dialect | Scenario ID | Verbatim Transcript (Exact Bemba/Nyanja Spoken) | English Clinical Gloss & Expected Symptoms |
|---|---|---|---|---|
| `BEM_SPK01_S02_QUIET_01.m4a` | `SPK01` (F, Kasama Bemba) | `S02` | *"Umwana wa myaka itatu alikwata impepo ukufuma mailo, alinwene Coartem mulungu wapita."* | 3y child, fever since yesterday, took Coartem last week (`fever=true`, `recentAntimalarial=true`) |
| `NYA_SPK03_S10_OUTDOOR_01.m4a` | `SPK03` (M, Cinyanja) | `S10` | *"Akukhosomola chabe, palibe malungo, sakutsegula m'mimba, sakusanza."* | Cough only (`coughOrBreathing=true`; `fever=false`, `diarrhoea=false`, `vomitingEverything=false`) |

### 5.4 Workshop Volunteer Recording Consent Checklist (Before Recording Starts)
- [ ] Explain that clips are **training & accuracy evaluation samples only** (no real patient data).
- [ ] Confirm participant uses fictional test names only.
- [ ] Obtain signed or verbal consent from each CHW/nurse volunteer allowing Kasama DHO / AURA engineering team to use their anonymised roleplay voice clips solely for improving Icibemba & Cinyanja clinical recognition.
