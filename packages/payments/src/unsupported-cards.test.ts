import { describe, expect, it } from "vitest";
import { isBanorteDebitCard } from "./unsupported-cards";

describe("isBanorteDebitCard", () => {
  it("detecta el BIN con el número completo, con o sin espacios", () => {
    expect(isBanorteDebitCard("4765 88")).toBe(false);
    expect(isBanorteDebitCard("4765 8800 0000 000")).toBe(false);
    expect(isBanorteDebitCard("4765 8800 0000 0002")).toBe(true);
    expect(isBanorteDebitCard("4915660000000000")).toBe(true);
  });

  it("deja pasar crédito Banorte y otros bancos", () => {
    expect(isBanorteDebitCard("4931 7300 0000 0000")).toBe(false);
    expect(isBanorteDebitCard("4242 4242 4242 4242")).toBe(false);
    expect(isBanorteDebitCard("")).toBe(false);
  });
});
