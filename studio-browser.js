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

export async function verifyEvidence(page, url) {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const see = (s) => page.getByText(s, { exact: true }).first().waitFor();
  const open = async (name) => {
    await page
      .getByRole("navigation")
      .getByRole("link", { name, exact: true })
      .click();
    await page.locator("h1").filter({ hasText: name }).waitFor();
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      page.viewportSize().width,
      name,
    );
  };
  await page.goto(url + "/studio");
  await open("Model checks");
  await click("Run three cases");
  await see("3 / 3 passed");
  await see("Review the conflicting target");
  await open("Specialists");
  await click("Draft field report");
  await see("Saved attendance · 30%");
  await open("Run recovery");
  const privateText = "Review the sand survey";
  await page.locator("#text").fill(privateText);
  await click("Run and drop reply");
  await see("Confirmation missing");
  assert.ok(
    !JSON.stringify(await page.evaluate(() => ({ ...localStorage }))).includes(
      privateText,
    ),
  );
  await page.reload();
  await see("Confirmation missing");
  await page.locator("#persona").selectOption("fern");
  await see("No unresolved runs");
  await page.locator("#persona").selectOption("reed");
  await click("Check receipt");
  await see("Recovered without dispatch");
  assert.equal(
    await page.evaluate(
      () =>
        Object.keys(localStorage).filter((k) => k.startsWith("canopy:run:"))
          .length,
    ),
    0,
  );
  // Simulate a browser storage failure and check the real HTTP boundary.
  let sent = 0;
  const track = (req) => {
    if (
      req.url().endsWith("/studio/api") &&
      req.postDataJSON().action === "run"
    )
      sent++;
  };
  page.on("request", track);
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await click("Run and drop reply");
  await page.getByRole("alert").waitFor();
  assert.equal(sent, 0);
  page.off("request", track);
  await page.reload();
  await open("Voice ledger");
  await click("Race two sessions");
  await see("1 accepted · 1 denied");
  await click("Settle four minutes");
  await click("Repeat report");
  await see("Duplicate ignored");
  await click("Race two sessions");
  await click("Expire hold");
  await click("Send late report");
  await see("Late report rejected");
  await open("Image jobs");
  await click("Render preview");
  await click("Cancel job");
  await see("Canceled");
  await page.locator("#fixture").selectOption("late");
  await click("Render preview");
  await page.locator("#fixture").selectOption("malformed");
  await click("Render preview");
  await see("Invalid image rejected");
  await page.locator("#fixture").selectOption("ok");
  await click("Render preview");
  await see("Ready for review");
  await click("Keep revision");
  await see("Revision 1 saved");
  await page.waitForTimeout(2700);
  await see("Revision 1 saved");
  assert.equal(
    await page.locator("#prints").evaluate((el) => {
      const frame = el.firstElementChild;
      return (
        frame.width > 0 &&
        (frame.tagName === "IMG"
          ? frame.naturalWidth > 0
          : frame.getContext("2d").getImageData(0, 0, 1, 1).data[3] === 255)
      );
    }),
    true,
    "a decoded copy should remain visible",
  );
  await open("Media room");
  await click("Connect peers");
  await see("Playback held");
  await click("Retry playback");
  await page
    .getByText("Receiving audio and video", { exact: true })
    .waitFor({ timeout: 12000 });
  await click("Leave room");
  await see("Room closed");
  assert.equal(
    await page.locator("#receiver").evaluate((v) => v.srcObject),
    null,
  );
  await click("Connect peers");
  await open("Image jobs");
  await see("No render yet");
  await open("Media room");
  await see("Room offline");
}
