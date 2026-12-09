import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));
const profileDir = path.resolve(here, '../../browser-data');

const FACEBOOK_URL = 'https://www.facebook.com/';

const AUDIENCE_LABELS = {
  Public: ['Public', 'Công khai'],
  Friends: ['Friends', 'Bạn bè'],
  'Only me': ['Only me', 'Chỉ mình tôi'],
};

let context;
let opening;

/**
 * Returns an active Playwright Page pointed at Facebook, launching the persistent
 * Chromium profile if it is not already open.
 */
async function ensureFacebookPage() {
  if (context) {
    try {
      const pages = context.pages();
      if (pages.length) {
        const page = pages[0];
        await page.bringToFront();
        if (!page.url().startsWith(FACEBOOK_URL)) {
          await page.goto(FACEBOOK_URL, { waitUntil: 'domcontentloaded' });
        }
        return page;
      }
    } catch {
      context = undefined;
    }
  }

  if (opening) {
    await opening;
    return context.pages()[0];
  }

  opening = (async () => {
    context = await chromium.launchPersistentContext(profileDir, {
      headless: false,
      viewport: { width: 1366, height: 900 },
      args: ['--start-maximized'],
    });
    const page = context.pages()[0] ?? (await context.newPage());
    await page.goto(FACEBOOK_URL, { waitUntil: 'domcontentloaded' });
  })();

  try {
    await opening;
    return context.pages()[0];
  } catch (error) {
    context = undefined;
    throw error;
  } finally {
    opening = undefined;
  }
}

/**
 * Opens Facebook in the persistent Chromium window.
 */
export async function openFacebook() {
  const page = await ensureFacebookPage();
  await page.goto(FACEBOOK_URL, { waitUntil: 'domcontentloaded' });
}

/**
 * Scrolls through the audience picker dialog so off-screen options become visible.
 */
async function scrollAudienceDialog(page, audienceDialog) {
  const seeMoreBtn = audienceDialog
    .locator('[role="button"]:has-text("See more"), [role="button"]:has-text("Xem thêm")')
    .first();
  if (await seeMoreBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
    await seeMoreBtn.click();
    await page.waitForTimeout(400);
  }

  const box = await audienceDialog.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(400);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(400);
  }

  await audienceDialog.evaluate((el) => {
    el.querySelectorAll('*').forEach((child) => {
      if (child.scrollHeight > child.clientHeight) {
        child.scrollTop = child.scrollHeight;
      }
    });
  });
  await page.waitForTimeout(400);
}

/**
 * Attempts to select the requested post audience inside the Facebook composer dialog.
 * Returns true only if the composer button visibly reflects the chosen audience.
 */
async function selectAudience(dialog, audience) {
  const targets = AUDIENCE_LABELS[audience];
  if (!targets) return false;

  const page = dialog.page();
  try {
    const trigger = dialog
      .locator(
        '[role="button"][aria-label*="Edit privacy" i], [role="button"][aria-label*="quyền riêng tư" i], [role="button"]:has-text("Public"), [role="button"]:has-text("Friends"), [role="button"]:has-text("Only me"), [role="button"]:has-text("Công khai"), [role="button"]:has-text("Bạn bè"), [role="button"]:has-text("Chỉ mình tôi")'
      )
      .first();
    if (!(await trigger.isVisible({ timeout: 2000 }).catch(() => false))) return false;
    await trigger.click();

    const audienceDialog = page
      .locator('[role="dialog"]')
      .filter({ hasText: /Post audience|Đối tượng của bài viết/i })
      .last();
    await audienceDialog.waitFor({ state: 'visible', timeout: 4000 });

    let clicked = false;
    for (const label of targets) {
      const option = audienceDialog.getByText(label, { exact: false }).first();
      if ((await option.count()) === 0) {
        await scrollAudienceDialog(page, audienceDialog);
      }
      if ((await option.count()) === 0) continue;

      await option.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
      const clickTarget = option
        .locator('xpath=ancestor-or-self::*[@role="radio" or @role="menuitemradio" or @role="button" or @tabindex="0"][1]')
        .first();

      if (await clickTarget.isVisible({ timeout: 1500 }).catch(() => false)) {
        await clickTarget.click();
        clicked = true;
        break;
      }
      if (await option.isVisible({ timeout: 1500 }).catch(() => false)) {
        await option.click();
        clicked = true;
        break;
      }
    }

    const doneBtn = audienceDialog
      .locator('[aria-label="Done"], [aria-label="Xong"], [role="button"]:has-text("Done"), [role="button"]:has-text("Xong")')
      .last();
    if (await doneBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await doneBtn.click();
    } else {
      const backBtn = audienceDialog.locator('[aria-label="Back"], [aria-label="Quay lại"]').first();
      if (await backBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await backBtn.click();
      }
    }
    await audienceDialog.waitFor({ state: 'hidden', timeout: 3000 }).catch(() => {});

    if (!clicked) return false;

    await page.waitForTimeout(400);
    for (const label of targets) {
      const updated = await dialog
        .locator(`[role="button"]:has-text("${label}"), [role="button"][aria-label*="${label}"]`)
        .first()
        .isVisible({ timeout: 1500 })
        .catch(() => false);
      if (updated) return true;
    }
    return false;
  } catch {
    const backBtn = page
      .locator('[role="dialog"] [aria-label="Back"], [role="dialog"] [aria-label="Quay lại"]')
      .first();
    if (await backBtn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await backBtn.click().catch(() => {});
    }
    return false;
  }
}

/**
 * Writes base64-encoded images into a temporary directory and returns { tempDir, filePaths }.
 */
async function writeTempImages(images) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'postmate-'));
  const filePaths = [];
  for (let i = 0; i < images.length; i += 1) {
    const img = images[i];
    const safeName = path.basename(img.name || `image-${i + 1}.png`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = path.join(tempDir, `${i}-${safeName}`);
    await fs.writeFile(filePath, Buffer.from(img.dataBase64, 'base64'));
    filePaths.push(filePath);
  }
  return { tempDir, filePaths };
}

/**
 * Attaches image files to the Facebook post composer dialog.
 */
async function attachImages(page, dialog, filePaths) {
  let fileInput = dialog.locator('input[type="file"]').first();
  if ((await fileInput.count()) === 0) {
    const photoBtn = dialog
      .locator('[aria-label*="Photo/video" i], [aria-label*="Ảnh/video" i]')
      .first();
    if (await photoBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await photoBtn.click();
      await page.waitForTimeout(800);
    }
    fileInput = dialog.locator('input[type="file"]').first();
    if ((await fileInput.count()) === 0) {
      fileInput = page.locator('input[type="file"][accept*="image"]').last();
    }
  }
  await fileInput.setInputFiles(filePaths);
  await page.waitForTimeout(1500);
}

/**
 * Opens the Facebook composer, fills text, attaches images, selects audience, and publishes.
 */
export async function publishToFacebook({ content = '', audience = 'Public', images = [] }) {
  const page = await ensureFacebookPage();
  await page.goto(FACEBOOK_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);

  const currentUrl = page.url();
  const hasLoginInput = await page.locator('input[name="email"]').isVisible({ timeout: 1500 }).catch(() => false);
  if (hasLoginInput || currentUrl.includes('/login') || currentUrl.includes('/checkpoint')) {
    throw new Error(
      'You are not logged in to Facebook or Facebook requires verification. Please sign in manually in the Chromium window and try again.'
    );
  }

  const composerTrigger = page
    .locator('[role="button"]:has-text("What\'s on your mind"), [role="button"]:has-text("Bạn đang nghĩ gì")')
    .first();
  if (!(await composerTrigger.isVisible({ timeout: 8000 }).catch(() => false))) {
    throw new Error(
      'Could not find the Facebook post composer. Please check the Chromium window (you may need to sign in or dismiss a popup).'
    );
  }
  await composerTrigger.click();

  const dialog = page
    .locator('[role="dialog"]')
    .filter({ has: page.locator('[contenteditable="true"]') })
    .last();
  await dialog.waitFor({ state: 'visible', timeout: 10000 });

  if (content.trim()) {
    const textbox = dialog.locator('[contenteditable="true"]').first();
    await textbox.waitFor({ state: 'visible', timeout: 8000 });
    await textbox.click();
    await page.keyboard.insertText(content);
  }

  let tempDir;
  try {
    if (images.length > 0) {
      const temp = await writeTempImages(images);
      tempDir = temp.tempDir;
      await attachImages(page, dialog, temp.filePaths);
    }

    const audienceUpdated = await selectAudience(dialog, audience);
    if (audience === 'Only me' && !audienceUpdated) {
      throw new Error(
        'Could not switch audience to "Only me". Stopped before publishing to avoid posting with the wrong privacy setting — please select it manually in Chromium.'
      );
    }

    const postBtn = dialog
      .locator('[role="button"][aria-label="Post"], [role="button"][aria-label="Đăng"]')
      .last();
    await postBtn.waitFor({ state: 'visible', timeout: 8000 });

    await page.waitForFunction(
      (btn) => btn && btn.getAttribute('aria-disabled') !== 'true',
      await postBtn.elementHandle(),
      { timeout: 15000 }
    );

    await postBtn.click();
    await dialog.waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});

    return { audienceUpdated };
  } finally {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    }
  }
}

/**
 * Closes the persistent Chromium browser context if open.
 */
export async function closeBrowser() {
  if (context) await context.close();
  context = undefined;
}
