import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { VersionHistory } from '@/components/studio/version-history';
import { getPageActor } from '@/lib/auth/page-actor';
import { studioEnabled } from '@/lib/settings';
import {
  getStudioProject,
  listStudioAssets,
  listStudioVersions,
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

function bytesLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * `/studio/[projectId]` (SN-UIS-001 §3.11, SN-FS-STU-001 F02–F04). P16-2 shell: project header,
 * current document summary, immutable version history with restore, and uploaded assets. The
 * editable canvas, renderer and exports arrive with P16-3.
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
  const [versionsResult, assetsResult] = await Promise.all([
    listStudioVersions(actor.id, projectId),
    listStudioAssets(actor.id, projectId),
  ]);
  const versions: StudioVersionMeta[] = versionsResult.ok ? versionsResult.value : [];
  const assets: StudioAsset[] = assetsResult.ok ? assetsResult.value : [];
  const document = project.currentVersion?.document ?? null;
  const canvas =
    document && typeof document.canvas === 'object' && document.canvas !== null
      ? (document.canvas as Record<string, unknown>)
      : null;
  const layers = document && Array.isArray(document.layers) ? (document.layers as unknown[]) : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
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
            {project.currentVersion ? ` · current version ${project.currentVersion.version}` : ' · no saved version yet'}
          </p>
        </div>
        <span className="rounded-full border border-white/15 px-3 py-1 text-xs font-semibold text-ink-muted">
          P16-2 project shell
        </span>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="studio-document-heading" className="rounded-2xl border border-white/10 bg-surface-raised/60 p-5">
          <h2 id="studio-document-heading" className="text-base font-bold text-ink-primary">
            Current document
          </h2>
          {document && canvas ? (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Canvas</dt>
                  <dd className="mt-0.5 font-semibold text-ink-primary">
                    {String(canvas.width)} × {String(canvas.height)} px
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Layers</dt>
                  <dd className="mt-0.5 font-semibold text-ink-primary">{layers.length}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-ink-muted">Schema</dt>
                  <dd className="mt-0.5 font-semibold text-ink-primary">
                    v{String(document.schemaVersion)}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-xs leading-relaxed text-ink-secondary">
                This version is stored as real text, shapes and image layers, not a flat image. The
                editable canvas and export tools arrive with the renderer in P16-3; your saved
                document and version history are already kept.
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-ink-secondary">
              No version is saved yet. The brief, generation and canvas steps arrive with P16-3 and
              P16-4; you can still keep version history once a document is saved.
            </p>
          )}

          <h3 className="mt-6 text-sm font-bold text-ink-primary">Assets</h3>
          {assets.length === 0 ? (
            <p className="mt-2 text-sm text-ink-secondary">
              No images uploaded. Accepted uploads are PNG, JPEG or WebP up to 20 MB and 6000 px.
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {assets.map((asset) => (
                <li key={asset.id} className="rounded-xl border border-white/10 p-3 text-sm">
                  <p className="font-semibold text-ink-primary">
                    {asset.kind} · {asset.mime}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {asset.width ?? '?'} × {asset.height ?? '?'} px · {bytesLabel(asset.bytes)} ·{' '}
                    {asset.sha256.slice(0, 12)}…
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside aria-labelledby="studio-history-heading" className="rounded-2xl border border-white/10 bg-surface-raised/60 p-5">
          <h2 id="studio-history-heading" className="text-base font-bold text-ink-primary">
            Version history
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Every save and restore writes a new immutable version; older versions are never changed.
          </p>
          <div className="mt-3">
            <VersionHistory
              projectId={project.id}
              currentVersionId={project.currentVersionId}
              versions={versions.map((version) => ({
                id: version.id,
                version: version.version,
                note: version.note,
                createdAt: version.createdAt,
                documentHash: version.documentHash,
              }))}
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
