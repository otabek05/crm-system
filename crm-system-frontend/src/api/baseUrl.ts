// Derives all base URLs from window.location so the frontend always
// talks back to the server that served it — no hardcoded host needed.
const origin = window.location.origin; // e.g. http://192.168.1.10:8080

export const API_BASE   = `${origin}/api/v1`;
export const MEDIA_BASE = origin;                                   // /media/:id
export const WS_BASE    = `${origin.replace(/^http/, 'ws')}/api/v1`; // ws(s)://
