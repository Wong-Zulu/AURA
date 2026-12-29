import { LanguageCode } from '../types/aura';

export type HelpCategory =
  | 'All'
  | 'Getting Started'
  | 'Triage & Scans'
  | 'Follow-Up & ANC'
  | 'Stock & Registers'
  | 'Troubleshooting';

export interface HelpTopicContent {
  title: string;
  summary: string;
  steps: string[];
  tip: string;
  ifStuck?: string;
}

export interface HelpTopic {
  id: string;
  category: Exclude<HelpCategory, 'All'>;
  keywords: string[];
  translations: Record<LanguageCode, HelpTopicContent>;
}

export const HELP_CATEGORIES: HelpCategory[] = [
  'All',
  'Getting Started',
  'Triage & Scans',
  'Follow-Up & ANC',
  'Stock & Registers',
  'Troubleshooting',
];

export const HELP_CATEGORY_LABELS: Record<LanguageCode, Record<HelpCategory, string>> = {
  en: {
    All: 'All',
    'Getting Started': 'Basics',
    'Triage & Scans': 'Triage',
    'Follow-Up & ANC': 'Follow-Up',
    'Stock & Registers': 'Stock & Books',
    Troubleshooting: 'Fixes',
  },
  bemba: {
    All: 'Fyonse',
    'Getting Started': 'Ukutampa',
    'Triage & Scans': 'Ukupima',
    'Follow-Up & ANC': 'Ukulonda',
    'Stock & Registers': 'Imiti & Amabuku',
    Troubleshooting: 'Ukwafwa',
  },
  nyanja: {
    All: 'Zonse',
    'Getting Started': 'Kuyamba',
    'Triage & Scans': 'Kuyesa',
    'Follow-Up & ANC': 'Kutsatira',
    'Stock & Registers': 'Mankhwala',
    Troubleshooting: 'Thandizo',
  },
};

export const HELP_UI_STRINGS: Record<
  LanguageCode,
  {
    headerTitle: string;
    headerSubtitle: string;
    searchPlaceholder: string;
    stepsHeading: string;
    tipHeading: string;
    ifStuckHeading: string;
    noResults: string;
    clearSearch: string;
    openRefresherHint: string;
    openRefresherButton: string;
    manualTitle: string;
    manualSubtitle: string;
    manualButton: string;
    topicCountLabel: (count: number) => string;
  }
> = {
  en: {
    headerTitle: 'AURA Field Help',
    headerSubtitle: 'Step-by-step quick guide for using AURA when you get stuck',
    searchPlaceholder: 'Search help (e.g. RDT, voice, offline, SMS, register)...',
    stepsHeading: 'How to do it',
    tipHeading: 'Quick Tip',
    ifStuckHeading: 'If it does not work',
    noResults: 'No help topic matched your search. Try a shorter word like "voice", "stock", or "RDT".',
    clearSearch: 'Clear search',
    openRefresherHint: 'Need clinical dosing or malaria/pneumonia rules instead?',
    openRefresherButton: 'Open iCCM Refresher Guide',
    manualTitle: 'CHW Training Manual (English)',
    manualSubtitle: 'Download the full branded Word document for training and revision',
    manualButton: 'Download Manual (.docx)',
    topicCountLabel: (count) => `${count} ${count === 1 ? 'topic' : 'topics'}`,
  },
  bemba: {
    headerTitle: 'Ubwafwilisho bwa AURA',
    headerSubtitle: 'Intungulushi yayanguka yakubomfya AURA nga mwakaatilwa',
    searchPlaceholder: 'Fwayeni (nga RDT, ishiwi, offline, SMS, ibuku)...',
    stepsHeading: 'Ifyakucita',
    tipHeading: 'Ukukoselesha',
    ifStuckHeading: 'Nga tacilebomba',
    noResults: 'Tapali icikomo cilefwaikwa. Esheni ishiwi ilipi nga "voice", "stock", nangu "RDT".',
    clearSearch: 'Fumyeni ifilefwaikwa',
    openRefresherHint: 'Mulefwaya amashiwi yakupima abalwele (malaria, pneumonia)?',
    openRefresherButton: 'Isuleni iCCM Refresher Guide',
    manualTitle: 'Icitabo ca Masambililo (English)',
    manualSubtitle: 'Kopololeni icitabo ca Word icakusambililamo ba CHW',
    manualButton: 'Download Manual (.docx)',
    topicCountLabel: (count) => `Ifikomo ${count}`,
  },
  nyanja: {
    headerTitle: 'Thandizo la AURA',
    headerSubtitle: 'Kalozera wachangu wogwiritsira ntchito AURA mukakhala ndi bvuto',
    searchPlaceholder: 'Fufuzani (mwachitsanzo RDT, mau, offline, SMS, buku)...',
    stepsHeading: 'Momwe mungachitire',
    tipHeading: 'Malangizo achangu',
    ifStuckHeading: 'Ngati sikugwira ntchito',
    noResults: 'Palibe nkhani yomwe yapezeka. Yesani mawu aafupi monga "voice", "stock", kapena "RDT".',
    clearSearch: 'Chotsani kusaka',
    openRefresherHint: 'Kodi mukufuna malamulo azachipatala (malaria, pneumonia)?',
    openRefresherButton: 'Tsegulani iCCM Refresher Guide',
    manualTitle: 'Buku la Maphunziro (English)',
    manualSubtitle: 'Tsitsani buku la Word lophunzitsira ma CHW',
    manualButton: 'Download Manual (.docx)',
    topicCountLabel: (count) => `Nkhani ${count}`,
  },
};

export const AURA_HELP_TOPICS: HelpTopic[] = [
  {
    id: 'login-modules',
    category: 'Getting Started',
    keywords: ['login', 'sign in', 'password', 'language', 'bemba', 'nyanja', 'modules', 'menu', 'logout', 'home'],
    translations: {
      en: {
        title: 'Sign in, switch language & find modules',
        summary: 'Log into your Outreach Post and open tools from the Modules menu.',
        steps: [
          'On the sign-in screen, pick your name from the CHW list and enter your password.',
          'Use the 3 main Home buttons for daily child care: Referrals, Assess, and Cases.',
          'Tap EN / BEM / NYA in the top bar anytime to switch between English, Icibemba, and Cinyanja.',
          'Tap Modules in the top bar to open Paper Register Scanner, Maternal Health & ANC, Commodity Stock, iCCM Refresher Guide, or AURA Field Help.',
          'Always tap Logout when you finish using a shared phone.',
        ],
        tip: 'The red number on Modules tells you how many urgent maternal or newborn follow-ups need attention.',
        ifStuck: 'If your password is forgotten, ask the Kasakula RHC In-Charge to reset your CHW access.',
      },
      bemba: {
        title: 'Ukwinjila, ukupilula lulimi & ukusanga ama module',
        summary: 'Injileni ku Outreach Post yenu no kusula ifibombelo mu menu ya Modules.',
        steps: [
          'Pa kuinjila, saleni ishina lyenu pa mutande wa ba CHW no kulemba password yenu.',
          'Pa Home, bomfyeni amabaton atatu ayakalamba: Referrals, Assess, na Cases.',
          'Tinikeni EN / BEM / NYA pa mulu pa kupilula lulimi (English, Icibemba, nangu Cinyanja).',
          'Tinikeni Modules pa mulu pa kwisula Register Scanner, Maternal ANC, Stock, iCCM Refresher Guide, nangu AURA Field Help.',
          'Lyonsi tinikeni Logout nga mwapwisha nga mulebomfya foni imo na bambi.',
        ],
        tip: 'Inambala iyakashika pali Modules ilanga ifyacitwa fya bafyashi nangu utunya ifilefwaikwa bwangu.',
        ifStuck: 'Nga mwaluba password, ipusheni abakulu ba Kasakula RHC bamwafwe.',
      },
      nyanja: {
        title: 'Kulowa, kusintha chilankhulo & kupeza ma module',
        summary: 'Lowani ku Outreach Post yanu ndipo tsegulani zida mu menu ya Modules.',
        steps: [
          'Pa kulowa, sankhani dzina lanu pa mndandanda wa ma CHW ndipo lembani password yanu.',
          'Pa Home, gwiritsani ntchito mabatani atatu akulu: Referrals, Assess, ndi Cases.',
          'Dinani EN / BEM / NYA pamwamba kuti musinthe chilankhulo (English, Icibemba, kapena Cinyanja).',
          'Dinani Modules pamwamba kuti mutsegule Register Scanner, Maternal ANC, Stock, iCCM Refresher Guide, kapena AURA Field Help.',
          'Nthawi zonse dinani Logout mukamaliza ngati mukugwiritsa ntchito foni imodzi ndi ena.',
        ],
        tip: 'Nambala yofiira pa Modules ikuwonetsa ntchito zachangu za amayi kapena makanda zofunika kuchitidwa.',
        ifStuck: 'Ngati mwayiwala password, funsani mkulu wa Kasakula RHC kuti akuthandizeni.',
      },
    },
  },
  {
    id: 'assess-consent',
    category: 'Triage & Scans',
    keywords: ['assess', 'new case', 'consent', 'caregiver', 'step 1', 'start', 'blocked'],
    translations: {
      en: {
        title: 'Start a child assessment & record caregiver consent',
        summary: 'You must tick caregiver consent before AURA can analyse symptoms.',
        steps: [
          'Tap Assess on the Home screen.',
          'Read the Caregiver Digital & AI Triage Consent script aloud in the language the caregiver prefers.',
          'Tick the consent box once the caregiver agrees.',
          'Type or dictate the child story in Step 1, then tap Analyze with AI or Offline Zambia MoH Rules.',
        ],
        tip: 'Switching EN / BEM / NYA translates the consent script immediately so you can read it word for word.',
        ifStuck: 'If the Analyze button shows a red warning, scroll slightly up and confirm the consent checkbox is ticked.',
      },
      bemba: {
        title: 'Ukutampa ukupima umwana & ukulomba ulusa lwa mufyashi',
        summary: 'Mufwile ukutika ulusa lwa mufyashi ilyo AURA tailatampa ukupima.',
        steps: [
          'Tinikeni Assess pa Home.',
          'Belengeni amashiwi ya Caregiver Consent mu lulimi umufyashi alefwaya.',
          'Tikeni akabokosi ka consent nga umufyashi asumina.',
          'Lembeni nangu landeni ilyashi lya mwana mu Step 1, epo mutinike Analyze with AI nangu Offline Zambia MoH Rules.',
        ],
        tip: 'Ukupilula EN / BEM / NYA kulapilula ne mashiwi ya consent papo pene.',
        ifStuck: 'Nga Analyze yalanga ukusoka ukukashika, bweleni panono pa mulu mumone nga consent yatwikwa.',
      },
      nyanja: {
        title: 'Kuyamba kuyesa mwana & kutenga chilolezo cha kholo',
        summary: 'Muyenera kutika chilolezo cha kholo AURA isanayambe kuwunika zizindikiro.',
        steps: [
          'Dinani Assess pa Home.',
          'Werengani mawu a Caregiver Consent m’chilankhulo chomwe kholo likumva bwino.',
          'Tikani bokosi la consent kholo likavomera.',
          'Lembani kapena lankhulani nkhani ya mwana mu Step 1, kenako dinani Analyze with AI kapena Offline Zambia MoH Rules.',
        ],
        tip: 'Kusintha EN / BEM / NYA kumasintha mawu a consent nthawi yomweyo.',
        ifStuck: 'Ngati batani la Analyze likuwonetsa chenjezo lofiira, yang’anani pamwamba ngati bokosi la consent latikidwa.',
      },
    },
  },
  {
    id: 'patient-search',
    category: 'Triage & Scans',
    keywords: ['search', 'return', 'duplicate', 'patient id', 'existing', 'same child', 'history'],
    translations: {
      en: {
        title: 'Find returning children & avoid duplicate Patient IDs',
        summary: 'Link repeat visits to the child’s existing record so history stays complete.',
        steps: [
          'At the top of Assess Step 1, type the child’s name or Patient ID (e.g. AURA-2026-KAS-...).',
          'Tap the matching child from the list before entering the new symptoms.',
          'If you skip search and AURA finds a similar child, a confirmation popup shows the previous visit date, village, and CHW.',
          'Tap Yes, same child if it matches, or No, new child if it is a different patient.',
        ],
        tip: 'Linking returning patients lets AURA automatically check whether the child took malaria medicine in the past 3 weeks.',
        ifStuck: 'Use fewer letters in the search box (for example, just the first name) if spelling varies.',
      },
      bemba: {
        title: 'Ukusanga umwana uwabwelela & ukutaluka ku ma ID yabili',
        summary: 'Sungeni ifipimo fyonse pa ID imo ine iya mwana.',
        steps: [
          'Pa mulu wa Assess Step 1, lembeni ishina lya mwana nangu Patient ID.',
          'Tinikeni umwana walingana mu mutande ilyo tamulatampa ukulemba ifipimo.',
          'Nga mwaleka ukufwaya, AURA nga yasanga umwana uwapalana ikamipusha ukufuma ku bushiku bwakale na CHW uwamupimine.',
          'Tinikeni Yes, same child nga e mwana umo ine, nangu No, new child nga ni umbi.',
        ],
        tip: 'Ukupampamika ilyashi lya mwana kulalenga AURA imone bwangu nga alikwete umuti wa malaria mu milungu itatu yapita.',
        ifStuck: 'Esheni ukulemba ishina lya ntanshi fye nga mulebula umwana.',
      },
      nyanja: {
        title: 'Kupeza mwana wobweranso & kupewa ma ID awiri',
        summary: 'Lumikizani maulendo onse pa mbiri imodzi ya mwana.',
        steps: [
          'Pamwamba pa Assess Step 1, lembani dzina la mwana kapena Patient ID.',
          'Dinani mwana wofanana pamndandanda musanayambe kulemba zizindikiro.',
          'Ngati simunasake ndipo AURA ipeza mwana wofanana, idzakufunsani tsiku lapita, mudzi, ndi CHW amene anamuyesa.',
          'Dinani Yes, same child ngati ndi mwana yemweyo, kapena No, new child ngati ndi wina.',
        ],
        tip: 'Kulumikiza mbiri kumathandiza AURA kuona ngati mwana anamwa mankhwala a malungo masabata atatu apita.',
        ifStuck: 'Yesani kulemba dzina loyamba lokha ngati chilembo chikusiyana.',
      },
    },
  },
  {
    id: 'voice-offline',
    category: 'Triage & Scans',
    keywords: ['voice', 'mic', 'microphone', 'dictate', 'offline', 'no network', 'data', 'rules'],
    translations: {
      en: {
        title: 'Use voice input, typing & Offline Zambia MoH Rules',
        summary: 'AURA keeps working even when mobile network or data bundles run out.',
        steps: [
          'In Step 1, tap the microphone button and speak clearly in English, Icibemba, or Cinyanja.',
          'Read the text box and fix any misheard age, village, or symptom word before continuing.',
          'If you have internet, tap Analyze with AI.',
          'If you have NO internet or AI is busy, tap Offline Zambia MoH Rules — it still extracts symptoms and runs full safety checks.',
          'In Step 2, always review and tap the symptom chips to confirm every symptom.',
        ],
        tip: 'Speak close to the phone and pause away from wind or loud background talk for clearer transcription.',
        ifStuck: 'If the microphone does not start, type the short story directly into the text box.',
      },
      bemba: {
        title: 'Ukubomfya ishiwi, ukulemba & Offline Zambia MoH Rules',
        summary: 'AURA ilabomba na lyo tapali network nangu data.',
        steps: [
          'Mu Step 1, tinikeni akabaton ka microphone no kulanda bwino mu English, Icibemba, nangu Cinyanja.',
          'Belengeni amashiwi yalembwa no kulungika myaka, mushi, nangu ubulwele nga paliko icilubo.',
          'Nga pali internet, tinikeni Analyze with AI.',
          'Nga tapali internet, tinikeni Offline Zambia MoH Rules — ilabomba fyonse bwino.',
          'Mu Step 2, pitulukenimo ama chip ya filwele no kutinika fyonse ifiliko.',
        ],
        tip: 'Landeni mupepi na foni uko kushili cipunga nangu ichongo.',
        ifStuck: 'Nga microphone tailebomba, lembeni fye ilyashi ilipi mu kabokosi.',
      },
      nyanja: {
        title: 'Kugwiritsa ntchito mau, kulemba & Offline Zambia MoH Rules',
        summary: 'AURA imagwira ntchito ngakhale palibe network kapena data.',
        steps: [
          'Mu Step 1, dinani batani la microphone ndipo lankhulani bwino mu English, Icibemba, kapena Cinyanja.',
          'Werengani mawu olembedwa ndipo konzani zaka, mudzi, kapena zizindikiro ngati pali cholakwika.',
          'Ngati pali intaneti, dinani Analyze with AI.',
          'Ngati palibe intaneti, dinani Offline Zambia MoH Rules — imagwirabe ntchito yonse.',
          'Mu Step 2, yang’anani ndipo dinani ma chip a zizindikiro zonse zomwe mwana ali nazo.',
        ],
        tip: 'Lankhulani pafupi ndi foni pamalo opanda mphepo kapena phokoso.',
        ifStuck: 'Ngati microphone ikukana, lembani nkhani yayifupi m’bokosi.',
      },
    },
  },
  {
    id: 'media-scans',
    category: 'Triage & Scans',
    keywords: ['camera', 'photo', 'video', 'rdt', 'malaria', 'breathing', 'respiratory', 'oedema', 'muac', 'unclear'],
    translations: {
      en: {
        title: 'Take clear mRDT photos, breathing videos & oedema clips',
        summary: 'Good lighting and steady framing help AURA read accurately.',
        steps: [
          'Malaria mRDT: Place the cassette flat in daylight (no shadows). Fill the frame with the result window showing C and T lines.',
          'Respiratory Video: Only appears if cough or fast breathing is ticked. Keep the child calm and record bare chest breathing steadily.',
          'Foot Oedema Clip: Press thumbs gently on top of both feet, release, and record clearly for 3–5 seconds.',
          'If AURA says "Unclear Frame" or "Damaged / Invalid", retake in brighter light or use a fresh RDT cassette.',
        ],
        tip: 'Never guess a blurry mRDT result — retake the photo clearly or repeat the test if the Control (C) line is missing.',
        ifStuck: 'If the camera is blocked or unavailable, select Upload Photo/Video or enter your manual clinical reading.',
      },
      bemba: {
        title: 'Ukukopa bwino mRDT, video ya kupema & oedema',
        summary: 'Ulubuuto ulusuma no kukwata foni bwino filalenga AURA ipime bwino.',
        steps: [
          'Malaria mRDT: Bikeniko cassette pa nshi mu lubuuto (kwabula icinshingwa). Langeni window ya C na T bwino.',
          'Video ya Kupema: Ilamoneka fye nga pali cikololo. Kopeni icifuba ca mwana uwaikele bwino.',
          'Oedema ya ku Makasa: Tindikeni imikwele pa makasa yabili, lekeni, no kukopa pa masegondi 3–5.',
          'Nga AURA yati "Unclear Frame" nangu "Damaged / Invalid", kopololeni libili mu lubuuto.',
        ],
        tip: 'Mwilaeshibisha RDT iishiwene bwino — kopololeni libili nangu bweshani RDT imbi nga line ya C tailemoneka.',
        ifStuck: 'Nga camera tailebomba, saleni Upload Photo/Video nangu lembeni ifyo mumwene.',
      },
      nyanja: {
        title: 'Kujambula bwino mRDT, kanema wa kupuma & oedema',
        summary: 'Kuwala kwabwino ndi kugwira foni mokhazikika kumathandiza AURA kuwerenga bwino.',
        steps: [
          'Malaria mRDT: Ikani cassette pamalo athyathyathya padzuwa (opanda mthunzi). Onetsani window ya C ndi T bwino.',
          'Kanema wa Kupuma: Amawoneka pokha ngati pali chifuwa/kupuma mofulumira. Jambulani chifuwa cha mwana ali chete.',
          'Oedema ya ku Mapazi: Sindikizani zala pamapazi onse, lekerani, ndipo jambulani masekondi 3–5.',
          'Ngati AURA yati "Unclear Frame" kapena "Damaged / Invalid", jambulani kachiwiri pamalo owala.',
        ],
        tip: 'Osati kuganizira RDT yosawoneka bwino — jambulani kachiwiri kapena yesani RDT ina ngati mzere wa C ulibe.',
        ifStuck: 'Ngati kamera sikugwira ntchito, sankhani Upload Photo/Video kapena lembani zomwe mwaona.',
      },
    },
  },
  {
    id: 'travel-rights',
    category: 'Triage & Scans',
    keywords: ['travel', 'district', 'prior', 'antimalarial', '3 weeks', 'birth certificate', 'school', 'child rights'],
    translations: {
      en: {
        title: 'Record malaria travel history, prior meds & child rights',
        summary: 'AURA requires a few quick checks in Step 2 before showing the action plan.',
        steps: [
          'When RDT is Positive, choose Local Case or Travelled Case (spent at least 1 night in another district in the past month). Enter the district if travelled.',
          'Tick Prior Malaria Meds (<3 weeks) if the child already took ACT/Coartem/DHAp recently so AURA prevents duplicate oral ACT.',
          'Record the child’s Birth Certificate status (Registered, Notification Only, Not Registered, or Unknown).',
          'For children aged 6 years and older, record whether they are Attending School or Not Attending School (plus reason).',
        ],
        tip: 'If you cannot advance from Step 2 to Step 3, look for the highlighted Travel History or required field prompt.',
        ifStuck: 'If the caregiver does not know the birth certificate number, choose Unknown or leave the number blank.',
      },
      bemba: {
        title: 'Ukulemba ulwendo lwa malaria, umuti uwapita & insambu sha mwana',
        summary: 'AURA ilalomba ifyabushininkisho mu Step 2 ilyo tailalanga umuti.',
        steps: [
          'Nga RDT ili Positive, saleni Local Case nangu Travelled Case (ukulaala ubushiku bumo mu district imbi mu mweshi wapita).',
          'Tikeni Prior Malaria Meds (<3 weeks) nga umwana alikwete umuti wa malaria paliba inshiku 21.',
          'Lembeni nga umwana alikwata Birth Certificate.',
          'Ku bana ba myaka 6 no kucilapo, lembeni nga balesambilila isukulu nangu iyo.',
        ],
        tip: 'Nga Step 2 tailepita ku Step 3, yang’aneni nga Travel History yasalwa.',
        ifStuck: 'Nga umufyashi taishibe nambala ya birth certificate, saleni Unknown.',
      },
      nyanja: {
        title: 'Kulemba ulendo wa malungo, mankhwala apita & ufulu wa mwana',
        summary: 'AURA imafuna zidziwitso zochepa mu Step 2 isanawonetse chithandizo.',
        steps: [
          'Ngati RDT ndi Positive, sankhani Local Case kapena Travelled Case (kugona usiku umodzi ku boma lina mwezi watha).',
          'Tikani Prior Malaria Meds (<3 weeks) ngati mwana anamwa mankhwala a malungo masiku 21 apita.',
          'Lembani ngati mwana ali ndi Birth Certificate.',
          'Kwa ana a zaka 6 kapena kuposerapo, lembani ngati akupita kusukulu kapena ayi.',
        ],
        tip: 'Ngati simukutha kupita ku Step 3, yang’anani ngati Travel History yasankhidwa.',
        ifStuck: 'Ngati kholo silikudziwa nambala ya birth certificate, sankhani Unknown.',
      },
    },
  },
  {
    id: 'teleconsult',
    category: 'Follow-Up & ANC',
    keywords: ['consult', 'unsure', 'doubt', 'sense-check', 'facility', 'sms', 'offline', 'voice note'],
    translations: {
      en: {
        title: 'Ask Kasakula RHC for help ("Consult Health Facility")',
        summary: 'Get a clinician second opinion in Step 3 before giving medicine when unsure.',
        steps: [
          'On Step 3, tap Consult Health Facility (above Save & Sync).',
          'Choose what you are unsure about (e.g. Fast Breathing or mRDT reading) and type or record a short voice question.',
          'Tap Send Sense-Check. Drug stock is held until the clinician replies.',
          'If you have no internet, open Referrals and tap Copy SMS Consult or Send Low-Signal SMS.',
          'Once Kasakula RHC replies, read or listen to the guidance and tap Acknowledge Clinician Sense-Check.',
        ],
        tip: 'Use Consult Health Facility whenever a reading feels wrong — it protects the child and prevents wasted medicines.',
        ifStuck: 'If SMS does not open automatically, tap Copy SMS Consult and paste it into your phone Messages app.',
      },
      bemba: {
        title: 'Ukwipusha Kasakula RHC ("Consult Health Facility")',
        summary: 'Lombeni amano ya ba ku cipatala mu Step 3 nga mulekumbwa icishinka.',
        steps: [
          'Mu Step 3, tinikeni Consult Health Facility (pa mulu wa Save & Sync).',
          'Saleni icilengela mulepapa no kulemba nangu ukubika ishiwi ilipi.',
          'Tinikeni Send Sense-Check. Imiti tayakafumywe mu stock mpaka bacipatala bayasuka.',
          'Nga tapali internet, isuleni Referrals mutinike Copy SMS Consult nangu Send Low-Signal SMS.',
          'Bacipatala nga bayasuka, belengeni nangu kutikeni epo mutinike Acknowledge Clinician Sense-Check.',
        ],
        tip: 'Bomfyeni ici lyonse nga mwamona kwati icipimo cilepapa.',
        ifStuck: 'Nga SMS tailesuka, tinikeni Copy SMS Consult mupaste mu app ya Messages.',
      },
      nyanja: {
        title: 'Kufunsa Kasakula RHC ("Consult Health Facility")',
        summary: 'Pemphani maganizo kwa adotolo mu Step 3 mukakayika.',
        steps: [
          'Mu Step 3, dinani Consult Health Facility (pamwamba pa Save & Sync).',
          'Sankhani chomwe mukukayikira ndipo lembani kapena jambulani mau aafupi.',
          'Dinani Send Sense-Check. Mankhwala sadzachotsedwa mu stock mpaka adotolo ayankhe.',
          'Ngati palibe intaneti, tsegulani Referrals ndipo dinani Copy SMS Consult kapena Send Low-Signal SMS.',
          'Adotolo akayankha, werengani kapena mverani ndipo dinani Acknowledge Clinician Sense-Check.',
        ],
        tip: 'Gwiritsani ntchito njira iyi nthawi iliyonse mukakayikira zotsatira.',
        ifStuck: 'Ngati SMS siikutseguka, dinani Copy SMS Consult ndipo ikani mu Messages.',
      },
    },
  },
  {
    id: 'referrals',
    category: 'Follow-Up & ANC',
    keywords: ['referral', 'overdue', '2 days', 'voice order', 'audio', 'follow-up', 'home visit', 'done', 'late'],
    translations: {
      en: {
        title: 'Track referrals, play voice orders & close home visits',
        summary: 'Follow up referred children and spot overdue cases (2+ days).',
        steps: [
          'Tap Referrals on the Home screen.',
          'Check any red Overdue (2+ days) alert and remind the caregiver to travel to Kasakula RHC urgently.',
          'When Kasakula RHC attends the child, their treatment notes, written orders, and playable Bemba/Nyanja voice order appear on the card.',
          'After completing your home visit, tap Mark Home Visit Done to close the loop.',
        ],
        tip: 'If an overdue patient arrives late, Kasakula RHC records the reason (e.g. transport or feeling better) for District review.',
        ifStuck: 'If a voice order will not play, raise your phone volume and wait a few seconds for the clip to buffer.',
      },
      bemba: {
        title: 'Ukulonda abaatumwa, ukukutika ishiwi & ukupwisha ulwendo',
        summary: 'Londeni abana abatumwa ku cipatala no kumona abakokola (inshiku 2+).',
        steps: [
          'Tinikeni Referrals pa Home.',
          'Yang’aneni abali na Overdue (2+ days) no kwibukisha abafyashi baye bwangu ku Kasakula RHC.',
          'Bacipatala nga bapima umwana, amashiwi yabo ne shiwi lya mu Icibemba/Cinyanja filamoneka pa kadi.',
          'Nga mwabwelela ku ng’anda yamwana, tinikeni Mark Home Visit Done.',
        ],
        tip: 'Nga umwana afika icelo, Kasakula RHC ilemba icilengelo ca kukokola (nga transport).',
        ifStuck: 'Nga ishiwi talilelila, kosesheni volume ya foni.',
      },
      nyanja: {
        title: 'Kutsatira otumizidwa, kumvera mau & kutseka ulendo',
        summary: 'Tsatirani ana otumizidwa kuchipatala ndi kuona amene achedwa (masiku 2+).',
        steps: [
          'Dinani Referrals pa Home.',
          'Yang’anani chenjezo la Overdue (2+ days) ndipo kumbusani kholo kuti lipite msanga ku Kasakula RHC.',
          'Kasakula RHC ikathandiza mwana, malangizo ndi mau a mu Icibemba/Cinyanja amawoneka pa kadi.',
          'Mukamaliza kuwona mwana panyumba, dinani Mark Home Visit Done.',
        ],
        tip: 'Ngati wodwala wachedwa kufika, Kasakula RHC imalemba chifukwa (monga mayendedwe).',
        ifStuck: 'Ngati mau sakumveka, kwezani volume ya foni.',
      },
    },
  },
  {
    id: 'maternal-anc',
    category: 'Follow-Up & ANC',
    keywords: ['maternal', 'anc', 'pregnant', 'pregnancy', 'mms', 'delivery', 'baby', 'newborn', 'pnc'],
    translations: {
      en: {
        title: 'Use Maternal Health, ANC visits & UNIMMAP MMS',
        summary: 'Register pregnant mothers, log home visits, dispense MMS, and record deliveries.',
        steps: [
          'Tap Modules → Maternal Health & ANC.',
          'Use Register to add a pregnant mother (enter LMP, EDD, weeks, or unknown gestational age criteria).',
          'Use Home Visit to track WHO 8-ANC visits, danger signs, malaria net use, and daily UNIMMAP MMS bottles.',
          'When you dispense an MMS bottle (30 tablets), AURA deducts it automatically from your Stock ledger.',
          'Use Delivery to record outcomes, newborn weight/length, vaccines, and PNC danger signs.',
        ],
        tip: 'Voice dictation works in Registration, Home Visit, and Delivery forms too — just like child triage.',
        ifStuck: 'Check the Tasks list first each morning to see urgent maternal or newborn follow-ups due today.',
      },
      bemba: {
        title: 'Ukubomfya Maternal Health, ANC & UNIMMAP MMS',
        summary: 'Lembeni banakashi abali pa bukulu, pitulukenimo ANC, bapeleni MMS, no kulemba ukupaapa.',
        steps: [
          'Tinikeni Modules → Maternal Health & ANC.',
          'Bomfyeni Register pa kulemba umwanakashi ali pa bukulu.',
          'Bomfyeni Home Visit pa kulonda ANC, ifilanga ubusanso, na amabotolo ya UNIMMAP MMS.',
          'Nga mwapeela ibotolo lya MMS (amatabuleti 30), AURA ilafumya mu Stock.',
          'Bomfyeni Delivery pa kulemba ukupaapa, ubulemu bwa mwana, na ama vaccine.',
        ],
        tip: 'Ukubomfya ishiwi kulabomba na mu ma fomu ya banakashi.',
        ifStuck: 'Yang’aneni umutande wa Tasks cila lucelo pa kumona ifilefwaikwa bwangu.',
      },
      nyanja: {
        title: 'Kugwiritsa ntchito Maternal Health, ANC & UNIMMAP MMS',
        summary: 'Lembani amayi oyembekezera, maulendo a ANC, mankhwala a MMS, ndi kubadwa kwa mwana.',
        steps: [
          'Dinani Modules → Maternal Health & ANC.',
          'Gwiritsani ntchito Register kuti mulembe mayi woyembekezera.',
          'Gwiritsani ntchito Home Visit kuti mutsatire ma ANC, zizindikiro zoopsa, ndi mabotolo a UNIMMAP MMS.',
          'Mukapereka botolo la MMS (mapiritsi 30), AURA imachotsa mu Stock.',
          'Gwiritsani ntchito Delivery kuti mulembe kubadwa, kulemera kwa mwana, ndi katemera.',
        ],
        tip: 'Kulankhula mu microphone kumagwiranso ntchito mu mafomu a amayi.',
        ifStuck: 'Yang’anani mndandanda wa Tasks m’mawa uliwonse kuti muwone ntchito zachangu.',
      },
    },
  },
  {
    id: 'register-scan',
    category: 'Stock & Registers',
    keywords: ['register', 'scan', 'paper', 'book', 'passive', 'active', 'dhis2', 'tally', 'photo', 'month'],
    translations: {
      en: {
        title: 'Scan paper registers & check monthly DHIS2 tallies',
        summary: 'Photograph Passive or Active register pages so AURA checks your totals.',
        steps: [
          'Tap Modules → Scan Paper Register.',
          'Choose Passive Register or Active Register and select the reporting month (YYYY-MM).',
          'Take flat, well-lit HD photos of each page in order (including the bottom totals box and stock balances).',
          'Tap Read & Tally Pages. AURA counts the rows independently and compares them with your written totals.',
          'If everything matches, status shows Tallied and your DHIS2 summary is ready. If anything differs, check the flagged lines before submitting.',
        ],
        tip: 'Keep the whole page edge-to-edge inside the frame and avoid shadows across handwritten numbers.',
        ifStuck: 'If a page says Unclear Frame or you are offline, remove and retake the photo or enter counts manually.',
      },
      bemba: {
        title: 'Ukukopa amabuku ya CHW & ukupima amatotal ya DHIS2',
        summary: 'Kopeni ibuku lya Passive nangu Active pa kuti AURA ilinganye ifyo mwapenda.',
        steps: [
          'Tinikeni Modules → Scan Paper Register.',
          'Saleni Passive Register nangu Active Register no mweshi.',
          'Kopeni bwino ibuku mu lubuuto (pamo na totals pa nshi na stock balances).',
          'Tinikeni Read & Tally Pages. AURA ikapenda no kulinganya ne fyo mwalemba.',
          'Nga fyalingana, ikalanga Tallied. Nga pali icapusana, pitulukenimo imisela yalangwa.',
        ],
        tip: 'Langeni ibuku lyonse bwino kwabula icinshingwa pa manambala.',
        ifStuck: 'Nga yalanga Unclear Frame nangu tapali internet, kopololeni libili nangu lembeni na maboko.',
      },
      nyanja: {
        title: 'Kujambula mabuku a CHW & kuwunika mawerengedwe a DHIS2',
        summary: 'Jambulani tsamba la buku la Passive kapena Active kuti AURA ifananize ndi mawerengedwe anu.',
        steps: [
          'Dinani Modules → Scan Paper Register.',
          'Sankhani Passive Register kapena Active Register ndi mwezi.',
          'Jambulani bwino tsamba lonse pamalo owala (kuphatikiza totals pansi ndi stock balances).',
          'Dinani Read & Tally Pages. AURA idzawerenga ndi kufananiza ndi zomwe munalemba.',
          'Ngati zikugwirizana, idzawonetsa Tallied. Ngati pali kusiyana, yang’anani mizere yosonyezedwa.',
        ],
        tip: 'Onetsani tsamba lonse popanda mthunzi pa manambala.',
        ifStuck: 'Ngati ikuti Unclear Frame kapena palibe intaneti, jambulani kachiwiri kapena lembani ndi dzanja.',
      },
    },
  },
  {
    id: 'stock-ledger',
    category: 'Stock & Registers',
    keywords: ['stock', 'resupply', 'receipt', 'coartem', 'act', 'rdt', 'ors', 'amoxicillin', 'zero'],
    translations: {
      en: {
        title: 'Check commodity stock & log monthly resupply receipts',
        summary: 'Keep drug and RDT balances accurate whenever you receive new supplies.',
        steps: [
          'Tap Modules → Commodity Stock.',
          'Review Opening Balance, Received, Dispensed, and Net Balance for each item.',
          'When Kasakula RHC gives you new stock, tap + Log Resupply Receipt.',
          'Choose the item (e.g. RDT, Coartem 1x12, Amoxicillin DT, MMS), enter the quantity and source, then save.',
        ],
        tip: 'If ACT 1x18 is at zero, AURA automatically calculates a split-pack dose (e.g. 1x12 + 1x6) if you have those packs in stock.',
        ifStuck: 'If a balance looks wrong, check recent Tele-Consult cases (held stock) and confirm your last resupply receipt.',
      },
      bemba: {
        title: 'Ukumona imiti mu Stock & ukulemba ifyo mwapokelela',
        summary: 'Sungeni impendwa ya miti na RDT bwino lyonse nga mwapokelela.',
        steps: [
          'Tinikeni Modules → Commodity Stock.',
          'Yang’aneni Opening, Received, Dispensed, na Net Balance ya cila muti.',
          'Kasakula RHC nga yamipeela imiti impya, tinikeni + Log Resupply Receipt.',
          'Saleni umuti, lembeni impendwa na apo wafuma, epo musunge.',
        ],
        tip: 'Nga ACT 1x18 yapwa, AURA ilapenda split-pack (nga 1x12 + 1x6) nga eko ili mu stock.',
        ifStuck: 'Nga impendwa tailemoneka bwino, pitulukenimo ama Tele-Consult na ama receipt yenu.',
      },
      nyanja: {
        title: 'Kuwona mankhwala mu Stock & kulemba olandira atsopano',
        summary: 'Sungani chiwerengero cha mankhwala ndi ma RDT nthawi zonse mukalandira katundu.',
        steps: [
          'Dinani Modules → Commodity Stock.',
          'Yang’anani Opening, Received, Dispensed, ndi Net Balance pa mankhwala aliwonse.',
          'Kasakula RHC ikakupatsani mankhwala atsopano, dinani + Log Resupply Receipt.',
          'Sankhani mankhwala, lembani kuchuluka ndi komwe achokera, kenako sungani.',
        ],
        tip: 'Ngati ACT 1x18 yatha, AURA imaonetsa split-pack (monga 1x12 + 1x6) ngati ilipo mu stock.',
        ifStuck: 'Ngati chiwerengero chikusiyana, yang’anani ma Tele-Consult ndi ma receipt anu apita.',
      },
    },
  },
  {
    id: 'troubleshooting',
    category: 'Troubleshooting',
    keywords: ['stuck', 'sync', 'retry', 'cloud', 'offline', 'safeguarding', 'bruise', 'deleted', 'wiped', 'privacy', 'error'],
    translations: {
      en: {
        title: 'Quick fixes & safeguarding photo privacy',
        summary: 'What to do if sync stalls, a button does not respond, or you logged a bruise alert.',
        steps: [
          'Offline / Sync Notice: Keep working normally — AURA saves your case locally on the phone. When signal returns, open Cloud DB and tap Retry Sync.',
          'Safeguarding Photo Disappeared: This is intentional! Any child-abuse/bruise photo is wiped immediately from the CHW phone after alerting Kasakula RHC & MCDSS to protect the child.',
          'Stuck Screen: Close open dropdowns/modals with X or tap Back to Home (AURA asks before discarding an active assessment).',
          'Slow or Busy Cloud AI: Tap Offline Zambia MoH Rules so you never delay patient care.',
        ],
        tip: 'Never keep photos of injured children in your personal phone gallery — always use the in-app safeguarding screen.',
        ifStuck: 'If an error stays after Retry Sync, note the exact message and share it with the Kasakula RHC focal person.',
      },
      bemba: {
        title: 'Ukwafwa bwangu & ukusunga icibumbilo ca mwana',
        summary: 'Ifyakucita nga sync yaiminina, nangu nga mwatumina icisoka ca kulwala umwana.',
        steps: [
          'Nga tapali Network: Twalilileni ukubomba — AURA ilasunga pa foni. Network nga yabwelela, isuleni Cloud DB mutinike Retry Sync.',
          'Ifoto ya Safeguarding Yaluba: E fyo cifwile! Ifoto ya cilonda ilafumywa papo pene pa foni ya CHW ukucingilila umwana.',
          'Screen Yaiminina: Isaleni ifyasuka na X nangu bweleni pa Home.',
          'AI Ileka ukuyasuka: Tinikeni Offline Zambia MoH Rules ukuti mwilakokosha umwana.',
        ],
        tip: 'Mwilaesunga ifoto ya mwana uucenelwe mu gallery ya foni yenu.',
        ifStuck: 'Nga icilubo catwalilila pa numa ya Retry Sync, langeni amashiwi ku mukulu wa Kasakula RHC.',
      },
      nyanja: {
        title: 'Thandizo lachangu & kusunga chinsinsi cha ana',
        summary: 'Choyenera kuchita ngati sync yayima kapena mwatumiza chenjezo la nkhanza.',
        steps: [
          'Ngati palibe Network: Pitirizani kugwira ntchito — AURA imasunga pafoni. Network ikabwerera, tsegulani Cloud DB ndipo dinani Retry Sync.',
          'Chithunzi cha Safeguarding Chasowa: Ndi chomwe chiyenera! Chithunzi cha chilonda chimachotsedwa nthawi yomweyo pafoni ya CHW kuteteza mwana.',
          'Screen Yayima: Tsekani mabokosi ndi X kapena bwererani ku Home.',
          'AI Ikuchedwa: Dinani Offline Zambia MoH Rules kuti musachedwetse chithandizo.',
        ],
        tip: 'Osati kusunga zithunzi za ana ovulala mu gallery ya foni yanu.',
        ifStuck: 'Ngati cholakwika chikupitirira pambuyo pa Retry Sync, onetsani uthengawo kwa mkulu wa Kasakula RHC.',
      },
    },
  },
];
