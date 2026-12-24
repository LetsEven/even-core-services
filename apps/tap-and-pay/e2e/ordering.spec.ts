import { expect, test } from "@even/e2e";
import type { Page } from "@playwright/test";
import { API_URL, BRANCH_NUMBER, ORDER_ID, ORDER_URL, RESTAURANT_ID, TABLE, mockTapAndPayApi, restaurant, tapPayOrder } from "./mocks";

const url = (path: string) => `/${RESTAURANT_ID}/${BRANCH_NUMBER}/${path}?table=${TABLE}`;

const menu = [
  {
    id: 1,
    name: "Bebidas",
    display_order: 0,
    items: [
      { id: 10, name: "Agua mineral", description: "600 ml", price: 40, discount: 0, image_url: null, is_available: true, custom_fields: [] },
    ],
  },
];

/**
 * Sucursal con "+ Ordenar" encendido. `hold` retiene las rutas que coincidan hasta llamar a `release`.
 * Con `noAccount` la mesa no tiene cuenta y el pedido abriría el folio.
 */
async function mockOrdering(page: Page, hold?: RegExp, noAccount = false) {
  await mockTapAndPayApi(page, noAccount ? { order: null } : {});
  await page.route(`${API_URL}/restaurants/*/*/complete*`, (route) =>
    route.fulfill({
      json: { success: true, data: { restaurant: { ...restaurant, tap_pay_ordering_enabled: true, tap_pay_ordering_opens_folio: noAccount }, menu } },
    }),
  );
  await page.route(`${API_URL}/tap-pay/orders/*/cart-orders`, (route) =>
    route.fulfill({ json: { success: true, data: [] } }),
  );
  await page.route(`${API_URL}/tap-pay/orders/${ORDER_ID}`, (route) =>
    route.fulfill({ json: { success: true, data: tapPayOrder } }),
  );
  let release = () => {};
  if (hold) {
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route(hold, async (route) => {
      await gate;
      await route.fallback();
    });
  }
  return () => release();
}

test("el perfil se abre sobre el menú, sin navegar a la cuenta", async ({ page }) => {
  await mockOrdering(page);
  await page.goto(ORDER_URL);
  await page.getByRole("button", { name: "Ordenar" }).click();
  await expect(page).toHaveURL(/\/menu\?/);
  await expect(page.getByText("Agua mineral")).toBeVisible();

  await page.locator("main").getByRole("button").first().click();
  await expect(page.getByPlaceholder("Número de teléfono")).toBeVisible();
  await expect(page).toHaveURL(/\/menu\?/);

  // "Atrás" cierra el perfil y deja el menú
  await page.goBack();
  await expect(page.getByPlaceholder("Número de teléfono")).toHaveCount(0);
  await expect(page).toHaveURL(/\/menu\?/);
  await expect(page.getByText("Agua mineral")).toBeVisible();
});

test("el carrito muestra su skeleton, no el aviso de vacío, mientras carga", async ({ page }) => {
  const release = await mockOrdering(page, /\/api\/cart\?/);
  await page.goto(url("cart"));

  await expect(page.locator(".animate-pulse").first()).toBeVisible();
  await expect(page.getByText("Tu carrito está vacío")).toHaveCount(0);

  release();
  await expect(page.getByText("Tu carrito está vacío")).toBeVisible();
});

test("el skeleton del menú deja paso al menú", async ({ page }) => {
  const release = await mockOrdering(page, /\/complete(\?|$)/);
  await page.goto(url("menu"));

  await expect(page.locator(".animate-pulse").first()).toBeVisible();

  release();
  await expect(page.getByText("Agua mineral")).toBeVisible();
});

test("la selección de tarjeta del pedido muestra su skeleton mientras carga el carrito", async ({ page }) => {
  const release = await mockOrdering(page, /\/api\/cart\?/);
  await page.goto(url("order-card-selection"));

  await expect(page.locator(".animate-pulse").first()).toBeVisible();

  // Sin platillos, regresa al menú
  release();
  await expect(page).toHaveURL(/\/menu\?/);
  await expect(page.getByText("Agua mineral")).toBeVisible();
});

test("agregar una tarjeta desde el perfil del menú regresa al menú", async ({ page }) => {
  await mockOrdering(page);
  await page.addInitScript(() => {
    localStorage.setItem("even_user", JSON.stringify({ id: "user_e2e" }));
    localStorage.setItem("even_access_token", "token_e2e");
  });
  await page.route(`${API_URL}/profiles/me`, (route) =>
    route.fulfill({ json: { success: true, data: { profile: { id: "user_e2e", firstName: "Ana", lastName: "E2E" } } } }),
  );
  await page.goto(url("menu"));
  await expect(page.getByText("Agua mineral")).toBeVisible();
  await page.locator("main").getByRole("button").first().click();
  await page.getByRole("button", { name: "Tarjetas" }).click();
  await page.getByRole("button", { name: /agregar/i }).click();
  await expect(page).toHaveURL(/\/add-card\?.*from=menu/);

  // "Atrás" reabre las tarjetas sobre el menú; otro "atrás" solo cierra el perfil
  await page.goBack();
  await expect(page).toHaveURL(/\/menu\?/);
  await expect(page.getByRole("button", { name: "Tarjetas" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("button", { name: "Tarjetas" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/menu\?/);
  await expect(page.getByText("Agua mineral")).toBeVisible();
});

test("en una mesa sin cuenta, el menú no vuelve a consultar la mesa en cada pantalla", async ({ page }) => {
  await mockOrdering(page, undefined, true);
  await page.goto(url("menu"));
  await expect(page.getByText("Agua mineral")).toBeVisible();

  // Desde aquí la consulta de la mesa ya no responde: el platillo debe abrir igual
  await page.route(/\/tables\/[^/]+\/(order|open-from-pos)$/, () => {});
  await page.getByText("Agua mineral").click();
  await expect(page).toHaveURL(/\/dish\/10\?/);
  await expect(page.getByRole("heading", { name: /agua mineral/i })).toBeVisible();
});

test("los pasos del pago no esperan a los participantes ni al estado de la división", async ({ page }) => {
  await mockTapAndPayApi(page);
  await page.goto(url("payment-options"));
  await expect(page.getByText("Pagar cuenta restante")).toBeVisible();

  await page.route(/\/(active-users|split-status)$/, () => {});
  await page.getByText("Pagar cuenta restante").click();
  await expect(page).toHaveURL(/\/tip-selection\?/);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("**** 4242")).toBeVisible();
});

test("confirmar pedido usa el selector de propina común: 15 % por defecto, sin 0 % y monto libre en $0", async ({ page }) => {
  await mockOrdering(page);
  await page.route(/\/api\/cart\?/, (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          cart_id: "cart_e2e",
          items: [
            { id: "ci_1", menu_item_id: 10, name: "Agua mineral", description: "", images: [], quantity: 1, price: 40, extraPrice: 0, customFields: [], subtotal: 40 },
          ],
          total_items: 1,
          total_amount: 40,
        },
      },
    }),
  );
  await page.goto(url("order-confirm"));

  await expect(page.getByRole("button", { name: "15%", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "0%", exact: true })).toHaveCount(0);
  await expect(page.getByText("$46.00 MXN")).toBeVisible();

  await page.getByRole("button", { name: "$", exact: true }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("0");
  await page.getByRole("button", { name: "Confirmar propina" }).click();
  await expect(page.getByText("$40.00 MXN")).toHaveCount(2);

  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/order-card-selection\?.*tipAmount=0\.00/);
});
