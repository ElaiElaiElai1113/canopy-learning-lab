import assert from "node:assert/strict";
export async function verifyStudio(page, url) {
  await page.goto(url + "/studio");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const open = async (name) => {
    await page.getByRole("link", { name, exact: true }).first().click();
    await page.locator("h1").filter({ hasText: name }).waitFor();
  };
  await page.getByRole("heading", { name: "Field station" }).waitFor();
  await open("Knowledge");
  await click("Import transcript");
  await click("Approve source");
  await open("Ask Canopy");
  await click("Find evidence");
  await page.getByText("Offline template", { exact: true }).first().waitFor();
  await page
    .getByText(/Passage 1/)
    .first()
    .waitFor();
  await open("Onboarding");
  await click("Suggest a profile");
  await page.locator("#profile").fill("Map the estuary");
  await page.route("**/studio/api", (r) => r.abort(), { times: 1 });
  await click("Apply profile");
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator("#profile").inputValue(), "Map the estuary");
  await click("Apply profile");
  await page.getByText("Map the estuary", { exact: true }).first().waitFor();
  await open("Classroom");
  await click("Publish lesson");
  await page
    .getByText("Reading tide charts", { exact: true })
    .first()
    .waitFor();
  await page.locator("#persona").selectOption("fern");
  await page.getByText("Basics track", { exact: true }).waitFor();
  assert.equal(
    await page.getByText("Reading tide charts", { exact: true }).count(),
    0,
  );
  await open("Partners");
  await click("Submit for review");
  await page.locator("#persona").selectOption("reed");
  await click("Approve proposal");
  await page.getByText("approved", { exact: true }).first().waitFor();
  await open("Agents");
  await click("Draft invitation");
  await click("Prepare confirmation");
  await click("Save draft pack");
  await page.getByText("Revision 1").waitFor();
  await open("Strategy");
  await click("Calculate rates");
  await page.getByText("30%").waitFor();
  await click("Diagnose bottleneck");
  await click("Record experiment");
  await page.getByText("Revision 1").waitFor();
  await open("Creative studio");
  await click("Check spoken words");
  await page.getByText("Within target").waitFor();
  await open("Weekly coach");
  await click("Schedule check-in");
  await click("Ask the coach");
  await click("Add weekly task");
  await click("Complete task");
  await page.getByText("Completed", { exact: true }).waitFor();
  await open("Automations");
  await click("Receive event");
  await click("Simulate timeout");
  await click("Verify receipt");
  await page.getByText("confirmed", { exact: true }).waitFor();
  await open("Expedition");
  await click("River");
  await page.getByText(/Last check-in/).waitFor();
  for (const title of [
    "Agents",
    "Strategy",
    "Creative studio",
    "Weekly coach",
    "Community",
    "Automations",
    "Operations",
    "Expedition",
    "Classroom",
    "Knowledge",
    "Ask Canopy",
    "Onboarding",
    "Field station",
  ]) {
    await open(title);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      page.viewportSize().width,
      title,
    );
  }
}
