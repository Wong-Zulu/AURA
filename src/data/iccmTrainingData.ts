import { LanguageCode } from '../types/aura';

export interface TrainingQuickRow {
  label: string;
  value: string;
}

export interface TrainingQuizItem {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TrainingChapterContent {
  title: string;
  subtitle: string;
  readTime: string;
  keyPoints: string[];
  quickTableTitle?: string;
  quickTable?: TrainingQuickRow[];
  redFlagsTitle: string;
  redFlags: string[];
  counselingTip: string;
  selfCheck: TrainingQuizItem[];
}

export interface TrainingChapter {
  id: string;
  number: string;
  category: 'Core iCCM' | 'MNCH & Nutrition' | 'Child Rights';
  translations: Record<LanguageCode, TrainingChapterContent>;
}

export const TRAINING_UI_STRINGS: Record<
  LanguageCode,
  {
    headerTitle: string;
    headerSubtitle: string;
    progressLabel: (done: number, total: number) => string;
    tocHint: string;
    reviewedLabel: string;
    readChapter: string;
    backToContents: string;
    quickReferenceLabel: string;
    selfCheckTitle: string;
    markReviewed: string;
    alreadyReviewed: string;
    nextChapter: string;
    prevChapter: string;
    counselingTitle: string;
    sourceNote: string;
  }
> = {
  en: {
    headerTitle: 'iCCM Refresher Guide',
    headerSubtitle: 'Short Zambia MoH & STG 2025 chapters for self-paced study',
    progressLabel: (done, total) => `${done} of ${total} chapters reviewed`,
    tocHint: 'Tap any chapter below to revise at your own pace.',
    reviewedLabel: 'Reviewed',
    readChapter: 'Open chapter',
    backToContents: 'Table of Contents',
    quickReferenceLabel: 'Quick Reference',
    selfCheckTitle: 'Quick Self-Check',
    markReviewed: 'Mark Chapter Reviewed',
    alreadyReviewed: 'Chapter Reviewed',
    nextChapter: 'Next Chapter',
    prevChapter: 'Previous',
    counselingTitle: 'Caregiver Tip',
    sourceNote: 'Adapted from Zambia MoH iCCM, National Malaria Guidelines & 2025 STG (Ed. 6)',
  },
  bemba: {
    headerTitle: 'Ifyakusambilila fya iCCM',
    headerSubtitle: 'Amashiwi ayepi aya Zambia MoH & STG 2025 aya kuisambilisha',
    progressLabel: (done, total) => `Ifipandwa ${done} pali ${total} fyasambililwa`,
    tocHint: 'Tinikeni pa cipandwa cili conse pa kusambilila panono panono.',
    reviewedLabel: 'Cabelengwa',
    readChapter: 'Isuleni icipandwa',
    backToContents: 'Ifipandwa Fyonse',
    quickReferenceLabel: 'Ifipimo fya Cishinka',
    selfCheckTitle: 'Ukuyipima Panono',
    markReviewed: 'Suminisheni ukuti Cabelengwa',
    alreadyReviewed: 'Icipandwa Cabelengwa',
    nextChapter: 'Icipandwa Cikonkelepo',
    prevChapter: 'Icakubwelela',
    counselingTitle: 'Amashiwi ku Bafyashi',
    sourceNote: 'Ukufuma ku Zambia MoH iCCM, Malaria Guidelines & 2025 STG (Ed. 6)',
  },
  nyanja: {
    headerTitle: 'Maphunziro a iCCM',
    headerSubtitle: 'Mitu yaifupi ya Zambia MoH & STG 2025 yodziphunzitsa nokha',
    progressLabel: (done, total) => `Mitu ${done} pa ${total} yawerengedwa`,
    tocHint: 'Dinani mutu uliwonse pansipa kuti mubwereze pa nthawi yanu.',
    reviewedLabel: 'Yawerengedwa',
    readChapter: 'Tsegulani mutu',
    backToContents: 'Mndandanda wa Mitu',
    quickReferenceLabel: 'Miyezo Yofunikira',
    selfCheckTitle: 'Kuyesa Chidziwitso',
    markReviewed: 'Lembani kuti Wawerengedwa',
    alreadyReviewed: 'Mutu Wawerengedwa',
    nextChapter: 'Mutu Wotsatira',
    prevChapter: 'Wakumbuyo',
    counselingTitle: 'Malangizo kwa Makolo',
    sourceNote: 'Kuchokera ku Zambia MoH iCCM, Malaria Guidelines & 2025 STG (Ed. 6)',
  },
};

export const ICCM_TRAINING_CHAPTERS: TrainingChapter[] = [
  {
    id: 'danger-signs',
    number: '01',
    category: 'Core iCCM',
    translations: {
      en: {
        title: 'General Danger Signs & Immediate Referral',
        subtitle: 'Spot life-threatening illness in under 60 seconds and refer safely',
        readTime: '2 min',
        keyPoints: [
          'Always check Airway, Breathing, Circulation & Alertness (ABCDE) before taking history.',
          'Any child with ONE general danger sign must be referred urgently to Kasakula RHC—never wait overnight.',
          'Young infants under 2 months are an automatic iCCM exclusion for malaria/antibiotic home treatment: refer all sick infants <2 months.',
          'Give appropriate pre-referral care (e.g., keep warm, give breastmilk/sips if able, or RAS if severe malaria suspected >=6 mos) and help the family arrange transport.',
        ],
        quickTableTitle: 'Zambia MoH Urgent Referral Triggers',
        quickTable: [
          { label: 'Core 4 iCCM Signs', value: 'Unable to drink/feed · Vomits everything · Convulsions · Lethargic/unconscious' },
          { label: 'Additional MoH Criteria', value: 'Severe pallor · Bleeding · Dark/little urine · Severe dehydration · High fever >38.5°C' },
          { label: '48-Hour Follow-Up Rule', value: 'If no improvement 48h after community treatment, refer immediately to RHC' },
        ],
        redFlagsTitle: 'Never Treat at Home — Refer Stat',
        redFlags: [
          'Convulsing now or history of fits during this illness',
          'Child is unusually sleepy, floppy, or cannot wake up',
          'Infant under 2 months old with fever, fast breathing, or poor feeding',
        ],
        counselingTip:
          'Explain calmly why urgent hospital care is needed, write the referral slip clearly, and follow up within 48 hours to confirm the child arrived at Kasakula RHC.',
        selfCheck: [
          {
            question: 'A 10-month-old child vomits every time the mother tries to breastfeed. What should you do?',
            options: [
              'Give oral AL tablets and tell mother to return in 3 days',
              'Treat as a General Danger Sign and refer urgently to Kasakula RHC',
              'Wait 24 hours to see if vomiting stops',
            ],
            correctIndex: 1,
            explanation: 'Vomiting everything is one of the 4 core General Danger Signs requiring immediate referral.',
          },
          {
            question: 'Can a CHW treat uncomplicated malaria at home for a 5-week-old baby?',
            options: [
              'No — infants under 2 months must always be referred to the health facility',
              'Yes, give half a tablet of AL 1x6',
            ],
            correctIndex: 0,
            explanation: 'Under Zambia iCCM, infants <2 months old are excluded from CHW malaria treatment and must be referred urgently.',
          },
        ],
      },
      bemba: {
        title: 'Imishindikilo ya Bubu no Kutuma ku Cipatala',
        subtitle: 'Ishibeni bwangu ubulwele ububi mukati ka masekondi 60',
        readTime: '2 min',
        keyPoints: [
          'Lyonsi balilenipo ukulolesha umupemo no kubuka kwa mwana (ABCDE) ilyo tamulaipusha ifingi.',
          'Umwana uuli no mushindikilo umo uwa bubu alingile ukutumwa ku Kasakula RHC apo pene—mwilolela ubushiku.',
          'Abana abali munshi ya myeshi ibili (<2 mos) tabafwile ukupeelwa umuti wa malaria ku mushi: tumani bonse ku cipatala.',
          'Peleniko ubwafwilisho bwa ntanshi (ukucita umwana ukuba uwakaba, ukumupeela ibele nga nakwanisha) no kwafwa ulupwa ukusanga imotoka nelyo incinga.',
        ],
        quickTableTitle: 'Ifishibilo fya Kutuma ku Cipatala (MoH)',
        quickTable: [
          { label: 'Ifishibilo 4 ifikulu', value: 'Afilwa ukunwa/ukonka · Aluka fyonse · Afwa imisensu · Alala sana/tafwaikwa' },
          { label: 'Ifishibilo fimbi', value: 'Ukubutulukisha (anaemia) · Ukufuma umulopa · Imikoshi iyafiita · Umpepo >38.5°C' },
          { label: 'Ama-awala 48', value: 'Nga tapali ukwaluka panuma ya nshiku 2, tumani ku RHC apo pene' },
        ],
        redFlagsTitle: 'Mwilapeela Umuti ku Mushi — Tumani Bwangu',
        redFlags: [
          'Umwana alefwa imisensu nelyo alifwile lelo',
          'Umwana nalala sana kabili tafwile ukushibuka',
          'Akanya akanono aka myeshi munshi ya ibili akali no musungu nangu ukukanaonka',
        ],
        counselingTip:
          'Londolwelani abafyashi mu cikuuku umulandu umwana alekabila ukuya ku cipatala bwangu, lembeni pepala lya kutuma, kabili fwayani panuma ya nshiku 2.',
        selfCheck: [
          {
            question: 'Umwana wa myeshi 10 aleluka fyonse fyonse ifyo nyina alemupeela. Mufwile ukucita shani?',
            options: [
              'Ukumupeela AL no kulolela nshiku 3',
              'Ukucimona nga icishibilo ca bubu no kumutuma bwangu ku Kasakula RHC',
              'Ukulolela ubushiku bumo',
            ],
            correctIndex: 1,
            explanation: 'Ukuluka fyonse cishibilo ca bubu icikulu; umwana afwile ukuya ku cipatala apo pene.',
          },
          {
            question: 'Bushe CHW kuti apeela umuti wa malaria ku kanya ka milungu 5?',
            options: [
              'Awe — abana munshi ya myeshi 2 bafwile ukutuminwa ku cipatala lyonsi',
              'Ee, pepeleniko hafu ya AL 1x6',
            ],
            correctIndex: 0,
            explanation: 'Mu mafunde ya iCCM mu Zambia, abana munshi ya myeshi 2 tabapeelwa umuti wa malaria ku mushi.',
          },
        ],
      },
      nyanja: {
        title: 'Zizindikiro za Ngozi ndi Kutumiza ku Chipatala',
        subtitle: 'Zindikirani matenda oopsa m’masekondi 60 ndipo tumizani msanga',
        readTime: '2 min',
        keyPoints: [
          'Nthawi zonse yang’anani mpweya, kupuma, ndi kuyankha kwa mwana (ABCDE) musanafunse zambiri.',
          'Mwana aliyense amene ali ndi chizindikiro chimodzi cha ngozi ayenera kutumizidwa ku Kasakula RHC nthawi yomweyo.',
          'Makanda ochepera miyezi iwiri (<2 mos) sayenera kupatsidwa mankhwala a malungo pakhomo: tumizani onse ku chipatala.',
          'Perekani chithandizo choyambirira (kumusunga mofunda, kuyamwitsa ngati angathe) ndi kuthandiza banja kupeza mayendedwe.',
        ],
        quickTableTitle: 'Zizindikiro za Kutumiza Msanga (MoH)',
        quickTable: [
          { label: 'Zizindikiro 4 Zazikulu', value: 'Satha kumwa/kuyamwa · Amasanza zonse · Kukomoka/zokomoka · Kufooka kwambiri' },
          { label: 'Zizindikiro Zina', value: 'Kuperewera kwa magazi · Kutuluka magazi · Mkulo wakuda · Kutentha >38.5°C' },
          { label: 'Maola 48', value: 'Ngati palibe kusintha pakatha masiku 2, tumizani ku RHC msanga' },
        ],
        redFlagsTitle: 'Musasunge Pakhomo — Tumizani Nthawi Yomweyo',
        redFlags: [
          'Ali ndi zokomoka kapena adakomoka pa matenda ano',
          'Ali m’tulo tofa nato ndipo satha kudzutsidwa',
          'Kanda wochepera miyezi iwiri yemwe ali ndi malungo kapena satha kuyamwa',
        ],
        counselingTip:
          'Fotokozani modekha chifukwa chake chithandizo cha ku chipatala chikufunika msanga, lembani kalata yotumizira, ndipo tsatirani pakatha masiku awiri.',
        selfCheck: [
          {
            question: 'Mwana wa miyezi 10 amasanza chilichonse chimene amayi ake amamupatsa. Muyenera kuchita chiyani?',
            options: [
              'Kupatsa mapiritsi a AL ndi kudikira masiku 3',
              'Kuona ngati chizindikiro cha ngozi ndi kutumiza msanga ku Kasakula RHC',
              'Kudikira maola 24 kuti muone ngati kusanze kutha',
            ],
            correctIndex: 1,
            explanation: 'Kusanza zonse ndi chizindikiro chachikulu cha ngozi chofuna kutumiza ku chipatala msanga.',
          },
          {
            question: 'Kodi CHW angapereke mankhwala a malungo pakhomo kwa mwana wa milungu 5?',
            options: [
              'Ayi — makanda ochepera miyezi 2 ayenera kutumizidwa ku chipatala nthawi zonse',
              'Inde, perekani theka la piritsi la AL 1x6',
            ],
            correctIndex: 0,
            explanation: 'Malinga ndi malamulo a iCCM ku Zambia, makanda <2 mos amatumizidwa ku chipatala.',
          },
        ],
      },
    },
  },
  {
    id: 'malaria',
    number: '02',
    category: 'Core iCCM',
    translations: {
      en: {
        title: 'Fever & Malaria: RDT, AL Dosing & Pre-Referral RAS',
        subtitle: '100% testing before treatment, 14-day RDT caution, and safe dosing',
        readTime: '3 min',
        keyPoints: [
          'Test every febrile patient with an mRDT before giving antimalarials (100% parasitological confirmation).',
          'Do NOT repeat a PfHRP-2 mRDT within 14 days of prior treatment—false positives occur. Also, under iCCM, if oral malaria meds were taken within 3 weeks, refer for 2nd-line evaluation.',
          'Give Artemether-Lumefantrine (AL / Coartem) twice daily for 3 days with a fatty meal or breastmilk. Repeat the dose if vomited within 30 minutes.',
          '2025 Zambia STG Update: AL is now safe and recommended in ALL trimesters of pregnancy for uncomplicated malaria. Oral artemisinin monotherapy is banned.',
        ],
        quickTableTitle: 'Zambia MoH AL & Pre-Referral RAS Dosing',
        quickTable: [
          { label: '5–<15 kg (2m – 2 yrs)', value: 'AL 1x6: 1 tablet twice daily x 3 days' },
          { label: '15–<25 kg (3 – 7 yrs)', value: 'AL 1x12: 2 tablets twice daily x 3 days' },
          { label: '25–<35 kg (8 – 13 yrs)', value: 'AL 1x18: 3 tablets twice daily x 3 days' },
          { label: '>=35 kg (14+ yrs & Adults)', value: 'AL 1x24: 4 tablets twice daily x 3 days' },
          { label: 'Pre-Referral RAS (Severe)', value: '6m–<3y (5–<14kg): 100mg rectal · 3–<6y (14–20kg): 200mg rectal · Not >=6y' },
        ],
        redFlagsTitle: 'Withhold Oral AL & Refer Immediately If:',
        redFlags: [
          'Any General Danger Sign or Severe Malaria (give 1 stat dose of Rectal Artesunate if 6m–<6y)',
          'Damaged or Invalid RDT (missing Control line C) — repeat with a fresh cassette',
          'Infant under 2 months (<5 kg) or already treated with antimalarial <3 weeks ago',
        ],
        counselingTip:
          'Demonstrate the first AL dose with the caregiver and stress finishing all 6 doses over 3 days even after fever clears.',
        selfCheck: [
          {
            question: 'A 4-year-old (17 kg) has RDT+ malaria with no danger signs and no prior antimalarials. Which AL pack is correct?',
            options: ['AL 1x6 (1 tab BD)', 'AL 1x12 (2 tabs BD x 3 days)', 'AL 1x18 (3 tabs BD)'],
            correctIndex: 1,
            explanation: 'Children 15–<25 kg (3–7 yrs) require 2 tablets twice daily for 3 days (AL 1x12 pack).',
          },
          {
            question: 'A 2-year-old has RDT+ malaria AND convulsions. What should the CHW give before referring?',
            options: [
              'One stat dose of Rectal Artesunate 100mg and refer urgently',
              'Oral AL 1x6 crushed in water',
            ],
            correctIndex: 0,
            explanation: 'Never give oral tablets during danger signs/convulsions. Give pre-referral Rectal Artesunate 100mg (6m–<3y) and refer stat.',
          },
        ],
      },
      bemba: {
        title: 'Malaria: Ukupima RDT, Umuti wa AL na RAS',
        subtitle: 'Bapimenipo na RDT bonse abali no musungu ilyo tamulabapeela umuti',
        readTime: '3 min',
        keyPoints: [
          'Pimeni bonse abali no musungu na mRDT ilyo tamulapeela umuti wa malaria.',
          'Mwibwesha ukupima PfHRP-2 mRDT mukati ka nshiku 14 nga bamupiminapo kale—kuti calanga icabufi. Nga aliile umuti wa malaria mukati ka milungu 3, tumani ku RHC.',
          'Peleni AL (Coartem) imiku ibili pa bushiku pa nshiku 3 pamo ne cakulya icili na mafuta nangu ibele. Bweshenipo nga aluka mukati ka maminiti 30.',
          'Mu mafunde ya STG 2025: AL yaba iyacingililwa kuli bamayo abali na mafumo mu myeshi yonse.',
        ],
        quickTableTitle: 'Ifipimo fya AL ne RAS mu Zambia',
        quickTable: [
          { label: '5–<15 kg (2m – 2 yrs)', value: 'AL 1x6: ipilisi 1 lucelo na cungulo x nshiku 3' },
          { label: '15–<25 kg (3 – 7 yrs)', value: 'AL 1x12: amapilisi 2 lucelo na cungulo x nshiku 3' },
          { label: '25–<35 kg (8 – 13 yrs)', value: 'AL 1x18: amapilisi 3 lucelo na cungulo x nshiku 3' },
          { label: '>=35 kg (14+ yrs & Bakulu)', value: 'AL 1x24: amapilisi 4 lucelo na cungulo x nshiku 3' },
          { label: 'RAS ya ntanshi (Malaria ikali)', value: '6m–<3y: 100mg kunyuma · 3–<6y: 200mg kunyuma · Te ku >=6y' },
        ],
        redFlagsTitle: 'Mwilapeela Amapilisi ya AL — Tumani Bwangu Nga:',
        redFlags: [
          'Pali icishibilo ca bubu (peleni RAS imo kunyuma nga ali ne myeshi 6–<6 yrs)',
          'RDT yaonaika (tamuli umusela wa C) — pimeni na imbi ipya',
          'Akanya kali munshi ya myeshi 2 nangu kanoile umuti wa malaria < milungu 3',
        ],
        counselingTip:
          'Peleniko umuti wa ntanshi pamo na bafyashi no kukoselesha ukuti umwana apwishe amapilisi yonse 6 pa nshiku 3.',
        selfCheck: [
          {
            question: 'Umwana wa myaka 4 (17 kg) ali na RDT+ kabili tapali icishibilo ca bubu. Umuti nshi mulingile ukumupeela?',
            options: ['AL 1x6 (1 lucelo na cungulo)', 'AL 1x12 (2 lucelo na cungulo x nshiku 3)', 'AL 1x18 (3 lucelo na cungulo)'],
            correctIndex: 1,
            explanation: 'Abana ba myaka 3–7 (15–<25 kg) bapoka AL 1x12 (amapilisi 2 imiku ibili pa bushiku).',
          },
          {
            question: 'Umwana wa myaka 2 ali na RDT+ kabili alefwa imisensu. Cinshi mwingacita ilyo talamiituma ku RHC?',
            options: [
              'Ukumupeela RAS 100mg kunyuma umuku umo no kumutuma apo pene',
              'Ukutwa AL 1x6 mu menshi',
            ],
            correctIndex: 0,
            explanation: 'Nga pali imisensu mwilapeela amapilisi mu kanwa; peleni RAS 100mg no kumutuma bwangu.',
          },
        ],
      },
      nyanja: {
        title: 'Malungo: Kuyeza RDT, Mlingo wa AL ndi RAS',
        subtitle: 'Yezani aliyense ndi mRDT musanapereke mankhwala a malungo',
        readTime: '3 min',
        keyPoints: [
          'Yezani odwala onse omwe ali ndi malungo ndi mRDT musanapereke mankhwala.',
          'Musabwereze kuyeza PfHRP-2 mRDT mkati mwa masiku 14 chifukwa angaonetse zabodza. Ngati adamwa mankhwala a malungo mkati mwa milungu 3, tumizani ku RHC.',
          'Perekani AL (Coartem) kawiri patsiku kwa masiku 3 pamodzi ndi chakudya chokhala ndi mafuta kapena mkaka wa m’mawere. Bwerezani ngati asanza mkati mwa mphindi 30.',
          'Zosintha za 2025 Zambia STG: AL ndi yotetezeka kwa amayi apakati m’miyezi yonse ya mimba.',
        ],
        quickTableTitle: 'Mlingo wa AL ndi RAS m’Zambia',
        quickTable: [
          { label: '5–<15 kg (2m – 2 yrs)', value: 'AL 1x6: piritsi 1 m’mawa & madzulo x masiku 3' },
          { label: '15–<25 kg (3 – 7 yrs)', value: 'AL 1x12: mapiritsi 2 m’mawa & madzulo x masiku 3' },
          { label: '25–<35 kg (8 – 13 yrs)', value: 'AL 1x18: mapiritsi 3 m’mawa & madzulo x masiku 3' },
          { label: '>=35 kg (14+ yrs & Akulu)', value: 'AL 1x24: mapiritsi 4 m’mawa & madzulo x masiku 3' },
          { label: 'RAS yoyambirira (Yopsa)', value: '6m–<3y: 100mg kumatako · 3–<6y: 200mg kumatako · Osati >=6y' },
        ],
        redFlagsTitle: 'Musapereke Mapiritsi a AL — Tumizani Ngati:',
        redFlags: [
          'Pali chizindikiro cha ngozi (perekani RAS kamodzi kumatako ngati ali ndi 6m–<6y)',
          'RDT yaonongeka (mzere wa C palibe) — yezaninso ndi yatsopano',
          'Kanda wochepera miyezi 2 kapena adamwa mankhwala a malungo < milungu 3 yapita',
        ],
        counselingTip:
          'Onetsani kholo mmene angaperekere mlingo woyamba ndipo lankhulani za kumaliza mapiritsi onse 6 ngakhale malungo atha.',
        selfCheck: [
          {
            question: 'Mwana wa zaka 4 (17 kg) ali ndi RDT+ ndipo alibe chizindikiro cha ngozi. Kodi paketi yabwino ya AL ndi iti?',
            options: ['AL 1x6 (1 kawiri patsiku)', 'AL 1x12 (2 kawiri patsiku x masiku 3)', 'AL 1x18 (3 kawiri patsiku)'],
            correctIndex: 1,
            explanation: 'Ana a 15–<25 kg (zaka 3–7) amalandira AL 1x12 (mapiritsi 2 kawiri patsiku kwa masiku 3).',
          },
          {
            question: 'Mwana wa zaka 2 ali ndi RDT+ ndipo ali ndi zokomoka. Kodi CHW apereke chiyani asanatumize ku chipatala?',
            options: [
              'Mlingo umodzi wa Rectal Artesunate 100mg kumatako ndi kutumiza msanga',
              'Kuphwanya AL 1x6 m’madzi',
            ],
            correctIndex: 0,
            explanation: 'Musapereke mapiritsi pakamwa ngati pali zokomoka; perekani RAS 100mg ndi kutumiza msanga.',
          },
        ],
      },
    },
  },
  {
    id: 'pneumonia',
    number: '03',
    category: 'Core iCCM',
    translations: {
      en: {
        title: 'Cough & Fast Breathing (Pneumonia / ARI)',
        subtitle: 'Accurate 60-second respiratory rate count and chest indrawing check',
        readTime: '2 min',
        keyPoints: [
          'Lift the child’s shirt while the child is calm (not crying or breastfeeding) and count breaths for a full 60 seconds.',
          'Always check for lower chest wall indrawing: the lower chest goes IN when the child breathes IN.',
          'Fast breathing without chest indrawing (2–59 mos): treat with oral Amoxicillin DT 250mg for 5 days (40–80 mg/kg/day in 2 divided doses) and review at 48 hours.',
          'Any fast breathing in an infant <2 months, OR chest indrawing at any age, OR HIV/malnutrition co-morbidity -> urgent referral after first dose.',
        ],
        quickTableTitle: 'Zambia STG Fast-Breathing Thresholds',
        quickTable: [
          { label: 'Under 2 months', value: '>= 60 breaths / minute (Urgent Referral)' },
          { label: '2 to 12 months', value: '>= 50 breaths / minute (Fast Breathing)' },
          { label: '12 months to 5 years', value: '>= 40 breaths / minute (Fast Breathing)' },
          { label: 'Lower Chest Indrawing', value: 'Severe Pneumonia -> Give 1st dose Amoxicillin & Refer Stat' },
        ],
        redFlagsTitle: 'Severe Pneumonia — Refer Urgently',
        redFlags: [
          'Lower chest wall indrawing or stridor when calm',
          'Any fast breathing in an infant under 2 months old',
          'Child cannot drink, has cyanosis (bluish lips), or fails to improve after 48h on Amoxicillin',
        ],
        counselingTip:
          'Show the caregiver how to dissolve Amoxicillin dispersible tablets in a small spoon of clean water or breastmilk.',
        selfCheck: [
          {
            question: 'A calm 18-month-old child with a cough has 44 breaths per minute and NO chest indrawing. How do you classify?',
            options: [
              'Normal breathing (no antibiotics needed)',
              'Pneumonia — Fast Breathing (cutoff is >=40 bpm for 12m–5y)',
              'Severe Pneumonia',
            ],
            correctIndex: 1,
            explanation: 'For age 12m–5y, >=40 breaths/min is Fast Breathing (Pneumonia). Without chest indrawing or danger signs, treat with oral Amoxicillin DT and follow up in 48h.',
          },
          {
            question: 'During inspiration (breathing in), a 9-month-old child’s lower chest wall pulls inward. What does this mean?',
            options: [
              'Severe Pneumonia — give 1st dose Amoxicillin DT and refer immediately',
              'Simple cough — give warm honey/tea',
            ],
            correctIndex: 0,
            explanation: 'Lower chest indrawing indicates Severe Pneumonia requiring urgent facility referral.',
          },
        ],
      },
      bemba: {
        title: 'Ukukolola no Kupema Lubilo (Pneumonia)',
        subtitle: 'Ukupenda imipemo mu sekondi 60 no kulolesha icifuba',
        readTime: '2 min',
        keyPoints: [
          'Fuleniko ishati lya mwana ilyo atalala (aleke ukulila) no kupenda imipemo pa maminiti yamo (60 seconds).',
          'Lolesheni nga icifuba ca munshi cilebwelelamo mukati ilyo umwana alepema.',
          'Ukupema lubilo ukwabula ukubwelelamo kwa cifuba (2–59 mos): peleni Amoxicillin DT 250mg pa nshiku 5 kabili bwelelenipo panuma ya ma-awala 48.',
          'Akanya <2 months nga kalepema lubilo, nangu icifuba ca munshi cilebwelelamo pa mushinku uuli onse -> peleni umuti wa ntanshi no kutuma bwangu ku RHC.',
        ],
        quickTableTitle: 'Imipemo ya Lubilo (Zambia STG)',
        quickTable: [
          { label: 'Munshi ya myeshi 2', value: '>= 60 mu miniti imo (Tumani ku RHC)' },
          { label: 'Myeshi 2 ukufika 12', value: '>= 50 mu miniti imo (Ukupema lubilo)' },
          { label: 'Myeshi 12 ukufika myaka 5', value: '>= 40 mu miniti imo (Ukupema lubilo)' },
          { label: 'Icifuba cileingila mukati', value: 'Pneumonia ikali -> Peleni Amoxicillin ya ntanshi no kutuma' },
        ],
        redFlagsTitle: 'Pneumonia Ikali — Tumani Bwangu',
        redFlags: [
          'Icifuba ca munshi cileingila mukati ilyo umwana alepema',
          'Akanya <2 months akali no kupema lubilo',
          'Umwana afilwa ukunwa nangu tapali ukwaluka panuma ya nshiku 2 sha Amoxicillin',
        ],
        counselingTip:
          'Langeni abafyashi ifya kusungulula ipilisi lya Amoxicillin DT mu menshi ayasuma nelyo mwi bele mu cikombe icisuma.',
        selfCheck: [
          {
            question: 'Umwana wa myeshi 18 uwatalala alepema imiku 44 mu miniti imo, icifuba tacileingila mukati. Ici calola mwi?',
            options: [
              'Kupema bwino',
              'Pneumonia — alepema lubilo (pali >=40 ku bana ba 12m–5y)',
              'Severe Pneumonia',
            ],
            correctIndex: 1,
            explanation: 'Ku bana ba myeshi 12–59, imipemo >=40 mu miniti imo kupema lubilo; peleni Amoxicillin DT no kuceka panuma ya ma-awala 48.',
          },
          {
            question: 'Icifuba ca munshi ca mwana wa myeshi 9 cileingila mukati ilyo alepema. Mufwile ukucita shani?',
            options: [
              'Pneumonia ikali — peleni Amoxicillin ya ntanshi no kutuma bwangu ku RHC',
              'Cikolola fye — mwilapeela umuti',
            ],
            correctIndex: 0,
            explanation: 'Icifuba ukuingila mukati cishibilo ca Pneumonia ikali; tumani ku cipatala bwangu.',
          },
        ],
      },
      nyanja: {
        title: 'Chifuwa ndi Kupuma Mofulumira (Pneumonia)',
        subtitle: 'Kuwerengera kupuma kwa mphindi imodzi ndi kuyang’ana chifuwa',
        readTime: '2 min',
        keyPoints: [
          'Kwezani malaya a mwana pamene ali bata (osalira) ndipo werengani kupuma kwa masekondi 60 athunthu.',
          'Yang’anani ngati chifuwa cham’munsi chikulowa mkati pamene mwana akupuma mkati.',
          'Kupuma mofulumira popanda kulowa kwa chifuwa (2–59 mos): perekani Amoxicillin DT 250mg kwa masiku 5 ndipo muoneninso pakatha maola 48.',
          'Kanda <2 months akamapuma mofulumira, kapena chifuwa chikulowa mkati pa msinkhu uliwonse -> perekani mlingo woyamba ndipo tumizani ku RHC.',
        ],
        quickTableTitle: 'Miyezo ya Kupuma Mofulumira (STG)',
        quickTable: [
          { label: 'Ochepera miyezi 2', value: '>= 60 pa mphindi (Tumizani msanga)' },
          { label: 'Miyezi 2 mpaka 12', value: '>= 50 pa mphindi (Kupuma mofulumira)' },
          { label: 'Miyezi 12 mpaka zaka 5', value: '>= 40 pa mphindi (Kupuma mofulumira)' },
          { label: 'Chifuwa chikulowa mkati', value: 'Pneumonia yayikulu -> Perekani Amoxicillin yoyamba & Tumizani' },
        ],
        redFlagsTitle: 'Pneumonia Yayikulu — Tumizani Nthawi Yomweyo',
        redFlags: [
          'Chifuwa cham’munsi chikulowa mkati pamene mwana akupuma',
          'Kanda <2 months ali ndi kupuma mofulumira',
          'Mwana satha kumwa kapena palibe kusintha pakatha maola 48 atalandira Amoxicillin',
        ],
        counselingTip:
          'Onetsani kholo mmene angasungunulire piritsi la Amoxicillin DT m’madzi oyera kapena mkaka wa m’mawere pa supuni.',
        selfCheck: [
          {
            question: 'Mwana wa miyezi 18 amene ali bata akupuma 44 pa mphindi, chifuwa sichikulowa mkati. Kodi ndi matenda otani?',
            options: [
              'Kupuma bwinobwino',
              'Pneumonia — kupuma mofulumira (>=40 kwa ana a 12m–5y)',
              'Pneumonia yayikulu',
            ],
            correctIndex: 1,
            explanation: 'Kwa ana a miyezi 12–59, kupuma >=40 pa mphindi ndi kupuma mofulumira. Perekani Amoxicillin DT ndipo yenderaninso pakatha maola 48.',
          },
          {
            question: 'Pamene mwana wa miyezi 9 akupuma mkati, chifuwa chake cham’munsi chikulowa mkati. Chitani chiyani?',
            options: [
              'Pneumonia yayikulu — perekani mlingo woyamba wa Amoxicillin ndi kutumiza msanga',
              'Chifuwa chamba — siyani popanda mankhwala',
            ],
            correctIndex: 0,
            explanation: 'Kulowa kwa chifuwa cham’munsi kumasonyeza Pneumonia yayikulu yofuna kutumiza ku chipatala.',
          },
        ],
      },
    },
  },
  {
    id: 'diarrhoea',
    number: '04',
    category: 'Core iCCM',
    translations: {
      en: {
        title: 'Acute Diarrhoea: Hydration Plans, ORS & Zinc',
        subtitle: 'Prevent dehydration, dose Zinc for 10–14 days, and spot outbreaks early',
        readTime: '2 min',
        keyPoints: [
          'Check 4 hydration signs: general condition (lethargic vs restless), sunken eyes, eagerness/inability to drink, and abdominal skin pinch (<2s vs >=2s).',
          'Give Low-Osmolarity ORS + Zinc for ALL acute watery diarrhoea cases and continue breastfeeding or age-appropriate feeding.',
          'Never give anti-motility drugs (e.g., loperamide) to children—they are dangerous. Only give antibiotics if bloody diarrhoea (dysentery) or suspected cholera (refer).',
          'Watch village clusters: 5+ cases of diarrhoea in one village within 7 days triggers an AURA water-point inspection alert.',
        ],
        quickTableTitle: 'Zambia STG Hydration & Zinc Dosing',
        quickTable: [
          { label: 'Plan A (No Dehydration)', value: 'ORS after each loose stool: 50–100 mL (<2y) · 100–200 mL (2–5y)' },
          { label: 'Plan B (Some Dehydration)', value: '75 mL/kg ORS slowly over 4 hours; reassess frequently' },
          { label: 'Plan C (Severe Dehydration)', value: 'Refer URGENTLY for IV Ringer’s Lactate; give sips of ORS en route if able' },
          { label: 'Zinc Sulphate (10–14 days)', value: '<6 months: 10 mg daily · >=6 months: 20 mg daily' },
        ],
        redFlagsTitle: 'Refer Immediately If:',
        redFlags: [
          'Two or more signs of Severe Dehydration (lethargic, sunken eyes, unable to drink, skin pinch >2s)',
          'Blood in the stool (dysentery) or profuse rice-water stools (suspected cholera)',
          'Diarrhoea lasting 14 days or more (persistent diarrhoea)',
        ],
        counselingTip:
          'Mix 1 standard ORS sachet in 1 litre of clean boiled/safe water (cover it, discard after 24 hours) and give small frequent spoonfuls if vomiting.',
        selfCheck: [
          {
            question: 'What is the correct daily Zinc dose for a 9-month-old child with acute watery diarrhoea?',
            options: ['10 mg once daily for 10 days', '20 mg once daily for 10–14 days', 'Zinc is not needed if ORS is given'],
            correctIndex: 1,
            explanation: 'Children 6 months and older receive 20 mg Zinc daily for 10–14 days (infants <6 months receive 10 mg daily).',
          },
          {
            question: 'Should a caregiver give loperamide (antimotility) to stop diarrhoea quickly in a toddler?',
            options: ['No — antimotility drugs are contraindicated and harmful in children', 'Yes, if stools are frequent'],
            correctIndex: 0,
            explanation: 'Per Zambia STG, antimotility agents like loperamide are strictly avoided in paediatric diarrhoea.',
          },
        ],
      },
      bemba: {
        title: 'Ukupolomya: Amenshi ya ORS na Zinc',
        subtitle: 'Cingilileni ukupwa kwa menshi mu mubili no kupa Zinc pa nshiku 10–14',
        readTime: '2 min',
        keyPoints: [
          'Pimeni ifishibilo 4 fya menshi mu mubili: imibele (ukutala/ukububuka), amenso ayoingila mukati, ukunwa, no kutinta inkanda ya pa lifumo.',
          'Peleni ORS na Zinc ku mwana onse uulepolomya, kabili bafyashi batwalilile ukumupeela ibele ne cakulya.',
          'Mwilapeela imiti ya kulesha ukupolomya (nga loperamide) ku bana. Nga muli umulopa mu cafi, tumani ku cipatala.',
          'Amacushi 5 nangu ukucila mu mushi umo mu mulungu umo yakabila ukuceka amenshi ya mu mushi (water point).',
        ],
        quickTableTitle: 'Ifipimo fya ORS na Zinc (STG)',
        quickTable: [
          { label: 'Plan A (Amenshi yalipo)', value: 'ORS panuma ya cafi cimo: 50–100 mL (<2y) · 100–200 mL (2–5y)' },
          { label: 'Plan B (Amenshi yapunguluka)', value: '75 mL/kg ya ORS mu ma-awala 4; bwelelenipo ukulolesha' },
          { label: 'Plan C (Amenshi yapwa sana)', value: 'Tumani Bwangu ku RHC ku mubili wa madrip; nwensheni ORS panono nga nakwanisha' },
          { label: 'Zinc (nshiku 10–14)', value: '<6 months: 10 mg cila bushiku · >=6 months: 20 mg cila bushiku' },
        ],
        redFlagsTitle: 'Tumani Bwangu ku Cipatala Nga:',
        redFlags: [
          'Amenso yaingila mukati, umwana alala sana, afilwa ukunwa, inkanda yabwela panono (>2s)',
          'Pali umulopa mu cafi nelyo ukupolomya nga amenshi ya mupunga (kolera)',
          'Ukupolomya kwafika inshiku 14 nangu ukucilapo',
        ],
        counselingTip:
          'Sanganikeni paketi imo ya ORS mu lita imo ya menshi ayabilishiwa no kupozwa (peleniko mu kucikombe panono panono nga aleluka).',
        selfCheck: [
          {
            question: 'Umwana wa myeshi 9 uulepolomya afwile ukupoka shinga sha Zinc cila bushiku?',
            options: ['10 mg cila bushiku', '20 mg cila bushiku pa nshiku 10–14', 'Zinc tayafwaikwa'],
            correctIndex: 1,
            explanation: 'Abana abacila myeshi 6 bapoka 20 mg ya Zinc cila bushiku pa nshiku 10–14 (<6m bapoka 10 mg).',
          },
          {
            question: 'Bushe umufyashi kuti apeela loperamide ku mwana ukuti aleke ukupolomya bwangu?',
            options: ['Awe — imiti ya kulesha ukupolomya yalibindwa ku bana', 'Ee, nga alepolomya sana'],
            correctIndex: 0,
            explanation: 'Mu mafunde ya STG, imiti ya antimotility nga loperamide ilaleta amafya ku bana.',
          },
        ],
      },
      nyanja: {
        title: 'Kutsegula M’mimba: ORS ndi Zinc',
        subtitle: 'Pewani kutaya madzi m’thupi, perekani Zinc kwa masiku 10–14',
        readTime: '2 min',
        keyPoints: [
          'Yang’anani zizindikiro 4 za madzi: kufooka, maso olowa mkati, kumwa kwambiri kapena kulephera, ndi kukanikiza khungu lam’mimba.',
          'Perekani ORS + Zinc kwa ana onse otsegula m’mimba ndipo pitirizani kuyamwitsa ndi kupatsa chakudya.',
          'Musapereke mankhwala oletsa kutsegula m’mimba (monga loperamide) kwa ana. Ngati muli magazi m’chimbudzi, tumizani ku RHC.',
          'Odwala 5 kapena kuposerapo m’mudzi umodzi pa masiku 7 amafuna kuyendera chitsime kapena mpope wa mudziwo.',
        ],
        quickTableTitle: 'Miyezo ya ORS ndi Zinc (STG)',
        quickTable: [
          { label: 'Plan A (Palibe kusowa madzi)', value: 'ORS chimbudzi chilichonse: 50–100 mL (<2y) · 100–200 mL (2–5y)' },
          { label: 'Plan B (Madzi achepa pang’ono)', value: '75 mL/kg ya ORS pang’onopang’ono kwa maola 4' },
          { label: 'Plan C (Madzi atha kwambiri)', value: 'Tumizani MSANGA ku drip ya IV; perekani ORS pang’ono panjira ngati angathe' },
          { label: 'Zinc (masiku 10–14)', value: '<6 months: 10 mg tsiku lililonse · >=6 months: 20 mg tsiku lililonse' },
        ],
        redFlagsTitle: 'Tumizani Nthawi Yomweyo Ngati:',
        redFlags: [
          'Ali ndi zizindikiro zowopsa za kutaya madzi (kufooka, maso olowa, kulephera kumwa, khungu >2s)',
          'Pali magazi m’chimbudzi kapena madzi oyera ngati madzi a mpunga (kolera)',
          'Kutsegula m’mimba kwapitirira masiku 14 kapena kuposerapo',
        ],
        counselingTip:
          'Sakanizani paketi imodzi ya ORS mu lita imodzi ya madzi owiritsidwa ndi ozizira; perekani ndi supuni pang’onopang’ono ngati akusanze.',
        selfCheck: [
          {
            question: 'Kodi mlingo woyenera wa Zinc patsiku kwa mwana wa miyezi 9 wotsegula m’mimba ndi uti?',
            options: ['10 mg kamodzi patsiku', '20 mg kamodzi patsiku kwa masiku 10–14', 'Zinc sifunika'],
            correctIndex: 1,
            explanation: 'Ana a miyezi 6 kapena kuposerapo amalandira 20 mg ya Zinc patsiku kwa masiku 10–14 (<6m: 10 mg).',
          },
          {
            question: 'Kodi makolo angapatse loperamide kuti kutsegula m’mimba kumeze msanga kwa mwana?',
            options: ['Ayi — mankhwala oletsa kutsegula m’mimba ndi oopsa kwa ana', 'Inde, ngati akupita kawirikawiri'],
            correctIndex: 0,
            explanation: 'Malinga ndi Zambia STG, mankhwala oletsa kutsegula m’mimba saloledwa kwa ana.',
          },
        ],
      },
    },
  },
  {
    id: 'malnutrition',
    number: '05',
    category: 'MNCH & Nutrition',
    translations: {
      en: {
        title: 'Acute Malnutrition (SAM/MAM) & Stunting Prevention',
        subtitle: 'MUAC screening, bilateral pitting oedema check, and local Zambian nutrition',
        readTime: '2 min',
        keyPoints: [
          'Measure MUAC on the left upper arm in children 6–59 months and press both feet gently with thumbs for 3 seconds to check bilateral pitting oedema.',
          'MUAC <115 mm (Red) OR any bilateral pitting oedema (+, ++, +++) OR visible severe wasting = Severe Acute Malnutrition (SAM).',
          'Refer children with SAM + medical complications or oedema urgently for inpatient stabilisation; uncomplicated SAM enters OTP (RUTF).',
          'Stunting starts early (first 1,000 days): exclusive breastfeeding for 6 months + thick, nutrient-dense porridge enriched with groundnuts (ntwilo), kapenta powder, beans, and dark greens (bondwe/kalembula).',
        ],
        quickTableTitle: 'MUAC & Oedema Cut-Offs (6–59 Months)',
        quickTable: [
          { label: 'Red (<115 mm) or Oedema', value: 'SAM — Refer to Kasakula RHC / IMAM OTP immediately' },
          { label: 'Yellow (115 – <125 mm)', value: 'MAM — Enrich local diet & enrol in SFP / monitor growth' },
          { label: 'Green (>=125 mm, no oedema)', value: 'Normal — Counsel on diverse local complementary foods' },
        ],
        redFlagsTitle: 'Urgent Stabilisation Referral',
        redFlags: [
          'Bilateral pitting oedema on both feet/legs or face',
          'MUAC <115 mm with poor appetite, fever, fast breathing, or diarrhoea',
          'Flaky paint skin, reddish thin hair, or extreme lethargy',
        ],
        counselingTip:
          'Never serve thin watery porridge—enrich thick millet/maize ubwali with pounded groundnuts (mbalala) and powdered kapenta.',
        selfCheck: [
          {
            question: 'A 14-month-old has a MUAC of 128 mm (Green) BUT has bilateral pitting oedema on both feet. How is this classified?',
            options: ['Normal nutritional status', 'Severe Acute Malnutrition (SAM)', 'Moderate Acute Malnutrition'],
            correctIndex: 1,
            explanation: 'Bilateral pitting oedema ALWAYS classifies a child as Severe Acute Malnutrition (SAM), regardless of MUAC.',
          },
          {
            question: 'Which MUAC band indicates Moderate Acute Malnutrition (MAM) in a 2-year-old?',
            options: ['115 mm to <125 mm (Yellow)', '<115 mm (Red)', '>=125 mm (Green)'],
            correctIndex: 0,
            explanation: '115–<125 mm (Yellow) indicates MAM; <115 mm (Red) indicates SAM.',
          },
        ],
      },
      bemba: {
        title: 'Ukupima MUAC, Ukufimba & Ukucingilila Ukupelwa',
        subtitle: 'Ukumona SAM/MAM ne fyakulya fya mu Zambia ifikusha umwana',
        readTime: '2 min',
        keyPoints: [
          'Pimeni ukuboko kwa ku kuso (MUAC) ku bana ba myeshi 6–59 no kufwanta pa makasa yonse yabili amasekondi 3 ku kumona nga palifimba.',
          'MUAC <115 mm (Kakashika) NANGU ukufimba kwa makasa yonse yabili = Severe Acute Malnutrition (SAM).',
          'Tumani bwangu ku Kasakula RHC abana abali na SAM + ukufimba nelyo abaleka ukulya; SAM iyabula ifilonda imbi ipoka RUTF ku OTP.',
          'Ukucingilila ukupelwa (stunting): ibele fye pa myeshi 6 + ubwali bwatikama ubwasanganishiwa na mbalala (ntwilo), kapenta uwapelwa, cilemba, na bondwe.',
        ],
        quickTableTitle: 'Ifipimo fya MUAC & Ukufimba (6–59m)',
        quickTable: [
          { label: 'Kakashika (<115 mm) / Ukufimba', value: 'SAM — Tumani ku Kasakula RHC / IMAM OTP apo pene' },
          { label: 'Kabulubulu (115 – <125 mm)', value: 'MAM — Koselesheni ifyakulya fisuma no kupima lyonsi' },
          { label: 'Kanyelele (>=125 mm)', value: 'Bwino — Twalilileni ne fyakulya fya cila bushiku' },
        ],
        redFlagsTitle: 'Tumani Bwangu ku Cipatala',
        redFlags: [
          'Ukufimba kwa makasa yonse yabili (pitting oedema)',
          'MUAC <115 mm pamo no kukana lya, umusungu, nangu ukupolomya',
          'Umushishi uakashika uwacepa nangu ukulala sana',
        ],
        counselingTip:
          'Mwilalisha umwana umusunga uwapepuka—tikamisheni ubwali bwa male nelyo bwa mataba na ntwilo na kapenta.',
        selfCheck: [
          {
            question: 'Umwana wa myeshi 14 ali na MUAC 128 mm (Kanyelele) lelo amakasa yakwe yonse yalifimba. Ubulwele nshi ubu?',
            options: ['Ali bwino', 'Severe Acute Malnutrition (SAM)', 'Moderate Acute Malnutrition'],
            correctIndex: 1,
            explanation: 'Ukufimba kwa makasa yonse yabili lyonsi kulanga ukuti ni SAM, nangu MUAC ili bwino.',
          },
          {
            question: 'MUAC nshi ilanga MAM (Moderate Acute Malnutrition)?',
            options: ['115 mm ukufika <125 mm (Kabulubulu)', '<115 mm (Kakashika)', '>=125 mm'],
            correctIndex: 0,
            explanation: '115–<125 mm ni MAM (Kabulubulu); <115 mm ni SAM (Kakashika).',
          },
        ],
      },
      nyanja: {
        title: 'Kuyeza MUAC, Kutupa & Kupewa Kuperewera kwa Kukula',
        subtitle: 'Kupeza SAM/MAM msanga ndi zakudya zolimbitsa thupi za m’midzi',
        readTime: '2 min',
        keyPoints: [
          'Yezani mkono wamanzere (MUAC) kwa ana a miyezi 6–59 ndipo kanikizani pamwamba pa mapazi onse awiri masekondi 3 kuti muone ngati atupa.',
          'MUAC <115 mm (Yofiira) KAPENA kutupa kwa mapazi onse awiri = Severe Acute Malnutrition (SAM).',
          'Tumizani msanga ku Kasakula RHC ana onse omwe ali ndi SAM ndi kutupa kapena matenda ena; SAM wopanda zizindikiro zoopsa amalandira RUTF ku OTP.',
          'Kupewa kudumpha/kuperewera msinkhu (stunting): mkaka wa m’mawere okha miyezi 6 + phala lokhuthala losakaniza ndi ntwilo (mtedza), ufa wa kapenta, nyemba ndi masamba a bondwe.',
        ],
        quickTableTitle: 'Miyezo ya MUAC ndi Kutupa (6–59m)',
        quickTable: [
          { label: 'Yofiira (<115 mm) kapena Kutupa', value: 'SAM — Tumizani ku Kasakula RHC / IMAM OTP msanga' },
          { label: 'Yachikasu (115 – <125 mm)', value: 'MAM — Limbikitsani zakudya za m’mudzi & yenderani' },
          { label: 'Yobiriwira (>=125 mm)', value: 'Bwino — Pitirizani kupatsa zakudya zamitundu yonse' },
        ],
        redFlagsTitle: 'Tumizani Msanga ku Chipatala',
        redFlags: [
          'Kutupa kwa mapazi onse awiri kapena nkhope',
          'MUAC <115 mm pamodzi ndi kusafuna kudya, malungo, kapena kutsegula m’mimba',
          'Tsitsi lofiirira lopepuka kapena kufooka kwambiri',
        ],
        counselingTip:
          'Musapereke phala lamadzi—khuthalitsani phala la mawere kapena chimanga ndi mtedza woponderezedwa ndi ufa wa kapenta.',
        selfCheck: [
          {
            question: 'Mwana wa miyezi 14 ali ndi MUAC 128 mm (Yobiriwira) KOMA mapazi onse awiri atupa. Kodi iyi ndi chiyani?',
            options: ['Chakudya chokwanira', 'Severe Acute Malnutrition (SAM)', 'Moderate Acute Malnutrition'],
            correctIndex: 1,
            explanation: 'Kutupa kwa mapazi onse awiri nthawi zonse kumasonyeza SAM, mosasamala kanthu za MUAC.',
          },
          {
            question: 'Kodi mlingo uti wa MUAC umasonyeza MAM?',
            options: ['115 mm mpaka <125 mm (Yachikasu)', '<115 mm (Yofiira)', '>=125 mm'],
            correctIndex: 0,
            explanation: '115–<125 mm (Yachikasu) ndi MAM; <115 mm (Yofiira) ndi SAM.',
          },
        ],
      },
    },
  },
  {
    id: 'mnch-newborn',
    number: '06',
    category: 'MNCH & Nutrition',
    translations: {
      en: {
        title: 'Maternal ANC, MMS & Essential Newborn Care',
        subtitle: 'Healthy pregnancy prevents stunting before birth; safe delivery & PNC timing',
        readTime: '3 min',
        keyPoints: [
          'WHO recommends 8 ANC facility contacts (weeks 12, 20, 26, 30, 34, 36, 38, 40) plus routine CHW home visits.',
          'Dispense UNIMMAP Multiple Micronutrient Supplementation (MMS — 15 vitamins/minerals) 1 tablet daily throughout pregnancy to prevent maternal anaemia, LBW, and stunting.',
          'Essential Newborn Care: skin-to-skin & breastfeeding within 1 hour, delay first bath 24 hours, clean dry cord with 4% chlorhexidine daily, BCG + OPV0, and Kangaroo Mother Care if <2.5 kg.',
          'Complete Postnatal Care (PNC) checks at 24 hours, Day 3, Day 7, and 6 weeks for BOTH mother and baby.',
        ],
        quickTableTitle: 'Maternal & Newborn Schedules (MoH / STG)',
        quickTable: [
          { label: 'MMS & Malaria Prevention', value: '1 tab UNIMMAP MMS daily · Sleep under LLIN · IPTp-SP from >=13 wks' },
          { label: 'PNC Schedule', value: 'Within 24h · Day 3 · Day 7 · 6 weeks post-delivery' },
          { label: 'Newborn Danger Signs', value: 'Temp <36.5°C or >37.5°C · RR >60 · Poor feeding · Jaundice · Infected cord' },
        ],
        redFlagsTitle: 'Maternal or Newborn Emergency — Refer Immediately',
        redFlags: [
          'Pregnancy: vaginal bleeding, fits, severe headache/blurred vision, swelling of face/hands, reduced foetal movement',
          'Postnatal mother: heavy bleeding, foul-smelling discharge, high fever, convulsions',
          'Newborn: difficulty feeding, convulsions, yellow/blue skin, cord redness/pus, stiffness',
        ],
        counselingTip:
          'Help every pregnant woman plan skilled delivery at Kasakula RHC by 31 weeks and pack a clean delivery & baby warming wrap.',
        selfCheck: [
          {
            question: 'When should a newborn receive their first full bath after birth?',
            options: ['Immediately in the first hour', 'Delay bathing for at least 24 hours; keep skin-to-skin'],
            correctIndex: 1,
            explanation: 'Delaying the first bath for 24 hours prevents deadly newborn hypothermia.',
          },
          {
            question: 'Why does AURA track daily UNIMMAP MMS during pregnancy?',
            options: [
              'To prevent maternal anaemia, low birth weight, and early childhood stunting',
              'Only to treat malaria',
            ],
            correctIndex: 0,
            explanation: 'Daily MMS provides 15 essential micronutrients shown to reduce low birth weight and pre-birth stunting risk.',
          },
        ],
      },
      bemba: {
        title: 'Ukutunga Abali na Mafumo, MMS no Kanya Akafyalwa',
        subtitle: 'Ukusunga bwino umwana ilyo talafyalwa no kupima panuma ya kufyala',
        readTime: '3 min',
        keyPoints: [
          'WHO itila abanakashi abali na mafumo bafwile ukuya ku kiliniki imiku 8 (milungu 12, 20, 26, 30, 34, 36, 38, 40) na bafyashi ukutandalilwa ku ng’anda.',
          'Peleni amapilisi ya MMS (Multiple Micronutrient Supplementation) ipilisi 1 cila bushiku ku kucilikila ukucepa kwa mulopa no kufyala umwana uwanaka (LBW) nangu uwapelwa.',
          'Akanya akafyalwa: kapakatileni pa cifuba no kupa ibele mukati ka awala 1, mwikasamba ukufika ma-awala 24, sungileni umutoto ne chlorhexidine 4%, na KMC nga kanaka <2.5 kg.',
          'Pimeni nyina no mwana (PNC) mu ma-awala 24, pa Bushiku bwa 3, pa Bushiku bwa 7, na mu milungu 6.',
        ],
        quickTableTitle: 'Ifipimo fya ANC & Kanya (MoH / STG)',
        quickTable: [
          { label: 'MMS & Malaria ku Mafumo', value: 'MMS ipilisi 1 cila bushiku · Neti ya LLIN · IPTp-SP ukufuma pa milungu 13' },
          { label: 'Inshiku sha PNC', value: 'Ma-awala 24 · Bushiku 3 · Bushiku 7 · Milungu 6' },
          { label: 'Ububi ku Kanya', value: 'Umpepo <36.5°C / >37.5°C · Kupema >60 · Ukukanaonka · Inkanda ya mutuntula' },
        ],
        redFlagsTitle: 'Ububi ku Mafumo nelyo Akanya — Tumani Bwangu',
        redFlags: [
          'Umufumo: ukufuma umulopa, imisensu, umutwe ukalipa sana, ukufimba pa menso na maboko, umwana taleesha',
          'Panuma ya kufyala: umulopa uwingi, ubufinshi bwanunka, umusungu',
          'Akanya: ukukanaonka, ukufwa imisensu, inkanda ya mutuntula/iyafiita, umutoto uwalwala',
        ],
        counselingTip:
          'Afweniko bamayo ukupanga amapange ya kuyafyala ku Kasakula RHC ilyo bafika milungu 31 no kusunga ifyakufimba akanya.',
        selfCheck: [
          {
            question: 'Akanya akafyalwa kafwile ukusambishiwa lilali pa muku wa ntanshi?',
            options: ['Apo pene mukati ka awala 1', 'Lindeni ama-awala 24; kasungeni pa cifuba ca nyina'],
            correctIndex: 1,
            explanation: 'Ukukana samba akanya mu ma-awala 24 ya ntanshi kucililila impepo iyaonaula ubuyantanshi bwa kanya.',
          },
          {
            question: 'Mulandu nshi bapela MMS kuli bamayo abali na mafumo?',
            options: [
              'Ukucilikila ukufyala umwana uwanaka (LBW) no kupelwa (stunting)',
              'Ukwangusha fye ukulya',
            ],
            correctIndex: 0,
            explanation: 'MMS ikwata amavitamini 15 ayakusha umwana mwi fumo no kucilikila ukupelwa.',
          },
        ],
      },
      nyanja: {
        title: 'Chisamaliro cha Oyembekezera, MMS ndi Kanda',
        subtitle: 'Kuteteza kudumpha kwa mwana asanabadwe ndi chisamaliro cha pambuyo pake',
        readTime: '3 min',
        keyPoints: [
          'WHO imalimbikitsa maulendo 8 a ANC ku chipatala (milungu 12, 20, 26, 30, 34, 36, 38, 40) komanso kuyenderedwa ndi CHW pakhomo.',
          'Perekani UNIMMAP MMS piritsi 1 tsiku lililonse pa nthawi ya mimba kuti muteteze kuperewera kwa magazi, kulemera kochepa (LBW), ndi kudumpha.',
          'Kanda wangobadwa kumene: ikani pakhungu la mayi ndi kuyamwitsa mkati mwa ola limodzi, dikirani maola 24 musanamusambitse, samalirani mchombo ndi chlorhexidine 4%, ndi KMC ngati <2.5 kg.',
          'Endani ku PNC pa maola 24, Tsiku la 3, Tsiku la 7, ndi milungu 6 kwa mayi ndi mwana.',
        ],
        quickTableTitle: 'Ndandanda ya ANC & Kanda (MoH / STG)',
        quickTable: [
          { label: 'MMS & Malungo', value: 'MMS piritsi 1 patsiku · Neti ya LLIN · IPTp-SP kuyambira milungu 13' },
          { label: 'Masiku a PNC', value: 'Maola 24 · Tsiku 3 · Tsiku 7 · Milungu 6' },
          { label: 'Zizindikiro za Ngozi (Kanda)', value: 'Kutentha <36.5°C / >37.5°C · Kupuma >60 · Kusalola kuyamwa · Chikaso' },
        ],
        redFlagsTitle: 'Ngozi ya Mayi kapena Kanda — Tumizani Msanga',
        redFlags: [
          'Pakati: kutuluka magazi, zokomoka, mutu wopweteka kwambiri, kutupa nkhope/manja, mwana sakuyenda',
          'Atabereka: kutaya magazi ambiri, zotuluka zonunkha, malungo aakulu',
          'Kanda: kulephera kuyamwa, zokomoka, khungu lachikasu/labuluu, mchombo wofiira/wa mafinya',
        ],
        counselingTip:
          'Thandizani mayi aliyense kukonzekera kukaberekera ku Kasakula RHC akafika milungu 31 ndi kukonza zofunda za kanda.',
        selfCheck: [
          {
            question: 'Kodi kanda wangobadwa ayenera kusambitsidwa liti koyamba?',
            options: ['Nthawi yomweyo mkati mwa ola 1', 'Dikirani maola 24; msungeni pakhungu la mayi'],
            correctIndex: 1,
            explanation: 'Kudikira maola 24 kumateteza kanda ku kuzizira koopsa.',
          },
          {
            question: 'N’chifukwa chiyani timapatsa MMS kwa amayi apakati?',
            options: [
              'Kupewa kulemera kochepa pobadwa (LBW) ndi kuperewera kukula (stunting)',
              'Kuchiza chifuwa chokha',
            ],
            correctIndex: 0,
            explanation: 'MMS ili ndi mavitamini ndi mchere 15 zomwe zimateteza thanzi la mayi ndi kukula kwa mwana.',
          },
        ],
      },
    },
  },
  {
    id: 'child-rights',
    number: '07',
    category: 'Child Rights',
    translations: {
      en: {
        title: 'Child Rights, Safeguarding, Birth Certificates & Education Law',
        subtitle: 'Protect children from abuse & neglect, ensure birth registration & schooling',
        readTime: '3 min',
        keyPoints: [
          'Physical Safeguarding (TEN-4-FACESp): Any bruise on the Torso, Ear, or Neck in a child <=4 yrs, any bruise in an infant <4 mos, or patterned marks must trigger an anonymous MCDSS alert and wipe abuse notes from your phone.',
          'Right to Identity (Birth Registration): Every child has a fundamental right to birth registration and an official Birth Certificate. Record status in AURA and guide caregivers to Kasakula RHC / Registrar.',
          'Zambia Free Education Law: Primary & secondary education in government schools is FREE by law. If a schoolgoing child (age 6+) is kept out of school, record it carefully in AURA.',
          'Possible Educational Neglect: Marking a school-age child as "Not Attending School" discreetly flags MCDSS Social Welfare so families receive supportive follow-up rather than confrontation at the doorstep.',
        ],
        quickTableTitle: 'CHW Child Protection & Rights Checklist',
        quickTable: [
          { label: 'TEN-4-FACESp Bruising', value: 'Log photo & body map -> Auto-wipes CHW phone & alerts MCDSS silently' },
          { label: 'Birth Certificate', value: 'Ask if Registered / Birth Notification / None; counsel caregivers to register' },
          { label: 'Free Schooling (Age 6+)', value: 'If Not Attending School -> Record reason & trigger supportive MCDSS alert' },
        ],
        redFlagsTitle: 'Protect Privacy & Safety Always',
        redFlags: [
          'Never accuse or confront caregivers angrily when suspecting physical abuse or neglect',
          'Never store photos of suspicious bruises or safeguarding allegations in personal phone galleries',
          'Escalate quietly through AURA MCDSS Social Welfare Vault & Kasakula RHC In-Charge',
        ],
        counselingTip:
          'Remind parents kindly: government schools in Zambia charge no tuition fees, and a Birth Certificate helps children access school, healthcare, and legal protection.',
        selfCheck: [
          {
            question: 'Why must a CHW flag a 9-year-old child who is kept home and not attending school?',
            options: [
              'Under Zambia’s free government education law, keeping a school-age child out of school is possible caregiver neglect',
              'Only children with malaria need follow-up',
            ],
            correctIndex: 0,
            explanation: 'Education is a child’s right and free in Zambia’s government schools; unexplained non-attendance requires discreet Social Welfare support.',
          },
          {
            question: 'If a baby has only a clinic Birth Notification slip and no official Birth Certificate, what should you record?',
            options: [
              'Record "Birth Notification Only" and encourage parents to complete full birth certificate registration',
              'Leave it blank',
            ],
            correctIndex: 0,
            explanation: 'Tracking Birth Notification vs full Birth Certificate helps ensure every child receives their official Birth Certificate.',
          },
        ],
      },
      bemba: {
        title: 'Insambu sha Mwana: Ukucingililwa, Ichikalata ca Kufyalwa & Sukulu',
        subtitle: 'Cingilileni abana ku bucushi, lembelani ifikalata fya kufyalwa ne sukulu',
        readTime: '3 min',
        keyPoints: [
          'Ukucingililwa (TEN-4-FACESp): Icilonda pa cifuba, ikutwi, nangu umukoshi ku mwana <=4 yrs, nangu icilonda cili conse ku kanya <4 mos ciletuma ilipoti ya bumfisolo ku MCDSS no kufuta fyonse pa foni.',
          'Ichikalata ca Kufyalwa: Umwana onse alikwata insambu sha kwishibikwa no kupoka ichikalata ca kufyalwa (Birth Certificate). Lembeni mu AURA no kulangilila abafyashi ku Kasakula RHC.',
          'Ifunde lya Sukulu ya Bule mu Zambia: Masukulu ya buteko yali ya bule (Free Education). Umwana wa myaka 6+ uushileya ku sukulu alingile ukulembwa mu AURA.',
          'Ukutekelesha kwa Masambililo: Nga mwalemba ukuti umwana wa sukulu "Taleya ku Sukulu", AURA ikatuma ilipoti mu bumfisolo ku ba Social Welfare (MCDSS) ku kwafwa ulupwa.',
        ],
        quickTableTitle: 'Ifya Kuceka pa Nsambu sha Mwana',
        quickTable: [
          { label: 'Ifikoma (TEN-4-FACESp)', value: 'Kopeni cikope -> AURA yafuta pa foni no kutuma ilipoti ku MCDSS' },
          { label: 'Ichikalata ca Kufyalwa', value: 'Ipusheni nga alikwata Certificate, Notification, nelyo Awe; basambilileni ukulemba' },
          { label: 'Sukulu ya Bule (Myaka 6+)', value: 'Nga taleya ku sukulu -> Lembeni umulandu ku bwafwilisho bwa MCDSS' },
        ],
        redFlagsTitle: 'Sungileni Ubumfisolo no Mutelelwe',
        redFlags: [
          'Mwikaputunkanya nelyo ukukalipila abafyashi nga mwatunganya ubucushi nangu ukutekelesha',
          'Mwikasunga ifikope fya filonda fya bucushi pa foni yenu',
          'Tumani fye mu bumfisolo ku Kasama MCDSS Social Welfare Vault',
        ],
        counselingTip:
          'Ebeniko abafyashi mu cikuuku: isukulu ya buteko mu Zambia ya bule, kabili ichikalata ca kufyalwa cilafwa umwana mu sukulu na ku cipatala.',
        selfCheck: [
          {
            question: 'Mulandu nshi CHW afwile ukulemba umwana wa myaka 9 uushileya ku sukulu?',
            options: [
              'Mu Zambia isukulu lya buteko lya bule; ukukana tuma umwana kuti kwaba ukutekelesha kwa bafyashi',
              'Te mulimo wa fya bumi',
            ],
            correctIndex: 0,
            explanation: 'Amasambililo yali insambu sha mwana; ukukanaya ku sukulu kufwile ukulondololwa kuli ba MCDSS mu cikuuku.',
          },
          {
            question: 'Nga abafyashi bakwete fye akapepala ka Birth Notification lelo tabalakwata Birth Certificate, mulelemba shani?',
            options: [
              'Lembeni "Birth Notification Only" no kubakoselesha ukuya poka Certificate',
              'Mwilalemba nangu cimo',
            ],
            correctIndex: 0,
            explanation: 'Ukulemba ici kulafwa ukuti abana bonse bakwate ichikalata ca kufyalwa icakumanina.',
          },
        ],
      },
      nyanja: {
        title: 'Ufulu wa Mwana: Chitetezo, Satifiketi ya Kubadwa & Sukulu',
        subtitle: 'Tetezani ana ku nkhanza, lembetsani kubadwa kwawo ndi kupita ku sukulu',
        readTime: '3 min',
        keyPoints: [
          'Chitetezo cha Thupi (TEN-4-FACESp): Chibala pachifuwa, khutu, kapena khosi kwa mwana <=4 yrs, kapena chibala chilichonse kwa kanda <4 mos chimatumiza uthenga wachinsinsi ku MCDSS ndi kufufuta zithunzi pa foni.',
          'Ufulu wa Satifiketi ya Kubadwa: Mwana aliyense ali ndi ufulu wolembetsedwa ndi kulandira Birth Certificate. Lembani mu AURA ndipo langizani makolo kupita ku Kasakula RHC / Registrar.',
          'Lamulo la Maphunziro aulere m’Zambia: Masukulu a boma ndi aulere malinga ndi lamulo. Ngati mwana wa msinkhu wa sukulu (zaka 6+) sakupita ku sukulu, lembani mu AURA.',
          'Kunyozera Maphunziro: Kulemba kuti mwana wa zaka 6+ "Sakupita ku Sukulu" kumatumiza uthenga wachinsinsi ku MCDSS Social Welfare kuti athandize banjalo mokoma mtima.',
        ],
        quickTableTitle: 'Zofunika Kuyang’ana pa Ufulu wa Mwana',
        quickTable: [
          { label: 'Zibala (TEN-4-FACESp)', value: 'Jambulani chithunzi -> AURA imafufuta pa foni & kutumiza ku MCDSS' },
          { label: 'Satifiketi ya Kubadwa', value: 'Funsani ngati ali ndi Certificate, Notification, kapena Palibe; limbikitsani' },
          { label: 'Sukulu Yaulere (Zaka 6+)', value: 'Ngati sakupita -> Lembani chifukwa kuti MCDSS ithandize' },
        ],
        redFlagsTitle: 'Sungani Chinsinsi ndi Mtendere Nthawi Zonse',
        redFlags: [
          'Musakalipire kapena kumenyana ndi makolo mukaganizira za nkhanza kapena kunyozera',
          'Musasunge zithunzi za zibala zokayikitsa m’foni yanu',
          'Tumizani mwachinsinsi kudzera mu AURA MCDSS Social Welfare Vault',
        ],
        counselingTip:
          'Kumbukirani kufotokozera makolo mokoma mtima kuti masukulu a boma m’Zambia ndi aulere, ndipo satifiketi ya kubadwa imateteza mwana pa sukulu ndi chipatala.',
        selfCheck: [
          {
            question: 'N’chifukwa chiyani CHW ayenera kulemba mwana wa zaka 9 yemwe sakupita ku sukulu?',
            options: [
              'M’Zambia maphunziro a boma ndi aulere; kusatumiza mwana kungasonyeze kunyozera kwa makolo',
              'Palibe chifukwa cholembamo',
            ],
            correctIndex: 0,
            explanation: 'Maphunziro ndi ufulu wa mwana ndipo ndi aulere m’masukulu a boma; kusapita ku sukulu kumafuna chithandizo cha MCDSS.',
          },
          {
            question: 'Ngati kholo lili ndi pepala la Birth Notification lokha osati Birth Certificate, mulembe chiyani?',
            options: [
              'Lembani "Birth Notification Only" ndi kulimbikitsa kholo kumaliza kulembetsa Certificate',
              'Siyani mopanda kanthu',
            ],
            correctIndex: 0,
            explanation: 'Kutsata izi kumathandiza kuti ana onse alandire satifiketi yawo yokwanira ya kubadwa.',
          },
        ],
      },
    },
  },
];
