import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Edit3,
  FileCode2,
  FileSpreadsheet,
  FolderTree,
  List,
  Loader2,
  LogIn,
  LogOut,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { auth, signInForCloudSync, signOutFromCloud } from '../firebase';
import {
  ORG_UNIT_LEVEL_META,
  OrgUnitImportPreview,
  OrgUnitLevel,
  OrgUnitNode,
} from '../types/orgUnit';
import {
  buildCsvTemplate,
  buildSeedOrgUnits,
  DEFAULT_WORKSPACE_ID,
  exportOrgUnitsAsCsv,
  exportOrgUnitsAsDhis2Json,
  generateDhis2Uid,
  parseOrgUnitImport,
  sanitizeUid,
  triggerTextDownload,
  validateOrgUnitCollection,
} from '../utils/orgUnitMetadata';
import {
  checkIsCloudAdmin,
  deleteCloudOrgUnit,
  loadCloudOrgUnits,
  loadLocalOrgUnits,
  saveLocalOrgUnits,
  syncOrgUnitsToCloud,
} from '../services/orgUnitStore';

const EMPTY_FORM = (workspaceId: string, parentId = '', level: OrgUnitLevel = 5): OrgUnitNode => ({
  id: generateDhis2Uid(),
  workspaceId,
  name: '',
  shortName: '',
  code: '',
  level,
  parentId: level === 1 ? '' : parentId,
  openingDate: new Date().toISOString().slice(0, 10),
  lat: undefined,
  lng: undefined,
  population: undefined,
  unitType: ORG_UNIT_LEVEL_META[level].defaultType,
  active: true,
  source: 'manual',
});

const SAMPLE_DHIS2_IMPORT = JSON.stringify(
  {
    organisationUnits: [
      {
        id: 'ZM_FAC_MULILAN',
        name: 'Mulilansolo Rural Health Centre',
        shortName: 'Mulilansolo RHC',
        code: 'MLN-RHC',
        level: 4,
        parent: { id: 'ZM_DST_KASAMA' },
        openingDate: '2023-06-01',
        unitType: 'Health Facility',
        population: 3850,
        geometry: { type: 'Point', coordinates: [31.264, -10.172] },
        active: true,
      },
      {
        id: 'ZM_OP_CHIPASA',
        name: 'Chipasa Outreach Post',
        shortName: 'Chipasa OP',
        code: 'OP-CHP',
        level: 5,
        parent: { id: 'ZM_FAC_MULILAN' },
        openingDate: '2025-01-15',
        unitType: 'Outreach Post',
        population: 540,
        geometry: { type: 'Point', coordinates: [31.278, -10.165] },
        active: true,
      },
    ],
  },
  null,
  2
);

interface ToastNotice {
  type: 'success' | 'error' | 'warning' | 'info';
  text: string;
}

export const OrgUnitAdminApp: React.FC = () => {
  const [workspaceId] = useState<string>(DEFAULT_WORKSPACE_ID);
  const [units, setUnits] = useState<OrgUnitNode[]>(() => loadLocalOrgUnits(DEFAULT_WORKSPACE_ID));
  const [viewMode, setViewMode] = useState<'tree' | 'table'>('tree');
  const [searchQuery, setSearchQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<number>(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['ZM_NAT_001', 'ZM_PRV_NORTHERN', 'ZM_DST_KASAMA', 'ZM_FAC_KASAKULA'])
  );

  // Cloud auth state
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasUnsavedCloudChanges, setHasUnsavedCloudChanges] = useState(false);
  const [lastReplaceImport, setLastReplaceImport] = useState(false);

  // Modals & menus
  const [editorUnit, setEditorUnit] = useState<OrgUnitNode | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [deleteCandidate, setDeleteCandidate] = useState<OrgUnitNode | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  // Import state
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importText, setImportText] = useState('');
  const [importPreview, setImportPreview] = useState<OrgUnitImportPreview | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Notice banner
  const [notice, setNotice] = useState<ToastNotice | null>(null);

  const showNotice = useCallback((type: ToastNotice['type'], text: string) => {
    setNotice({ type, text });
  }, []);

  // Persist local draft cache
  useEffect(() => {
    saveLocalOrgUnits(units);
  }, [units]);

  // Monitor Firebase Auth and check admin claim/record
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        return;
      }
      setCheckingAdmin(true);
      const adminOk = await checkIsCloudAdmin(nextUser.uid);
      setIsAdmin(adminOk);
      setCheckingAdmin(false);
    });
    return () => unsub();
  }, []);

  // Set page title for standalone admin console
  useEffect(() => {
    document.title = 'AURA Metadata Admin — DHIS2 / HMIS Organisation Units';
  }, []);

  // Derived maps & stats
  const unitMap = useMemo(() => {
    const map = new Map<string, OrgUnitNode>();
    for (const u of units) map.set(u.id, u);
    return map;
  }, [units]);

  const childrenMap = useMemo(() => {
    const map = new Map<string, OrgUnitNode[]>();
    for (const u of units) {
      const parentKey = u.parentId && unitMap.has(u.parentId) ? u.parentId : '__ROOT__';
      const list = map.get(parentKey) || [];
      list.push(u);
      map.set(parentKey, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
    }
    return map;
  }, [units, unitMap]);

  const levelCounts = useMemo(() => {
    const counts: Record<OrgUnitLevel, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const u of units) {
      if (u.level >= 1 && u.level <= 5) counts[u.level] += 1;
    }
    return counts;
  }, [units]);

  const totalPopulation = useMemo(
    () =>
      units
        .filter((u) => u.level === 5 && typeof u.population === 'number')
        .reduce((sum, u) => sum + (u.population || 0), 0),
    [units]
  );

  const filteredUnits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return units
      .filter((u) => {
        if (levelFilter > 0 && u.level !== levelFilter) return false;
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          (u.shortName || '').toLowerCase().includes(q) ||
          (u.code || '').toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q) ||
          (u.unitType || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  }, [units, searchQuery, levelFilter]);

  const visibleInTree = useMemo(() => {
    if (!searchQuery.trim() && levelFilter === 0) return null;
    const keep = new Set<string>();
    for (const match of filteredUnits) {
      keep.add(match.id);
      let pid = match.parentId;
      while (pid && unitMap.has(pid) && !keep.has(pid)) {
        keep.add(pid);
        pid = unitMap.get(pid)?.parentId || '';
      }
    }
    return keep;
  }, [filteredUnits, searchQuery, levelFilter, unitMap]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedIds(new Set(units.map((u) => u.id)));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  // Auth actions
  const handleSignIn = async () => {
    try {
      await signInForCloudSync();
      showNotice('success', 'Signed in with Google. Checking administrator permissions...');
    } catch (err) {
      showNotice(
        'error',
        `Sign-in cancelled or failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleSignOut = async () => {
    await signOutFromCloud();
    showNotice('info', 'Signed out. Local draft remains saved in this browser.');
  };

  // Cloud Firestore actions
  const handlePullFromCloud = async () => {
    if (!user) {
      showNotice('warning', 'Please sign in with Google first to load metadata from Cloud DB.');
      return;
    }
    setIsSyncing(true);
    try {
      const cloudUnits = await loadCloudOrgUnits(workspaceId);
      if (cloudUnits.length === 0) {
        showNotice(
          'info',
          `No Organisation Units stored in Cloud DB for "${workspaceId}" yet. Use "Publish to Cloud" to upload the current structure.`
        );
      } else {
        setUnits(cloudUnits);
        setExpandedIds(new Set(cloudUnits.filter((u) => u.level <= 4).map((u) => u.id)));
        setHasUnsavedCloudChanges(false);
        setLastReplaceImport(false);
        showNotice('success', `Loaded ${cloudUnits.length} Organisation Units from Cloud DB.`);
      }
    } catch (err) {
      showNotice(
        'error',
        `Could not load from Cloud DB: ${err instanceof Error ? err.message : 'Check permissions.'}`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handlePublishToCloud = async () => {
    if (!user) {
      showNotice('warning', 'Sign in with an administrator Google account to publish to Cloud DB.');
      return;
    }
    if (!isAdmin) {
      showNotice(
        'error',
        `Account ${user.email || user.uid} does not have admin privileges to modify Cloud OU metadata.`
      );
      return;
    }
    const issues = validateOrgUnitCollection(units, [], 'replace');
    const errors = issues.filter((i) => i.severity === 'error');
    if (errors.length > 0) {
      showNotice(
        'error',
        `Cannot publish: ${errors.length} validation error(s) found. First issue: ${errors[0].message}`
      );
      return;
    }

    setIsSyncing(true);
    try {
      const result = await syncOrgUnitsToCloud(units, workspaceId, lastReplaceImport);
      setHasUnsavedCloudChanges(false);
      setLastReplaceImport(false);
      showNotice(
        'success',
        `Published ${result.saved} Organisation Units to Cloud Firestore (${workspaceId})${
          result.removed > 0 ? ` and removed ${result.removed} stale unit(s)` : ''
        }.`
      );
    } catch (err) {
      showNotice(
        'error',
        `Publish failed: ${err instanceof Error ? err.message : 'Check Firestore permissions.'}`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  // CRUD actions
  const openCreateModal = (parent?: OrgUnitNode) => {
    const nextLevel = parent
      ? (Math.min(5, parent.level + 1) as OrgUnitLevel)
      : (4 as OrgUnitLevel);
    setEditorUnit(EMPTY_FORM(workspaceId, parent?.id || '', nextLevel));
    setIsEditingExisting(false);
    setEditorError('');
  };

  const openEditModal = (unit: OrgUnitNode) => {
    setEditorUnit({ ...unit });
    setIsEditingExisting(true);
    setEditorError('');
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editorUnit) return;
    const cleanId = sanitizeUid(editorUnit.id);
    const trimmedName = editorUnit.name.trim();
    if (trimmedName.length < 2) {
      setEditorError('Organisation Unit name must be at least 2 characters.');
      return;
    }
    if (!isEditingExisting && unitMap.has(cleanId)) {
      setEditorError(`UID "${cleanId}" already exists. Choose a unique UID or generate a new one.`);
      return;
    }

    const now = new Date().toISOString();
    const saved: OrgUnitNode = {
      ...editorUnit,
      id: cleanId,
      name: trimmedName,
      shortName: editorUnit.shortName?.trim() || trimmedName.slice(0, 50),
      code: editorUnit.code?.trim() || undefined,
      parentId: editorUnit.level === 1 ? '' : editorUnit.parentId,
      openingDate: editorUnit.openingDate?.trim() || undefined,
      source: editorUnit.source || 'manual',
      updatedAt: now,
      createdAt: editorUnit.createdAt || now,
    };

    const nextUnits = isEditingExisting
      ? units.map((u) => (u.id === saved.id ? saved : u))
      : [...units, saved];

    const validationIssues = validateOrgUnitCollection([saved], nextUnits, 'replace');
    const blocking = validationIssues.find((i) => i.severity === 'error');
    if (blocking) {
      setEditorError(blocking.message);
      return;
    }

    setUnits(nextUnits);
    if (saved.parentId) {
      setExpandedIds((prev) => new Set([...prev, saved.parentId]));
    }
    setHasUnsavedCloudChanges(true);
    setEditorUnit(null);
    showNotice(
      'success',
      `${isEditingExisting ? 'Updated' : 'Added'} "${saved.name}" (${saved.id}). Remember to publish to Cloud DB when ready.`
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return;
    const childCount = units.filter((u) => u.parentId === deleteCandidate.id).length;
    if (childCount > 0) {
      showNotice(
        'error',
        `Cannot delete "${deleteCandidate.name}" because ${childCount} child unit(s) reference it. Reassign or remove child units first.`
      );
      setDeleteCandidate(null);
      return;
    }

    setUnits((prev) => prev.filter((u) => u.id !== deleteCandidate.id));
    setHasUnsavedCloudChanges(true);
    const removedName = deleteCandidate.name;
    const removedId = deleteCandidate.id;
    setDeleteCandidate(null);

    if (user && isAdmin) {
      try {
        await deleteCloudOrgUnit(removedId, workspaceId);
        showNotice('success', `Deleted "${removedName}" locally and from Cloud DB.`);
        return;
      } catch {
        // Fallback notice if cloud doc didn't exist yet or offline
      }
    }
    showNotice('info', `Removed "${removedName}" from local draft.`);
  };

  // Import handlers
  const handleRunPreview = (rawText: string, mode: 'merge' | 'replace') => {
    const preview = parseOrgUnitImport(rawText, units, workspaceId, mode);
    setImportPreview(preview);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showNotice('error', 'Metadata file exceeds the 5 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      handleRunPreview(content, importMode);
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const handleApplyImport = () => {
    if (!importPreview || importPreview.errorCount > 0 || importPreview.parsedUnits.length === 0) {
      return;
    }

    if (importMode === 'replace') {
      setUnits(importPreview.parsedUnits);
      setExpandedIds(
        new Set(importPreview.parsedUnits.filter((u) => u.level <= 4).map((u) => u.id))
      );
      setLastReplaceImport(true);
    } else {
      const merged = new Map<string, OrgUnitNode>();
      for (const u of units) merged.set(u.id, u);
      for (const u of importPreview.parsedUnits) merged.set(u.id, u);
      const next = Array.from(merged.values());
      setUnits(next);
      setExpandedIds((prev) => {
        const exp = new Set(prev);
        for (const u of importPreview.parsedUnits) {
          if (u.parentId) exp.add(u.parentId);
          if (u.level <= 4) exp.add(u.id);
        }
        return exp;
      });
    }

    setHasUnsavedCloudChanges(true);
    const count = importPreview.parsedUnits.length;
    setShowImportModal(false);
    setImportPreview(null);
    setImportText('');
    showNotice(
      'success',
      `Imported ${count} Organisation Unit(s) via ${importPreview.format.toUpperCase()} (${importMode}). Review and click "Publish to Cloud" to save.`
    );
  };

  const handleResetSeed = () => {
    const seeded = buildSeedOrgUnits(workspaceId);
    setUnits(seeded);
    setExpandedIds(new Set(['ZM_NAT_001', 'ZM_PRV_NORTHERN', 'ZM_DST_KASAMA', 'ZM_FAC_KASAKULA']));
    setHasUnsavedCloudChanges(true);
    setLastReplaceImport(false);
    setShowResetConfirm(false);
    showNotice('info', 'Reset local draft to default Kasama / Kasakula RHC hierarchy.');
  };

  // Recursive Tree Node renderer
  const renderTreeNodes = (parentKey: string, depth: number): React.ReactNode => {
    const nodes = childrenMap.get(parentKey) || [];
    return nodes.map((node) => {
      if (visibleInTree && !visibleInTree.has(node.id)) return null;
      const children = childrenMap.get(node.id) || [];
      const hasChildren = children.length > 0;
      const isExpanded = expandedIds.has(node.id) || Boolean(visibleInTree);
      const meta = ORG_UNIT_LEVEL_META[node.level];

      return (
        <div key={node.id}>
          <div
            className="flex items-center gap-2 py-2.5 px-3 border-b border-slate-100 hover:bg-slate-50/90 transition-colors group"
            style={{ paddingLeft: `${depth * 22 + 12}px` }}
          >
            <button
              type="button"
              onClick={() => hasChildren && toggleExpand(node.id)}
              disabled={!hasChildren}
              className={`w-5 h-5 flex items-center justify-center rounded-md shrink-0 ${
                hasChildren
                  ? 'text-slate-500 hover:bg-slate-200 hover:text-slate-800'
                  : 'text-transparent cursor-default'
              }`}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
            >
              {hasChildren &&
                (isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                ))}
            </button>

            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap ${meta.badgeClass}`}
            >
              L{node.level}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-slate-900 truncate">{node.name}</span>
                {node.code && (
                  <span className="text-[11px] font-mono text-slate-500 bg-slate-100 border border-slate-200 rounded px-1.5 py-0.5">
                    {node.code}
                  </span>
                )}
                {!node.active && (
                  <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5">
                    Inactive
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                <span className="font-mono">UID: {node.id}</span>
                {node.unitType && <span>{node.unitType}</span>}
                {node.lat !== undefined && node.lng !== undefined && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-teal-600" />
                    {node.lat.toFixed(4)}, {node.lng.toFixed(4)}
                  </span>
                )}
                {typeof node.population === 'number' && (
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3 h-3 text-slate-400" />
                    {node.population.toLocaleString()} pop
                  </span>
                )}
                {hasChildren && (
                  <span className="text-slate-400">{children.length} child unit(s)</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 opacity-90 sm:opacity-70 group-hover:opacity-100 transition-opacity">
              {node.level < 5 && (
                <button
                  type="button"
                  onClick={() => openCreateModal(node)}
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-[#0F4C5C] hover:bg-teal-50 hover:border-teal-200 flex items-center gap-1"
                  title={`Add child under ${node.name}`}
                >
                  <Plus className="w-3 h-3" />
                  <span className="hidden md:inline">Child</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => openEditModal(node)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                title="Edit Organisation Unit"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteCandidate(node)}
                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                title="Delete Organisation Unit"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {hasChildren && isExpanded && renderTreeNodes(node.id, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      {/* Standalone Admin Header */}
      <header className="bg-[#0F4C5C] text-white border-b border-[#0a3844] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/zambia_coat_of_arms_539b5964.png"
              alt="Republic of Zambia"
              className="w-9 h-9 object-contain rounded-lg bg-white p-1 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  AURA Metadata Admin Console
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Standalone
                </span>
              </div>
              <p className="text-[11px] text-teal-100/90 truncate">
                DHIS2 / HMIS Organisation Unit Structure · Workspace:{' '}
                <span className="font-mono font-semibold text-white">{workspaceId}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {user ? (
              <div className="flex items-center gap-2">
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-semibold leading-tight">{user.displayName || user.email}</p>
                  <p className="text-[10px] text-teal-200 leading-tight">
                    {checkingAdmin
                      ? 'Verifying admin...'
                      : isAdmin
                        ? 'Cloud Admin Verified'
                        : 'Read-Only (Not Admin)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-3 py-1.5 rounded-xl bg-white text-[#0F4C5C] hover:bg-teal-50 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Admin Google Sign-In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5 flex-1">
        {/* Status Banner */}
        {notice && (
          <div
            className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-3 text-xs font-medium ${
              notice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : notice.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : notice.type === 'warning'
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 rounded hover:bg-black/5"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Access mode reminder when not signed in as admin */}
        {(!user || !isAdmin) && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 space-y-1">
              <p className="font-bold">
                {user
                  ? 'Signed in as non-administrator — Cloud publishing is restricted'
                  : 'Local Draft Mode — Sign in as Administrator to publish changes to Cloud DB'}
              </p>
              <p className="text-amber-800">
                You can define, validate, import (DHIS2 JSON / CSV), and export Organisation Unit
                metadata offline right now. Publishing to Firestore (
                <span className="font-mono">/workspaces/{workspaceId}/orgUnits</span>) requires
                verified administrator access.
              </p>
            </div>
          </div>
        )}

        {/* KPI Level Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">Total Units</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">{units.length}</p>
          </div>
          {([1, 2, 3, 4, 5] as OrgUnitLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter((prev) => (prev === lvl ? 0 : lvl))}
              className={`text-left border rounded-2xl p-3.5 transition-colors shadow-2xs ${
                levelFilter === lvl
                  ? 'bg-[#0F4C5C] border-[#0F4C5C] text-white'
                  : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300'
              }`}
            >
              <p
                className={`text-[11px] font-semibold ${
                  levelFilter === lvl ? 'text-teal-100' : 'text-slate-500'
                }`}
              >
                {ORG_UNIT_LEVEL_META[lvl].shortLabel}
              </p>
              <p className="text-2xl font-extrabold mt-1">{levelCounts[lvl]}</p>
            </button>
          ))}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">L5 Population</p>
            <p className="text-2xl font-extrabold text-teal-800 mt-1">
              {totalPopulation.toLocaleString()}
            </p>
          </div>
        </section>

        {/* Action Toolbar */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="px-3.5 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0b3a46] transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Org Unit</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowImportModal(true);
                  setImportPreview(null);
                }}
                className="px-3.5 py-2 rounded-xl border border-[#0F4C5C]/30 bg-teal-50 text-[#0F4C5C] text-xs font-bold hover:bg-teal-100 transition-colors flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>Import Metadata</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {showExportMenu && (
                  <div
                    className="absolute left-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl z-20 py-1"
                    onMouseLeave={() => setShowExportMenu(false)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerTextDownload(
                          `aura_orgunits_dhis2_${workspaceId}.json`,
                          exportOrgUnitsAsDhis2Json(units),
                          'application/json'
                        );
                        setShowExportMenu(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <FileCode2 className="w-4 h-4 text-[#0F4C5C]" />
                      <span>DHIS2 Metadata (.json)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerTextDownload(
                          `aura_orgunits_${workspaceId}.csv`,
                          exportOrgUnitsAsCsv(units),
                          'text/csv'
                        );
                        setShowExportMenu(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      <span>Spreadsheet CSV (.csv)</span>
                    </button>
                    <div className="my-1 border-t border-slate-100" />
                    <button
                      type="button"
                      onClick={() => {
                        triggerTextDownload(
                          'aura_orgunit_import_template.csv',
                          buildCsvTemplate(),
                          'text/csv'
                        );
                        setShowExportMenu(false);
                      }}
                      className="w-full px-3 py-2 text-left text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2"
                    >
                      <Download className="w-4 h-4 text-slate-400" />
                      <span>Download CSV Template</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 flex items-center gap-1.5"
                title="Reset local draft to starter Kasama / Kasakula RHC hierarchy"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset Seed</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePullFromCloud}
                disabled={isSyncing || !user}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 flex items-center gap-1.5"
              >
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudDownload className="w-3.5 h-3.5 text-[#0F4C5C]" />
                )}
                <span>Pull Cloud DB</span>
              </button>
              <button
                type="button"
                onClick={handlePublishToCloud}
                disabled={isSyncing || !user || !isAdmin}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 flex items-center gap-1.5 transition-colors"
              >
                {isSyncing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>
                  Publish to Cloud{hasUnsavedCloudChanges ? ' *' : ''}
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, code, UID, or unit type..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25 focus:border-[#0F4C5C]"
                />
              </div>

              <select
                value={levelFilter}
                onChange={(e) => setLevelFilter(Number(e.target.value))}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
              >
                <option value={0}>All Levels (1–5)</option>
                <option value={1}>Level 1 · National</option>
                <option value={2}>Level 2 · Province</option>
                <option value={3}>Level 3 · District (DHO)</option>
                <option value={4}>Level 4 · Health Facility</option>
                <option value={5}>Level 5 · Outreach Post / Village</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              {viewMode === 'tree' && (
                <div className="hidden sm:flex items-center gap-1 mr-1">
                  <button
                    type="button"
                    onClick={expandAll}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                  >
                    Expand all
                  </button>
                  <button
                    type="button"
                    onClick={collapseAll}
                    className="px-2 py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                  >
                    Collapse all
                  </button>
                </div>
              )}

              <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setViewMode('tree')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    viewMode === 'tree'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FolderTree className="w-3.5 h-3.5" />
                  <span>Tree</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    viewMode === 'table'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>Table</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Main Hierarchy / Table Content */}
        <section className="bg-white border border-slate-200 rounded-2xl shadow-2xs overflow-hidden">
          {units.length === 0 ? (
            <div className="p-12 text-center">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-bold text-slate-800">No Organisation Units defined</p>
              <p className="text-xs text-slate-500 mt-1">
                Add a root unit manually, import a DHIS2 JSON/CSV metadata file, or reset to the
                starter Kasama hierarchy.
              </p>
            </div>
          ) : viewMode === 'tree' ? (
            <div className="divide-y divide-slate-100">
              {renderTreeNodes('__ROOT__', 0)}
              {visibleInTree && visibleInTree.size === 0 && (
                <div className="p-8 text-center text-xs text-slate-500">
                  No Organisation Units match your current search/level filter.
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[10px]">
                    <th className="py-2.5 px-3 font-bold">Level</th>
                    <th className="py-2.5 px-3 font-bold">Name</th>
                    <th className="py-2.5 px-3 font-bold">UID</th>
                    <th className="py-2.5 px-3 font-bold">Code</th>
                    <th className="py-2.5 px-3 font-bold">Parent</th>
                    <th className="py-2.5 px-3 font-bold">Type</th>
                    <th className="py-2.5 px-3 font-bold">GPS</th>
                    <th className="py-2.5 px-3 font-bold text-right">Pop</th>
                    <th className="py-2.5 px-3 font-bold">Status</th>
                    <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUnits.map((u) => {
                    const parent = u.parentId ? unitMap.get(u.parentId) : undefined;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded border ${ORG_UNIT_LEVEL_META[u.level].badgeClass}`}
                          >
                            L{u.level}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{u.name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {u.id}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500 whitespace-nowrap">
                          {u.code || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {parent ? parent.name : u.parentId || 'Root'}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {u.unitType || ORG_UNIT_LEVEL_META[u.level].defaultType}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {u.lat !== undefined && u.lng !== undefined
                            ? `${u.lat.toFixed(4)}, ${u.lng.toFixed(4)}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                          {typeof u.population === 'number' ? u.population.toLocaleString() : '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                              u.active
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                            }`}
                          >
                            {u.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                              title="Edit"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteCandidate(u)}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredUnits.length === 0 && (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-slate-500">
                        No Organisation Units match your filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <footer className="text-[11px] text-slate-500 flex items-center justify-between flex-wrap gap-2 pb-4">
          <span>
            AURA DHIS2/HMIS Metadata Administration · Strictly separate from field CHW interface.
          </span>
          <span className="inline-flex items-center gap-1">
            <Cloud className="w-3.5 h-3.5 text-slate-400" />
            Target collection: <code className="font-mono">/workspaces/{workspaceId}/orgUnits</code>
          </span>
        </footer>
      </main>

      {/* CREATE / EDIT MODAL */}
      {editorUnit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEditor}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full p-5 space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isEditingExisting ? 'Edit Organisation Unit' : 'Add Organisation Unit'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Define DHIS2/HMIS metadata attributes for Levels 1–5.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorUnit(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editorError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
                {editorError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">DHIS2 UID *</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    disabled={isEditingExisting}
                    value={editorUnit.id}
                    onChange={(e) => setEditorUnit({ ...editorUnit, id: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 font-mono disabled:bg-slate-100 disabled:text-slate-500"
                    placeholder="e.g. ZM_FAC_001"
                  />
                  {!isEditingExisting && (
                    <button
                      type="button"
                      onClick={() => setEditorUnit({ ...editorUnit, id: generateDhis2Uid() })}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Gen
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">HMIS / Facility Code</label>
                <input
                  type="text"
                  value={editorUnit.code || ''}
                  onChange={(e) => setEditorUnit({ ...editorUnit, code: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  placeholder="e.g. KAS-RHC"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editorUnit.name}
                  onChange={(e) => setEditorUnit({ ...editorUnit, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  placeholder="e.g. Kasakula Rural Health Centre"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Short Name</label>
                <input
                  type="text"
                  value={editorUnit.shortName || ''}
                  onChange={(e) => setEditorUnit({ ...editorUnit, shortName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  placeholder="e.g. Kasakula RHC"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Hierarchy Level *</label>
                <select
                  value={editorUnit.level}
                  onChange={(e) => {
                    const nextLevel = Number(e.target.value) as OrgUnitLevel;
                    setEditorUnit({
                      ...editorUnit,
                      level: nextLevel,
                      parentId: nextLevel === 1 ? '' : editorUnit.parentId,
                      unitType: ORG_UNIT_LEVEL_META[nextLevel].defaultType,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value={1}>Level 1 · National</option>
                  <option value={2}>Level 2 · Province</option>
                  <option value={3}>Level 3 · District (DHO)</option>
                  <option value={4}>Level 4 · Health Facility</option>
                  <option value={5}>Level 5 · Outreach Post / Village</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Parent Unit</label>
                <select
                  disabled={editorUnit.level === 1}
                  value={editorUnit.level === 1 ? '' : editorUnit.parentId}
                  onChange={(e) => setEditorUnit({ ...editorUnit, parentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100"
                >
                  <option value="">{editorUnit.level === 1 ? 'None (Root)' : 'Select parent...'}</option>
                  {units
                    .filter(
                      (u) =>
                        u.id !== editorUnit.id &&
                        (u.level < editorUnit.level || (u.level === 5 && editorUnit.level === 5))
                    )
                    .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name))
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        [L{u.level}] {u.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Unit Type</label>
                <select
                  value={editorUnit.unitType || ORG_UNIT_LEVEL_META[editorUnit.level].defaultType}
                  onChange={(e) =>
                    setEditorUnit({
                      ...editorUnit,
                      unitType: e.target.value as OrgUnitNode['unitType'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="National">National</option>
                  <option value="Province">Province</option>
                  <option value="District">District</option>
                  <option value="Health Facility">Health Facility</option>
                  <option value="Outreach Post">Outreach Post</option>
                  <option value="Village">Village</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Opening Date</label>
                <input
                  type="date"
                  value={editorUnit.openingDate || ''}
                  onChange={(e) => setEditorUnit({ ...editorUnit, openingDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catchment Population
                </label>
                <input
                  type="number"
                  min={0}
                  value={editorUnit.population ?? ''}
                  onChange={(e) =>
                    setEditorUnit({
                      ...editorUnit,
                      population: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  placeholder="e.g. 640"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={editorUnit.lat ?? ''}
                  onChange={(e) =>
                    setEditorUnit({
                      ...editorUnit,
                      lat: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  placeholder="-10.2140"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={editorUnit.lng ?? ''}
                  onChange={(e) =>
                    setEditorUnit({
                      ...editorUnit,
                      lng: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  placeholder="31.1835"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={editorUnit.active}
                onChange={(e) => setEditorUnit({ ...editorUnit, active: e.target.checked })}
                className="rounded border-slate-300 text-[#0F4C5C]"
              />
              <span>Active Organisation Unit (included in DHIS2/HMIS reporting)</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditorUnit(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0b3a46]"
              >
                {isEditingExisting ? 'Save Changes' : 'Add Organisation Unit'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* IMPORT METADATA MODAL */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-3xl w-full p-5 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Import DHIS2 / HMIS Organisation Unit Metadata
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload or paste DHIS2 metadata JSON (<code>organisationUnits</code>) or CSV. Every
                  record is validated before committing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-semibold text-slate-700">Import mode:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => {
                      setImportMode('merge');
                      if (importText.trim()) handleRunPreview(importText, 'merge');
                    }}
                  />
                  <span>Merge (add/update UIDs)</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => {
                      setImportMode('replace');
                      if (importText.trim()) handleRunPreview(importText, 'replace');
                    }}
                  />
                  <span className="text-rose-700 font-medium">Replace entire tree</span>
                </label>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setImportText(SAMPLE_DHIS2_IMPORT);
                    handleRunPreview(SAMPLE_DHIS2_IMPORT, importMode);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Load Sample JSON
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerTextDownload(
                      'aura_orgunit_import_template.csv',
                      buildCsvTemplate(),
                      'text/csv'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  CSV Template
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv,application/json,text/csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl border-2 border-dashed border-[#0F4C5C]/40 bg-teal-50/50 text-[#0F4C5C] text-xs font-bold hover:bg-teal-50 flex items-center gap-2"
              >
                <Upload className="w-4 h-4" />
                <span>Choose .json or .csv File (max 5 MB)</span>
              </button>
              <span className="text-[11px] text-slate-500">or paste raw metadata below</span>
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={7}
              placeholder='Paste DHIS2 JSON ({ "organisationUnits": [...] }) or CSV rows with header: id,name,shortName,code,level,parentId,unitType,openingDate,lat,lng,population,active'
              className="w-full p-3 rounded-xl border border-slate-200 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-[#0F4C5C]/25"
            />

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleRunPreview(importText, importMode)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900"
              >
                Validate &amp; Preview
              </button>
              {importPreview && (
                <div className="flex items-center gap-3 text-xs font-semibold">
                  <span className="text-slate-600">
                    Format: <strong className="uppercase">{importPreview.format}</strong>
                  </span>
                  <span className="text-emerald-700">
                    {importPreview.parsedUnits.length} parsed
                  </span>
                  {importPreview.warningCount > 0 && (
                    <span className="text-amber-700">
                      {importPreview.warningCount} warning(s)
                    </span>
                  )}
                  {importPreview.errorCount > 0 && (
                    <span className="text-rose-700">{importPreview.errorCount} error(s)</span>
                  )}
                </div>
              )}
            </div>

            {/* Validation Preview */}
            {importPreview && (
              <div className="space-y-3 pt-2 border-t border-slate-200">
                {importPreview.issues.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {importPreview.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className={`text-[11px] px-3 py-2 rounded-lg border ${
                          issue.severity === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-800'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        <strong className="uppercase">{issue.severity}</strong>
                        {issue.rowIndex > 0 ? ` (Row ${issue.rowIndex})` : ''}
                        {issue.uid ? ` [${issue.uid}]` : ''}: {issue.message}
                      </div>
                    ))}
                  </div>
                )}

                {importPreview.parsedUnits.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                        <tr>
                          <th className="py-2 px-2.5 font-bold">Level</th>
                          <th className="py-2 px-2.5 font-bold">UID</th>
                          <th className="py-2 px-2.5 font-bold">Name</th>
                          <th className="py-2 px-2.5 font-bold">Code</th>
                          <th className="py-2 px-2.5 font-bold">Parent</th>
                          <th className="py-2 px-2.5 font-bold">Active</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {importPreview.parsedUnits.map((u) => (
                          <tr key={u.id}>
                            <td className="py-1.5 px-2.5 font-bold">L{u.level}</td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-600">{u.id}</td>
                            <td className="py-1.5 px-2.5 font-medium text-slate-900">{u.name}</td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-500">
                              {u.code || '—'}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-slate-500">
                              {u.parentId || 'Root'}
                            </td>
                            <td className="py-1.5 px-2.5">{u.active ? 'Yes' : 'No'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  !importPreview ||
                  importPreview.errorCount > 0 ||
                  importPreview.parsedUnits.length === 0
                }
                onClick={handleApplyImport}
                className="px-4 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0b3a46] disabled:opacity-40"
              >
                Apply Import ({importPreview?.parsedUnits.length || 0} units)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INLINE DELETE CONFIRMATION */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Delete Organisation Unit?</h3>
            <p className="text-xs text-slate-600">
              Remove <strong>{deleteCandidate.name}</strong> (
              <span className="font-mono">{deleteCandidate.id}</span>)? Child units must be moved
              or removed first.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
              >
                Delete Unit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INLINE RESET CONFIRMATION */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Reset to Default Seed?</h3>
            <p className="text-xs text-slate-600">
              This replaces your local draft with the starter Zambia → Northern Province → Kasama
              DHO → Kasakula RHC hierarchy. Cloud DB stays untouched until you click Publish.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetSeed}
                className="px-3.5 py-2 rounded-xl bg-[#0F4C5C] text-white text-xs font-bold hover:bg-[#0b3a46]"
              >
                Reset Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
