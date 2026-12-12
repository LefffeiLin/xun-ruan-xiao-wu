import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

const [url, expectedVersion, expectedEntryHash] = process.argv.slice(2);
assert.ok(url && expectedVersion && expectedEntryHash, 'URL, version, and entry SHA-256 required');
const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 820 },
    reducedMotion: 'reduce',
    deviceScaleFactor: 0.65,
  });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(new URL(".", url).href)) {
      errors.push(response.status() + ' ' + response.url());
    }
  });
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  assert.equal(response.status(), 200);
  assert.equal(createHash('sha256').update(await response.body()).digest('hex'), expectedEntryHash);
  assert.equal(await page.locator('body').getAttribute('data-interface'), expectedVersion);
  await page.locator('#welcome[open]').waitFor();
  if (await page.locator('#welcome').getAttribute('data-waiting-audio') === 'true') {
    await page.locator('.story-card').click();
  }
  for (const reply of ['对啊，好累啊....', '真的吗？', '进入房间']) {
    const completeLine = page.locator('#story-complete:not([hidden])');
    await page.locator('#story-complete:not([hidden]), #start:not([disabled])').first().waitFor();
    if (await completeLine.isVisible()) await completeLine.click();
    await page.getByRole('button', { name: reply, exact: true }).click();
  }
  if (expectedVersion === 'room-hints-20261212-r4') await page.locator('#guide-skip').click();
  // The older build exposes the canvas before its models and camera are ready.
  await page.locator('#room-canvas[data-focus][data-distance]').waitFor({ timeout: 150000 });
  assert.equal((await page.locator('#found-count').textContent()).trim(), '0/6');
  if (await page.locator('#keyboard-panel').getAttribute('hidden') !== null) {
    await page.locator('#help').press('Enter');
    await page.locator('#help-dialog[open]').waitFor();
    await page.locator('#keyboard-choice').press('Space');
    assert.equal(await page.locator('#keyboard-choice').isChecked(), true);
    await page.locator('#help-close').press('Enter');
  }
  if (await page.locator('.room-access').getAttribute('open') === null) {
    await page.locator('.room-access summary').press('Enter');
  }
  const cushion = page.locator('[data-object="cushion"]');
  await cushion.press('Enter');
  await page.locator('#room-canvas[data-focus="sofa"]').waitFor();
  if (await cushion.getAttribute('aria-pressed') !== 'true') await cushion.press('Enter');
  await page.locator('.room-access summary').press('Enter');
  await page.locator('[data-toy="pumpkin"].visible').press('Enter');
  await page.locator('#room-player[data-squishy-id="SQ002"]').waitFor();
  await page.locator('#room-player #toyCanvas').press('Space');
  await page.locator('#room-player[data-steps="1"]').waitFor();
  assert.equal(await page.locator('#room').getAttribute('data-popped'), '1');
  await page.locator('#back').press('Enter');
  assert.equal((await page.locator('#found-count').textContent()).trim(), '1/6');
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ url, version: expectedVersion, entrySha256: expectedEntryHash, squeezed: 'pumpkin', found: '1/6' }));
} finally {
  await browser.close();
}
