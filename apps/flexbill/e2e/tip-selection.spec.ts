import { expect, test } from "@even/e2e";
import type { Page } from "@playwright/test";
import { API_URL, BRANCH_NUMBER, RESTAURANT_ID, SESSION, TABLE, dishOrders, mockFlexBillApi } from "./mocks";

const tipUrl = (type: string) =>
  `/${RESTAURANT_ID}/${BRANCH_NUMBER}/tip-selection?table=${TABLE}&session=${SESSION}&type=${type}`;
const continuar = (page: Page) => page.getByRole("button", { name: "Continuar", exact: true });

/** Cuenta de la mesa con platillos y montos propios de la prueba. */
async function mockBill(page: Page, dishes: unknown[], summary: Record<string, unknown>) {
  await page.route(`${API_URL}/**/tables/*/orders`, (route) => route.fulfill({ json: { success: true, data: dishes } }));
  await page.route(`${API_URL}/**/tables/*/summary`, (route) =>
    route.fulfill({
      json: {
        success: true,
        data: {
          restaurant_id: RESTAURANT_ID,
          branch_number: BRANCH_NUMBER,
          table_number: TABLE,
          no_items: dishes.length,
          status: "not_paid",
          ...summary,
        },
      },
    }),
  );
}

const [first, second] = dishOrders;
const burgers = { ...second, item: "Hamburguesa", guest_name: "Beto", quantity: 2, price: 90 };

test("cuenta completa: total con propina de 15% y lo ya pagado", async ({ page }) => {
  await mockFlexBillApi(page);
  await mockBill(page, dishOrders, { total_amount: 360, paid_amount: 160, remaining_amount: 200 });
  await page.goto(tipUrl("full-bill"));

  await expect(page.getByRole("heading", { name: "Cierra la cuenta" })).toBeVisible();
  await expect(page.getByText("$230.00", { exact: true })).toBeVisible();
  await expect(page.getByText("$200.00 restante + $30.00 propina")).toBeVisible();
  await expect(page.getByText("Pagado $160.00")).toBeVisible();
  await continuar(page).click();
  await expect(page).toHaveURL(/card-selection\?type=full-bill&amount=230&baseAmount=200&tipAmount=30&/);
});

test("elegir monto: se topa en lo restante y respeta el mínimo de compra", async ({ page }) => {
  await mockFlexBillApi(page);
  await page.goto(tipUrl("choose-amount"));

  const monto = page.getByLabel("Tu monto").first();
  await expect(page.getByRole("button", { name: "Escribe un monto" })).toBeDisabled();
  await monto.fill("10");
  await expect(continuar(page)).toBeDisabled();
  await monto.fill("999");
  await expect(monto).toHaveValue("360.00");
  await expect(page.getByText("Máximo $360.00")).toBeVisible();
  // FlexBill no exige un mínimo pendiente: puede dejar menos de $10
  await monto.fill("355");
  await continuar(page).click();
  await expect(page).toHaveURL(/type=choose-amount&amount=408\.25&baseAmount=355&tipAmount=53\.25&/);
});

test("elegir platillos: se pagan completos, sin piezas, y se filtran por comensal", async ({ page }) => {
  await mockFlexBillApi(page);
  await mockBill(page, [first, burgers], { total_amount: 360, paid_amount: 0, remaining_amount: 360 });
  await page.goto(tipUrl("select-items"));

  await expect(page.getByRole("button", { name: "Elige tus artículos" })).toBeDisabled();
  await expect(page.getByText("Ver piezas")).toHaveCount(0);
  await page.getByRole("button", { name: "Todos" }).click();
  await page.getByRole("button", { name: "Beto", exact: true }).click();
  await expect(page.getByText("Club sándwich")).toHaveCount(0);
  await page.getByRole("button", { name: "Seleccionar Hamburguesa" }).click();
  await continuar(page).click();
  await expect(page).toHaveURL(/type=select-items&amount=207&baseAmount=180&tipAmount=27&selectedItems=do_e2e_2&/);
});

test("elegir platillos: lo que no cabe en lo restante queda bloqueado", async ({ page }) => {
  await mockFlexBillApi(page);
  await mockBill(page, [first, burgers], { total_amount: 360, paid_amount: 160, remaining_amount: 200 });
  await page.goto(tipUrl("select-items"));

  await page.getByRole("button", { name: "Seleccionar Club sándwich" }).click();
  await expect(page.getByRole("button", { name: "Seleccionar Hamburguesa" })).toBeDisabled();
  await expect(page.getByText("Excede lo que falta por pagar")).toBeVisible();
  await expect(continuar(page)).toBeEnabled();
});
