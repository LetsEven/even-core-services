import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { LOCALE_COOKIE, negotiateLocale } from "@even/i18n/locale";
import { getBackendOrigin } from "@even/api-client";
import { applySecurityHeaders, buildCsp } from "@even/security";

const PROXY_SECRET_HEADER = "x-even-proxy-secret";
const CLIENT_IP_HEADER = "x-even-client-ip";

// /api/* se reenvía al backend para que el navegador no vea su dominio.
function proxyToBackend(request: NextRequest): NextResponse | null {
  const backendUrl = process.env.BACKEND_URL;
  const { pathname, search } = request.nextUrl;
  if (!backendUrl || (pathname !== "/api" && !pathname.startsWith("/api/"))) return null;

  const headers = new Headers(request.headers);
  headers.delete(PROXY_SECRET_HEADER);
  headers.delete(CLIENT_IP_HEADER);
  // En Vercel ambos headers los pone la plataforma; el cliente no los puede falsear.
  const clientIp =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const secret = process.env.BACKEND_PROXY_SECRET;
  if (secret && clientIp) {
    headers.set(PROXY_SECRET_HEADER, secret);
    headers.set(CLIENT_IP_HEADER, clientIp);
  }

  return NextResponse.rewrite(new URL(pathname + search, backendUrl), { request: { headers } });
}

export function middleware(request: NextRequest) {
  const proxied = proxyToBackend(request);
  if (proxied) return proxied;

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");

  // Con el proxy NEXT_PUBLIC_API_URL es "/api"; la CSP necesita el host real para el socket.
  const backendUrl = getBackendOrigin(
    process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL,
    "https://even-backend-production.up.railway.app",
  );
  const isDev = process.env.NODE_ENV === "development";

  const cspHeader = buildCsp({
    nonce,
    backendUrl,
    isDev,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js lee el nonce de la CSP de la *petición* para etiquetar sus scripts
  // inline de hidratación; sin esto el navegador los bloquea.
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  applySecurityHeaders(response.headers, { csp: cspHeader });

  if (!request.cookies.get(LOCALE_COOKIE)) {
    const detected = negotiateLocale(request.headers.get("accept-language"));
    response.cookies.set(LOCALE_COOKIE, detected, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|otf|ttf)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
