# AURA Security & Data Invariants Specification (Phase 0 TDD)

## 1. Access Control Model (RBAC + Workspace Isolation)
- **Unauthenticated Users**: Zero access to any patient, case, commodity, water point, staff, or safeguarding document. Only `/test/connection` single-document `get` probe is permitted for offline/connectivity checks.
- **Verified Identity Gate**: Every user read/write requires `request.auth != null && request.auth.token.email_verified == true`.
- **Bootstrap & Registry Admins**: `isBootstrapAdmin()` (`wongzii84@gmail.com` with verified email) and UIDs registered in `/admins/{adminUid}` hold global administrative oversight, including staff provisioning and reopening locked/verified records.
- **Workspace Membership (`kasakula-rhc`)**:
  - `workspaces/{workspaceId}` is owned by `ownerUid` and lists authorized team members in `workspaces/{workspaceId}/staff/{staffUid}` with explicit `role` (`chw` | `facility` | `admin`).
  - Only the workspace owner, enrolled staff members, or admins may read, list, create, or update clinical cases, longitudinal patients, commodity stock, stock receipts, and water points inside that workspace.
- **MCDSS Safeguarding Isolation**:
  - `workspaces/{workspaceId}/safeguardingAlerts/{alertId}` stores strictly anonymized alerts (no child name, no Patient ID, no photo URLs/data).
  - CHWs may `create` an anonymized alert (scoped to `ownerUid == request.auth.uid`), while `get`/`list` visibility is restricted to workspace owners, `facility` or `admin` staff roles, and system admins.

## 2. Structural & Lifecycle Invariants
1. **Strict Identity & Ownership**: Every created record must carry `ownerUid == request.auth.uid`, `workspaceId == workspaceId` (matching path), and matching document ID (`incoming().id == caseId`, etc.). `ownerUid`, `workspaceId`, and `createdAt` are strictly immutable on update.
2. **Server-Authoritative Timestamps**: `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
3. **Bounded Payloads**: All strings and arrays have explicit `.size()` ceilings. Optional vernacular audio follow-up `dataUrl` is capped at 700,000 characters (<1 MiB document budget).
4. **Action-Based Update Allow-Lists**: Updates validate `request.resource.data.diff(resource.data).affectedKeys().hasOnly(...)` rather than permitting unrestricted full-document overwrites.
5. **Terminal State Locks**:
   - Clinical cases with `status == 'Follow-up Completed'` cannot have clinical status/notes mutated by non-admins.
   - Clinical cases with `dhis2SyncStatus == 'Verified · Ready for DHIS2'` cannot be altered by non-admins.
   - `stockReceipts` are append-only (`update` and `delete` restricted to admins).

## 3. Dirty Dozen Adversarial Payloads (Must All Be Rejected by Rules)
1. **Unauthenticated read/list** on `/workspaces/kasakula-rhc/cases`.
2. **Unverified email token** (`email_verified: false`) attempting to create a case.
3. **Role escalation via user profile** (`/users/{uid}` attempting to include `role: 'admin'`).
4. **Non-member cross-tenant list** (random signed-in user not in `staff/` listing `kasakula-rhc/cases`).
5. **Owner spoofing on create** (`ownerUid: 'someone-else'` != `request.auth.uid`).
6. **Path-ID mismatch** (writing `AUR-999` doc at `/cases/AUR-2001`).
7. **Timestamp backdating** (`createdAt` set to client timestamp != `request.time`).
8. **Immutable field tampering** (mutating `ownerUid` or `createdAt` during an `update`).
9. **Locked state mutation** (non-admin modifying `facilityNotes` after `status == 'Follow-up Completed'` or altering a `Verified · Ready for DHIS2` record).
10. **Payload bloat / DoS** (`childName` > 120 chars, `conditions` array > 10 items, or `followUpAudioOrder.dataUrl` > 700 KB).
11. **Negative/absurd commodity stock** (`count: -5` or `qty: 999999`).
12. **Safeguarding leak** (CHW-only staff member attempting `list` on `/workspaces/kasakula-rhc/safeguardingAlerts`).
