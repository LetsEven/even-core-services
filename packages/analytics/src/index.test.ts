import { beforeEach, describe, expect, it, vi } from "vitest";

const ph = vi.hoisted(() => ({
  init: vi.fn(),
  register: vi.fn(),
  identify: vi.fn(),
  group: vi.fn(),
  reset: vi.fn(),
  captureException: vi.fn(),
  get_distinct_id: vi.fn(() => "anon"),
}));
vi.mock("posthog-js", () => ({ default: ph }));

async function load() {
  vi.resetModules();
  return import("./index");
}

describe("@even/analytics", () => {
  beforeEach(() => {
    Object.values(ph).forEach((fn) => fn.mockClear());
    vi.stubGlobal("window", {});
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    vi.stubGlobal("document", { cookie: "" });
  });

  it("no hace nada sin key", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "" });
    a.identifyDiner({ id: "u1" });
    expect(ph.init).not.toHaveBeenCalled();
    expect(ph.identify).not.toHaveBeenCalled();
  });

  it("inicializa por el proxy, graba inputs salvo OTP/password y registra el servicio", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    expect(ph.init).toHaveBeenCalledWith(
      "phc_x",
      expect.objectContaining({
        api_host: "/ingest",
        capture_exceptions: true,
        session_recording: expect.objectContaining({ maskAllInputs: false, maskInputOptions: { password: true } }),
      }),
    );
    expect(ph.register).toHaveBeenCalledWith({ service: "pick-and-go", app_source: "monorepo" });
  });

  it("enmascara solo el código OTP", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    const { maskInputFn } = ph.init.mock.calls[0][1].session_recording;
    expect(maskInputFn("123456", { getAttribute: () => "one-time-code" })).toBe("******");
    expect(maskInputFn("5512345678", { getAttribute: () => "tel" })).toBe("5512345678");
  });

  it("arranca con el guest id de Even en la primera visita", async () => {
    localStorage.setItem("even-guest-id", "guest-1-abc");
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    expect(ph.init.mock.calls[0][1].bootstrap).toEqual({ distinctID: "guest-1-abc" });
  });

  it("crea el guest id si no existe, con el formato de GuestContext", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    const id = localStorage.getItem("even-guest-id");
    expect(id).toMatch(/^guest-\d+-[a-z0-9]+$/);
    expect(ph.init.mock.calls[0][1].bootstrap).toEqual({ distinctID: id });
  });

  it("no fuerza el guest id si PostHog ya tiene identidad (p. ej. después de un logout)", async () => {
    localStorage.setItem("even-guest-id", "guest-1-abc");
    localStorage.setItem("ph_phc_x_posthog", "{}");
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    expect(ph.init.mock.calls[0][1].bootstrap).toBeUndefined();
  });

  it("agrupa por restaurante y por sucursal con key única", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "monorepo", key: "phc_x" });
    a.setRestaurantGroup({ id: 29, name: "Dataframe" }, 2);
    expect(ph.group).toHaveBeenCalledWith("restaurant", "29", { name: "Dataframe" });
    expect(ph.group).toHaveBeenCalledWith("branch", "29-2", { restaurant_id: "29", branch_number: 2 });
  });

  it("vuelve a registrar el servicio después de reset", async () => {
    const a = await load();
    a.initAnalytics({ service: "pick-and-go", appSource: "standalone", key: "phc_x" });
    ph.register.mockClear();
    a.resetAnalytics();
    expect(ph.reset).toHaveBeenCalled();
    expect(ph.register).toHaveBeenCalledWith({ service: "pick-and-go", app_source: "standalone" });
  });
});
