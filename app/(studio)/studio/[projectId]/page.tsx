import { randomUUID } from 'node:crypto';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { StudioEditor } from '@/components/studio/studio-editor';
import { getPageActor } from '@/lib/auth/page-actor';
import { studioEnabled } from '@/lib/settings';
import {
  createStarterDocument,
  getStudioProject,
  listStudioAssets,
  listStudioFonts,
  listStudioRegions,
  listStudioVersions,
  type StudioRegion,
  signedStudioAssetUrls,
  type StudioAsset,
  type StudioProject,
  type StudioVersionMeta,
} from '@/modules/studio';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Studio project',
};

const MODE_LABEL: Record<string, string> = {
  create: 'Create from text',
  analyse: 'Analyse existing',
  edit: 'Precision edit',
  reference: 'Reference-based',
  consult: 'Consultation',
};

/**
 * `/studio/[projectId]` (SN-UIS-001 §3.11, SN-FS-STU-001 F02–F05). P16-7 editor: the canonical
 * renderer in a scaled viewport with selection, drag/resize, layers, properties, undo/redo, zoom,
 * before/after compare, version history, asset uploads and PNG/JPG/PDF export, plus the Create
 * tab (Mode 1), Reference tab (Mode 4), Analyse tab (Mode 2), Consult tab (Mode 5) and Precision
 * edit tab (Mode 3, with Editable/Protected/Optional regions).
 */
export default async function StudioProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  if (!(await studioEnabled())) notFound();
  const { projectId } = await params;
  const actor = await getPageActor();
  if (!actor) redirect(`/login?next=${encodeURIComponent(`/studio/${projectId}`)}`);
  if (!actor.emailVerified) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Studio project</h1>
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          Verify your email address before using Design Studio.
        </p>
      </div>
    );
  }

  const projectResult = await getStudioProject(actor.id, projectId);
  if (!projectResult.ok) {
    if (projectResult.code === 'not_found' || projectResult.code === 'feature_disabled') notFound();
    if (projectResult.code === 'under_age' || projectResult.code === 'age_verification_required') {
      return (
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Design Studio</h1>
          <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-100">
            Design Studio is only available to accounts aged 18 and over. An age record is required.
          </p>
        </div>
      );
    }
    notFound();
  }
  const project: StudioProject = projectResult.value;
  const [versionsResult, assetsResult, fonts, assetUrls, regionsResult] = await Promise.all([
    listStudioVersions(actor.id, projectId),
    listStudioAssets(actor.id, projectId),
    listStudioFonts(),
    signedStudioAssetUrls(actor.id, projectId),
    listStudioRegions(actor.id, projectId),
  ]);
  const versions: StudioVersionMeta[] = versionsResult.ok ? versionsResult.value : [];
  const assets: StudioAsset[] = assetsResult.ok ? assetsResult.value : [];
  const regions: StudioRegion[] = regionsResult.ok ? regionsResult.value : [];
  const initialDocument =
    project.currentVersion?.document ??
    createStarterDocument({ id: project.id, title: project.title, designType: project.designType }, randomUUID);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-xs text-ink-muted">
        <Link href="/studio" className="hover:text-ink-primary">
          Design Studio
        </Link>{' '}
        <span aria-hidden="true">›</span> {project.title}
      </nav>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">{project.title}</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            {MODE_LABEL[project.mode] ?? project.mode}
            {project.designType ? ` · ${project.designType}` : ''}
            {project.currentVersion ? ` · version ${project.currentVersion.version}` : ' · no saved version yet'}
          </p>
        </div>
        <span className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-ink-muted">
          P16-7 editor
        </span>
      </div>

      <StudioEditor
        projectId={project.id}
        title={project.title}
        projectMode={project.mode}
        initialDocument={initialDocument}
        initialVersionId={project.currentVersionId}
        initialVersions={versions.map((version) => ({
          id: version.id,
          version: version.version,
          note: version.note,
          createdAt: version.createdAt,
          documentHash: version.documentHash,
        }))}
        initialAssets={assets.map((asset) => ({ ...asset, signedUrl: assetUrls[asset.id] ?? null }))}
        initialAssetUrls={assetUrls}
        initialRegions={regions.map((region) => ({
          id: region.id,
          elementId: region.elementId,
          assetId: region.assetId,
          class: region.class,
          shape: region.shape,
          geometry: region.geometry,
        }))}
        fonts={fonts}
      />

      <p className="mt-6 text-xs text-ink-muted">
        PNG and JPG export draw the canonical renderer markup at 1×, 2× or 3× (maximum 12,000 px per side). PDF opens
        the same renderer as a print page sized to the canvas, where &quot;Save as PDF&quot; keeps real text and embeds
        the self-hosted fonts. Server-side worker exports (SN-API-181/182) arrive with the worker container.
      </p>
    </div>
  );
}
