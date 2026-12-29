import {
  OrgUnitImportPreview,
  OrgUnitLevel,
  OrgUnitNode,
  OrgUnitValidationIssue,
  ORG_UNIT_LEVEL_META,
} from '../types/orgUnit';
import { CHW_ACCOUNTS, KASAKULA_RHC_COORDS, VILLAGE_COORDS } from '../data/kasamaData';

export const DEFAULT_WORKSPACE_ID = 'kasakula-rhc';
const UID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Generate a clean DHIS2-compatible 11-char UID (starts with letter). */
export function generateDhis2Uid(): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const chars = `${letters}0123456789`;
  const bytes = new Uint8Array(11);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let uid = letters[bytes[0] % letters.length];
  for (let i = 1; i < 11; i += 1) {
    uid += chars[bytes[i] % chars.length];
  }
  return uid;
}

export function sanitizeUid(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || generateDhis2Uid();
}

export function buildSeedOrgUnits(workspaceId = DEFAULT_WORKSPACE_ID): OrgUnitNode[] {
  const now = new Date().toISOString();
  const base: OrgUnitNode[] = [
    {
      id: 'ZM_NAT_001',
      workspaceId,
      name: 'Zambia (Ministry of Health / HMIS)',
      shortName: 'Zambia MoH',
      code: 'ZM',
      level: 1,
      parentId: '',
      openingDate: '2010-01-01',
      unitType: 'National',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ZM_PRV_NORTHERN',
      workspaceId,
      name: 'Northern Province Health Office',
      shortName: 'Northern PHO',
      code: 'ZM-NP',
      level: 2,
      parentId: 'ZM_NAT_001',
      openingDate: '2010-01-01',
      lat: -10.2129,
      lng: 31.1808,
      unitType: 'Province',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ZM_DST_KASAMA',
      workspaceId,
      name: 'Kasama District Health Office',
      shortName: 'Kasama DHO',
      code: 'ZM-NP-KAS',
      level: 3,
      parentId: 'ZM_PRV_NORTHERN',
      openingDate: '2012-01-01',
      lat: -10.2129,
      lng: 31.1808,
      unitType: 'District',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'ZM_FAC_KASAKULA',
      workspaceId,
      name: KASAKULA_RHC_COORDS.name,
      shortName: 'Kasakula RHC',
      code: 'KAS-RHC',
      level: 4,
      parentId: 'ZM_DST_KASAMA',
      openingDate: '2015-01-01',
      lat: KASAKULA_RHC_COORDS.lat,
      lng: KASAKULA_RHC_COORDS.lng,
      population: CHW_ACCOUNTS.reduce((sum, chw) => sum + chw.catchmentPop, 0),
      unitType: 'Health Facility',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    },
  ];

  // Add Outreach Posts from existing CHW accounts
  const seenPosts = new Set<string>();
  for (const chw of CHW_ACCOUNTS) {
    if (seenPosts.has(chw.outreachPost)) continue;
    seenPosts.add(chw.outreachPost);
    const [latStr, lngStr] = chw.latLong.split(',').map((s) => s.trim());
    const lat = Number(latStr);
    const lng = Number(lngStr);
    const codeSuffix = chw.outreachPost
      .replace(/Outreach Post/i, '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 4);
    base.push({
      id: `ZM_OP_${codeSuffix || 'POST'}`,
      workspaceId,
      name: chw.outreachPost,
      shortName: chw.outreachPost.replace(/Outreach Post/i, 'OP').trim(),
      code: `OP-${codeSuffix}`,
      level: 5,
      parentId: 'ZM_FAC_KASAKULA',
      openingDate: '2020-01-01',
      lat: Number.isFinite(lat) ? lat : undefined,
      lng: Number.isFinite(lng) ? lng : undefined,
      population: chw.catchmentPop,
      unitType: 'Outreach Post',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    });
  }

  // Add Villages as Level 5 entries linked to the Health Facility
  for (const v of VILLAGE_COORDS) {
    const codeSuffix = v.village
      .replace(/Village/i, '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 4);
    base.push({
      id: `ZM_VIL_${codeSuffix}`,
      workspaceId,
      name: v.village,
      shortName: v.village.replace(/Village/i, '').trim(),
      code: `VIL-${codeSuffix}`,
      level: 5,
      parentId: 'ZM_FAC_KASAKULA',
      openingDate: '2020-01-01',
      lat: v.lat,
      lng: v.lng,
      unitType: 'Village',
      active: true,
      source: 'seed',
      createdAt: now,
      updatedAt: now,
    });
  }

  return base;
}

/** Strict RFC-4180 CSV parser (avoids untrusted xlsx parsing). */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, ''); // Strip UTF-8 BOM if present
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (char === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field.trim());
      field = '';
    } else if (char === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function parseBooleanValue(val: unknown, fallback = true): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    if (['false', '0', 'no', 'inactive', 'closed'].includes(s)) return false;
    if (['true', '1', 'yes', 'active', 'open'].includes(s)) return true;
  }
  return fallback;
}

function parseCoordinatesFromDhis2(item: Record<string, unknown>): {
  lat?: number;
  lng?: number;
} {
  if (typeof item.lat === 'number' && typeof item.lng === 'number') {
    return { lat: item.lat, lng: item.lng };
  }
  // DHIS2 geometry: { type: 'Point', coordinates: [lng, lat] }
  const geometry = item.geometry as Record<string, unknown> | undefined;
  if (
    geometry &&
    geometry.type === 'Point' &&
    Array.isArray(geometry.coordinates) &&
    geometry.coordinates.length >= 2
  ) {
    const lng = Number(geometry.coordinates[0]);
    const lat = Number(geometry.coordinates[1]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      return { lat, lng };
    }
  }
  // Legacy DHIS2 coordinates string: "[lng,lat]"
  if (typeof item.coordinates === 'string' && item.coordinates.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(item.coordinates);
      if (Array.isArray(parsed) && parsed.length >= 2) {
        const lng = Number(parsed[0]);
        const lat = Number(parsed[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { lat, lng };
        }
      }
    } catch {
      // Ignore malformed coordinate string
    }
  }
  return {};
}

export function validateOrgUnitCollection(
  units: OrgUnitNode[],
  existingUnits: OrgUnitNode[],
  mode: 'merge' | 'replace' = 'merge'
): OrgUnitValidationIssue[] {
  const issues: OrgUnitValidationIssue[] = [];
  const seenIds = new Set<string>();
  const combinedMap = new Map<string, OrgUnitNode>();

  if (mode === 'merge') {
    for (const u of existingUnits) combinedMap.set(u.id, u);
  }
  for (const u of units) combinedMap.set(u.id, u);

  units.forEach((u, idx) => {
    const rowIndex = idx + 1;
    if (seenIds.has(u.id)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: `Duplicate UID "${u.id}" inside import payload.`,
      });
    }
    seenIds.add(u.id);

    if (!UID_PATTERN.test(u.id)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: `Invalid UID "${u.id}". Use 1–64 alphanumeric, "_" or "-" characters.`,
      });
    }

    if (!u.name || u.name.trim().length < 2) {
      issues.push({
        rowIndex,
        uid: u.id,
        severity: 'error',
        message: 'Name is required (at least 2 characters).',
      });
    }

    if (u.level < 1 || u.level > 5) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: `Invalid level "${u.level}". Must be between 1 and 5.`,
      });
    }

    if (u.level > 1 && !u.parentId) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'warning',
        message: `Level ${u.level} unit has no parentId assigned.`,
      });
    }

    if (u.parentId && u.parentId === u.id) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: 'Organisation Unit cannot be its own parent.',
      });
    } else if (u.parentId && !combinedMap.has(u.parentId)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'warning',
        message: `Parent UID "${u.parentId}" not found in current hierarchy or import batch.`,
      });
    } else if (u.parentId && combinedMap.has(u.parentId)) {
      const parent = combinedMap.get(u.parentId)!;
      if (parent.level >= u.level && !(parent.level === 5 && u.level === 5)) {
        issues.push({
          rowIndex,
          uid: u.id,
          name: u.name,
          severity: 'warning',
          message: `Parent "${parent.name}" is Level ${parent.level}, which is not higher than child Level ${u.level}.`,
        });
      }
    }

    if (u.lat !== undefined && (u.lat < -90 || u.lat > 90)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: `Latitude ${u.lat} is outside valid range (-90 to 90).`,
      });
    }
    if (u.lng !== undefined && (u.lng < -180 || u.lng > 180)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'error',
        message: `Longitude ${u.lng} is outside valid range (-180 to 180).`,
      });
    }
    if (u.openingDate && !ISO_DATE_PATTERN.test(u.openingDate)) {
      issues.push({
        rowIndex,
        uid: u.id,
        name: u.name,
        severity: 'warning',
        message: `Opening date "${u.openingDate}" is not YYYY-MM-DD format.`,
      });
    }
  });

  // Cycle check
  for (const u of units) {
    const visited = new Set<string>([u.id]);
    let curr = u.parentId;
    while (curr) {
      if (visited.has(curr)) {
        issues.push({
          rowIndex: 0,
          uid: u.id,
          name: u.name,
          severity: 'error',
          message: `Circular parent hierarchy detected involving "${u.id}".`,
        });
        break;
      }
      visited.add(curr);
      curr = combinedMap.get(curr)?.parentId || '';
    }
  }

  return issues;
}

export function parseOrgUnitImport(
  rawText: string,
  existingUnits: OrgUnitNode[],
  workspaceId = DEFAULT_WORKSPACE_ID,
  mode: 'merge' | 'replace' = 'merge'
): OrgUnitImportPreview {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      format: 'csv',
      parsedUnits: [],
      issues: [
        {
          rowIndex: 0,
          severity: 'error',
          message: 'No metadata content provided. Upload a JSON/CSV file or paste metadata.',
        },
      ],
      errorCount: 1,
      warningCount: 0,
      skippedCount: 0,
    };
  }

  // Detect JSON vs CSV
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        format: 'dhis2-json',
        parsedUnits: [],
        issues: [
          {
            rowIndex: 0,
            severity: 'error',
            message: `Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`,
          },
        ],
        errorCount: 1,
        warningCount: 0,
        skippedCount: 0,
      };
    }

    const list: unknown[] = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { organisationUnits?: unknown[] }).organisationUnits)
        ? (parsed as { organisationUnits: unknown[] }).organisationUnits
        : [];

    if (list.length === 0) {
      return {
        format: 'dhis2-json',
        parsedUnits: [],
        issues: [
          {
            rowIndex: 0,
            severity: 'error',
            message:
              'Expected DHIS2 JSON object with an "organisationUnits" array (or a top-level array of units).',
          },
        ],
        errorCount: 1,
        warningCount: 0,
        skippedCount: 0,
      };
    }

    const parsedUnits: OrgUnitNode[] = [];
    let skippedCount = 0;
    const now = new Date().toISOString();

    for (const rawItem of list) {
      if (typeof rawItem !== 'object' || rawItem === null) {
        skippedCount += 1;
        continue;
      }
      const item = rawItem as Record<string, unknown>;
      const name = String(item.name ?? item.displayName ?? '').trim().slice(0, 140);
      if (!name) {
        skippedCount += 1;
        continue;
      }

      const rawId = String(item.id ?? item.uid ?? '').trim();
      const id = rawId ? rawId.slice(0, 64) : generateDhis2Uid();

      const rawLevel = Number(item.level);
      const level = (
        Number.isInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 5 ? rawLevel : 4
      ) as OrgUnitLevel;

      const parentObj = item.parent as Record<string, unknown> | undefined;
      const parentId = String(
        item.parentId ?? (parentObj && parentObj.id ? parentObj.id : '')
      )
        .trim()
        .slice(0, 64);

      const coords = parseCoordinatesFromDhis2(item);
      const rawPop = item.population !== undefined ? Number(item.population) : undefined;
      const openingDate =
        typeof item.openingDate === 'string' && item.openingDate.trim()
          ? item.openingDate.trim().slice(0, 10)
          : undefined;

      const shortName =
        typeof item.shortName === 'string' && item.shortName.trim()
          ? item.shortName.trim().slice(0, 80)
          : name.slice(0, 50);

      const code =
        typeof item.code === 'string' && item.code.trim()
          ? item.code.trim().slice(0, 40)
          : undefined;

      const rawType = typeof item.unitType === 'string' ? item.unitType.trim() : '';
      const validTypes: Array<OrgUnitNode['unitType']> = [
        'National',
        'Province',
        'District',
        'Health Facility',
        'Outreach Post',
        'Village',
      ];
      const unitType = validTypes.includes(rawType as OrgUnitNode['unitType'])
        ? (rawType as OrgUnitNode['unitType'])
        : ORG_UNIT_LEVEL_META[level].defaultType;

      parsedUnits.push({
        id,
        workspaceId,
        name,
        shortName,
        code,
        level,
        parentId: level === 1 ? '' : parentId,
        openingDate,
        lat: coords.lat,
        lng: coords.lng,
        population: Number.isFinite(rawPop) && rawPop! >= 0 ? Math.round(rawPop!) : undefined,
        unitType,
        active: parseBooleanValue(item.active ?? !item.closedDate, true),
        source: 'dhis2-json',
        createdAt: now,
        updatedAt: now,
      });
    }

    const issues = validateOrgUnitCollection(parsedUnits, existingUnits, mode);
    return {
      format: 'dhis2-json',
      parsedUnits,
      issues,
      errorCount: issues.filter((i) => i.severity === 'error').length,
      warningCount: issues.filter((i) => i.severity === 'warning').length,
      skippedCount,
    };
  }

  // CSV format
  const rows = parseCsvRows(trimmed);
  if (rows.length < 2) {
    return {
      format: 'csv',
      parsedUnits: [],
      issues: [
        {
          rowIndex: 0,
          severity: 'error',
          message: 'CSV must include a header row and at least one data row.',
        },
      ],
      errorCount: 1,
      warningCount: 0,
      skippedCount: 0,
    };
  }

  const headers = rows[0].map(normalizeHeader);
  const colIdx = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  const idxId = colIdx(['id', 'uid', 'orgunitid', 'ouid']);
  const idxName = colIdx(['name', 'orgunitname', 'displayname', 'unitname']);
  const idxShort = colIdx(['shortname', 'short']);
  const idxCode = colIdx(['code', 'oucode', 'hmiscode']);
  const idxLevel = colIdx(['level', 'orgunitlevel', 'oulevel']);
  const idxParent = colIdx(['parentid', 'parent', 'parentuid']);
  const idxOpen = colIdx(['openingdate', 'opened', 'startdate']);
  const idxLat = colIdx(['lat', 'latitude']);
  const idxLng = colIdx(['lng', 'lon', 'longitude']);
  const idxPop = colIdx(['population', 'catchmentpop', 'catchmentpopulation', 'pop']);
  const idxType = colIdx(['unittype', 'type', 'category']);
  const idxActive = colIdx(['active', 'status', 'enabled']);

  if (idxName === -1) {
    return {
      format: 'csv',
      parsedUnits: [],
      issues: [
        {
          rowIndex: 1,
          severity: 'error',
          message: 'CSV header is missing a required "name" column.',
        },
      ],
      errorCount: 1,
      warningCount: 0,
      skippedCount: 0,
    };
  }

  const parsedUnits: OrgUnitNode[] = [];
  let skippedCount = 0;
  const now = new Date().toISOString();

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const name = (r[idxName] || '').trim().slice(0, 140);
    if (!name) {
      skippedCount += 1;
      continue;
    }

    const rawId = idxId >= 0 ? (r[idxId] || '').trim() : '';
    const id = rawId ? rawId.slice(0, 64) : generateDhis2Uid();
    const rawLevel = idxLevel >= 0 ? Number(r[idxLevel]) : 4;
    const level = (
      Number.isInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 5 ? rawLevel : 4
    ) as OrgUnitLevel;
    const parentId = idxParent >= 0 ? (r[idxParent] || '').trim().slice(0, 64) : '';
    const latVal = idxLat >= 0 && r[idxLat] !== '' ? Number(r[idxLat]) : undefined;
    const lngVal = idxLng >= 0 && r[idxLng] !== '' ? Number(r[idxLng]) : undefined;
    const popVal = idxPop >= 0 && r[idxPop] !== '' ? Number(r[idxPop]) : undefined;
    const openVal = idxOpen >= 0 && r[idxOpen] ? r[idxOpen].trim().slice(0, 10) : undefined;
    const typeVal = idxType >= 0 ? (r[idxType] || '').trim() : '';
    const validTypes: Array<OrgUnitNode['unitType']> = [
      'National',
      'Province',
      'District',
      'Health Facility',
      'Outreach Post',
      'Village',
    ];

    parsedUnits.push({
      id,
      workspaceId,
      name,
      shortName: idxShort >= 0 && r[idxShort] ? r[idxShort].trim().slice(0, 80) : name.slice(0, 50),
      code: idxCode >= 0 && r[idxCode] ? r[idxCode].trim().slice(0, 40) : undefined,
      level,
      parentId: level === 1 ? '' : parentId,
      openingDate: openVal,
      lat: latVal !== undefined && Number.isFinite(latVal) ? latVal : undefined,
      lng: lngVal !== undefined && Number.isFinite(lngVal) ? lngVal : undefined,
      population:
        popVal !== undefined && Number.isFinite(popVal) && popVal >= 0
          ? Math.round(popVal)
          : undefined,
      unitType: validTypes.includes(typeVal as OrgUnitNode['unitType'])
        ? (typeVal as OrgUnitNode['unitType'])
        : ORG_UNIT_LEVEL_META[level].defaultType,
      active: idxActive >= 0 && r[idxActive] ? parseBooleanValue(r[idxActive], true) : true,
      source: 'csv',
      createdAt: now,
      updatedAt: now,
    });
  }

  const issues = validateOrgUnitCollection(parsedUnits, existingUnits, mode);
  return {
    format: 'csv',
    parsedUnits,
    issues,
    errorCount: issues.filter((i) => i.severity === 'error').length,
    warningCount: issues.filter((i) => i.severity === 'warning').length,
    skippedCount,
  };
}

export function exportOrgUnitsAsDhis2Json(units: OrgUnitNode[]): string {
  const payload = {
    system: {
      source: 'AURA DHIS2/HMIS Metadata Admin',
      exportedAt: new Date().toISOString(),
    },
    organisationUnits: units
      .slice()
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
      .map((u) => {
        const record: Record<string, unknown> = {
          id: u.id,
          name: u.name,
          shortName: u.shortName || u.name.slice(0, 50),
          level: u.level,
          openingDate: u.openingDate || '2020-01-01',
          active: u.active,
        };
        if (u.code) record.code = u.code;
        if (u.parentId) record.parent = { id: u.parentId };
        if (u.unitType) record.unitType = u.unitType;
        if (u.population !== undefined) record.population = u.population;
        if (u.lat !== undefined && u.lng !== undefined) {
          record.geometry = {
            type: 'Point',
            coordinates: [u.lng, u.lat],
          };
        }
        return record;
      }),
  };
  return JSON.stringify(payload, null, 2);
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportOrgUnitsAsCsv(units: OrgUnitNode[]): string {
  const header = [
    'id',
    'name',
    'shortName',
    'code',
    'level',
    'parentId',
    'unitType',
    'openingDate',
    'lat',
    'lng',
    'population',
    'active',
  ];
  const lines = [header.join(',')];
  const sorted = units
    .slice()
    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  for (const u of sorted) {
    lines.push(
      [
        u.id,
        u.name,
        u.shortName || '',
        u.code || '',
        u.level,
        u.parentId || '',
        u.unitType || '',
        u.openingDate || '',
        u.lat ?? '',
        u.lng ?? '',
        u.population ?? '',
        u.active,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

export function buildCsvTemplate(): string {
  return [
    'id,name,shortName,code,level,parentId,unitType,openingDate,lat,lng,population,active',
    'ZM_NAT_001,Zambia (Ministry of Health / HMIS),Zambia MoH,ZM,1,,National,2010-01-01,,,',
    'ZM_PRV_NORTHERN,Northern Province Health Office,Northern PHO,ZM-NP,2,ZM_NAT_001,Province,2010-01-01,-10.2129,31.1808,,true',
    'ZM_DST_KASAMA,Kasama District Health Office,Kasama DHO,ZM-NP-KAS,3,ZM_PRV_NORTHERN,District,2012-01-01,-10.2129,31.1808,,true',
    'ZM_FAC_NEW_RHC,Example Rural Health Centre,Example RHC,EX-RHC,4,ZM_DST_KASAMA,Health Facility,2024-01-01,-10.2500,31.2200,4500,true',
    'ZM_OP_SAMPLE,Example Outreach Post,Example OP,OP-EX,5,ZM_FAC_NEW_RHC,Outreach Post,2025-01-01,-10.2550,31.2280,620,true',
  ].join('\n');
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
