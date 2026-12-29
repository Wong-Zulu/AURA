export type OrgUnitLevel = 1 | 2 | 3 | 4 | 5;

export interface OrgUnitNode {
  /** DHIS2 UID or stable identifier (alphanumeric, _ or -, max 64 chars). */
  id: string;
  workspaceId: string;
  name: string;
  shortName?: string;
  code?: string;
  level: OrgUnitLevel;
  /** Parent OU id; empty string for Level 1 root. */
  parentId: string;
  openingDate?: string;
  lat?: number;
  lng?: number;
  population?: number;
  unitType?: 'National' | 'Province' | 'District' | 'Health Facility' | 'Outreach Post' | 'Village';
  active: boolean;
  source?: 'seed' | 'manual' | 'dhis2-json' | 'csv';
  importedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrgUnitValidationIssue {
  rowIndex: number;
  uid?: string;
  name?: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface OrgUnitImportPreview {
  format: 'dhis2-json' | 'csv';
  parsedUnits: OrgUnitNode[];
  issues: OrgUnitValidationIssue[];
  errorCount: number;
  warningCount: number;
  skippedCount: number;
}

export const ORG_UNIT_LEVEL_META: Record<
  OrgUnitLevel,
  { label: string; shortLabel: string; badgeClass: string; defaultType: OrgUnitNode['unitType'] }
> = {
  1: {
    label: 'Level 1 · National',
    shortLabel: 'L1 National',
    badgeClass: 'bg-slate-900 text-white border-slate-800',
    defaultType: 'National',
  },
  2: {
    label: 'Level 2 · Province',
    shortLabel: 'L2 Province',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    defaultType: 'Province',
  },
  3: {
    label: 'Level 3 · District (DHO)',
    shortLabel: 'L3 District',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    defaultType: 'District',
  },
  4: {
    label: 'Level 4 · Health Facility',
    shortLabel: 'L4 Facility',
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
    defaultType: 'Health Facility',
  },
  5: {
    label: 'Level 5 · Outreach Post / Village',
    shortLabel: 'L5 Community',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    defaultType: 'Outreach Post',
  },
};
