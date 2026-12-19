/**
 * Design-brief routing for SkillNation AI (SN-FS-AI-001 §4.3, F12, SN-BR-427, SN-TEST-272).
 *
 * A design brief is routed to Design Studio, never answered with a fake editable design or file.
 * Until Design Studio opens in R7 the answer is a plain explanation of what it will do and the
 * `/studio` wait page; no provider call is made and no credits are charged.
 */

export const DESIGN_ROUTING_TARGET = '/studio';
export const DESIGN_ROUTING_LABEL = 'Open Design Studio';
export const DESIGN_ROUTING_MESSAGE =
  'This is a design brief. SkillNation AI does not make an editable design in chat. ' +
  'Design Studio is the SkillNation tool for editable designs with real text, such as flyers, ' +
  'posters, logos and social images. Design Studio is not open yet; it arrives in Release 7. ' +
  'Open the Design Studio page to see what it will do.';

const VISUAL_ARTIFACTS =
  /\b(flyer|flyers|poster|posters|logo|logos|banner|banners|business cards?|invitations?|brochures?|leaflets?|infographics?|book covers?|album covers?|social media (post|image|graphic)|social (post|image|graphic)|instagram (post|story)|facebook post|thumbnails?|cover (image|art)|ad creatives?|adverts?|advertisements?|mockups?|brand design|design briefs?|design studio)\b/;

const VISUAL_ACTIONS =
  /\b(design|create|make|draw|edit|redesign|change|update|produce|build|generate|layout|draft|need|want)\b/;

export function isDesignBrief(text: string): boolean {
  const value = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().toLowerCase() : '';
  if (!value) return false;
  if (!VISUAL_ARTIFACTS.test(value)) return false;
  return VISUAL_ACTIONS.test(value) || /\bdesign studio\b/.test(value);
}

export type DesignRoute = { target: string; label: string; message: string };

/**
 * Returns a route for the `design` preset (always) and for a design brief sent to `general`.
 * Other presets answer normally so a design task keeps the chosen assistant's limits.
 */
export function designRouteFor(presetKey: string, text: string): DesignRoute | null {
  if (presetKey === 'design' || (presetKey === 'general' && isDesignBrief(text))) {
    return {
      target: DESIGN_ROUTING_TARGET,
      label: DESIGN_ROUTING_LABEL,
      message: DESIGN_ROUTING_MESSAGE,
    };
  }
  return null;
}
