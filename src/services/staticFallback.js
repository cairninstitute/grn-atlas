export const IS_STATIC_DEPLOYMENT = import.meta.env.VITE_STATIC_DEMO === 'true';

const STATIC_BASE = `${import.meta.env.BASE_URL}static-data`;

export function staticAssetUrl(path) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

export async function fetchWithFallback(apiPath, staticFile) {
  try {
    const res = await fetch(apiPath);
    if (res.ok) return await res.json();
  } catch {
    // API unavailable - fall through to static data
  }
  if (!staticFile) return null;
  try {
    const res = await fetch(`${STATIC_BASE}/${staticFile}`);
    if (res.ok) return await res.json();
  } catch {
    // Static file also unavailable.
  }
  return null;
}
