import { expect, test } from "@even/e2e";
import { mockTapOrderApi } from "./api";

const ADD_CARD = "/15/1/add-card?table=2";

test.beforeEach(async ({ page }) => {
  // El layout carga el SDK de EcartPay; un stub vacío basta para estas pantallas.
  await page.route("https://pay.ecart.com/sdk/pay.js", (route) =>
    route.fulfill({ contentType: "text/javascript", body: "" }),
  );
});

test("muestra el formulario para agregar tarjeta", async ({ page }) => {
  await mockTapOrderApi(page);
  const sdk = page.waitForRequest("https://pay.ecart.com/sdk/pay.js");
  await page.goto(ADD_CARD);

  await expect(page).toHaveTitle("Even Tap Order & Pay");
  await expect(page.getByText("Agrega tu tarjeta para continuar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar" })).toBeVisible();
  await sdk;
});

test("valida los campos requeridos sin guardar la tarjeta", async ({ page }) => {
  const paymentsApi = await mockTapOrderApi(page);
  await page.goto(ADD_CARD);
  const save = page.getByRole("button", { name: "Guardar" });
  await expect(save).toBeDisabled();
  // force: Playwright no hace clic en botones con aria-disabled.
  await save.click({ force: true });

  await expect(page.getByText("Ingresa tu nombre completo")).toBeVisible();
  await expect(page.getByText("Ingresa el número de tarjeta")).toBeVisible();
  await expect(page.getByText("Ingresa el CVV")).toBeVisible();
  expect(paymentsApi.requests.filter((r) => r.method === "POST")).toEqual([]);
});

test("guarda la tarjeta a través de @even/payments", async ({ page }) => {
  const paymentsApi = await mockTapOrderApi(page);
  await page.goto(ADD_CARD);
  await page.getByPlaceholder("John Doe").fill("Ana Lopez");
  await page.getByPlaceholder("**** 2098").fill("4000 0566 5566 5556");
  await page.getByPlaceholder("123").fill("123");

  const saved = page.waitForRequest((req) => req.method() === "POST" && req.url().endsWith("/payment-methods"));
  await page.getByRole("button", { name: "Guardar" }).click();
  await saved;

  expect(paymentsApi.requests).toContainEqual({
    method: "POST",
    path: "/payment-methods",
    body: expect.objectContaining({ fullName: "Ana Lopez", cvv: "123" }),
  });
});

test("no deja guardar una tarjeta de débito Banorte", async ({ page }) => {
  const paymentsApi = await mockTapOrderApi(page);
  await page.goto(ADD_CARD);
  await page.getByPlaceholder("John Doe").fill("Ana Lopez");
  await page.getByPlaceholder("123").fill("123");

  const message = page.getByText("Esta tarjeta no es compatible");
  await page.getByPlaceholder("**** 2098").fill("4765 8800 0000 000");
  await expect(message).toBeHidden();
  await page.getByPlaceholder("**** 2098").fill("4765 8800 0000 0002");
  await expect(message).toBeVisible();
  const save = page.getByRole("button", { name: "Guardar" });
  await expect(save).toBeDisabled();
  await save.click({ force: true });
  await expect(message).toBeVisible();

  await page.getByPlaceholder("**** 2098").fill("4000 0566 5566 5556");
  await expect(save).toBeEnabled();
  expect(paymentsApi.requests.filter((r) => r.method === "POST")).toEqual([]);
});
