import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { sanitizeNarrativeForCloud } from './src/utils/piiSanitizer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatUpstreamError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Raw message is plain text
  }
  return raw || fallback;
}

function isTransientGeminiError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('502') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('etimedout') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed')
  );
}

function sleepWithJitter(baseMs: number): Promise<void> {
  if (baseMs <= 0) return Promise.resolve();
  const jitter = Math.floor(Math.random() * 250);
  return new Promise((resolve) => setTimeout(resolve, baseMs + jitter));
}

type GenerateContentParams = Parameters<GoogleGenAI['models']['generateContent']>[0];

const GEMINI_RETRY_CHAIN: Array<{
  model: string;
  stripThinking: boolean;
  delayBeforeMs: number;
}> = [
  { model: 'gemini-4-hydrogen', stripThinking: false, delayBeforeMs: 0 },
  { model: 'gemini-3.5-flash-lite', stripThinking: true, delayBeforeMs: 400 },
  { model: 'gemini-4-hydrogen', stripThinking: false, delayBeforeMs: 900 },
  { model: 'gemini-3.5-flash-lite', stripThinking: true, delayBeforeMs: 1400 },
];

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParams, 'model'>
) {
  let lastTransientError: unknown = null;

  for (let i = 0; i < GEMINI_RETRY_CHAIN.length; i += 1) {
    const step = GEMINI_RETRY_CHAIN[i];
    if (step.delayBeforeMs > 0) {
      await sleepWithJitter(step.delayBeforeMs);
    }

    const stepConfig = params.config ? { ...params.config } : undefined;
    if (step.stripThinking && stepConfig && 'thinkingConfig' in stepConfig) {
      delete (stepConfig as Record<string, unknown>).thinkingConfig;
    }

    try {
      return await ai.models.generateContent({
        ...params,
        model: step.model,
        config: stepConfig,
      });
    } catch (err: unknown) {
      if (!isTransientGeminiError(err)) {
        throw err;
      }
      lastTransientError = err;
      console.warn(
        `Gemini attempt ${i + 1}/${GEMINI_RETRY_CHAIN.length} (${step.model}) transient error:`,
        formatUpstreamError(err, 'Transient error')
      );
    }
  }

  throw lastTransientError;
}

function isDisallowedInternalHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.local') || host === '::1' || host === '0.0.0.0') {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, aStr, bStr] = ipv4Match;
    const a = Number(aStr);
    const b = Number(bStr);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

const apiRateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;

function checkApiRateLimit(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.path === '/health') return next();
  const forwarded = req.headers['x-forwarded-for'];
  const clientIp = (
    typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : req.socket.remoteAddress || 'unknown'
  ).slice(0, 64);
  const now = Date.now();
  const prev = apiRateBuckets.get(clientIp) || [];
  const recent = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    res.setHeader('Retry-After', '60');
    return res.status(429).json({
      error: 'Too many requests. Please wait a minute and try again.',
      code: 'RATE_LIMITED',
    });
  }
  recent.push(now);
  apiRateBuckets.set(clientIp, recent);
  if (apiRateBuckets.size > 2000) {
    for (const [key, timestamps] of apiRateBuckets.entries()) {
      if (timestamps.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        apiRateBuckets.delete(key);
      }
    }
  }
  return next();
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(self), microphone=(self)');
    next();
  });
  app.use('/api', checkApiRateLimit);
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'aura-clinical-server' });
  });

  app.post('/api/aura/parse-narrative', async (req, res) => {
    if (req.headers['x-aura-dpa-mode'] === 'edge-only') {
      return res.status(403).json({
        error: 'Zambia DPA Edge-Only Mode is active; narrative stays on-device.',
        code: 'EDGE_ONLY_DPA_MODE',
      });
    }
    const { narrativeText, language } = req.body ?? {};
    if (typeof narrativeText !== 'string' || !narrativeText.trim()) {
      return res.status(400).json({ error: 'Narrative text is required.' });
    }
    if (narrativeText.length > 6000) {
      return res.status(400).json({ error: 'Narrative text exceeds maximum allowed length.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets, or switch to offline rule extraction.',
        code: 'MISSING_API_KEY',
      });
    }

    const { sanitizedText } = sanitizeNarrativeForCloud(narrativeText.trim());

    try {
      const response = await generateWithFallback(ai, {
        contents: [
          {
            text: `Extract structured paediatric clinical triage fields from this de-identified Community Health Worker (CHW) field narration in Kasama District, Zambia.
Input language hint: ${language || 'en'} (may contain English, Icibemba, or Cinyanja).
Note: Personal names and villages may already be redacted as [PATIENT_NAME], [VILLAGE], [PHONE], or [NRC_ID]. Never invent personal names.
Narration:
"""
${sanitizedText}
"""

Rules:
- Extract childName ONLY if a real unredacted name appears; if redacted ([PATIENT_NAME]) or omitted, set childName to "Unregistered Child" — never substitute a name from another patient.
- Set caregiver to "Caregiver" if redacted or omitted.
- Set village to "" if redacted ([VILLAGE]) or omitted; otherwise Title Case with "Village".
- Estimate ageMonths accurately (e.g. 2 years = 24, 9 months = 9, 6 weeks = 1, 3 weeks or newborn = 0). Format ageDisplay concisely like "2 yrs (24m)", "9 mos", or "6 wks".
- Set gender to "Male" or "Female" based on pronouns/kinship terms ("son", "boy", "mwamuna" => Male; "daughter", "girl", "wamkazi" => Female).
- Set diarrhoea = true whenever watery stools, loose stools, frequent stools, running/runny stomach or tummy, stooling, liquid stools, diarrhoea/diarrhea, or local Bemba/Nyanja equivalents ("ukupolomya", "alepolomya", "kupolomya", "ukufumya amenshi", "kutsegula m'mimba", "kutsegula mimba", "akutsegula") are described, even if vomiting or fever is also present.
- Set coughOrBreathing = true ONLY when respiratory symptoms or signs are described (cough, fast breathing, difficulty breathing, wheezing, chest indrawing). Do NOT set coughOrBreathing = true for vomiting everything, swollen abdomen, diarrhoea, or fever alone.
- Detect narratedRecentAntimalarial = true if the caregiver/CHW mentions taking Coartem, ACT, DHAp, quinine, artesunate, or malaria medicine at a clinic/pharmacy/home within the past 3 weeks (21 days), and extract the drug name into priorMalariaMedicine if stated (otherwise empty string).
- Be highly sensitive to Zambia MoH iCCM/IMAM/MCDSS danger signs: vomitingEverything, convulsions, fever, headache, coughOrBreathing, diarrhoea, sunkenEyes, swollenFeetOrLegs (oedema), reddishThinHair, swollenAbdomen, oldMansFaceOrMalnutrition, bruiseDetected.`,
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              childName: { type: Type.STRING },
              gender: { type: Type.STRING },
              caregiver: { type: Type.STRING },
              ageMonths: { type: Type.INTEGER },
              ageDisplay: { type: Type.STRING },
              village: { type: Type.STRING },
              englishSummary: { type: Type.STRING },
              clinicalRationale: { type: Type.STRING },
              symptoms: {
                type: Type.OBJECT,
                properties: {
                  vomitingEverything: { type: Type.BOOLEAN },
                  fever: { type: Type.BOOLEAN },
                  headache: { type: Type.BOOLEAN },
                  sunkenEyes: { type: Type.BOOLEAN },
                  diarrhoea: { type: Type.BOOLEAN },
                  coughOrBreathing: { type: Type.BOOLEAN },
                  swollenFeetOrLegs: { type: Type.BOOLEAN },
                  reddishThinHair: { type: Type.BOOLEAN },
                  swollenAbdomen: { type: Type.BOOLEAN },
                  oldMansFaceOrMalnutrition: { type: Type.BOOLEAN },
                  bruiseDetected: { type: Type.BOOLEAN },
                  convulsions: { type: Type.BOOLEAN },
                  narratedRecentAntimalarial: { type: Type.BOOLEAN },
                  priorMalariaMedicine: { type: Type.STRING },
                },
                required: [
                  'vomitingEverything',
                  'fever',
                  'headache',
                  'sunkenEyes',
                  'diarrhoea',
                  'coughOrBreathing',
                  'swollenFeetOrLegs',
                  'reddishThinHair',
                  'swollenAbdomen',
                  'oldMansFaceOrMalnutrition',
                  'bruiseDetected',
                  'convulsions',
                  'narratedRecentAntimalarial',
                ],
              },
            },
            required: [
              'childName',
              'gender',
              'caregiver',
              'ageMonths',
              'ageDisplay',
              'village',
              'englishSummary',
              'clinicalRationale',
              'symptoms',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ data: parsed });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini API error');
      console.error('Gemini parse-narrative error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud AI is temporarily busy; switching automatically to Offline Zambia MoH Rules.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/aura/parse-maternal-narrative', async (req, res) => {
    if (req.headers['x-aura-dpa-mode'] === 'edge-only') {
      return res.status(403).json({
        error: 'Zambia DPA Edge-Only Mode is active; maternal narration stays on-device.',
        code: 'EDGE_ONLY_DPA_MODE',
      });
    }
    const { narrativeText, language, mode } = req.body ?? {};
    if (typeof narrativeText !== 'string' || !narrativeText.trim()) {
      return res.status(400).json({ error: 'Maternal visit narration text is required.' });
    }
    if (narrativeText.length > 6000) {
      return res.status(400).json({ error: 'Maternal narration exceeds maximum allowed length.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets, or use offline extraction.',
        code: 'MISSING_API_KEY',
      });
    }

    const safeMode = mode === 'delivery' || mode === 'visit' ? mode : 'registration';
    const { sanitizedText } = sanitizeNarrativeForCloud(narrativeText.trim());

    try {
      const response = await generateWithFallback(ai, {
        contents: [
          {
            text: `Extract structured Maternal, Newborn & Child Health (MNCH) and Multiple Micronutrient Supplementation (MMS) fields from this de-identified CHW voice/text narration in Kasama District, Zambia.
Form Mode: ${safeMode}
Input language hint: ${language || 'en'} (may contain English, Icibemba, or Cinyanja).
Narration:
"""
${sanitizedText}
"""

Rules:
- Extract womanName ONLY if unredacted, or empty string "" if redacted ([PATIENT_NAME]) or omitted. Never invent names.
- Extract ageYears (integer if mentioned, or 0 if unknown), and village (empty string "" if redacted [VILLAGE] or omitted).
- Extract gestational age if mentioned: gestationalAgeMethod ("lmp" | "edd" | "weeks" | "months" | "unknown" | ""), lmpDate (YYYY-MM-DD or ""), eddDate (YYYY-MM-DD or ""), weeksPregnant (integer 0 if unknown), monthsPregnant (integer 0 if unknown).
- Extract pastAncVisitsCount (integer >= 0) and upcomingAncDate (YYYY-MM-DD or "").
- Extract riskFactorsDetected from exact strings: "Heart condition", "Asthma", "High blood pressure", "Diabetes", "Previous difficulties in childbirth", "Has delivered 4+ children", "Last baby born < 1 year ago", "Prior miscarriage or stillbirth".
- Extract pregnancyDangerSigns ONLY from these exact 11 CHT danger signs: "Vaginal bleeding", "Fits", "Severe abdominal pain", "Severe headache", "Very pale", "Fever", "Reduced or no fetal movements", "Breaking of water", "Getting tired easily", "Swelling of face and hands", "Breathlessness".
- Extract MMS & safe pregnancy practices: takingMmsDaily (boolean), mmsBottlesDispensed (integer), usesLlin (boolean), takingIronFolateDaily (boolean), dewormingReceived (boolean), ttImmunized (boolean), hivTestedLast3Months (boolean).
- Extract outcomeStatus for home visit: "visited" | "miscarriage" | "abortion" | "refused_care" | "migrated_out".
- For delivery mode: extract deliveryWomanCondition ("Alive and well" | "Alive and unwell" | "Deceased" | ""), maternalPostnatalDangerSigns (from "Fever", "Severe headache", "Vaginal bleeding", "Foul smelling vaginal discharge", "Convulsions"), babiesDelivered (int), babiesAlive (int), placeOfDelivery ("Health facility" | "Home" | "Other" | ""), facilityDeliveryType ("Vaginal" | "Cesarean" | ""), babyName, babyGender ("Male" | "Female" | ""), birthWeightKg (number, 0 if unknown), birthLengthCm (number, 0 if unknown), vaccinesReceived ("BCG only" | "Birth Polio only" | "BCG and Birth Polio" | "None" | ""), exclusivelyBreastfeeding (boolean), initiatedWithin1Hour (boolean), newbornDangerSigns (from "Infected umbilical cord", "Convulsions", "Difficulty feeding or drinking", "Vomits everything", "Drowsy or unconscious", "Body stiffness", "Yellow skin color", "Fever", "Blue skin color").
- Write a concise 1-sentence englishSummary.
IMPORTANT: Always populate EVERY applicable field mentioned in the narration (do NOT omit ageYears, village, gestationalAgeMethod, weeksPregnant, takingMmsDaily, mmsBottlesDispensed, usesLlin, dewormingReceived, ttImmunized, hivTestedLast3Months, or delivery fields when mentioned). Use 0 or "" or false when not mentioned.`,
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              womanName: { type: Type.STRING },
              ageYears: { type: Type.INTEGER },
              village: { type: Type.STRING },
              gestationalAgeMethod: { type: Type.STRING },
              lmpDate: { type: Type.STRING },
              eddDate: { type: Type.STRING },
              weeksPregnant: { type: Type.INTEGER },
              monthsPregnant: { type: Type.INTEGER },
              pastAncVisitsCount: { type: Type.INTEGER },
              upcomingAncDate: { type: Type.STRING },
              riskFactorsDetected: { type: Type.ARRAY, items: { type: Type.STRING } },
              pregnancyDangerSigns: { type: Type.ARRAY, items: { type: Type.STRING } },
              takingMmsDaily: { type: Type.BOOLEAN },
              mmsBottlesDispensed: { type: Type.INTEGER },
              usesLlin: { type: Type.BOOLEAN },
              takingIronFolateDaily: { type: Type.BOOLEAN },
              dewormingReceived: { type: Type.BOOLEAN },
              ttImmunized: { type: Type.BOOLEAN },
              hivTestedLast3Months: { type: Type.BOOLEAN },
              outcomeStatus: { type: Type.STRING },
              deliveryWomanCondition: { type: Type.STRING },
              maternalPostnatalDangerSigns: { type: Type.ARRAY, items: { type: Type.STRING } },
              babiesDelivered: { type: Type.INTEGER },
              babiesAlive: { type: Type.INTEGER },
              placeOfDelivery: { type: Type.STRING },
              facilityDeliveryType: { type: Type.STRING },
              babyName: { type: Type.STRING },
              babyGender: { type: Type.STRING },
              birthWeightKg: { type: Type.NUMBER },
              birthLengthCm: { type: Type.NUMBER },
              vaccinesReceived: { type: Type.STRING },
              exclusivelyBreastfeeding: { type: Type.BOOLEAN },
              initiatedWithin1Hour: { type: Type.BOOLEAN },
              newbornDangerSigns: { type: Type.ARRAY, items: { type: Type.STRING } },
              englishSummary: { type: Type.STRING },
            },
            required: [
              'womanName',
              'ageYears',
              'village',
              'gestationalAgeMethod',
              'weeksPregnant',
              'takingMmsDaily',
              'mmsBottlesDispensed',
              'pregnancyDangerSigns',
              'englishSummary',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
      return res.json({
        data: {
          ...parsed,
          mode: safeMode,
          sourceEngine: 'gemini',
        },
      });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini API error');
      console.error('Gemini parse-maternal-narrative error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud AI is temporarily busy; switching automatically to Offline Zambia MoH Rules.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/aura/analyze-media', async (req, res) => {
    if (req.headers['x-aura-dpa-mode'] === 'edge-only') {
      return res.status(403).json({
        error: 'Zambia DPA Edge-Only Mode is active; child photos and videos stay strictly on-device.',
        code: 'EDGE_ONLY_DPA_MODE',
      });
    }
    const { mediaBase64, imageBase64, mimeType, checkType, context } = req.body ?? {};
    if (checkType === 'bruise') {
      return res.status(403).json({
        error: 'Child safeguarding bruise photos are restricted strictly to On-Device Edge AI processing.',
        code: 'EDGE_ONLY_SAFEGUARDING',
      });
    }
    const rawMedia = typeof mediaBase64 === 'string' && mediaBase64.trim()
      ? mediaBase64
      : imageBase64;
    if (typeof rawMedia !== 'string' || !rawMedia.trim()) {
      return res.status(400).json({ error: 'Captured image or video data is required.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
    }

    const cleanBase64 = rawMedia.includes(',') ? rawMedia.split(',')[1] : rawMedia;
    const baseMime =
      typeof mimeType === 'string'
        ? mimeType.split(';')[0].trim().toLowerCase()
        : 'image/jpeg';
    const safeMime =
      baseMime.startsWith('image/') || baseMime.startsWith('video/')
        ? baseMime
        : 'image/jpeg';

    try {
      if (checkType === 'rdt') {
        const response = await generateWithFallback(ai, {
          contents: {
            parts: [
              { inlineData: { mimeType: safeMime, data: cleanBase64 } },
              {
                text: `You are an automated Malaria Rapid Diagnostic Test (mRDT) reader assisting a Community Health Worker (CHW) in Zambia.
The CHW is relying completely on you to read the cassette—do not ask them to guess positive or negative.

Inspect the photo carefully for the cassette window, Control (C) band, and Test (T / Pf / Pan) band(s):
1. "Positive (Pf)": Control (C) line is clearly visible AND at least one Test (T/Pf/Pan) line is visible (even if very faint pink/red). Set faintLineDetected = true if the Test line is faint.
2. "Negative": Control (C) line is clearly visible AND the Test (T) zone is completely clean with no band.
3. "Damaged / Invalid": An RDT cassette IS visible, but the Control (C) line is MISSING/absent, the nitrocellulose strip is smeared, flooded with excess blood/buffer obscuring lines, torn, bent, cracked, or otherwise unreadable/invalid. Explain why in damagedReason.
4. "Unclear Frame": The image does NOT show a Malaria RDT cassette clearly enough to evaluate (e.g. dark/blank screen, desk, person, blurry out-of-focus frame).

Return JSON strictly matching the schema.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                result: { type: Type.STRING },
                controlLineVisible: { type: Type.BOOLEAN },
                testLineVisible: { type: Type.BOOLEAN },
                faintLineDetected: { type: Type.BOOLEAN },
                damagedReason: { type: Type.STRING },
                confidenceNote: { type: Type.STRING },
              },
              required: [
                'result',
                'controlLineVisible',
                'testLineVisible',
                'faintLineDetected',
                'damagedReason',
                'confidenceNote',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        return res.json({ data: parsed });
      }

      if (checkType === 'respiratory') {
        const ageMonths = Number(context?.ageMonths ?? 24);
        const fastCutoff = ageMonths < 2 ? 60 : ageMonths < 12 ? 50 : 40;
        const durationHint = Number(context?.durationSeconds ?? 60);

        const response = await generateWithFallback(ai, {
          contents: {
            parts: [
              { inlineData: { mimeType: safeMime, data: cleanBase64 } },
              {
                text: `You are a paediatric respiratory triage AI assisting a CHW in Zambia (MoH iCCM 2024 §4.1).
Patient age: ${context?.ageDisplay || `${ageMonths} months`} (${ageMonths} months).
Zambia MoH Fast Breathing cutoff for this age: >= ${fastCutoff} breaths/min.
Target recording duration: ~${durationHint} seconds (use actual observed video duration if uploaded clip differs).

Carefully inspect the full video clip of the child's calm bare chest and upper abdomen:
1. Count all visible inhalation/exhalation chest wall or abdominal excursions across the full video duration and compute estimatedBpm (breaths per minute — direct count if 60s, or normalised to 60s if shorter/longer).
2. Set fastBreathingDetected = true if estimatedBpm >= ${fastCutoff}.
3. Check the lower chest wall (subcostal margin) during inspiration across the clip: set chestIndrawingDetected = true ONLY if you visibly observe the lower chest wall pulling INWARD when the child breathes in.
4. If the media does NOT clearly show a child's chest/torso breathing (e.g. static photo, blank/dark room, ceiling, face only, or cannot observe breathing motion), set frameQuality = "Unclear Frame", estimatedBpm = 0, fastBreathingDetected = false, chestIndrawingDetected = false, and explain what is needed in confidenceNote. Otherwise set frameQuality = "Clear".

Return JSON strictly matching the schema.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                estimatedBpm: { type: Type.INTEGER },
                fastBreathingDetected: { type: Type.BOOLEAN },
                chestIndrawingDetected: { type: Type.BOOLEAN },
                frameQuality: { type: Type.STRING },
                confidenceNote: { type: Type.STRING },
              },
              required: [
                'estimatedBpm',
                'fastBreathingDetected',
                'chestIndrawingDetected',
                'frameQuality',
                'confidenceNote',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        return res.json({ data: parsed });
      }

      if (checkType === 'oedema') {
        const response = await generateWithFallback(ai, {
          contents: {
            parts: [
              { inlineData: { mimeType: safeMime, data: cleanBase64 } },
              {
                text: `You are a paediatric malnutrition triage AI assisting a CHW in Zambia (MoH IMAM 2023 §1.4 Bilateral Pitting Oedema Check).
Carefully inspect this video/photo of the dorsum (top) of the child's feet during and after thumb pressure:
1. Look for bilateral foot/ankle puffiness/swelling and a visible persistent thumb-shaped indentation (pit) remaining after thumb release.
2. Set pittingOedemaDetected = true if persistent pitting or unmistakable bilateral pitting oedema indentation is visible; false if skin rebounds normally with no oedema.
3. Set pitReboundObserved = true if a persistent dent/pit remains after pressure release.
4. Classify oedemaGrade as one of:
   - "Absent (0)" (normal feet, no persistent pit)
   - "Mild (+)" (both feet)
   - "Moderate (++)" (both feet plus lower legs/hands)
   - "Severe (+++)" (generalized oedema including feet, legs, arms, face)
   - "Unclear Frame" (if child's feet are not clearly visible in the clip/photo)
5. Provide a concise 1-sentence confidenceNote explaining what was observed.

Return JSON strictly matching the schema.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                pittingOedemaDetected: { type: Type.BOOLEAN },
                oedemaGrade: { type: Type.STRING },
                pitReboundObserved: { type: Type.BOOLEAN },
                confidenceNote: { type: Type.STRING },
              },
              required: [
                'pittingOedemaDetected',
                'oedemaGrade',
                'pitReboundObserved',
                'confidenceNote',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim());
        return res.json({ data: parsed });
      }

      const response = await generateWithFallback(ai, {
        contents: {
          parts: [
            { inlineData: { mimeType: safeMime, data: cleanBase64 } },
            {
              text: `You are assisting a Zambia MoH / MCDSS safeguarding screening check (TEN-4-FACESp).
Context: Child age ${context?.childAge || 'unknown'}, reported body location: ${context?.bruiseLocation || 'unspecified'}.
Inspect this image for visible bruising, discoloration stage, or patterned injury markings. If no bruise is visible in the frame, note that in visualNote.
Return JSON with:
- estimatedAgeStage: one of "Purple-Blue (1–3 days old)", "Green-Brown (4–7 days old)", "Yellow-Orange (7–10 days old)"
- patternedSuspected: boolean
- visualNote: concise 1-sentence observation.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              estimatedAgeStage: { type: Type.STRING },
              patternedSuspected: { type: Type.BOOLEAN },
              visualNote: { type: Type.STRING },
            },
            required: ['estimatedAgeStage', 'patternedSuspected', 'visualNote'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      return res.json({ data: parsed });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini vision error');
      console.error('Gemini analyze-media error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud vision is temporarily busy; please record your manual observation below.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/aura/send-alert-email', async (req, res) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        error: 'Sign in with Google to authorise sending alert emails via Gmail.',
        code: 'GMAIL_AUTH_REQUIRED',
      });
    }

    const accessToken = authHeader.slice('Bearer '.length).trim();
    if (!accessToken) {
      return res.status(401).json({
        error: 'Missing Gmail access token.',
        code: 'GMAIL_AUTH_REQUIRED',
      });
    }

    const { alertType, subject, bodyText, attachments } = req.body ?? {};
    const allowedAlertTypes = new Set([
      'diarrhoea_outbreak',
      'safeguarding_abuse',
      'overdue_referral',
      'weekly_facility_report',
      'monthly_facility_report',
      'maternal_danger_sign',
      'maternal_delivery_alert',
      'tele_consult_sensecheck',
    ]);
    if (typeof alertType !== 'string' || !allowedAlertTypes.has(alertType)) {
      return res.status(400).json({ error: 'Invalid alertType.' });
    }
    if (typeof subject !== 'string' || !subject.trim() || typeof bodyText !== 'string' || !bodyText.trim()) {
      return res.status(400).json({ error: 'Alert email subject and body are required.' });
    }

    const allowedAttachmentMimes = new Set([
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'text/csv',
      'application/json',
    ]);
    const validAttachments: Array<{
      filename: string;
      mimeType: string;
      contentBase64: string;
    }> = [];

    if (Array.isArray(attachments)) {
      if (attachments.length > 3) {
        return res.status(400).json({ error: 'Too many attachments (maximum 3).' });
      }
      for (const att of attachments) {
        if (
          !att ||
          typeof att.filename !== 'string' ||
          typeof att.mimeType !== 'string' ||
          typeof att.contentBase64 !== 'string'
        ) {
          return res.status(400).json({ error: 'Invalid attachment payload.' });
        }
        const safeFilename = att.filename
          .replace(/[^a-zA-Z0-9._-]/g, '_')
          .slice(0, 120);
        const safeMime = att.mimeType.split(';')[0].trim().toLowerCase();
        const cleanBase64 = att.contentBase64.replace(/\s+/g, '');
        if (!safeFilename || !allowedAttachmentMimes.has(safeMime) || !cleanBase64) {
          return res.status(400).json({ error: 'Unsupported or empty attachment.' });
        }
        if (cleanBase64.length > 8_000_000) {
          return res.status(400).json({ error: 'Attachment exceeds 6MB limit.' });
        }
        validAttachments.push({
          filename: safeFilename,
          mimeType: safeMime,
          contentBase64: cleanBase64,
        });
      }
    }

    // Lock recipient on server to prevent arbitrary email relay.
    const lockedRecipient = 'wonganii@wong-zulu.guru';
    // Prevent CRLF header injection.
    const safeSubject = subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 180);
    const safeBody = bodyText.trim().slice(0, 12000);
    // Encode UTF-8 plain text body as RFC-2822 ASCII base64 so non-ASCII punctuation never breaks 7-bit MIME.
    const bodyBase64 = Buffer.from(safeBody, 'utf8')
      .toString('base64')
      .replace(/(.{76})/g, '$1\r\n');

    let mimeLines: string[];
    if (validAttachments.length === 0) {
      mimeLines = [
        `To: ${lockedRecipient}`,
        `Subject: =?UTF-8?B?${Buffer.from(safeSubject, 'utf8').toString('base64')}?=`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        bodyBase64,
      ];
    } else {
      const boundary = `AURA_MIME_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      mimeLines = [
        `To: ${lockedRecipient}`,
        `Subject: =?UTF-8?B?${Buffer.from(safeSubject, 'utf8').toString('base64')}?=`,
        'MIME-Version: 1.0',
        `Content-Type: multipart/mixed; boundary="${boundary}"`,
        '',
        `--${boundary}`,
        'Content-Type: text/plain; charset="UTF-8"',
        'Content-Transfer-Encoding: base64',
        '',
        bodyBase64,
      ];
      for (const att of validAttachments) {
        const wrappedContent = att.contentBase64.replace(/(.{76})/g, '$1\r\n');
        mimeLines.push(
          `--${boundary}`,
          `Content-Type: ${att.mimeType}; name="${att.filename}"`,
          'Content-Transfer-Encoding: base64',
          `Content-Disposition: attachment; filename="${att.filename}"`,
          '',
          wrappedContent
        );
      }
      mimeLines.push(`--${boundary}--`);
    }

    const rawEmail = Buffer.from(mimeLines.join('\r\n'), 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    try {
      const gmailResponse = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw: rawEmail }),
        }
      );

      const gmailPayload = (await gmailResponse.json().catch(() => ({}))) as {
        id?: string;
        error?: { message?: string; status?: string };
      };

      if (!gmailResponse.ok) {
        const errMsg =
          gmailPayload?.error?.message ||
          'Gmail API rejected the send request. Reconnect Google Sign-In and try again.';
        const lowerMsg = errMsg.toLowerCase();
        const isScopeMissing =
          gmailResponse.status === 403 &&
          (lowerMsg.includes('insufficient') || lowerMsg.includes('scope'));
        console.error('Gmail send rejected:', gmailResponse.status, errMsg);
        const safeHttpStatus = gmailResponse.status >= 500 ? 500 : gmailResponse.status;
        return res.status(safeHttpStatus).json({
          error: errMsg,
          code:
            gmailResponse.status === 401
              ? 'GMAIL_AUTH_EXPIRED'
              : isScopeMissing
                ? 'GMAIL_SCOPE_MISSING'
                : 'GMAIL_SEND_FAILED',
        });
      }

      return res.json({
        ok: true,
        messageId: gmailPayload.id,
        recipient: lockedRecipient,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to reach Gmail API.';
      console.error('Gmail send-alert-email error:', message);
      return res.status(500).json({ error: message });
    }
  });

  app.post('/api/aura/nutrition-guide', async (req, res) => {
    const { malnutritionType, ageMonths, ageDisplay, village, zone, seasonLabel, seasonalFoodsHint } =
      req.body ?? {};
    const rawVillage =
      typeof village === 'string' && village.trim()
        ? village
        : typeof zone === 'string' && zone.trim()
          ? zone
          : '';

    if (
      typeof malnutritionType !== 'string' ||
      !malnutritionType.trim() ||
      !rawVillage.trim()
    ) {
      return res.status(400).json({ error: 'Malnutrition type and village are required.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured. Use the Offline Zambia MoH Nutrition Guide below.',
        code: 'MISSING_API_KEY',
      });
    }

    const parsedAgeMonths = Number.isFinite(Number(ageMonths))
      ? Math.max(0, Math.min(216, Number(ageMonths)))
      : 12;
    const safeAgeDisplay =
      typeof ageDisplay === 'string' && ageDisplay.trim()
        ? ageDisplay.trim().slice(0, 40)
        : `${parsedAgeMonths} mos`;
    const safeMalnutrition = malnutritionType.trim().slice(0, 140);
    const safeVillage = rawVillage.trim().slice(0, 80);
    const safeSeason =
      typeof seasonLabel === 'string' && seasonLabel.trim()
        ? seasonLabel.trim().slice(0, 100)
        : 'Current Season in Northern Province, Zambia';
    const safeHint =
      typeof seasonalFoodsHint === 'string' && seasonalFoodsHint.trim()
        ? seasonalFoodsHint.trim().slice(0, 350)
        : 'Local Zambian seasonal grains, greens, legumes, kapenta, and fruits.';

    const extractSafeYoutubeInfo = (
      rawUri: string | undefined
    ): { url: string; videoId: string | null } | null => {
      if (!rawUri) return null;
      try {
        const parsed = new URL(rawUri);
        if (parsed.protocol !== 'https:') return null;
        const host = parsed.hostname.toLowerCase();
        const isYoutubeHost =
          host === 'youtube.com' ||
          host === 'www.youtube.com' ||
          host === 'm.youtube.com' ||
          host === 'youtu.be';
        if (!isYoutubeHost) return null;

        let candidateId: string | null = null;
        if (host === 'youtu.be') {
          candidateId = parsed.pathname.replace(/^\/+/, '').split('/')[0] || null;
        } else if (parsed.pathname === '/watch') {
          candidateId = parsed.searchParams.get('v');
        } else if (parsed.pathname.startsWith('/shorts/')) {
          candidateId = parsed.pathname.split('/')[2] || null;
        } else if (parsed.pathname.startsWith('/embed/')) {
          candidateId = parsed.pathname.split('/')[2] || null;
        }

        const validVideoId =
          candidateId && /^[a-zA-Z0-9_-]{11}$/.test(candidateId) ? candidateId : null;
        const cleanUrl = validVideoId
          ? `https://www.youtube.com/watch?v=${validVideoId}`
          : parsed.toString();

        return { url: cleanUrl, videoId: validVideoId };
      } catch {
        return null;
      }
    };

    try {
      const structuredPromise = generateWithFallback(ai, {
        contents: [
          {
            text: `You are a Zambian Ministry of Health (MoH IMAM / IYCF) paediatric nutrition advisor supporting a Community Health Worker in Kasama District (Northern Province, Zambia).

Patient & Context (De-identified):
- Malnutrition Classification: ${safeMalnutrition}
- Child Age: ${safeAgeDisplay} (${parsedAgeMonths} months)
- Catchment Geography: Kasama District, Northern Province, Zambia
- Current Season: ${safeSeason}
- Seasonal Local Staples Context: ${safeHint}

Provide practical, culturally authentic food and recipe recommendations for the CHW to share with the caregiver:
1. If child is < 6 months old: Emphasize EXCLUSIVE BREASTFEEDING only for the infant (no porridge/water/solids) and recommend nutrient-dense seasonal Zambian meals for the breastfeeding mother + urgent Kasakula RHC referral.
2. If child is >= 6 months old: Recommend 4–5 locally available, affordable foods in Kasama during this exact season (include local Bemba names such as amale, mbalala, ntwilo, kapenta, bondwe, chibwabwa, kalembula, katapa, cilemba, fyumbu, yembe) and 2 step-by-step age-appropriate caregiver recipes with exact texture/consistency guidance (pureed/smooth for 6–8m, mashed/finely chopped for 9–11m, enriched family food for 12–23m, regular enriched meals for 24m+).
3. Include a clear clinical safetyNote (e.g., SAM requires urgent Kasakula RHC OTP referral for RUTF/F-75 medical care alongside household food counselling; MAM requires 14-day MUAC follow-up).`,
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              safetyNote: { type: Type.STRING },
              localFoods: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    localName: { type: Type.STRING },
                    nutrients: { type: Type.STRING },
                    availabilityNote: { type: Type.STRING },
                  },
                  required: ['name', 'localName', 'nutrients', 'availabilityNote'],
                },
              },
              recipes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    prepTime: { type: Type.STRING },
                    ageAdaptation: { type: Type.STRING },
                    ingredients: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    steps: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'prepTime', 'ageAdaptation', 'ingredients', 'steps'],
                },
              },
            },
            required: ['safetyNote', 'localFoods', 'recipes'],
          },
        },
      });

      const searchQueryHint =
        parsedAgeMonths < 6
          ? 'Global Health Media breastfeeding positioning attachment'
          : 'malnutrition porridge fortification child feeding complementary';

      const searchYoutubeVideos = async (
        query: string
      ): Promise<
        Array<{
          title: string;
          url: string;
          videoId: string | null;
          channelOrSource: string;
        }>
      > => {
        try {
          const ytResponse = await fetch(
            `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
            {
              headers: {
                'User-Agent': 'Mozilla/5.0',
                'Accept-Language': 'en-US,en;q=0.9',
              },
              signal: AbortSignal.timeout(5000),
            }
          );
          if (!ytResponse.ok) return [];
          const html = await ytResponse.text();
          const results: Array<{
            title: string;
            url: string;
            videoId: string | null;
            channelOrSource: string;
          }> = [];
          const seenIds = new Set<string>();
          const regex =
            /"videoRenderer":\{"videoId":"([a-zA-Z0-9_-]{11})".*?"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)+)"/g;

          for (const match of html.matchAll(regex)) {
            const videoId = match[1];
            if (!videoId || seenIds.has(videoId)) continue;
            seenIds.add(videoId);

            let cleanTitle = match[2] || 'Child Nutrition Caregiver Video Guide';
            try {
              cleanTitle = JSON.parse(`"${cleanTitle}"`) as string;
            } catch {
              // Keep raw captured title if JSON unescape fails
            }

            const safeYt = extractSafeYoutubeInfo(
              `https://www.youtube.com/watch?v=${videoId}`
            );
            if (!safeYt) continue;

            results.push({
              title: cleanTitle.trim(),
              url: safeYt.url,
              videoId: safeYt.videoId,
              channelOrSource: 'YouTube Video (Playable)',
            });

            if (results.length >= 3) break;
          }
          return results;
        } catch {
          return [];
        }
      };

      const [structuredResp, youtubeVideos] = await Promise.all([
        structuredPromise,
        searchYoutubeVideos(searchQueryHint),
      ]);

      const structured = JSON.parse((structuredResp.text ?? '{}').trim()) as {
        safetyNote?: string;
        localFoods?: unknown[];
        recipes?: unknown[];
      };

      return res.json({
        data: {
          malnutritionType: safeMalnutrition,
          seasonLabel: safeSeason,
          village: safeVillage,
          ageDisplay: safeAgeDisplay,
          safetyNote: structured.safetyNote || '',
          localFoods: Array.isArray(structured.localFoods) ? structured.localFoods : [],
          recipes: Array.isArray(structured.recipes) ? structured.recipes : [],
          youtubeVideos,
          sourceEngine: 'gemini',
        },
      });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini nutrition service error');
      console.error('Gemini nutrition-guide error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud nutrition guide is temporarily busy; loading Offline Zambia MoH Guide.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  // mWater Water-Points Geo-Integration Framework
  app.get('/api/mwater/water-points', async (_req, res) => {
    const mWaterUrl = process.env.MWATER_API_URL?.trim();
    const mWaterToken = process.env.MWATER_API_TOKEN?.trim();

    if (!mWaterUrl) {
      return res.json({
        ok: true,
        configured: false,
        source: 'catchment-framework-ready',
        syncedAt: new Date().toISOString(),
        message:
          'mWater API credentials (MWATER_API_URL / MWATER_API_TOKEN) are not configured yet. Using Kasakula RHC catchment geo-coordinates framework.',
        waterPoints: [],
      });
    }

    try {
      const parsedUrl = new URL(mWaterUrl);
      if (parsedUrl.protocol !== 'https:' || isDisallowedInternalHost(parsedUrl.hostname)) {
        return res.status(400).json({ error: 'MWATER_API_URL must be a public HTTPS endpoint.' });
      }
      const upstreamResp = await fetch(parsedUrl.toString(), {
        headers: {
          Accept: 'application/json',
          ...(mWaterToken ? { Authorization: `Bearer ${mWaterToken}` } : {}),
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!upstreamResp.ok) {
        return res.status(502).json({
          error: `mWater endpoint returned HTTP ${upstreamResp.status}.`,
        });
      }
      const rawJson = (await upstreamResp.json()) as unknown;
      const rawList: Array<Record<string, unknown>> = Array.isArray(rawJson)
        ? (rawJson as Array<Record<string, unknown>>)
        : Array.isArray((rawJson as { features?: unknown[] })?.features)
          ? ((rawJson as { features: Array<Record<string, unknown>> }).features)
          : Array.isArray((rawJson as { waterPoints?: unknown[] })?.waterPoints)
            ? ((rawJson as { waterPoints: Array<Record<string, unknown>> }).waterPoints)
            : [];

      const normalized = rawList
        .map((item, idx) => {
          const props = (item.properties as Record<string, unknown> | undefined) || item;
          const geom = item.geometry as { coordinates?: [number, number] } | undefined;
          const shape = props.shape as { coordinates?: [number, number] } | undefined;
          const coords = geom?.coordinates || shape?.coordinates;
          const lat = Number(props.lat ?? props.latitude ?? coords?.[1]);
          const lng = Number(props.lng ?? props.longitude ?? coords?.[0]);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

          const rawStatus = String(props.status || props.condition || 'Functional').toLowerCase();
          const status = rawStatus.includes('contam')
            ? 'Contaminated'
            : rawStatus.includes('damag') || rawStatus.includes('broken')
              ? 'Damaged'
              : rawStatus.includes('disus') || rawStatus.includes('dry') || rawStatus.includes('abandon')
                ? 'Disused'
                : 'Functional';

          return {
            id: String(props.id || props._id || `MW-${idx + 1}`),
            mWaterId: String(props.code || props.mWaterId || props._id || `mW-${idx + 1}`),
            name: String(props.name || `mWater Point #${idx + 1}`),
            sourceType: 'Borehole (India Mark II)',
            lat,
            lng,
            status,
            nearestVillage: String(props.village || props.nearestVillage || 'Kasakula Catchment'),
            sharedByPosts: Array.isArray(props.sharedByPosts)
              ? (props.sharedByPosts as string[])
              : ['Kasakula RHC Catchment'],
            lastInspected: String(props.lastInspected || new Date().toISOString().slice(0, 10)),
            ecoliRisk:
              status === 'Contaminated'
                ? 'High (Contaminated)'
                : status === 'Functional'
                  ? 'Low / Safe'
                  : 'Dry / Non-Flowing',
            notes: String(props.notes || 'Synced via mWater API.'),
            sourceSystem: 'mwater-api',
          };
        })
        .filter(Boolean);

      return res.json({
        ok: true,
        configured: true,
        source: 'mwater-live',
        syncedAt: new Date().toISOString(),
        waterPoints: normalized,
      });
    } catch (error: unknown) {
      return res.status(502).json({
        error: formatUpstreamError(error, 'Unable to reach configured mWater API endpoint.'),
      });
    }
  });

  // Clinical Verification of Written CHW Follow-Up Orders
  app.post('/api/aura/validate-followup', async (req, res) => {
    const {
      followUpText,
      treatmentText,
      classification,
      conditions,
      dangerSigns,
      childAge,
    } = req.body ?? {};

    if (typeof followUpText !== 'string' || !followUpText.trim()) {
      return res.status(400).json({ error: 'Follow-up order text is required for validation.' });
    }
    if (followUpText.length > 2000) {
      return res.status(400).json({ error: 'Follow-up order text exceeds 2,000 characters.' });
    }
    if (typeof treatmentText === 'string' && treatmentText.length > 1500) {
      return res.status(400).json({ error: 'Treatment notes exceed 1,500 characters.' });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured.',
        code: 'MISSING_API_KEY',
      });
    }

    try {
      const response = await generateWithFallback(ai, {
        contents: [
          {
            text: `You are a senior Zambia Ministry of Health iCCM clinical supervisor reviewing a written CHW home-visit follow-up order entered by Kasakula Rural Health Centre staff.

Patient Context:
- Age: ${childAge || 'Under 5'}
- Detected Conditions: ${Array.isArray(conditions) && conditions.length > 0 ? conditions.join(', ') : 'None specified'}
- Primary Classification: ${classification || 'Not specified'}
- Danger Signs: ${Array.isArray(dangerSigns) && dangerSigns.length > 0 ? dangerSigns.join(', ') : 'None recorded'}
- RHC Treatment Entered: ${treatmentText || 'Not specified'}

Written CHW Follow-Up Order to Check:
"""
${followUpText.trim()}
"""

Evaluate TWO criteria strictly:
1. isAppropriate (boolean): Does this follow-up order clinically match the patient's detected condition(s) and classification?
   - Flag as FALSE if the instruction targets the wrong illness or misses the primary condition (for example: writing "check breathing" when the diagnosis is Severe Malaria with no Pneumonia; writing "give ORS" for Malaria with no diarrhoea; or writing "give antimalarial" when the diagnosis is Pneumonia/Diarrhoea only).
2. isClearForChw (boolean): Is this written in simple, plain, jargon-free English that a rural Community Health Worker can easily understand and execute at a home visit?
   - Flag as FALSE if it uses complex medical jargon (e.g. "auscultate", "SpO2", "titrate", "IV", "GCS", "electrolytes"), hospital-only procedures, or is too vague/short (e.g. 2-3 words without timing or clear action).

Return JSON strictly matching the schema:
- isAppropriate: boolean
- isClearForChw: boolean
- severity: "ok" only when BOTH isAppropriate and isClearForChw are true; otherwise "warning"
- flagReason: clear 1-2 sentence explanation addressed directly to the facility clinician if flagged, or empty string if ok
- suggestedRewrite: 2-3 short, plain-English, CHW-friendly follow-up lines separated by "\\n" tailored specifically to this child's diagnosis.`,
          },
        ],
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isAppropriate: { type: Type.BOOLEAN },
              isClearForChw: { type: Type.BOOLEAN },
              severity: { type: Type.STRING },
              flagReason: { type: Type.STRING },
              suggestedRewrite: { type: Type.STRING },
            },
            required: [
              'isAppropriate',
              'isClearForChw',
              'severity',
              'flagReason',
              'suggestedRewrite',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        isAppropriate?: boolean;
        isClearForChw?: boolean;
        severity?: string;
        flagReason?: string;
        suggestedRewrite?: string;
      };

      const isAppropriate = Boolean(parsed.isAppropriate);
      const isClearForChw = Boolean(parsed.isClearForChw);
      return res.json({
        data: {
          isAppropriate,
          isClearForChw,
          severity: isAppropriate && isClearForChw ? 'ok' : 'warning',
          flagReason: (parsed.flagReason || '').trim(),
          suggestedRewrite: (parsed.suggestedRewrite || '').trim(),
          sourceEngine: 'gemini',
        },
      });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini API error');
      console.error('Gemini validate-followup error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud clinical validation busy; falling back to local Zambia MoH validation.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  // MoH DHIS2 Monthly Submission Framework
  app.post('/api/dhis2/submit', async (req, res) => {
    const payload = req.body as {
      dataSet?: string;
      period?: string;
      orgUnit?: string;
      dataValues?: Array<{ dataElement: string; value: number }>;
    };
    if (
      !payload ||
      typeof payload.period !== 'string' ||
      !/^\d{4}(?:0[1-9]|1[0-2])$/.test(payload.period) ||
      !Array.isArray(payload.dataValues) ||
      payload.dataValues.length > 500
    ) {
      return res.status(400).json({ error: 'Valid DHIS2 dataValueSet payload is required.' });
    }

    const dhis2Base = process.env.DHIS2_BASE_URL?.trim();
    const dhis2Token = process.env.DHIS2_API_TOKEN?.trim();

    if (!dhis2Base || !dhis2Token) {
      return res.json({
        ok: true,
        configured: false,
        status: 'awaiting_moh_approval',
        message:
          'DHIS2 payload validated and staged. Direct transmission awaits Ministry of Health DHIS2 API credentials (DHIS2_BASE_URL & DHIS2_API_TOKEN); use the verified tabular printout for interim DHIS2 entry by the 4th of the month.',
        period: payload.period,
        orgUnit: payload.orgUnit,
        indicatorsStaged: payload.dataValues.length,
      });
    }

    try {
      const targetUrl = new URL('/api/dataValueSets', dhis2Base);
      if (targetUrl.protocol !== 'https:' || isDisallowedInternalHost(targetUrl.hostname)) {
        return res.status(400).json({ error: 'DHIS2_BASE_URL must be a public HTTPS endpoint.' });
      }
      const dhis2Resp = await fetch(targetUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `ApiToken ${dhis2Token}`,
        },
        body: JSON.stringify({
          dataSet: payload.dataSet,
          period: payload.period,
          orgUnit: process.env.DHIS2_ORG_UNIT_UID?.trim() || payload.orgUnit,
          dataValues: payload.dataValues.map((dv) => ({
            dataElement: dv.dataElement,
            value: dv.value,
          })),
        }),
        signal: AbortSignal.timeout(10000),
      });

      const dhis2Result = await dhis2Resp.json().catch(() => ({}));
      if (!dhis2Resp.ok) {
        return res.status(dhis2Resp.status).json({
          error: `DHIS2 server rejected submission (HTTP ${dhis2Resp.status}).`,
          details: dhis2Result,
        });
      }

      return res.json({
        ok: true,
        configured: true,
        status: 'submitted_to_dhis2',
        message: 'Verified monthly data transmitted to MoH DHIS2 successfully.',
        details: dhis2Result,
      });
    } catch (error: unknown) {
      return res.status(502).json({
        error: formatUpstreamError(error, 'Unable to reach MoH DHIS2 endpoint.'),
      });
    }
  });

  // CHW Paper Register Page-by-Page Vision OCR & Monthly Tally Reconciliation
  app.post('/api/aura/scan-register', async (req, res) => {
    if (req.headers['x-aura-dpa-mode'] === 'edge-only') {
      return res.status(403).json({
        error: 'Zambia DPA Edge-Only Mode is active; register photos stay on-device.',
        code: 'EDGE_ONLY_DPA_MODE',
      });
    }
    const { pages, registerType, monthKey } = req.body ?? {};
    if (!Array.isArray(pages) || pages.length === 0 || pages.length > 10) {
      return res.status(400).json({
        error: 'Provide between 1 and 10 register page photos to scan.',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(500).json({
        error: 'Gemini API key is not configured in Settings > Secrets.',
        code: 'MISSING_API_KEY',
      });
    }

    const safeRegisterType =
      registerType === 'Active Register' ? 'Active Register' : 'Passive Register';
    const safeMonthKey =
      typeof monthKey === 'string' && /^\d{4}-\d{2}$/.test(monthKey.trim())
        ? monthKey.trim()
        : new Date().toISOString().slice(0, 7);

    const safeRegInt = (v: unknown): number => {
      const n = Math.floor(Number(v));
      return Number.isFinite(n) && n >= 0 ? Math.min(10000, n) : 0;
    };

    const normalizeDisease = (raw: Record<string, unknown> | undefined) => ({
      testsTotal: safeRegInt(raw?.testsTotal),
      testsU5: safeRegInt(raw?.testsU5),
      positivesTotal: safeRegInt(raw?.positivesTotal),
      positivesU5: safeRegInt(raw?.positivesU5),
      treatmentsTotal: safeRegInt(raw?.treatmentsTotal),
      treatmentsU5: safeRegInt(raw?.treatmentsU5),
      referralsTotal: safeRegInt(raw?.referralsTotal),
      travelledCases: safeRegInt(raw?.travelledCases),
    });

    const normalizeTotals = (raw: Record<string, unknown> | undefined) => ({
      malaria: normalizeDisease(raw?.malaria as Record<string, unknown> | undefined),
      ari: normalizeDisease(raw?.ari as Record<string, unknown> | undefined),
      diarrhoea: normalizeDisease(raw?.diarrhoea as Record<string, unknown> | undefined),
      malnutrition: normalizeDisease(raw?.malnutrition as Record<string, unknown> | undefined),
    });

    const CANONICAL_STOCK: Array<{ sku: string; name: string; unit: string }> = [
      { sku: 'RDT', name: 'Malaria RDT', unit: 'tests' },
      { sku: 'ACT_1x6', name: 'Coartem (6s)', unit: 'packs' },
      { sku: 'ACT_1x12', name: 'Coartem (12s)', unit: 'packs' },
      { sku: 'ACT_1x18', name: 'Coartem (18s)', unit: 'packs' },
      { sku: 'ACT_1x24', name: 'Coartem (24s)', unit: 'packs' },
      { sku: 'RAS_100', name: 'Rectal Artesunate 100mg', unit: 'supp' },
      { sku: 'AMOX_250', name: 'Amoxicillin DT 250mg', unit: 'tabs' },
      { sku: 'ORS_ZINC', name: 'ORS + Zinc Co-Pack', unit: 'kits' },
      { sku: 'MMS_UNIMMAP', name: 'UNIMMAP MMS (180-tab bottle)', unit: 'bottles' },
    ];

    const DISEASE_LABELS: Array<{
      key: 'malaria' | 'ari' | 'diarrhoea' | 'malnutrition';
      label: 'Malaria' | 'ARI / Respiratory' | 'Diarrhoea' | 'Malnutrition';
    }> = [
      { key: 'malaria', label: 'Malaria' },
      { key: 'ari', label: 'ARI / Respiratory' },
      { key: 'diarrhoea', label: 'Diarrhoea' },
      { key: 'malnutrition', label: 'Malnutrition' },
    ];

    const METRIC_LABELS: Array<{
      key:
        | 'testsTotal'
        | 'testsU5'
        | 'positivesTotal'
        | 'positivesU5'
        | 'treatmentsTotal'
        | 'treatmentsU5'
        | 'referralsTotal'
        | 'travelledCases';
      label: string;
    }> = [
      { key: 'testsTotal', label: 'Total Tests / Screened' },
      { key: 'testsU5', label: 'Under-5 Tests / Screened' },
      { key: 'positivesTotal', label: 'Total Positives / Diagnosed' },
      { key: 'positivesU5', label: 'Under-5 Positives / Diagnosed' },
      { key: 'treatmentsTotal', label: 'Total Treatments Given' },
      { key: 'treatmentsU5', label: 'Under-5 Treatments Given' },
      { key: 'referralsTotal', label: 'Referrals to Health Facility' },
      { key: 'travelledCases', label: 'Travelled Cases' },
    ];

    const diseaseCountSchema = {
      type: Type.OBJECT,
      properties: {
        testsTotal: { type: Type.INTEGER },
        testsU5: { type: Type.INTEGER },
        positivesTotal: { type: Type.INTEGER },
        positivesU5: { type: Type.INTEGER },
        treatmentsTotal: { type: Type.INTEGER },
        treatmentsU5: { type: Type.INTEGER },
        referralsTotal: { type: Type.INTEGER },
        travelledCases: { type: Type.INTEGER },
      },
      required: [
        'testsTotal',
        'testsU5',
        'positivesTotal',
        'positivesU5',
        'treatmentsTotal',
        'treatmentsU5',
        'referralsTotal',
        'travelledCases',
      ],
    };

    const totalsBlockSchema = {
      type: Type.OBJECT,
      properties: {
        malaria: diseaseCountSchema,
        ari: diseaseCountSchema,
        diarrhoea: diseaseCountSchema,
        malnutrition: diseaseCountSchema,
      },
      required: ['malaria', 'ari', 'diarrhoea', 'malnutrition'],
    };

    try {
      const pageResults: Array<{
        pageNumber: number;
        rowsCounted: number;
        pageQuality: 'Clear' | 'Unclear Frame';
        confidenceNote: string;
        auraTotals: ReturnType<typeof normalizeTotals>;
        chwWrittenTotals: ReturnType<typeof normalizeTotals>;
        stockBalances: Array<{ sku: string; closingBalance: number }>;
      }> = [];

      const scanSinglePage = async (rawPage: unknown, idx: number) => {
        const pageObj = (rawPage && typeof rawPage === 'object' ? rawPage : {}) as {
          imageBase64?: string;
          mimeType?: string;
          pageNumber?: number;
        };
        const rawImage = typeof pageObj.imageBase64 === 'string' ? pageObj.imageBase64 : '';
        if (!rawImage.trim()) {
          throw new Error(`Page ${idx + 1} image data is empty.`);
        }
        const cleanBase64 = rawImage.includes(',') ? rawImage.split(',')[1] : rawImage;
        const baseMime =
          typeof pageObj.mimeType === 'string'
            ? pageObj.mimeType.split(';')[0].trim().toLowerCase()
            : 'image/jpeg';
        const safeMime = baseMime.startsWith('image/') ? baseMime : 'image/jpeg';
        const pageNumber = safeRegInt(pageObj.pageNumber) || idx + 1;

        const response = await generateWithFallback(ai, {
          contents: {
            parts: [
              { inlineData: { mimeType: safeMime, data: cleanBase64 } },
              {
                text: `You are an automated Zambia Ministry of Health CHW Paper Register Reader & Reconciliation Auditor.
Register Type: ${safeRegisterType}
Reporting Month: ${safeMonthKey}
Page Number: ${pageNumber}

Carefully inspect this photograph of a CHW paper register page:
1. INDEPENDENTLY COUNT EVERY INDIVIDUAL PATIENT ROW (do NOT copy the bottom summary box into auraTotals!):
   Split counts across the 4 IMCI disease areas:
   - malaria (mRDT tests, Pf positives, ACT treatments, severe malaria referrals, travelled cases)
   - ari (cough/fast-breathing assessments, pneumonia/chest-indrawing positives, Amoxicillin treatments, referrals, travelled cases)
   - diarrhoea (diarrhoea assessments, diarrhoea/dehydration cases, ORS+Zinc treatments, referrals, travelled cases)
   - malnutrition (MUAC/oedema screenings, SAM/MAM positives, nutrition/RUTF treatments, referrals, travelled cases)
   For EACH disease area, count:
   - testsTotal & testsU5 (patient age < 5 years / < 60 months)
   - positivesTotal & positivesU5
   - treatmentsTotal & treatmentsU5
   - referralsTotal
   - travelledCases
2. READ THE CHW'S HANDWRITTEN BOTTOM-OF-PAGE TOTALS into chwWrittenTotals:
   - Read the exact digits written by the CHW in the bottom summary/totals table without altering or "correcting" any arithmetic mistake they made.
   - If this page has NO bottom-of-page totals box (e.g. an intermediate page), set all chwWrittenTotals fields to 0.
3. READ ANY CLOSING STOCK BALANCES written on the page using these exact SKUs:
   RDT, ACT_1x6, ACT_1x12, ACT_1x18, ACT_1x24, RAS_100, AMOX_250, ORS_ZINC, MMS_UNIMMAP.
4. PRIVACY RULE: NEVER extract, transcribe, or return any patient names, caregiver names, phone numbers, or NRC IDs.
5. If the photo does not clearly show a paper register page or is too blurry/dark to read rows, set pageQuality = "Unclear Frame" and explain what is needed in confidenceNote. Otherwise set pageQuality = "Clear".

Return JSON strictly matching the schema.`,
              },
            ],
          },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                rowsCounted: { type: Type.INTEGER },
                pageQuality: { type: Type.STRING },
                confidenceNote: { type: Type.STRING },
                auraTotals: totalsBlockSchema,
                chwWrittenTotals: totalsBlockSchema,
                stockBalances: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      sku: { type: Type.STRING },
                      closingBalance: { type: Type.INTEGER },
                    },
                    required: ['sku', 'closingBalance'],
                  },
                },
              },
              required: [
                'rowsCounted',
                'pageQuality',
                'confidenceNote',
                'auraTotals',
                'chwWrittenTotals',
                'stockBalances',
              ],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
        const rawStock = Array.isArray(parsed.stockBalances)
          ? (parsed.stockBalances as Array<{ sku?: string; closingBalance?: number }>)
          : [];

        return {
          pageNumber,
          rowsCounted: safeRegInt(parsed.rowsCounted),
          pageQuality:
            parsed.pageQuality === 'Unclear Frame'
              ? ('Unclear Frame' as const)
              : ('Clear' as const),
          confidenceNote:
            typeof parsed.confidenceNote === 'string' && parsed.confidenceNote.trim()
              ? parsed.confidenceNote.trim().slice(0, 300)
              : 'Register page parsed.',
          auraTotals: normalizeTotals(parsed.auraTotals as Record<string, unknown> | undefined),
          chwWrittenTotals: normalizeTotals(
            parsed.chwWrittenTotals as Record<string, unknown> | undefined
          ),
          stockBalances: rawStock
            .filter((s) => s && typeof s.sku === 'string')
            .map((s) => ({
              sku: String(s.sku).trim().toUpperCase(),
              closingBalance: safeRegInt(s.closingBalance),
            })),
        };
      };

      // Process up to 3 pages concurrently
      for (let i = 0; i < pages.length; i += 3) {
        const batch = pages.slice(i, i + 3);
        const batchResults = await Promise.all(
          batch.map((p, offset) => scanSinglePage(p, i + offset))
        );
        pageResults.push(...batchResults);
      }

      const combinedAura = normalizeTotals(undefined);
      const combinedWritten = normalizeTotals(undefined);
      const mergedStockMap = new Map<string, number>();
      let totalRowsCounted = 0;

      for (const pr of pageResults) {
        totalRowsCounted += pr.rowsCounted;
        for (const area of DISEASE_LABELS) {
          for (const metric of METRIC_LABELS) {
            combinedAura[area.key][metric.key] += pr.auraTotals[area.key][metric.key];
            combinedWritten[area.key][metric.key] += pr.chwWrittenTotals[area.key][metric.key];
          }
        }
        for (const s of pr.stockBalances) {
          if (!mergedStockMap.has(s.sku) || s.closingBalance > 0) {
            mergedStockMap.set(s.sku, s.closingBalance);
          }
        }
      }

      const stockBalances = CANONICAL_STOCK.map((c) => ({
        sku: c.sku,
        name: c.name,
        unit: c.unit,
        closingBalance: mergedStockMap.get(c.sku.toUpperCase()) ?? 0,
      }));

      const discrepancies: Array<{
        diseaseArea: 'Malaria' | 'ARI / Respiratory' | 'Diarrhoea' | 'Malnutrition';
        metricKey: string;
        metricLabel: string;
        auraCount: number;
        chwWrittenCount: number;
        difference: number;
      }> = [];

      for (const area of DISEASE_LABELS) {
        for (const metric of METRIC_LABELS) {
          const a = combinedAura[area.key][metric.key];
          const w = combinedWritten[area.key][metric.key];
          if (a !== w) {
            discrepancies.push({
              diseaseArea: area.label,
              metricKey: metric.key,
              metricLabel: metric.label,
              auraCount: a,
              chwWrittenCount: w,
              difference: a - w,
            });
          }
        }
      }

      return res.json({
        data: {
          registerType: safeRegisterType,
          monthKey: safeMonthKey,
          pages: pageResults,
          rowsCounted: totalRowsCounted,
          auraTotals: combinedAura,
          chwWrittenTotals: combinedWritten,
          stockBalances,
          discrepancies,
          tallyStatus: discrepancies.length === 0 ? 'Tallied' : 'Discrepancy Flagged',
        },
      });
    } catch (error: unknown) {
      const message = formatUpstreamError(error, 'Upstream Gemini register scan error');
      console.error('Gemini scan-register error:', message);
      if (isTransientGeminiError(error)) {
        return res.status(503).json({
          error: 'Cloud register reader is temporarily busy; use manual tally entry below or retry.',
          code: 'AI_BUSY_OFFLINE_FALLBACK',
          retryable: true,
        });
      }
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      plugins: [
        {
          name: 'aura-disable-hmr-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (
              id.includes('/@vite/client') ||
              id.includes('/vite/dist/client/client.mjs')
            ) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middleware mode */'
                )
                .replace(
                  'else throw new SendBeforeConnectError("send was called before connect");',
                  'else return;'
                )
                .replace(
                  'else throw new SendBeforeConnectError("invoke was called before connect");',
                  'else return undefined;'
                );
            }
            return null;
          },
        },
      ],
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
