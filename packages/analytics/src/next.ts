export const POSTHOG_PROXY_PATH = "/ingest";

const DEFAULT_HOST = "https://us.i.posthog.com";

export function posthogHost() {
  return process.env.NEXT_PUBLIC_POSTHOG_HOST || DEFAULT_HOST;
}

/** `https://us.i.posthog.com` → `https://us.posthog.com` (links del toolbar y de errores). */
export function posthogUiHost(host = posthogHost()) {
  return host.replace(".i.posthog.com", ".posthog.com");
}

/** Rewrites de Next para servir PostHog desde el mismo origen (CSP `'self'` y sin ad blockers). */
export function posthogRewrites(host = posthogHost()) {
  const assetsHost = host.replace(/^https:\/\/(us|eu)\.i\./, "https://$1-assets.i.");
  return [
    { source: `${POSTHOG_PROXY_PATH}/static/:path*`, destination: `${assetsHost}/static/:path*` },
    { source: `${POSTHOG_PROXY_PATH}/:path*`, destination: `${host}/:path*` },
  ];
}
