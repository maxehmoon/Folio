import type { Page } from "@playwright/test";

import { expect, test } from "./fixture";

async function postSetupForm(page: Page, path: string, fields: Record<string, string>) {
  return page.evaluate(async ({ path, fields }) => {
    const response = await fetch(path, {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams(fields),
    });
    return response.json();
  }, { path, fields });
}

test("issuing requires the reviewed draft and valid final dates", async ({ folio, page, context }) => {
  const email = "invoices@example.test";
  const password = "A-browser-regression-password-123!";
  await page.goto(`${folio.origin}/setup`);
  expect(await postSetupForm(page, "/api/setup/owner", {
    name: "Invoice Test Owner", email, password, confirmPassword: password, setupToken: folio.setupToken,
  })).toEqual({ ok: true, redirectTo: "/setup?step=organisation" });
  expect(await postSetupForm(page, "/api/setup/business", {
    name: "Invoice Test Business", email, legalName: "", phone: "", taxId: "",
    addressLine1: "1 Test Street", addressLine2: "", city: "London", region: "", postalCode: "SW1A 1AA",
    countryCode: "GB", currency: "GBP", timezone: "Europe/London", invoicePrefix: "INV",
    paymentTermsDays: "0", paymentInstructions: "", invoiceFooter: "",
  })).toEqual({ ok: true, redirectTo: "/" });

  await page.goto(`${folio.origin}/customers/new`);
  await page.getByLabel(/Customer or business name/).fill("Invoice Test Customer");
  await page.getByRole("button", { name: "Create customer" }).click();
  await page.getByRole("link", { name: "New invoice" }).click();
  await page.getByLabel("Item name").fill("Reviewed service");
  const newInvoiceUrl = page.url();
  await page.getByLabel("Unit price (GBP)").fill("10");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: "Draft invoice" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Reviewed service.*£10\.00/ })).toBeVisible();
  const firstInvoiceUrl = page.url();
  const confirmation = page.getByRole("dialog", { name: "Issue this invoice?" });
  await page.getByRole("button", { name: "Issue invoice", exact: true }).click();

  const edit = await context.newPage();
  await edit.goto(`${firstInvoiceUrl}/edit`);
  await edit.getByLabel("Unit price (GBP)").fill("25");
  await edit.getByRole("button", { name: "Save changes" }).click();
  await expect(edit.getByRole("row", { name: /Reviewed service.*£25\.00/ })).toBeVisible();
  await edit.close();

  await confirmation.getByRole("button", { name: "Issue invoice", exact: true }).click();
  await expect(confirmation.getByRole("alert")).toHaveText("This invoice changed. Review it before issuing.");
  await expect(confirmation.getByRole("button", { name: "Issue invoice", exact: true })).toHaveCount(0);
  await confirmation.getByRole("button", { name: "Review draft" }).click();
  await expect(page.getByRole("row", { name: /Reviewed service.*£25\.00/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Draft invoice" })).toBeVisible();
  await page.getByRole("button", { name: "Issue invoice", exact: true }).click();
  await confirmation.getByRole("button", { name: "Issue invoice", exact: true }).click();
  await expect(page.getByRole("heading", { name: "INV-000001" })).toBeVisible();

  await page.goto(newInvoiceUrl);
  await page.getByLabel("Item name").fill("Dated service");
  await page.getByLabel("Unit price (GBP)").fill("10");
  const issueDate = page.locator('input[name="issueDate"]');
  const yesterday = new Date(`${await issueDate.inputValue()}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const dueDate = yesterday.toISOString().slice(0, 10);

  await page.getByRole("combobox", { name: "Issue date" }).click();
  await page.getByRole("gridcell", { selected: true }).getByRole("button").click();
  await expect(issueDate).toHaveValue("");
  await page.getByRole("combobox", { name: "Due date" }).click();
  await expect(page.getByRole("grid")).toBeVisible();
  const previousDay = page.locator(`[data-day="${dueDate}"]`).getByRole("button");
  if (!(await previousDay.isVisible())) {
    await page.getByRole("button", { name: "Go to the Previous Month" }).click();
  }
  await previousDay.click();
  await expect(page.locator('input[name="dueDate"]')).toHaveValue(dueDate);
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("heading", { name: "Draft invoice" })).toBeVisible();
  await page.getByRole("button", { name: "Issue invoice", exact: true }).click();
  await confirmation.getByRole("button", { name: "Issue invoice", exact: true }).click();
  await expect(confirmation.getByRole("alert")).toHaveText("Due date cannot be before the issue date");
  await confirmation.getByRole("link", { name: "Edit draft" }).click();
  await expect(page.getByRole("heading", { name: "Edit invoice" })).toBeVisible();
});
