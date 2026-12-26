/** 同じログインの2タブで保存をずらす。API応答は差し替えず、再編集開始までの更新回数も検査する。 */
import assert from "node:assert/strict";

export async function runRequestConflict({ login, openRequest, expect, passed, state }) {
  let path;
  const { page, context } = await login("applicant", failure =>
    failure.pathname === path && failure.method === "PATCH" && failure.status === 409);
  const title = "別タブの保存 " + Date.now();
  const button = (tab, name) => tab.getByRole("button", { name, exact: true });
  const body = tab => tab.getByRole("textbox", { name: "本文", exact: true });
  await button(page, "申請作成").click();
  await page.getByRole("textbox", { name: "件名", exact: true }).fill(title);
  await body(page).fill("購入予定");
  await button(page, "下書き保存").click();
  await state(page, "下書き");
  path = "/api/requests/" + await page.locator(".detail-id").innerText();
  const writes = [];
  context.on("request", request => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.startsWith(path) && ["PATCH", "POST"].includes(request.method())) {
      writes.push([pathname, request.postDataJSON().expectedVersion]);
    }
  });
  const first = await context.newPage();
  await first.goto(page.url());
  await openRequest(first, title);
  await body(first).fill("モニター3台");
  await body(page).fill("モニター2台");
  await button(first, "変更を保存").click();
  await expect(first.getByText("申請内容を保存しました。", { exact: true })).toBeVisible();

  const response = page.waitForResponse(r => new URL(r.url()).pathname === path && r.request().method() === "PATCH");
  await button(page, "変更を保存").click();
  const conflict = await response;
  assert.equal(conflict.status(), 409);
  assert.equal((await conflict.json()).error.code, "VERSION_CONFLICT");
  await expect(page.locator(".compare-version.latest p")).toHaveText("モニター3台");
  await expect(page.locator(".compare-version:not(.latest) p")).toHaveText("モニター2台");
  await button(page, "自分の入力を破棄").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "最新版をもとに編集").click();
  await expect(page.locator(".input-reference")).toContainText("モニター2台");
  await expect(body(page)).toHaveValue("モニター3台");
  await expect(button(page, "申請する")).toBeDisabled();
  assert.deepEqual(writes, [[path, 0], [path, 0]]);
  await body(page).fill("モニター3台のうち2台を先行購入");
  await button(page, "申請する").click();
  await state(page, "承認待ち");
  assert.deepEqual(writes, [[path, 0], [path, 0], [path, 1], [path + "/submit", 2]]);
  passed("古いタブの上書き拒否・入力保持・手動再編集と保存後の版による提出");
}
