/**
 * Phase 0 Rules Specification & Verification Matrix for AURA Firestore Rules.
 * Covers all 12 adversarial "Dirty Dozen" checks plus happy-path workspace flows.
 */

export interface RuleTestCase {
  id: string;
  collectionPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'anon' | 'unverified' | 'nonMember' | 'chwStaff' | 'facilityStaff' | 'owner' | 'admin';
  expectAllow: boolean;
  description: string;
}

export const AURA_RULE_TEST_MATRIX: RuleTestCase[] = [
  {
    id: 'DD-01',
    collectionPath: '/workspaces/kasakula-rhc/cases',
    operation: 'list',
    actor: 'anon',
    expectAllow: false,
    description: 'Reject unauthenticated listing of clinical cases',
  },
  {
    id: 'DD-02',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3001',
    operation: 'create',
    actor: 'unverified',
    expectAllow: false,
    description: 'Reject case creation when email_verified is false',
  },
  {
    id: 'DD-03',
    collectionPath: '/users/user-123',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject injecting unauthorized role key on /users profile',
  },
  {
    id: 'DD-04',
    collectionPath: '/workspaces/kasakula-rhc/cases',
    operation: 'list',
    actor: 'nonMember',
    expectAllow: false,
    description: 'Reject listing workspace cases by signed-in non-member',
  },
  {
    id: 'DD-05',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3002',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject case creation with mismatched ownerUid',
  },
  {
    id: 'DD-06',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3003',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject case creation when doc.id differs from path {caseId}',
  },
  {
    id: 'DD-07',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3004',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject backdated createdAt/updatedAt not equal to request.time',
  },
  {
    id: 'DD-08',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-2001',
    operation: 'update',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject mutating immutable ownerUid/createdAt during update',
  },
  {
    id: 'DD-09',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-2002',
    operation: 'update',
    actor: 'facilityStaff',
    expectAllow: false,
    description: 'Reject clinical edits on Follow-up Completed or DHIS2 Verified cases by non-admin',
  },
  {
    id: 'DD-10',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3005',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject oversized string/array/audio fields exceeding caps',
  },
  {
    id: 'DD-11',
    collectionPath: '/workspaces/kasakula-rhc/stock/RDT',
    operation: 'update',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject negative stock balance update (count < 0)',
  },
  {
    id: 'DD-12',
    collectionPath: '/workspaces/kasakula-rhc/safeguardingAlerts',
    operation: 'list',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject CHW role reading/listing MCDSS safeguarding alerts',
  },
  {
    id: 'HP-01',
    collectionPath: '/workspaces/kasakula-rhc/cases/AUR-3010',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: true,
    description: 'Allow enrolled CHW staff to submit valid bounded iCCM case with request.time',
  },
  {
    id: 'HP-02',
    collectionPath: '/workspaces/kasakula-rhc/safeguardingAlerts',
    operation: 'list',
    actor: 'facilityStaff',
    expectAllow: true,
    description: 'Allow facility/MCDSS officer or admin to list anonymized safeguarding alerts',
  },
  {
    id: 'DD-13',
    collectionPath: '/workspaces/kasakula-rhc/maternalRecords/MAT-2026-999',
    operation: 'create',
    actor: 'nonMember',
    expectAllow: false,
    description: 'Reject maternal record creation by non-member of Kasakula RHC workspace',
  },
  {
    id: 'DD-14',
    collectionPath: '/workspaces/kasakula-rhc/maternalRecords/MAT-2026-001',
    operation: 'update',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject maternal update mutating ownerUid or exceeding visits array limit (>40)',
  },
  {
    id: 'HP-03',
    collectionPath: '/workspaces/kasakula-rhc/maternalRecords/MAT-2026-010',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: true,
    description: 'Allow enrolled CHW staff to register bounded maternal pregnancy/MMS profile with request.time',
  },
  {
    id: 'DD-15',
    collectionPath: '/workspaces/kasakula-rhc/patients/AURA-2026-KAS-LUK-0001',
    operation: 'update',
    actor: 'chwStaff',
    expectAllow: false,
    description: 'Reject patient update with invalid birthCertificateStatus enum or oversized birthCertificateNumber (>60)',
  },
  {
    id: 'HP-04',
    collectionPath: '/workspaces/kasakula-rhc/safeguardingAlerts/MCDSS-EDU-1001',
    operation: 'create',
    actor: 'chwStaff',
    expectAllow: true,
    description: 'Allow enrolled CHW staff to submit bounded educational_neglect alert for Zambia free education follow-up',
  },
];
