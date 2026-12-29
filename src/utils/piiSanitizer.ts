export interface RedactionContext {
  knownNames?: Array<string | undefined | null>;
  knownVillages?: Array<string | undefined | null>;
}

export interface SanitizedNarrativeResult {
  sanitizedText: string;
  redactedFieldCount: number;
  redactedCategories: string[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips personally identifiable information (PII) from clinical narration text
 * before any optional cloud inference leaves the device or Zambia-resident proxy.
 * Only anonymised clinical symptoms, age descriptors, and durations remain.
 */
export function sanitizeNarrativeForCloud(
  rawText: string,
  context: RedactionContext = {}
): SanitizedNarrativeResult {
  let text = rawText;
  const categories = new Set<string>();
  let count = 0;

  const replaceAndTrack = (pattern: RegExp, replacement: string, category: string) => {
    const next = text.replace(pattern, () => {
      count += 1;
      categories.add(category);
      return replacement;
    });
    text = next;
  };

  // 1. Redact Zambian phone numbers (+260..., 097..., 096..., 095..., 077..., 076...)
  replaceAndTrack(
    /(?:\+?260[\s-]?)?(?:0?[79][567]\d[\s-]?\d{3}[\s-]?\d{3})\b/g,
    '[PHONE]',
    'phone_number'
  );

  // 2. Redact Zambian National Registration Card (NRC) numbers (e.g. 123456/10/1)
  replaceAndTrack(/\b\d{6}\/\d{2}\/\d\b/g, '[NRC_ID]', 'nrc_number');

  // 3. Redact explicit email addresses
  replaceAndTrack(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL]', 'email');

  // 4. Redact locally extracted child, caregiver, or woman names (and individual tokens >= 3 chars)
  const nameTokens = new Set<string>();
  for (const rawName of context.knownNames || []) {
    if (!rawName) continue;
    const trimmed = rawName.trim();
    if (
      !trimmed ||
      /^(unregistered child|unknown child|caregiver|expectant mother|patient)$/i.test(trimmed)
    ) {
      continue;
    }
    nameTokens.add(trimmed);
    for (const part of trimmed.split(/\s+/)) {
      if (part.length >= 3 && !/^(child|baby|mother|mrs|mr|ms|mama|ba)$/i.test(part)) {
        nameTokens.add(part);
      }
    }
  }

  for (const token of Array.from(nameTokens).sort((a, b) => b.length - a.length)) {
    replaceAndTrack(new RegExp(`\\b${escapeRegex(token)}\\b`, 'gi'), '[PATIENT_NAME]', 'person_name');
  }

  // 5. Redact common English / Icibemba / Cinyanja name-introducer clauses
  replaceAndTrack(
    /\b(my name is|child(?:'s| is)? (?:named|called)|patient(?:'s)? name is|mother(?:'s)? name is|caregiver(?:'s)? name is|ishina lyandi(?: ni)?|ishina lya mwana(?: ni)?|dzina lake(?: ndi)?|dzina langa(?: ndi)?)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)/gi,
    '$1 [PATIENT_NAME]',
    'person_name'
  );

  // 6. Redact locally extracted or named Zambian villages / compounds
  const villageTokens = new Set<string>();
  for (const rawVillage of context.knownVillages || []) {
    if (!rawVillage) continue;
    const trimmed = rawVillage.trim();
    if (!trimmed) continue;
    villageTokens.add(trimmed);
    const bare = trimmed.replace(/\s+village$/i, '').trim();
    if (bare.length >= 3) {
      villageTokens.add(bare);
    }
  }

  for (const vToken of Array.from(villageTokens).sort((a, b) => b.length - a.length)) {
    replaceAndTrack(
      new RegExp(`\\b${escapeRegex(vToken)}(?:\\s+village)?\\b`, 'gi'),
      '[VILLAGE]',
      'village_location'
    );
  }

  replaceAndTrack(
    /\b([A-Z][a-z]{2,})\s+village\b/gi,
    '[VILLAGE]',
    'village_location'
  );

  return {
    sanitizedText: text.replace(/\s{2,}/g, ' ').trim(),
    redactedFieldCount: count,
    redactedCategories: Array.from(categories),
  };
}
