import { test, expect, type Page } from '@playwright/test'

const key = 'meadow-2048-v1'
async function seed(page: Page, values: number[], best = 0) {
  await page.addInitScript(
    ({ values, key, best }) => {
      if (localStorage.getItem(key)) return
      const tiles = values.map((value, pos) => ({ value, pos, id: pos + 1 }))
      const game = { score: 0, tiles, nextId: tiles.length + 1, continued: false }
      localStorage.setItem(
        key,
        JSON.stringify({
          mode: 'classic',
          game,
          previous: null,
          sound: false,
          reduce: false,
          best,
        }),
      )
    },
    { key, values, best },
  )
  await page.goto('/')
  await expect(page.locator('.tile')).toHaveCount(values.length)
}

test('a legacy save earns badges silently and an earned tile survives undo and reload', async ({
  page,
}) => {
  await seed(page, [64, 64], 10500)
  await expect(page.locator('.badge-notice')).toBeEmpty()
  await page.getByLabel('Achievements').click()
  await expect(page.locator('.earned')).toHaveCount(2)
  await expect(page.locator('.earned').last()).toContainText('High scorer')
  await page.keyboard.press('Escape')
  await page.keyboard.press('a')
  await expect(page.getByRole('status')).toContainText('Building up')
  await page.getByText('Undo', { exact: true }).click()
  await page.reload()
  await expect(page.locator('.tile')).toHaveText(['64', '64'])
  await page.getByLabel('Achievements').click()
  await expect(page.locator('.earned')).toHaveCount(3)
  await expect(page.locator('.personal')).toContainText('128')
  await expect(page.locator('.badges li')).toHaveCount(12)
})

test('theme follows the player through mode switches, reload and PNG sharing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await seed(page, [2, 2])
  await page.getByRole('button', { name: 'Settings' }).click()
  for (const name of ['Paper', 'Tide', 'Grove', 'Bloom']) {
    const button = page.getByRole('button', { name })
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('data-theme', name)
  }
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: /Game mode:/ }).click()
  await page.getByRole('button', { name: /^Zen/ }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'Bloom')
  await expect(page.locator('.cell')).toHaveCount(25)
  await page.keyboard.press('a')
  await page.keyboard.press('s')
  await expect(page.locator('.counters')).toContainText(/[12] move/)
  await page.getByLabel('Statistics').click()
  await page.getByRole('dialog').getByText('Share result').click()
  await expect(page.getByRole('link', { name: 'Save PNG' })).toBeVisible()
  const pixel = await page
    .locator('canvas')
    .evaluate((c: HTMLCanvasElement) =>
      Array.from(c.getContext('2d')!.getImageData(1, 1, 1, 1).data),
    )
  expect(pixel).toEqual([26, 17, 33, 255])
})

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test('game over respects ' + reducedMotion + ' and keeps undo available', async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await seed(page, [4, 8, 16, 2, 8, 16, 2, 4, 16, 2, 4, 8, 2, 2, 8, 16])
    await page.keyboard.press('a')
    const tile = page.locator('.finish-tiles span').last()
    await expect(tile).toHaveText('16')
    await expect(tile).toHaveCSS('animation-name', reducedMotion === 'reduce' ? 'none' : 'settle')
    await page.getByText('View achievements').click()
    await expect(page.locator('.badges')).toBeVisible()
    await page.keyboard.press('Escape')
    await page.getByText('Undo last move').click()
    await expect(page.locator('.tile')).toHaveCount(16)
  })
}

test('installable shell restores a saved game and opens Daily with the network disabled', async ({
  page,
  context,
}) => {
  await seed(page, [2, 2])
  await page.keyboard.press('a')
  await expect(page.locator('.scores strong').first()).toHaveText('4')
  await page.getByLabel('Settings').click()
  await expect(page.getByText('Ready to play offline')).toBeVisible({ timeout: 15000 })
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null)
  await context.setOffline(true)
  const response = await page.reload()
  expect(response?.fromServiceWorker()).toBe(true)
  await expect(page.locator('.scores strong').first()).toHaveText('4')
  await page.getByText('Undo', { exact: true }).click()
  await expect(page.locator('.scores strong').first()).toHaveText('0')
  await page.goto('/?mode=daily')
  await expect(page.getByRole('button', { name: 'Game mode: Daily' })).toBeVisible()
  const sizes = await page.evaluate(async () => {
    const manifest = await (await fetch('./manifest.webmanifest')).json()
    return Promise.all(
      manifest.icons.map(async ({ src }: { src: string }) => {
        const image = await createImageBitmap(await (await fetch(src)).blob())
        return [image.width, image.height]
      }),
    )
  })
  expect(sizes).toEqual([
    [192, 192],
    [512, 512],
    [512, 512],
  ])
})

test('Settings uses an available browser install prompt once', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Settings').click()
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(event, { prompt: async () => window.dispatchEvent(new Event('appinstalled')) })
    window.dispatchEvent(event)
  })
  await page.getByRole('button', { name: 'Install 2048' }).click()
  await expect(page.getByText('Install 2048')).toHaveCount(0)
})
