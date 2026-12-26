// The shapes a card comes in, and the names the files download as.

/** Instagram posts, stories (TikTok, Reels, WhatsApp status) and X. */
export const VIEW_SIZES = {
    square: { w: 1080, h: 1080 },
    portrait: { w: 1080, h: 1350 },
    story: { w: 1080, h: 1920 },
    x: { w: 1600, h: 900 },
} as const;

export type ViewSize = keyof typeof VIEW_SIZES;

export const VIEW_SIZE_LABELS: Record<ViewSize, string> = {
    square: 'Square',
    portrait: 'Portrait',
    story: 'Story',
    x: 'Wide',
};

/** Where each shape belongs, for someone who posts and does not count pixels. */
export const VIEW_SIZE_USE: Record<ViewSize, string> = {
    square: 'Chats, feeds',
    portrait: 'Feeds',
    story: 'Status, TikTok',
    x: 'X',
};

/** `kenya-electoral-map-mca-kenya-uda-odm-square.png`, `…-mp-county-47-story.mp4` */
export function viewFilename(
    view: {
        /** 'partyCard' names the file for the party, not for the MCA seats its map shows. */
        kind?: string;
        seat: string;
        focus: { level: string; code: number } | null;
        only: readonly string[];
    },
    size: ViewSize,
    ext: 'png' | 'mp4' | 'webm' = 'png',
): string {
    const where = view.focus
        ? `${view.focus.level}-${view.focus.code}`
        : 'kenya';
    const parties = view.only
        .slice(0, 4)
        .map((a) => a.toLowerCase().replace(/[^a-z0-9]+/g, '-'))
        .join('-');
    // `kenya-electoral-map-leaders-county-47-square.png`
    if (view.kind === 'leaders')
        return `kenya-electoral-map-leaders-${where}-${size}.${ext}`;
    // `kenya-electoral-map-party-uda-county-47-square.png`
    if (view.kind === 'partyCard')
        return `kenya-electoral-map-party-${parties}-${where}-${size}.${ext}`;
    return `kenya-electoral-map-${view.seat.replace('_', '-')}-${where}${parties ? `-${parties}` : ''}-${size}.${ext}`;
}
