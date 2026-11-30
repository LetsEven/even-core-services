import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";

const BACKEND = "https://backend.example.test";

function run(path: string, headers: Record<string, string> = {}) {
  return middleware(new NextRequest(`https://retail.example.test${path}`, { headers }));
}

const rewriteTarget = (res: Response) => res.headers.get("x-middleware-rewrite");
const forwarded = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

describe("proxy /api → backend", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("reescribe /api/* al backend conservando path y query", () => {
    vi.stubEnv("BACKEND_URL", BACKEND);
    const res = run("/api/retail/restaurants/15/branches/1/active-order?x=1");
    expect(rewriteTarget(res)).toBe(`${BACKEND}/api/retail/restaurants/15/branches/1/active-order?x=1`);
  });

  it("manda la IP real y el secreto cuando hay secreto", () => {
    vi.stubEnv("BACKEND_URL", BACKEND);
    vi.stubEnv("BACKEND_PROXY_SECRET", "s3cret");
    const res = run("/api/restaurants/15", { "x-forwarded-for": "189.203.1.10, 10.0.0.1" });
    expect(forwarded(res, "x-even-proxy-secret")).toBe("s3cret");
    expect(forwarded(res, "x-even-client-ip")).toBe("189.203.1.10");
  });

  it("descarta los headers de proxy que mande el cliente", () => {
    vi.stubEnv("BACKEND_URL", BACKEND);
    vi.stubEnv("BACKEND_PROXY_SECRET", "");
    const res = run("/api/restaurants/15", {
      "x-even-proxy-secret": "falso",
      "x-even-client-ip": "1.2.3.4",
    });
    expect(forwarded(res, "x-even-proxy-secret")).toBeNull();
    expect(forwarded(res, "x-even-client-ip")).toBeNull();
  });

  it("no toca /api sin BACKEND_URL (dev local llama directo al backend)", () => {
    vi.stubEnv("BACKEND_URL", "");
    expect(rewriteTarget(run("/api/restaurants/15"))).toBeNull();
  });

  it("no toca rutas que solo empiezan con /api", () => {
    vi.stubEnv("BACKEND_URL", BACKEND);
    expect(rewriteTarget(run("/apikeys"))).toBeNull();
  });
});
