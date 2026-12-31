/** Studio modes (SN-FS-STU-001). Runtime list moved out of domain/studio.ts so the domain stays declarative. */

import type { StudioMode } from './domain/studio';

export const STUDIO_MODES: StudioMode[] = ['create', 'analyse', 'edit', 'reference', 'consult'];
