import { describe, expect, it } from "vitest";
import { posthogRewrites, posthogUiHost } from "./next";

describe("posthogRewrites", () => {
  it("manda /ingest/static a assets y el resto a ingesta", () => {
    expect(posthogRewrites("https://eu.i.posthog.com")).toEqual([
      { source: "/ingest/static/:path*", destination: "https://eu-assets.i.posthog.com/static/:path*" },
      { source: "/ingest/:path*", destination: "https://eu.i.posthog.com/:path*" },
    ]);
  });

  it("deriva el ui host", () => {
    expect(posthogUiHost("https://us.i.posthog.com")).toBe("https://us.posthog.com");
  });
});
