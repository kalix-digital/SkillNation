'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VersionHistory, type VersionRow } from '@/components/studio/version-history';
import { exportDesignPdf, exportDesignRaster, type ExportFormat, type ExportScale } from '@/components/studio/studio-export';
import {
  DocumentHistory,
  addImageLayer,
  addShapeLayer,
  addTextLayer,
  deleteLayer,
  duplicateLayer,
  getCanvas,
  getLayers,
  isLayerEditable,
  layerBounds,
  moveLayer,
  renderDocument,
  reorderLayer,
  resizeLayer,
  updateLayer,
  type StudioAsset,
  type StudioDesignDocument,
  type StudioFont,
  type StudioLayer,
} from '@/modules/studio/client';

/**
 * P16-3 editable canvas (SN-FS-STU-001 F03–F05, SN-DSS-001 §4, SN-API-173).
 *
 * The canvas draws the canonical renderer markup; the overlay binds layer geometry to selection,
 * drag and resize. Locked and protected layers are read-only here. Undo/redo stores document
 * states, never screenshots. Edits autosave as a new immutable version through the existing
 * version API after a short idle.
 */

export type EditorAsset = StudioAsset & { signedUrl?: string | null };

type Props = {
  projectId: string;
  title: string;
  projectMode: string;
  initialDocument: StudioDesignDocument;
  initialVersionId: string | null;
  initialVersions: VersionRow[];
  initialAssets: EditorAsset[];
  initialAssetUrls: Record<string, string>;
  initialRegions: RegionRow[];
  fonts: StudioFont[];
};

type RightTab = 'create' | 'reference' | 'analyse' | 'consult' | 'edit' | 'properties' | 'versions' | 'assets';
type RegionClass = 'editable' | 'protected' | 'optional';
type RegionRow = {
  id: string;
  elementId: string | null;
  assetId: string | null;
  class: RegionClass;
  shape: 'rect' | 'polygon';
  geometry: Record<string, unknown>;
};
type EditTarget = { elementId: string; name: string; reason: string };
type EditApplied = { elementId: string; layerName: string; field: string; value: string | number | null };
type EditFlag = { id: string; kind: string; target: string; fields: string[]; message: string };
type EditSuggestion = { elementId: string; suggestion: string };
type ReferenceRole = 'layout' | 'colour' | 'typography' | 'photo' | 'decoration';
const REFERENCE_ROLES: { id: ReferenceRole; label: string }[] = [
  { id: 'layout', label: 'Layout' },
  { id: 'colour', label: 'Colour' },
  { id: 'typography', label: 'Typography' },
  { id: 'photo', label: 'Photo' },
  { id: 'decoration', label: 'Decoration' },
];
type GeneratedCheck = { id: string; label: string; status: 'pass' | 'warn' | 'fail'; detail: string };
type GeneratedReport = { passed: boolean; aiAssisted: true; checks: GeneratedCheck[]; unresolvedWarnings: string[] };
type ReviewReport = {
  kind: string;
  title: string;
  overview: string;
  sections: { id: string; label: string; summary: string; strengths: string[]; suggestions: string[] }[];
  priorities: string[];
  aiAssisted: true;
  edited: false;
  limits: string[];
};
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const INPUT =
  'w-full rounded-lg border border-white/15 bg-surface-base/70 px-2 py-1.5 text-xs text-ink-primary focus:border-violet-accent focus:outline-none disabled:opacity-50';
const LABEL = 'block text-[11px] font-semibold uppercase tracking-wide text-ink-muted';
const BTN =
  'rounded-full border border-white/20 px-3 py-1.5 text-xs font-semibold text-ink-primary hover:bg-surface-overlay disabled:opacity-50';

function num(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function textValue(layer: StudioLayer, key: string, fallback = ''): string {
  const value = layer[key];
  return typeof value === 'string' ? value : fallback;
}

function colourValue(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

function newId(): string {
  return crypto.randomUUID();
}

function ReportView({ report }: { report: ReviewReport }) {
  return (
    <div className="rounded-xl border border-white/10 p-2">
      <p className="font-semibold text-ink-primary">{report.title} · AI-assisted</p>
      <p className="mt-1 text-ink-secondary">{report.overview}</p>
      <div className="mt-2 space-y-2">
        {report.sections.map((section) => (
          <div key={section.id} className="rounded-lg border border-white/10 p-2">
            <p className="font-semibold text-ink-primary">{section.label}</p>
            <p className="mt-0.5 text-ink-secondary">{section.summary}</p>
            {section.strengths.length > 0 ? (
              <div className="mt-1">
                <p className="font-semibold text-emerald-200">Strengths</p>
                <ul className="list-disc pl-4 text-ink-secondary">
                  {section.strengths.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {section.suggestions.length > 0 ? (
              <div className="mt-1">
                <p className="font-semibold text-amber-200">Suggestions</p>
                <ul className="list-disc pl-4 text-ink-secondary">
                  {section.suggestions.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {report.priorities.length > 0 ? (
        <div className="mt-2">
          <p className="font-semibold text-ink-primary">Priorities</p>
          <ol className="list-decimal pl-4 text-ink-secondary">
            {report.priorities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </div>
      ) : null}
      <ul className="mt-2 list-disc pl-4 text-ink-muted">
        {report.limits.map((limit) => (
          <li key={limit}>{limit}</li>
        ))}
      </ul>
    </div>
  );
}

export function StudioEditor({
  projectId,
  title,
  projectMode,
  initialDocument,
  initialVersionId,
  initialVersions,
  initialAssets,
  initialAssetUrls,
  initialRegions,
  fonts,
}: Props) {
  const historyRef = useRef<DocumentHistory>(new DocumentHistory(initialDocument));
  const docRef = useRef<StudioDesignDocument>(initialDocument);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const [doc, setDoc] = useState<StudioDesignDocument>(initialDocument);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.5);
  const [rightTab, setRightTab] = useState<RightTab>(
    projectMode === 'create'
      ? 'create'
      : projectMode === 'reference'
        ? 'reference'
        : projectMode === 'analyse'
          ? 'analyse'
          : projectMode === 'consult'
            ? 'consult'
            : projectMode === 'edit'
              ? 'edit'
              : 'properties',
  );
  const [versions, setVersions] = useState<VersionRow[]>(initialVersions);
  const [currentVersionId, setCurrentVersionId] = useState<string | null>(initialVersionId);
  const [assets, setAssets] = useState<EditorAsset[]>(initialAssets);
  const [assetUrls, setAssetUrls] = useState<Record<string, string>>(initialAssetUrls);
  const [dirty, setDirty] = useState(initialVersionId === null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [compareId, setCompareId] = useState('');
  const [compareDoc, setCompareDoc] = useState<StudioDesignDocument | null>(null);
  const [compareBusy, setCompareBusy] = useState(false);
  const [exportScale, setExportScale] = useState<ExportScale>(1);
  const [exportBusy, setExportBusy] = useState<ExportFormat | null>(null);
  const [uploadRights, setUploadRights] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [brief, setBrief] = useState('');
  const [refRoles, setRefRoles] = useState<Record<string, ReferenceRole | ''>>({});
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genNotice, setGenNotice] = useState<string | null>(null);
  const [genQuestions, setGenQuestions] = useState<{ field: string; question: string }[]>([]);
  const [genReport, setGenReport] = useState<GeneratedReport | null>(null);
  const [analysisAssetId, setAnalysisAssetId] = useState('');
  const [analysisFocus, setAnalysisFocus] = useState('');
  const [analysisBusy, setAnalysisBusy] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisReport, setAnalysisReport] = useState<ReviewReport | null>(null);
  const [consultQuestion, setConsultQuestion] = useState('');
  const [consultAssetId, setConsultAssetId] = useState('');
  const [consultBusy, setConsultBusy] = useState(false);
  const [consultError, setConsultError] = useState<string | null>(null);
  const [consultReport, setConsultReport] = useState<ReviewReport | null>(null);
  const [regions, setRegions] = useState<RegionRow[]>(initialRegions);
  const [regionElementId, setRegionElementId] = useState('');
  const [regionClass, setRegionClass] = useState<RegionClass>('protected');
  const [regionX, setRegionX] = useState('0.1');
  const [regionY, setRegionY] = useState('0.1');
  const [regionW, setRegionW] = useState('0.4');
  const [regionH, setRegionH] = useState('0.1');
  const [regionBusy, setRegionBusy] = useState(false);
  const [regionError, setRegionError] = useState<string | null>(null);
  const [regionNotice, setRegionNotice] = useState<string | null>(null);
  const [editInstruction, setEditInstruction] = useState('');
  const [editAssetId, setEditAssetId] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [editAccepting, setEditAccepting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const [editApplied, setEditApplied] = useState<EditApplied[]>([]);
  const [editSuggestions, setEditSuggestions] = useState<EditSuggestion[]>([]);
  const [editBlocked, setEditBlocked] = useState<EditTarget[]>([]);
  const [editFlags, setEditFlags] = useState<EditFlag[]>([]);
  const [editPending, setEditPending] = useState<StudioDesignDocument | null>(null);
  const [editReport, setEditReport] = useState<GeneratedReport | null>(null);
  const [confirmOptional, setConfirmOptional] = useState<Record<string, boolean>>({});
  const [confirmProtected, setConfirmProtected] = useState<Record<string, boolean>>({});

  const dragRef = useRef<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
    startDoc: StudioDesignDocument;
  } | null>(null);

  const fontsById = useMemo(() => new Map(fonts.map((font) => [font.id, font])), [fonts]);

  const saveDocument = useCallback(
    async (note: string, documentToSave: StudioDesignDocument): Promise<boolean> => {
      setSaveState('saving');
      setError(null);
      try {
        const response = await fetch(`/api/v1/studio/projects/${projectId}/versions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ document: documentToSave, note }),
        });
        const body = (await response.json().catch(() => null)) as {
          data?: VersionRow;
          error?: { message?: string };
        } | null;
        if (!response.ok || !body?.data) {
          setSaveState('error');
          setError(body?.error?.message ?? 'The version could not be saved.');
          return false;
        }
        const meta = body.data;
        setVersions((previous) => (previous.some((item) => item.id === meta.id) ? previous : [meta, ...previous]));
        setCurrentVersionId(meta.id);
        setDirty(JSON.stringify(docRef.current) !== JSON.stringify(documentToSave));
        setSaveState('saved');
        return true;
      } catch {
        setSaveState('error');
        setError('The version could not be saved. Check your connection and try again.');
        return false;
      }
    },
    [projectId],
  );

  const scheduleAutosave = useCallback(
    (next: StudioDesignDocument) => {
      setDirty(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        void saveDocument('Autosave', docRef.current);
      }, 3000);
    },
    [saveDocument],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  // A server refresh (for example restore from version history) resets the editor.
  useEffect(() => {
    historyRef.current.reset(initialDocument);
    docRef.current = initialDocument;
    setDoc(initialDocument);
    setCanUndo(false);
    setCanRedo(false);
    setDirty(initialVersionId === null);
    setCurrentVersionId(initialVersionId);
    setVersions(initialVersions);
    setSelectedId(null);
    setSaveState('idle');
    setError(null);
  }, [initialDocument, initialVersionId, initialVersions]);

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyRef.current.canUndo);
    setCanRedo(historyRef.current.canRedo);
  }, []);

  const commit = useCallback(
    (next: StudioDesignDocument) => {
      historyRef.current.commit(next);
      const present = historyRef.current.present;
      docRef.current = present;
      setDoc(present);
      syncHistoryFlags();
      scheduleAutosave(present);
    },
    [scheduleAutosave, syncHistoryFlags],
  );

  const applyTransient = useCallback(
    (next: StudioDesignDocument) => {
      docRef.current = next;
      setDoc(next);
      scheduleAutosave(next);
    },
    [scheduleAutosave],
  );

  const commitCurrent = useCallback(() => {
    if (JSON.stringify(historyRef.current.present) === JSON.stringify(docRef.current)) return;
    historyRef.current.commit(docRef.current);
    syncHistoryFlags();
  }, [syncHistoryFlags]);

  const undo = useCallback(() => {
    commitCurrent();
    const next = historyRef.current.undo();
    docRef.current = next;
    setDoc(next);
    syncHistoryFlags();
    scheduleAutosave(next);
  }, [commitCurrent, scheduleAutosave, syncHistoryFlags]);

  const redo = useCallback(() => {
    commitCurrent();
    const next = historyRef.current.redo();
    docRef.current = next;
    setDoc(next);
    syncHistoryFlags();
    scheduleAutosave(next);
  }, [commitCurrent, scheduleAutosave, syncHistoryFlags]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  const layers = useMemo(
    () => [...getLayers(doc)].sort((a, b) => num(a.z, 0) - num(b.z, 0)),
    [doc],
  );
  const selectedLayer = layers.find((layer) => layer.id === selectedId) ?? null;
  const selectedEditable = selectedLayer ? isLayerEditable(selectedLayer) : false;
  const canvas = getCanvas(doc);
  const rendered = useMemo(() => renderDocument(doc, { fonts, assetUrls }), [doc, fonts, assetUrls]);
  const compareRendered = useMemo(
    () => (compareDoc ? renderDocument(compareDoc, { fonts, assetUrls }) : null),
    [compareDoc, fonts, assetUrls],
  );

  // Compare: load the chosen version's document on demand.
  useEffect(() => {
    if (!compareId) {
      setCompareDoc(null);
      setCompareBusy(false);
      return;
    }
    let cancelled = false;
    setCompareBusy(true);
    fetch(`/api/v1/studio/projects/${projectId}/versions?versionId=${encodeURIComponent(compareId)}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as {
          data?: { document?: StudioDesignDocument };
          error?: { message?: string };
        } | null;
        if (cancelled) return;
        if (!response.ok || !body?.data?.document) {
          setError(body?.error?.message ?? 'That version could not be loaded for compare.');
          setCompareDoc(null);
        } else {
          setCompareDoc(body.data.document);
        }
        setCompareBusy(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError('That version could not be loaded for compare.');
        setCompareBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [compareId, projectId]);

  async function saveNow() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    commitCurrent();
    setNotice(null);
    const ok = await saveDocument('Manual save', docRef.current);
    if (ok) setNotice(`Saved as version ${versions.length + 1 >= 1 ? '' : ''}in version history.`);
  }

  function fitZoom() {
    const available = (viewportRef.current?.clientWidth ?? 720) - 32;
    setZoom(Math.max(0.1, Math.min(1, available / canvas.width)));
  }

  function selectLayer(layerId: string) {
    setSelectedId(layerId);
    setRightTab('properties');
  }

  function patchSelected(patch: Record<string, unknown>) {
    if (!selectedLayer) return;
    applyTransient(updateLayer(docRef.current, selectedLayer.id, patch));
  }

  function patchCanvas(patch: Record<string, unknown>) {
    applyTransient({ ...docRef.current, canvas: { ...getCanvas(docRef.current), ...patch } });
  }

  function onLayerPointerDown(event: React.PointerEvent<HTMLDivElement>, layer: StudioLayer) {
    selectLayer(layer.id);
    if (!isLayerEditable(layer)) return;
    const bounds = layerBounds(layer);
    dragRef.current = {
      id: layer.id,
      mode: 'move',
      startX: event.clientX,
      startY: event.clientY,
      startWidth: bounds.width,
      startHeight: bounds.height,
      startDoc: docRef.current,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function onResizePointerDown(event: React.PointerEvent<HTMLButtonElement>, layer: StudioLayer) {
    if (!isLayerEditable(layer)) return;
    const bounds = layerBounds(layer);
    dragRef.current = {
      id: layer.id,
      mode: 'resize',
      startX: event.clientX,
      startY: event.clientY,
      startWidth: bounds.width,
      startHeight: bounds.height,
      startDoc: docRef.current,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.stopPropagation();
    event.preventDefault();
  }

  function onPointerMove(event: React.PointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (event.clientX - drag.startX) / zoom;
    const dy = (event.clientY - drag.startY) / zoom;
    const next =
      drag.mode === 'move'
        ? moveLayer(drag.startDoc, drag.id, dx, dy)
        : resizeLayer(drag.startDoc, drag.id, drag.startWidth + dx, drag.startHeight + dy);
    docRef.current = next;
    setDoc(next);
  }

  function onPointerUp() {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (docRef.current !== drag.startDoc) {
      historyRef.current.commit(docRef.current);
      syncHistoryFlags();
      scheduleAutosave(docRef.current);
    }
  }

  async function handleExport(format: ExportFormat) {
    if (exportBusy) return;
    setError(null);
    setNotice(null);
    setExportBusy(format);
    try {
      if (dirty || !currentVersionId) {
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        const ok = await saveDocument('Autosave before export', docRef.current);
        if (!ok) return;
      }
      const target = docRef.current;
      if (format === 'pdf') {
        await exportDesignPdf(target, { title, fonts, assetUrls });
        setNotice('PDF print view opened. Choose "Save as PDF" in the print dialog.');
      } else {
        await exportDesignRaster(target, { title, fonts, assetUrls, scale: exportScale, format });
        setNotice(`${format.toUpperCase()} exported at ${exportScale}×.`);
      }
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'The export could not be created.');
    } finally {
      setExportBusy(null);
    }
  }

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploadBusy) return;
    if (!uploadRights) {
      setError('Confirm that you own the image or have permission to use it before uploading.');
      return;
    }
    setUploadBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('kind', 'upload');
      form.append('rightsAttested', 'true');
      const response = await fetch(`/api/v1/studio/projects/${projectId}/assets`, { method: 'POST', body: form });
      const body = (await response.json().catch(() => null)) as {
        data?: { asset?: EditorAsset; signedUrl?: { url?: string } | null };
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.data?.asset) {
        setError(body?.error?.message ?? 'The image could not be uploaded.');
        return;
      }
      const asset = body.data.asset;
      const url = body.data.signedUrl?.url ?? null;
      setAssets((previous) => [{ ...asset, signedUrl: url }, ...previous]);
      if (url) setAssetUrls((previous) => ({ ...previous, [asset.id]: url }));
      setNotice('Image uploaded. Add it to the canvas from the Assets tab.');
    } catch {
      setError('The image could not be uploaded. Check your connection and try again.');
    } finally {
      setUploadBusy(false);
    }
  }

  async function generateFromBrief() {
    if (genBusy) return;
    setGenBusy(true);
    setGenError(null);
    setGenNotice(null);
    setGenQuestions([]);
    setGenReport(null);
    try {
      const references = Object.entries(refRoles)
        .filter((entry): entry is [string, ReferenceRole] => Boolean(entry[1]))
        .map(([assetId, role]) => ({ assetId, role }));
      const payload =
        projectMode === 'reference' ? { brief, references } : { brief };
      const response = await fetch(`/api/v1/studio/projects/${projectId}/generate`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': crypto.randomUUID(),
        },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: {
          job?: { status?: string; errorCode?: string | null; resultVersionId?: string | null; result?: { qualityReport?: GeneratedReport; clarifyingQuestions?: { field: string; question: string }[] } | null };
          clarifyingQuestions?: { field: string; question: string }[];
          version?: { id?: string } | null;
          qualityReport?: GeneratedReport | null;
        };
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.data?.job) {
        setGenError(body?.error?.message ?? 'The design could not be created. Please try again.');
        return;
      }
      const questions = body.data.clarifyingQuestions ?? body.data.job.result?.clarifyingQuestions ?? [];
      if (questions.length > 0) {
        setGenQuestions(questions);
        setGenNotice('The brief is missing critical facts. Answer the questions in your brief and generate again.');
        return;
      }
      const report = body.data.qualityReport ?? body.data.job.result?.qualityReport ?? null;
      if (report) setGenReport(report);
      const versionId = body.data.version?.id ?? body.data.job.resultVersionId ?? null;
      if (body.data.job.status !== 'succeeded' || !versionId) {
        setGenError('The design was not delivered. No credits were charged.');
        return;
      }
      const versionResponse = await fetch(
        `/api/v1/studio/projects/${projectId}/versions?versionId=${encodeURIComponent(versionId)}`,
      );
      const versionBody = (await versionResponse.json().catch(() => null)) as {
        data?: { document?: StudioDesignDocument };
      } | null;
      if (!versionResponse.ok || !versionBody?.data?.document) {
        setGenError('The generated version could not be loaded. Reload the page to see it.');
        return;
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const nextDocument = versionBody.data.document;
      historyRef.current = new DocumentHistory(nextDocument);
      docRef.current = nextDocument;
      setDoc(nextDocument);
      setSelectedId(null);
      setCurrentVersionId(versionId);
      setDirty(false);
      setSaveState('idle');
      syncHistoryFlags();
      const listResponse = await fetch(`/api/v1/studio/projects/${projectId}/versions`);
      const listBody = (await listResponse.json().catch(() => null)) as {
        data?: { id: string; version: number; note: string | null; createdAt: string; documentHash: string }[];
      } | null;
      if (listResponse.ok && Array.isArray(listBody?.data)) {
        setVersions(
          listBody.data.map((item) => ({
            id: item.id,
            version: item.version,
            note: item.note,
            createdAt: item.createdAt,
            documentHash: item.documentHash,
          })),
        );
      }
      setGenNotice('AI-assisted design created as a new editable version. Check the quality report and edit any layer.');
    } catch {
      setGenError('The design could not be created. Check your connection and try again.');
    } finally {
      setGenBusy(false);
    }
  }

  async function runReview(mode: 'analyse' | 'consult') {
    if (mode === 'analyse' ? analysisBusy : consultBusy) return;
    const setBusy = mode === 'analyse' ? setAnalysisBusy : setConsultBusy;
    const setReviewError = mode === 'analyse' ? setAnalysisError : setConsultError;
    const setReport = mode === 'analyse' ? setAnalysisReport : setConsultReport;
    setBusy(true);
    setReviewError(null);
    setReport(null);
    try {
      const payload =
        mode === 'analyse'
          ? { mode, assetId: analysisAssetId || undefined, question: analysisFocus.trim() || undefined }
          : { mode, assetId: consultAssetId || undefined, question: consultQuestion.trim() };
      const response = await fetch(`/api/v1/studio/projects/${projectId}/analyze`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: {
          job?: { status?: string; result?: { report?: ReviewReport } | null };
          report?: ReviewReport | null;
        };
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.data?.job) {
        setReviewError(body?.error?.message ?? 'The report could not be produced. Please try again.');
        return;
      }
      const report = body.data.report ?? body.data.job.result?.report ?? null;
      if (body.data.job.status !== 'succeeded' || !report) {
        setReviewError('The report was not delivered. No credits were charged.');
        return;
      }
      setReport(report);
    } catch {
      setReviewError('The report could not be produced. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  async function persistRegions(next: RegionRow[]): Promise<boolean> {
    setRegionError(null);
    setRegionNotice(null);
    try {
      const response = await fetch(`/api/v1/studio/projects/${projectId}/regions`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          regions: next.map((region) => ({
            elementId: region.elementId,
            assetId: region.assetId,
            class: region.class,
            shape: region.shape,
            geometry: region.geometry,
          })),
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: { regions?: RegionRow[] };
        error?: { message?: string };
      } | null;
      if (!response.ok || !body?.data?.regions) {
        setRegionError(body?.error?.message ?? 'The protection regions could not be saved.');
        return false;
      }
      setRegions(
        body.data.regions.map((region) => ({
          id: region.id,
          elementId: region.elementId,
          assetId: region.assetId,
          class: region.class,
          shape: region.shape,
          geometry: region.geometry,
        })),
      );
      setRegionNotice('Protection regions saved. Protected wins over Optional and Editable on overlap.');
      return true;
    } catch {
      setRegionError('The protection regions could not be saved. Check your connection and try again.');
      return false;
    }
  }

  async function saveRegionFromForm() {
    if (regionBusy) return;
    setRegionBusy(true);
    if (regionElementId && (!currentVersionId || dirty)) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      commitCurrent();
      const saved = await saveDocument('Saved before protection regions', docRef.current);
      if (!saved) {
        setRegionBusy(false);
        return;
      }
    }
    const next: RegionRow[] = regionElementId
      ? [
          ...regions.filter((region) => region.elementId !== regionElementId),
          {
            id: 'pending',
            elementId: regionElementId,
            assetId: null,
            class: regionClass,
            shape: 'rect',
            geometry: { x: 0, y: 0, width: 1, height: 1 },
          },
        ]
      : [
          ...regions,
          {
            id: 'pending',
            elementId: null,
            assetId: null,
            class: regionClass,
            shape: 'rect',
            geometry: { x: Number(regionX), y: Number(regionY), width: Number(regionW), height: Number(regionH) },
          },
        ];
    await persistRegions(next);
    setRegionBusy(false);
  }

  async function deleteRegion(regionId: string) {
    if (regionBusy) return;
    setRegionBusy(true);
    await persistRegions(regions.filter((region) => region.id !== regionId));
    setRegionBusy(false);
  }

  async function loadVersionIntoEditor(versionId: string): Promise<boolean> {
    const versionResponse = await fetch(
      `/api/v1/studio/projects/${projectId}/versions?versionId=${encodeURIComponent(versionId)}`,
    );
    const versionBody = (await versionResponse.json().catch(() => null)) as {
      data?: { document?: StudioDesignDocument };
    } | null;
    if (!versionResponse.ok || !versionBody?.data?.document) return false;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const nextDocument = versionBody.data.document;
    historyRef.current = new DocumentHistory(nextDocument);
    docRef.current = nextDocument;
    setDoc(nextDocument);
    setSelectedId(null);
    setCurrentVersionId(versionId);
    setDirty(false);
    setSaveState('idle');
    syncHistoryFlags();
    const listResponse = await fetch(`/api/v1/studio/projects/${projectId}/versions`);
    const listBody = (await listResponse.json().catch(() => null)) as {
      data?: { id: string; version: number; note: string | null; createdAt: string; documentHash: string }[];
    } | null;
    if (listResponse.ok && Array.isArray(listBody?.data)) {
      setVersions(
        listBody.data.map((item) => ({
          id: item.id,
          version: item.version,
          note: item.note,
          createdAt: item.createdAt,
          documentHash: item.documentHash,
        })),
      );
    }
    return true;
  }

  async function runPrecisionEdit() {
    if (editBusy) return;
    setEditBusy(true);
    setEditError(null);
    setEditNotice(null);
    setEditApplied([]);
    setEditSuggestions([]);
    setEditBlocked([]);
    setEditFlags([]);
    setEditPending(null);
    setEditReport(null);
    try {
      const payload = {
        instruction: editInstruction.trim(),
        assetId: editAssetId || undefined,
        confirmOptional: Object.keys(confirmOptional).filter((id) => confirmOptional[id]),
        confirmProtected: Object.keys(confirmProtected).filter((id) => confirmProtected[id]),
      };
      const response = await fetch(`/api/v1/studio/projects/${projectId}/edit`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        data?: {
          job?: { status?: string; errorCode?: string | null; resultVersionId?: string | null };
          version?: { id?: string } | null;
          qualityReport?: GeneratedReport | null;
          applied?: EditApplied[];
          optionalSuggestions?: EditSuggestion[];
          blockedProtected?: EditTarget[];
          diffFlags?: EditFlag[];
          pendingDocument?: StudioDesignDocument | null;
        };
        error?: { message?: string };
      } | null;
      const data = body?.data;
      const job = data?.job;
      if (!response.ok || !data || !job) {
        setEditError(body?.error?.message ?? 'The edit could not be started. Please try again.');
        return;
      }
      setEditApplied(data.applied ?? []);
      setEditSuggestions(data.optionalSuggestions ?? []);
      setEditBlocked(data.blockedProtected ?? []);
      setEditFlags(data.diffFlags ?? []);
      if (data.qualityReport) setEditReport(data.qualityReport);
      if (job.status === 'failed') {
        if (job.errorCode === 'protected_target') {
          setEditNotice(
            'A Protected or locked element was targeted. Tick "Authorise protected" for it and run the edit again, or reclassify it as Editable in Protection regions.',
          );
          return;
        }
        if (job.errorCode === 'confirmation_required') {
          setEditNotice(
            'Optional elements were suggested only and not applied. Tick "Confirm optional" for the element and run the edit again.',
          );
          return;
        }
        setEditError(
          job.errorCode === 'no_change'
            ? 'The instruction produced no authorised change. No credits were charged.'
            : 'The edit was not delivered. No credits were charged.',
        );
        return;
      }
      if (job.status !== 'succeeded') {
        setEditError('The edit was not delivered. No credits were charged.');
        return;
      }
      if (data.pendingDocument && (data.diffFlags?.length ?? 0) > 0) {
        setEditPending(data.pendingDocument);
        setEditNotice('Changes outside the authorised regions were flagged. Nothing is saved until you accept the flagged result.');
        return;
      }
      const versionId = data.version?.id ?? job.resultVersionId ?? null;
      if (!versionId) {
        setEditError('The edit was not saved. Reload the page to check version history.');
        return;
      }
      const loaded = await loadVersionIntoEditor(versionId);
      if (!loaded) {
        setEditError('The edited version could not be loaded. Reload the page to see it.');
        return;
      }
      setEditNotice('AI-assisted precision edit saved as a new version. Only authorised Editable layers changed.');
    } catch {
      setEditError('The edit could not be completed. Check your connection and try again.');
    } finally {
      setEditBusy(false);
    }
  }

  async function acceptFlaggedEdit() {
    if (!editPending || editAccepting) return;
    setEditAccepting(true);
    setEditError(null);
    const flagNote = editFlags.map((flag) => flag.message).join(' ').slice(0, 300);
    const note = `Accepted Mode 3 edit with ${editFlags.length} diff flag(s): ${flagNote}`.slice(0, 500);
    const saved = await saveDocument(note, editPending);
    if (saved) {
      historyRef.current = new DocumentHistory(editPending);
      docRef.current = editPending;
      setDoc(editPending);
      setSelectedId(null);
      setDirty(false);
      syncHistoryFlags();
      setEditPending(null);
      setEditNotice('Flagged result accepted and saved as a new version with the diff flags in the version note.');
    }
    setEditAccepting(false);
  }

  const modeTab: RightTab | null =
    projectMode === 'create'
      ? 'create'
      : projectMode === 'reference'
        ? 'reference'
        : projectMode === 'analyse'
          ? 'analyse'
          : projectMode === 'consult'
            ? 'consult'
            : projectMode === 'edit'
              ? 'edit'
              : null;
  const panelTabs: RightTab[] = [...(modeTab ? [modeTab] : []), 'properties', 'versions', 'assets'];
  const reviewAssets = assets.filter((asset) => asset.kind === 'upload' || asset.kind === 'reference');

  const statusLabel =
    saveState === 'saving'
      ? 'Saving…'
      : saveState === 'error'
        ? 'Save failed'
        : dirty
          ? 'Unsaved changes'
          : currentVersionId
            ? 'Saved'
            : 'Not saved yet';

  return (
    <div className="mt-6 min-w-0">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-surface-raised/60 p-3">
        <button type="button" onClick={undo} disabled={!canUndo} className={BTN} title="Undo (Ctrl+Z)">
          Undo
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} className={BTN} title="Redo (Ctrl+Shift+Z)">
          Redo
        </button>
        <button
          type="button"
          onClick={saveNow}
          disabled={saveState === 'saving'}
          className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
        >
          Save version
        </button>
        <span className="text-xs text-ink-muted" aria-live="polite">
          {statusLabel}
        </span>

        <span className="mx-1 hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setZoom((value) => Math.max(0.1, Math.round((value - 0.1) * 10) / 10))} className={BTN} aria-label="Zoom out">
            −
          </button>
          <span className="min-w-[3.2rem] text-center text-xs font-semibold text-ink-primary">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((value) => Math.min(2, Math.round((value + 0.1) * 10) / 10))} className={BTN} aria-label="Zoom in">
            +
          </button>
          <button type="button" onClick={fitZoom} className={BTN}>
            Fit
          </button>
        </div>

        <span className="mx-1 hidden h-5 w-px bg-white/15 sm:block" aria-hidden="true" />

        <label className="flex items-center gap-1 text-xs text-ink-muted">
          Compare
          <select
            value={compareId}
            onChange={(event) => setCompareId(event.target.value)}
            className="rounded-lg border border-white/15 bg-surface-base/70 px-2 py-1 text-xs text-ink-primary"
          >
            <option value="">Off</option>
            {versions.map((version) => (
              <option key={version.id} value={version.id}>
                Version {version.version}
                {version.id === currentVersionId ? ' (current)' : ''}
              </option>
            ))}
          </select>
        </label>

        <div className="ml-auto flex flex-wrap items-center gap-1">
          <label className="flex items-center gap-1 text-xs text-ink-muted">
            Scale
            <select
              value={exportScale}
              onChange={(event) => setExportScale(Number(event.target.value) as ExportScale)}
              className="rounded-lg border border-white/15 bg-surface-base/70 px-2 py-1 text-xs text-ink-primary"
            >
              <option value={1}>1×</option>
              <option value={2}>2×</option>
              <option value={3}>3×</option>
            </select>
          </label>
          {(['png', 'jpg', 'pdf'] as ExportFormat[]).map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => handleExport(format)}
              disabled={exportBusy !== null}
              className={BTN}
            >
              {exportBusy === format ? 'Exporting…' : format.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-sm text-emerald-100">
          {notice}
        </p>
      ) : null}
      {rendered.warnings.length > 0 ? (
        <ul className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-100">
          {rendered.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      <div className="mt-4 grid min-w-0 gap-4 xl:grid-cols-[210px_minmax(0,1fr)_300px]">
        <aside aria-label="Layers" className="min-w-0 rounded-2xl border border-white/10 bg-surface-raised/60 p-3">
          <h2 className="text-sm font-bold text-ink-primary">Layers</h2>
          <div className="mt-2 flex flex-wrap gap-1">
            <button type="button" className={BTN} onClick={() => commit(addTextLayer(docRef.current, newId))}>
              + Text
            </button>
            <button type="button" className={BTN} onClick={() => commit(addShapeLayer(docRef.current, newId, 'rect'))}>
              + Rect
            </button>
            <button type="button" className={BTN} onClick={() => commit(addShapeLayer(docRef.current, newId, 'ellipse'))}>
              + Ellipse
            </button>
            <button type="button" className={BTN} onClick={() => commit(addShapeLayer(docRef.current, newId, 'line'))}>
              + Line
            </button>
          </div>
          {layers.length === 0 ? (
            <p className="mt-3 text-xs text-ink-secondary">No layers yet. Add text or a shape, or add an uploaded image from Assets.</p>
          ) : (
            <ol className="mt-3 space-y-1">
              {[...layers].reverse().map((layer) => (
                <li key={layer.id}>
                  <button
                    type="button"
                    onClick={() => selectLayer(layer.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-left text-xs ${
                      selectedId === layer.id ? 'border-violet-accent bg-surface-overlay text-ink-primary' : 'border-white/10 text-ink-secondary hover:bg-surface-overlay'
                    }`}
                  >
                    <span className="truncate">
                      {textValue(layer, 'name', layer.type)}
                      <span className="ml-1 text-[10px] text-ink-muted">{layer.type}</span>
                    </span>
                    <span className="shrink-0 text-[10px] text-ink-muted">
                      {layer.hidden === true ? 'hidden ' : ''}
                      {layer.locked === true ? 'locked' : layer.protection === 'protected' ? 'protected' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </aside>

        <section aria-label="Canvas" className="min-w-0 rounded-2xl border border-white/10 bg-surface-raised/60 p-3">
          {compareId ? (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
                <span>Before and after compare</span>
                {compareBusy ? <span>Loading version…</span> : null}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <p className="mb-1 text-xs font-semibold text-ink-secondary">
                    Before · Version {versions.find((version) => version.id === compareId)?.version ?? ''}
                  </p>
                  <div className="overflow-auto rounded-lg border border-white/10 bg-black/30 p-2">
                    {compareRendered ? (
                      <div
                        className="mx-auto"
                        style={{ width: compareRendered.width * 0.35, height: compareRendered.height * 0.35 }}
                      >
                        <div
                          style={{
                            width: compareRendered.width,
                            height: compareRendered.height,
                            transform: 'scale(0.35)',
                            transformOrigin: 'top left',
                          }}
                          dangerouslySetInnerHTML={{ __html: compareRendered.html }}
                        />
                      </div>
                    ) : (
                      <p className="p-4 text-xs text-ink-secondary">{compareBusy ? 'Loading…' : 'Choose a version to compare.'}</p>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold text-ink-secondary">After · Current working document</p>
                  <div className="overflow-auto rounded-lg border border-white/10 bg-black/30 p-2">
                    <div className="mx-auto" style={{ width: rendered.width * 0.35, height: rendered.height * 0.35 }}>
                      <div
                        style={{
                          width: rendered.width,
                          height: rendered.height,
                          transform: 'scale(0.35)',
                          transformOrigin: 'top left',
                        }}
                        dangerouslySetInnerHTML={{ __html: rendered.html }}
                      />
                    </div>
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs text-ink-muted">
                Compare is view-only. Turn Compare off to edit the canvas.
              </p>
            </div>
          ) : (
            <div ref={viewportRef} className="max-h-[72vh] overflow-auto rounded-lg bg-black/30 p-4">
              <div
                className="relative mx-auto"
                style={{ width: canvas.width * zoom, height: canvas.height * zoom }}
              >
                <div
                  style={{
                    width: canvas.width,
                    height: canvas.height,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                    position: 'absolute',
                    left: 0,
                    top: 0,
                  }}
                >
                  <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
                  <div className="absolute inset-0" onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
                    {layers
                      .filter((layer) => layer.hidden !== true)
                      .map((layer) => {
                        const bounds = layerBounds(layer);
                        const selected = layer.id === selectedId;
                        const editable = isLayerEditable(layer);
                        return (
                          <div
                            key={layer.id}
                            role="button"
                            tabIndex={0}
                            aria-label={`Select layer ${textValue(layer, 'name', layer.type)}`}
                            onPointerDown={(event) => onLayerPointerDown(event, layer)}
                            onPointerMove={onPointerMove}
                            onPointerUp={onPointerUp}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') selectLayer(layer.id);
                            }}
                            className="absolute"
                            style={{
                              left: bounds.x,
                              top: bounds.y,
                              width: bounds.width,
                              height: bounds.height,
                              cursor: editable ? 'move' : 'default',
                              outline: selected ? '2px solid #8B5CF6' : '1px dashed rgba(255,255,255,0.18)',
                              outlineOffset: selected ? 2 : 0,
                              touchAction: 'none',
                            }}
                          >
                            {selected && editable ? (
                              <button
                                type="button"
                                aria-label="Resize layer"
                                onPointerDown={(event) => onResizePointerDown(event, layer)}
                                onPointerMove={onPointerMove}
                                onPointerUp={onPointerUp}
                                className="absolute -bottom-2 -right-2 h-4 w-4 rounded-sm border-2 border-white bg-violet-accent"
                                style={{ cursor: 'nwse-resize', touchAction: 'none' }}
                              />
                            ) : null}
                          </div>
                        );
                      })}
                  </div>
                </div>
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-ink-muted">
            {canvas.width} × {canvas.height} px · {layers.length} layer{layers.length === 1 ? '' : 's'} · drag to move,
            use the corner handle to resize. Locked and protected layers are read-only.
          </p>
        </section>

        <aside aria-label="Studio panel" className="min-w-0 rounded-2xl border border-white/10 bg-surface-raised/60 p-3">
          <div className="flex flex-wrap gap-1" role="tablist" aria-label="Studio panel tabs">
            {panelTabs.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={rightTab === tab}
                onClick={() => setRightTab(tab)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                  rightTab === tab ? 'bg-surface-overlay text-ink-primary' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {tab === 'create'
                  ? 'Create'
                  : tab === 'reference'
                    ? 'Reference'
                    : tab === 'analyse'
                      ? 'Analyse'
                      : tab === 'consult'
                        ? 'Consult'
                        : tab === 'edit'
                          ? 'Precision edit'
                          : tab}
              </button>
            ))}
          </div>

          {rightTab === 'edit' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Precision edit</h2>
                <p className="mt-1 text-ink-secondary">
                  Mark Editable, Protected and Optional elements or regions, then describe the one change you want. Only
                  Editable elements change; Protected wins on overlap and Optional changes only after you confirm it.
                </p>
                <p className="mt-1 rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  Flattened images: merged text and graphics cannot always be separated cleanly. This build edits the
                  structured design document only; OCR, masks, compositing and pixel-diff checks are not available, so
                  every flagged change is shown before acceptance and pixel-perfect preservation is not claimed.
                </p>
              </div>

              <div className="rounded-xl border border-white/10 p-2">
                <p className="font-semibold text-ink-primary">Protection regions</p>
                <label className="mt-2 block">
                  <span className={LABEL}>Element</span>
                  <select
                    value={regionElementId}
                    onChange={(event) => setRegionElementId(event.target.value)}
                    className={INPUT}
                  >
                    <option value="">Whole region (rect below)</option>
                    {layers.map((layer) => (
                      <option key={layer.id} value={layer.id}>
                        {String(layer.name ?? layer.id)} ({layer.type})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mt-2 block">
                  <span className={LABEL}>Class</span>
                  <select
                    value={regionClass}
                    onChange={(event) => setRegionClass(event.target.value as RegionClass)}
                    className={INPUT}
                  >
                    <option value="editable">Editable</option>
                    <option value="protected">Protected</option>
                    <option value="optional">Optional</option>
                  </select>
                </label>
                {!regionElementId ? (
                  <div className="mt-2 grid grid-cols-4 gap-1">
                    {[
                      ['x', regionX, setRegionX],
                      ['y', regionY, setRegionY],
                      ['w', regionW, setRegionW],
                      ['h', regionH, setRegionH],
                    ].map(([key, value, setter]) => (
                      <label key={String(key)}>
                        <span className="block text-[10px] text-ink-muted">{String(key)} (0–1)</span>
                        <input
                          type="number"
                          min={0}
                          max={1}
                          step={0.01}
                          value={String(value)}
                          onChange={(event) => (setter as (next: string) => void)(event.target.value)}
                          className={INPUT}
                        />
                      </label>
                    ))}
                  </div>
                ) : null}
                <button type="button" onClick={saveRegionFromForm} disabled={regionBusy} className={`${BTN} mt-2`}>
                  {regionBusy ? 'Saving…' : 'Save protection region'}
                </button>
                {regionError ? (
                  <p role="alert" className="mt-2 rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                    {regionError}
                  </p>
                ) : null}
                {regionNotice ? (
                  <p role="status" className="mt-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2 text-emerald-100">
                    {regionNotice}
                  </p>
                ) : null}
                {regions.length === 0 ? (
                  <p className="mt-2 text-ink-muted">
                    No saved regions yet. Layer protection fields in the Properties tab still apply.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1">
                    {regions.map((region) => {
                      const layer = layers.find((item) => item.id === region.elementId);
                      return (
                        <li
                          key={region.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-white/10 p-1.5"
                        >
                          <span className="min-w-0 truncate text-ink-secondary">
                            {region.class} ·{' '}
                            {region.elementId
                              ? `element ${String(layer?.name ?? region.elementId)}`
                              : `${region.shape} ${JSON.stringify(region.geometry)}`}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteRegion(region.id)}
                            disabled={regionBusy}
                            className="text-red-200 hover:underline"
                          >
                            Remove
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <label>
                <span className={LABEL}>Edit instruction</span>
                <textarea
                  rows={5}
                  minLength={10}
                  maxLength={1000}
                  value={editInstruction}
                  onChange={(event) => setEditInstruction(event.target.value)}
                  placeholder="Change the venue to [new venue]. Do not touch anything else."
                  className={INPUT}
                  dir="auto"
                />
              </label>
              <p className="text-ink-muted">{editInstruction.trim().length} / 1000 characters (minimum 10).</p>
              <label>
                <span className={LABEL}>Image to help locate the target (optional)</span>
                <select value={editAssetId} onChange={(event) => setEditAssetId(event.target.value)} className={INPUT}>
                  <option value="">No image</option>
                  {reviewAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.id.slice(0, 8)} · {asset.mime}
                    </option>
                  ))}
                </select>
              </label>
              {layers.some((layer) => layer.protection === 'protected' || layer.protection === 'optional') ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Explicit confirmations</p>
                  {layers
                    .filter((layer) => layer.protection === 'protected' || layer.protection === 'optional')
                    .map((layer) => {
                      const isProtected = layer.protection === 'protected';
                      const checked = isProtected ? Boolean(confirmProtected[layer.id]) : Boolean(confirmOptional[layer.id]);
                      return (
                        <label key={layer.id} className="mt-1 flex items-center gap-2 text-ink-secondary">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(event) => {
                              const checkedNext = event.target.checked;
                              if (isProtected) {
                                setConfirmProtected((previous) => ({ ...previous, [layer.id]: checkedNext }));
                              } else {
                                setConfirmOptional((previous) => ({ ...previous, [layer.id]: checkedNext }));
                              }
                            }}
                          />
                          <span>
                            {isProtected ? 'Authorise protected' : 'Confirm optional'}: {String(layer.name ?? layer.id)}
                          </span>
                        </label>
                      );
                    })}
                </div>
              ) : null}
              <p className="rounded-xl border border-white/10 bg-surface-base/40 p-2 text-ink-muted">
                Before you continue: the instruction, the design summary (layer ids, text and classes) and any attached
                image are sent to the AI provider. The AI cannot change protection classes or approve its own Protected
                edits.
              </p>
              <button
                type="button"
                onClick={runPrecisionEdit}
                disabled={editBusy || editInstruction.trim().length < 10}
                className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {editBusy ? 'Applying edit…' : 'Apply precision edit'}
              </button>
              {editError ? (
                <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                  {editError}
                </p>
              ) : null}
              {editNotice ? (
                <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  {editNotice}
                </p>
              ) : null}
              {editApplied.length > 0 ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Applied changes</p>
                  <ul className="mt-1 list-disc pl-4 text-ink-secondary">
                    {editApplied.map((item) => (
                      <li key={`${item.elementId}-${item.field}`}>
                        {item.layerName}: {item.field} changed to {JSON.stringify(item.value)}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {editBlocked.length > 0 ? (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  <p className="font-semibold">Needs authorisation</p>
                  <ul className="mt-1 list-disc pl-4">
                    {editBlocked.map((item) => (
                      <li key={item.elementId}>{item.reason}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {editSuggestions.length > 0 ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Optional suggestions (not applied)</p>
                  <ul className="mt-1 list-disc pl-4 text-ink-secondary">
                    {editSuggestions.map((item) => (
                      <li key={`${item.elementId}-${item.suggestion}`}>{item.suggestion}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {editFlags.length > 0 ? (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  <p className="font-semibold">Diff flags ({editFlags.length})</p>
                  <ul className="mt-1 list-disc pl-4">
                    {editFlags.map((flag) => (
                      <li key={flag.id}>{flag.message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {editPending ? (
                <button
                  type="button"
                  onClick={acceptFlaggedEdit}
                  disabled={editAccepting}
                  className={`${BTN} border-amber-400/40 text-amber-100`}
                >
                  {editAccepting
                    ? 'Saving…'
                    : `Accept flagged result (${editFlags.length} flag${editFlags.length === 1 ? '' : 's'})`}
                </button>
              ) : null}
              {editReport ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Quality report · AI-assisted</p>
                  <ul className="mt-1 space-y-1">
                    {editReport.checks.map((check) => (
                      <li key={check.id} className="flex gap-2">
                        <span
                          className={`mt-0.5 inline-block w-8 shrink-0 rounded-full px-1 text-center text-[10px] font-bold ${
                            check.status === 'pass'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : check.status === 'warn'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-red-500/20 text-red-200'
                          }`}
                        >
                          {check.status}
                        </span>
                        <span className="text-ink-secondary">
                          <span className="font-semibold text-ink-primary">{check.label}: </span>
                          {check.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {editReport.unresolvedWarnings.length > 0 ? (
                    <ul className="mt-2 list-disc pl-4 text-amber-100">
                      {editReport.unresolvedWarnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {rightTab === 'create' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Create from text</h2>
                <p className="mt-1 text-ink-secondary">
                  Describe the design you need. The Studio asks only for critical missing facts, then builds an editable
                  design with real text and vector shapes. No image upload is needed.
                </p>
              </div>
              <label>
                <span className={LABEL}>Design brief</span>
                <textarea
                  rows={7}
                  minLength={20}
                  maxLength={4000}
                  value={brief}
                  onChange={(event) => setBrief(event.target.value)}
                  placeholder="Create a professional Ramadan lecture flyer. Include the organisation name, lecture title, date, time, venue and contact information."
                  className={INPUT}
                  dir="auto"
                />
              </label>
              <p className="text-ink-muted">{brief.trim().length} / 4000 characters (minimum 20).</p>
              <button
                type="button"
                onClick={generateFromBrief}
                disabled={genBusy || brief.trim().length < 20}
                className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {genBusy ? 'Creating design…' : 'Generate editable design'}
              </button>
              {genError ? (
                <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                  {genError}
                </p>
              ) : null}
              {genNotice ? (
                <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2 text-emerald-100">
                  {genNotice}
                </p>
              ) : null}
              {genQuestions.length > 0 ? (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  <p className="font-semibold">Critical questions</p>
                  <ul className="mt-1 list-disc pl-4">
                    {genQuestions.map((item) => (
                      <li key={`${item.field}-${item.question}`}>{item.question}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {genReport ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Quality report · AI-assisted</p>
                  <ul className="mt-1 space-y-1">
                    {genReport.checks.map((check) => (
                      <li key={check.id} className="flex gap-2">
                        <span
                          className={`mt-0.5 inline-block w-8 shrink-0 rounded-full px-1 text-center text-[10px] font-bold ${
                            check.status === 'pass'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : check.status === 'warn'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-red-500/20 text-red-200'
                          }`}
                        >
                          {check.status}
                        </span>
                        <span className="text-ink-secondary">
                          <span className="font-semibold text-ink-primary">{check.label}: </span>
                          {check.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {genReport.unresolvedWarnings.length > 0 ? (
                    <ul className="mt-2 list-disc pl-4 text-amber-100">
                      {genReport.unresolvedWarnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {rightTab === 'reference' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Create from references</h2>
                <p className="mt-1 text-ink-secondary">
                  Upload one or more reference images, give each one a single role, and describe the design. Each role is
                  applied separately. Text and logos inside a reference are not copied; all text comes from your brief.
                </p>
              </div>
              <label>
                <span className={LABEL}>Design brief</span>
                <textarea
                  rows={6}
                  minLength={20}
                  maxLength={4000}
                  value={brief}
                  onChange={(event) => setBrief(event.target.value)}
                  placeholder="Create a professional open day flyer for our centre. Include the organisation name, date, time, venue and contact information."
                  className={INPUT}
                  dir="auto"
                />
              </label>
              <p className="text-ink-muted">{brief.trim().length} / 4000 characters (minimum 20).</p>
              {reviewAssets.length === 0 ? (
                <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  Upload reference images in the Assets tab first. Confirm you own each image or have permission to use it.
                </p>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-ink-primary">Reference roles</p>
                  {reviewAssets.map((asset) => {
                    const value = refRoles[asset.id] ?? '';
                    return (
                      <div key={asset.id} className="flex items-center gap-2 rounded-lg border border-white/10 p-2">
                        <span className="min-w-0 flex-1 truncate text-ink-secondary">{asset.id.slice(0, 8)}</span>
                        <label className="flex items-center gap-1 text-ink-muted">
                          Role
                          <select
                            value={value}
                            onChange={(event) =>
                              setRefRoles((previous) => ({
                                ...previous,
                                [asset.id]: event.target.value as ReferenceRole | '',
                              }))
                            }
                            className="rounded-lg border border-white/15 bg-surface-base/70 px-2 py-1 text-xs text-ink-primary"
                          >
                            <option value="">Not used</option>
                            {REFERENCE_ROLES.map((role) => {
                              const taken = Object.entries(refRoles).some(
                                ([otherId, otherRole]) => otherId !== asset.id && otherRole === role.id,
                              );
                              const selectedCount = Object.values(refRoles).filter(Boolean).length;
                              const disabled = (taken && value !== role.id) || (value === '' && selectedCount >= 4);
                              return (
                                <option key={role.id} value={role.id} disabled={disabled}>
                                  {role.label}
                                </option>
                              );
                            })}
                          </select>
                        </label>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="rounded-xl border border-white/10 bg-surface-base/40 p-2 text-ink-muted">
                Before you continue: the brief and the tagged reference images are sent to the AI provider for style
                guidance. Up to four references can be used.
              </p>
              <button
                type="button"
                onClick={generateFromBrief}
                disabled={
                  genBusy ||
                  brief.trim().length < 20 ||
                  Object.values(refRoles).filter(Boolean).length === 0
                }
                className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {genBusy ? 'Creating design…' : 'Generate from references'}
              </button>
              {genError ? (
                <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                  {genError}
                </p>
              ) : null}
              {genNotice ? (
                <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-2 text-emerald-100">
                  {genNotice}
                </p>
              ) : null}
              {genQuestions.length > 0 ? (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  <p className="font-semibold">Critical questions</p>
                  <ul className="mt-1 list-disc pl-4">
                    {genQuestions.map((item) => (
                      <li key={`${item.field}-${item.question}`}>{item.question}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {genReport ? (
                <div className="rounded-xl border border-white/10 p-2">
                  <p className="font-semibold text-ink-primary">Quality report · AI-assisted</p>
                  <ul className="mt-1 space-y-1">
                    {genReport.checks.map((check) => (
                      <li key={check.id} className="flex gap-2">
                        <span
                          className={`mt-0.5 inline-block w-8 shrink-0 rounded-full px-1 text-center text-[10px] font-bold ${
                            check.status === 'pass'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : check.status === 'warn'
                                ? 'bg-amber-500/20 text-amber-200'
                                : 'bg-red-500/20 text-red-200'
                          }`}
                        >
                          {check.status}
                        </span>
                        <span className="text-ink-secondary">
                          <span className="font-semibold text-ink-primary">{check.label}: </span>
                          {check.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {genReport.unresolvedWarnings.length > 0 ? (
                    <ul className="mt-2 list-disc pl-4 text-amber-100">
                      {genReport.unresolvedWarnings.map((warning) => (
                        <li key={warning}>{warning}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}

          {rightTab === 'analyse' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Analyse an existing design</h2>
                <p className="mt-1 text-ink-secondary">
                  Get a professional report on an uploaded flyer, poster or banner. The image is not changed; an edit is a
                  separate request.
                </p>
              </div>
              {reviewAssets.length === 0 ? (
                <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                  Upload the design image in the Assets tab first.
                </p>
              ) : (
                <>
                  <label>
                    <span className={LABEL}>Design image</span>
                    <select
                      value={analysisAssetId}
                      onChange={(event) => setAnalysisAssetId(event.target.value)}
                      className={INPUT}
                    >
                      <option value="">Choose an uploaded image</option>
                      {reviewAssets.map((asset) => (
                        <option key={asset.id} value={asset.id}>
                          {asset.kind} · {asset.mime} · {asset.width ?? '?'} × {asset.height ?? '?'} px
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className={LABEL}>Focus note (optional)</span>
                    <input
                      type="text"
                      maxLength={500}
                      value={analysisFocus}
                      onChange={(event) => setAnalysisFocus(event.target.value)}
                      placeholder="For example: is the headline readable from a distance?"
                      className={INPUT}
                    />
                  </label>
                  <p className="text-ink-muted">
                    The chosen image is sent to the AI provider for vision analysis. No change is made to the image or the
                    project.
                  </p>
                  <button
                    type="button"
                    onClick={() => void runReview('analyse')}
                    disabled={analysisBusy || !analysisAssetId}
                    className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {analysisBusy ? 'Analysing…' : 'Analyse design'}
                  </button>
                </>
              )}
              {analysisError ? (
                <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                  {analysisError}
                </p>
              ) : null}
              {analysisReport ? <ReportView report={analysisReport} /> : null}
            </div>
          ) : null}

          {rightTab === 'consult' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Design consultation</h2>
                <p className="mt-1 text-ink-secondary">
                  Ask a design question about an uploaded image or the current project design. You get an explanation and
                  prioritised recommendations; nothing is changed.
                </p>
              </div>
              <label>
                <span className={LABEL}>Your question</span>
                <textarea
                  rows={4}
                  minLength={10}
                  maxLength={1000}
                  value={consultQuestion}
                  onChange={(event) => setConsultQuestion(event.target.value)}
                  placeholder="For example: is this flyer professionally designed, and what should I improve first?"
                  className={INPUT}
                  dir="auto"
                />
              </label>
              <p className="text-ink-muted">{consultQuestion.trim().length} / 1000 characters (minimum 10).</p>
              <label>
                <span className={LABEL}>What should I look at?</span>
                <select
                  value={consultAssetId}
                  onChange={(event) => setConsultAssetId(event.target.value)}
                  className={INPUT}
                >
                  <option value="">Current project design</option>
                  {reviewAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      Uploaded image · {asset.mime} · {asset.width ?? '?'} × {asset.height ?? '?'} px
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-ink-muted">
                Your question and the chosen image or design details are sent to the AI provider for analysis. Nothing is
                changed.
              </p>
              <button
                type="button"
                onClick={() => void runReview('consult')}
                disabled={consultBusy || consultQuestion.trim().length < 10}
                className="rounded-full bg-[linear-gradient(120deg,#FFA53D_0%,#F05A0B_100%)] px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {consultBusy ? 'Preparing advice…' : 'Get consultation'}
              </button>
              {consultError ? (
                <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-2 text-red-100">
                  {consultError}
                </p>
              ) : null}
              {consultReport ? <ReportView report={consultReport} /> : null}
            </div>
          ) : null}

          {rightTab === 'properties' ? (
            <div className="mt-3 space-y-4 text-xs">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Canvas</h2>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label>
                    <span className={LABEL}>Width (px)</span>
                    <input
                      type="number"
                      min={64}
                      max={6000}
                      value={canvas.width}
                      onChange={(event) => patchCanvas({ width: Math.min(6000, Math.max(64, Math.round(Number(event.target.value) || 64))) })}
                      onBlur={commitCurrent}
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className={LABEL}>Height (px)</span>
                    <input
                      type="number"
                      min={64}
                      max={6000}
                      value={canvas.height}
                      onChange={(event) => patchCanvas({ height: Math.min(6000, Math.max(64, Math.round(Number(event.target.value) || 64))) })}
                      onBlur={commitCurrent}
                      className={INPUT}
                    />
                  </label>
                  <label>
                    <span className={LABEL}>Background</span>
                    <input
                      type="color"
                      value={colourValue(canvas.background, '#ffffff')}
                      onChange={(event) => patchCanvas({ background: event.target.value })}
                      onBlur={commitCurrent}
                      className="h-8 w-full rounded-lg border border-white/15 bg-surface-base/70"
                    />
                  </label>
                  <label>
                    <span className={LABEL}>Direction</span>
                    <select
                      value={textValue(doc as StudioLayer, 'direction', 'auto')}
                      onChange={(event) => applyTransient({ ...docRef.current, direction: event.target.value })}
                      onBlur={commitCurrent}
                      className={INPUT}
                    >
                      <option value="auto">Auto</option>
                      <option value="ltr">Left to right</option>
                      <option value="rtl">Right to left</option>
                    </select>
                  </label>
                </div>
              </div>

              {!selectedLayer ? (
                <p className="rounded-xl border border-white/10 p-3 text-ink-secondary">
                  Select a layer on the canvas or in the layer list to edit its text, shape, position and protection.
                </p>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-ink-primary">Selected layer</h2>
                    <span className="rounded-full border border-white/15 px-2 py-0.5 text-[10px] text-ink-muted">
                      {selectedEditable ? 'editable' : 'read-only'}
                    </span>
                  </div>
                  {!selectedEditable ? (
                    <p className="mt-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-2 text-amber-100">
                      {selectedLayer.protection === 'protected'
                        ? 'This layer is protected. Change its protection to editable (or optional) to edit it.'
                        : 'This layer is locked. Unlock it to edit it.'}
                    </p>
                  ) : null}

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="col-span-2">
                      <span className={LABEL}>Name</span>
                      <input
                        type="text"
                        value={textValue(selectedLayer, 'name')}
                        disabled={!selectedEditable}
                        onChange={(event) => patchSelected({ name: event.target.value.slice(0, 120) })}
                        onBlur={commitCurrent}
                        className={INPUT}
                      />
                    </label>
                    {(['x', 'y', 'width', 'height'] as const).map((key) => (
                      <label key={key}>
                        <span className={LABEL}>{key}</span>
                        <input
                          type="number"
                          value={Math.round(num(selectedLayer[key], key === 'width' ? 200 : key === 'height' ? 80 : 0))}
                          disabled={!selectedEditable}
                          onChange={(event) => patchSelected({ [key]: Math.round(Number(event.target.value) || 0) })}
                          onBlur={commitCurrent}
                          className={INPUT}
                        />
                      </label>
                    ))}
                    <label>
                      <span className={LABEL}>Opacity (0–1)</span>
                      <input
                        type="number"
                        min={0}
                        max={1}
                        step={0.05}
                        value={num(selectedLayer.opacity, 1)}
                        disabled={!selectedEditable}
                        onChange={(event) => patchSelected({ opacity: Math.min(1, Math.max(0, Number(event.target.value) || 0)) })}
                        onBlur={commitCurrent}
                        className={INPUT}
                      />
                    </label>
                    <label>
                      <span className={LABEL}>Corner radius</span>
                      <input
                        type="number"
                        min={0}
                        value={Math.round(num(selectedLayer.radius, 0))}
                        disabled={!selectedEditable}
                        onChange={(event) => patchSelected({ radius: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
                        onBlur={commitCurrent}
                        className={INPUT}
                      />
                    </label>
                  </div>

                  {selectedLayer.type === 'text' ? (
                    <div className="mt-3 space-y-2">
                      <label>
                        <span className={LABEL}>Text</span>
                        <textarea
                          rows={3}
                          value={textValue(selectedLayer, 'text')}
                          disabled={!selectedEditable}
                          dir="auto"
                          onChange={(event) => patchSelected({ text: event.target.value.slice(0, 20_000) })}
                          onBlur={commitCurrent}
                          className={INPUT}
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="col-span-2">
                          <span className={LABEL}>Font</span>
                          <select
                            value={textValue(selectedLayer, 'fontId', fonts[0]?.id ?? '')}
                            disabled={!selectedEditable}
                            onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { fontId: event.target.value }))}
                            className={INPUT}
                          >
                            {fonts.length === 0 ? <option value="">No fonts enabled</option> : null}
                            {fonts.map((font) => (
                              <option key={font.id} value={font.id}>
                                {font.family} {font.weight} ({font.scripts.join(', ')})
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <span className={LABEL}>Font size</span>
                          <input
                            type="number"
                            min={4}
                            max={2000}
                            value={Math.round(num(selectedLayer.fontSize, 32))}
                            disabled={!selectedEditable}
                            onChange={(event) => patchSelected({ fontSize: Math.min(2000, Math.max(4, Math.round(Number(event.target.value) || 4))) })}
                            onBlur={commitCurrent}
                            className={INPUT}
                          />
                        </label>
                        <label>
                          <span className={LABEL}>Line height</span>
                          <input
                            type="number"
                            min={0.5}
                            max={5}
                            step={0.05}
                            value={num(selectedLayer.lineHeight, 1.2)}
                            disabled={!selectedEditable}
                            onChange={(event) => patchSelected({ lineHeight: Number(event.target.value) || 1.2 })}
                            onBlur={commitCurrent}
                            className={INPUT}
                          />
                        </label>
                        <label>
                          <span className={LABEL}>Letter spacing</span>
                          <input
                            type="number"
                            step={0.5}
                            value={num(selectedLayer.letterSpacing, 0)}
                            disabled={!selectedEditable}
                            onChange={(event) => patchSelected({ letterSpacing: Number(event.target.value) || 0 })}
                            onBlur={commitCurrent}
                            className={INPUT}
                          />
                        </label>
                        <label>
                          <span className={LABEL}>Colour</span>
                          <input
                            type="color"
                            value={colourValue(selectedLayer.color, '#000000')}
                            disabled={!selectedEditable}
                            onChange={(event) => patchSelected({ color: event.target.value })}
                            onBlur={commitCurrent}
                            className="h-8 w-full rounded-lg border border-white/15 bg-surface-base/70 disabled:opacity-50"
                          />
                        </label>
                        <label>
                          <span className={LABEL}>Align</span>
                          <select
                            value={textValue(selectedLayer, 'align', 'start')}
                            disabled={!selectedEditable}
                            onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { align: event.target.value }))}
                            className={INPUT}
                          >
                            <option value="start">Start</option>
                            <option value="center">Center</option>
                            <option value="end">End</option>
                          </select>
                        </label>
                        <label>
                          <span className={LABEL}>Text direction</span>
                          <select
                            value={textValue(selectedLayer, 'direction', 'auto')}
                            disabled={!selectedEditable}
                            onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { direction: event.target.value }))}
                            className={INPUT}
                          >
                            <option value="auto">Auto (Unicode bidi)</option>
                            <option value="ltr">Left to right</option>
                            <option value="rtl">Right to left</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  ) : null}

                  {selectedLayer.type === 'shape' || selectedLayer.type === 'background' ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {selectedLayer.type === 'shape' ? (
                        <label className="col-span-2">
                          <span className={LABEL}>Shape</span>
                          <select
                            value={textValue(selectedLayer, 'shape', 'rect')}
                            disabled={!selectedEditable}
                            onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { shape: event.target.value }))}
                            className={INPUT}
                          >
                            <option value="rect">Rectangle</option>
                            <option value="ellipse">Ellipse</option>
                            <option value="line">Line</option>
                            <option value="polygon">Polygon</option>
                            <option value="path">SVG path</option>
                          </select>
                        </label>
                      ) : null}
                      <label>
                        <span className={LABEL}>Fill</span>
                        <input
                          type="color"
                          value={colourValue(selectedLayer.fill ?? (selectedLayer.type === 'background' ? selectedLayer.background : undefined), '#c9a227')}
                          disabled={!selectedEditable}
                          onChange={(event) => patchSelected({ fill: event.target.value })}
                          onBlur={commitCurrent}
                          className="h-8 w-full rounded-lg border border-white/15 bg-surface-base/70 disabled:opacity-50"
                        />
                      </label>
                      {selectedLayer.type === 'shape' ? (
                        <>
                          <label>
                            <span className={LABEL}>Stroke</span>
                            <input
                              type="color"
                              value={colourValue(selectedLayer.stroke, '#000000')}
                              disabled={!selectedEditable}
                              onChange={(event) => patchSelected({ stroke: event.target.value })}
                              onBlur={commitCurrent}
                              className="h-8 w-full rounded-lg border border-white/15 bg-surface-base/70 disabled:opacity-50"
                            />
                          </label>
                          <label>
                            <span className={LABEL}>Stroke width</span>
                            <input
                              type="number"
                              min={0}
                              max={200}
                              value={Math.round(num(selectedLayer.strokeWidth, 0))}
                              disabled={!selectedEditable}
                              onChange={(event) => patchSelected({ strokeWidth: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
                              onBlur={commitCurrent}
                              className={INPUT}
                            />
                          </label>
                          {textValue(selectedLayer, 'shape', 'rect') === 'path' ? (
                            <label className="col-span-2">
                              <span className={LABEL}>SVG path (M, L, C, Q, Z only)</span>
                              <textarea
                                rows={2}
                                value={textValue(selectedLayer, 'path')}
                                disabled={!selectedEditable}
                                onChange={(event) => patchSelected({ path: event.target.value.slice(0, 20_000) })}
                                onBlur={commitCurrent}
                                className={INPUT}
                              />
                            </label>
                          ) : null}
                          {textValue(selectedLayer, 'shape', 'rect') === 'polygon' ? (
                            <label className="col-span-2">
                              <span className={LABEL}>Polygon points (x,y x,y …)</span>
                              <input
                                type="text"
                                value={textValue(selectedLayer, 'points')}
                                disabled={!selectedEditable}
                                onChange={(event) => patchSelected({ points: event.target.value.slice(0, 2000) })}
                                onBlur={commitCurrent}
                                className={INPUT}
                              />
                            </label>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  ) : null}

                  {selectedLayer.type === 'image' ? (
                    <label className="mt-3 block">
                      <span className={LABEL}>Image fit</span>
                      <select
                        value={textValue(selectedLayer, 'fit', 'cover')}
                        disabled={!selectedEditable}
                        onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { fit: event.target.value }))}
                        className={INPUT}
                      >
                        <option value="cover">Cover (fill, may crop)</option>
                        <option value="contain">Contain (show all)</option>
                      </select>
                    </label>
                  ) : null}

                  <div className="mt-3 space-y-2 rounded-xl border border-white/10 p-2">
                    <label className="flex items-center justify-between gap-2">
                      <span className="text-ink-secondary">Protection class</span>
                      <select
                        value={textValue(selectedLayer, 'protection', 'editable')}
                        onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { protection: event.target.value }))}
                        className="rounded-lg border border-white/15 bg-surface-base/70 px-2 py-1 text-xs text-ink-primary"
                      >
                        <option value="editable">Editable</option>
                        <option value="optional">Optional</option>
                        <option value="protected">Protected</option>
                      </select>
                    </label>
                    <label className="flex items-center justify-between gap-2 text-ink-secondary">
                      Locked
                      <input
                        type="checkbox"
                        checked={selectedLayer.locked === true}
                        onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { locked: event.target.checked }))}
                      />
                    </label>
                    <label className="flex items-center justify-between gap-2 text-ink-secondary">
                      Hidden
                      <input
                        type="checkbox"
                        checked={selectedLayer.hidden === true}
                        onChange={(event) => commit(updateLayer(docRef.current, selectedLayer.id, { hidden: event.target.checked }))}
                      />
                    </label>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1">
                    <button type="button" className={BTN} onClick={() => commit(reorderLayer(docRef.current, selectedLayer.id, 'down'))}>
                      Down
                    </button>
                    <button type="button" className={BTN} onClick={() => commit(reorderLayer(docRef.current, selectedLayer.id, 'up'))}>
                      Up
                    </button>
                    <button type="button" className={BTN} onClick={() => commit(reorderLayer(docRef.current, selectedLayer.id, 'back'))}>
                      To back
                    </button>
                    <button type="button" className={BTN} onClick={() => commit(reorderLayer(docRef.current, selectedLayer.id, 'front'))}>
                      To front
                    </button>
                    <button type="button" className={BTN} onClick={() => commit(duplicateLayer(docRef.current, selectedLayer.id, newId))}>
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="rounded-full border border-red-400/30 px-3 py-1.5 text-xs font-semibold text-red-200 hover:bg-red-500/10"
                      onClick={() => {
                        commit(deleteLayer(docRef.current, selectedLayer.id));
                        setSelectedId(null);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {rightTab === 'versions' ? (
            <div className="mt-3">
              <VersionHistory projectId={projectId} currentVersionId={currentVersionId} versions={versions} />
              <p className="mt-3 text-xs text-ink-muted">
                Restoring replaces the editor with the restored version. Unsaved changes are lost, so save first.
              </p>
            </div>
          ) : null}

          {rightTab === 'assets' ? (
            <div className="mt-3 space-y-3 text-xs">
              <div className="rounded-xl border border-white/10 p-3">
                <h2 className="text-sm font-bold text-ink-primary">Upload an image</h2>
                <p className="mt-1 text-ink-secondary">PNG, JPEG or WebP up to 20 MB and 6000 px. Metadata is removed on upload.</p>
                <label className="mt-2 flex items-start gap-2 text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={uploadRights}
                    onChange={(event) => setUploadRights(event.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I own this image or have permission to use it.</span>
                </label>
                <label className="mt-2 block">
                  <span className="sr-only">Choose an image</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={!uploadRights || uploadBusy}
                    onChange={handleUpload}
                    className="block w-full text-xs text-ink-secondary file:mr-2 file:rounded-full file:border file:border-white/20 file:bg-surface-overlay file:px-3 file:py-1 file:text-xs file:font-semibold file:text-ink-primary disabled:opacity-50"
                  />
                </label>
                {uploadBusy ? <p className="mt-1 text-ink-muted">Uploading…</p> : null}
              </div>
              {assets.length === 0 ? (
                <p className="text-ink-secondary">No images yet. Upload one to place it on the canvas.</p>
              ) : (
                <ul className="space-y-2">
                  {assets.map((asset) => (
                    <li key={asset.id} className="rounded-xl border border-white/10 p-2">
                      <p className="font-semibold text-ink-primary">
                        {asset.kind} · {asset.mime}
                      </p>
                      <p className="mt-0.5 text-ink-muted">
                        {asset.width ?? '?'} × {asset.height ?? '?'} px · {(asset.bytes / 1024).toFixed(0)} KB
                      </p>
                      <button
                        type="button"
                        className={`${BTN} mt-2`}
                        onClick={() => commit(addImageLayer(docRef.current, asset.id, newId))}
                      >
                        Add to canvas
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-ink-muted">
                Signed image links last about five minutes. Reload the page if an image stops loading.
              </p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
