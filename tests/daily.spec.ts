import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'

const key = 'meadow-2048-v1'
const start = new Date('2026-04-04T23:59:30Z')

async function choose(page: Page, name: string) {
  await page.getByRole('button', { name: /Game mode:/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp('^' + name) })
    .click()
}

async function finish(page: Page, values: number[]) {
  await page.clock.install({ time: start })
  await page.addInitScript(
    ({ key, values }) => {
      if (localStorage.getItem(key)) return
      const tiles = values.map((value, pos) => ({ id: pos + 1, pos, value }))
      const game = { score: 0, continued: false, tiles, nextId: tiles.length + 1 }
      localStorage.setItem(
        key,
        JSON.stringify({
          mode: 'daily',
          game,
          best: 0,
          sound: false,
          reduce: true,
          previous: null,
        }),
      )
    },
    { key, values },
  )
  await page.goto('/')
  await expect(page.locator('.tile')).toHaveCount(values.length)
  await page.keyboard.press('a')
  await expect(page.getByRole('dialog')).toContainText('1-day streak')
}

test('players in different time zones get the same Daily, even after a reload and mode switch', async ({
  page,
  browser,
}) => {
  const other = await browser.newPage({ timezoneId: 'Asia/Tashkent' })
  for (const player of [page, other]) {
    await player.clock.setFixedTime(start)
    await player.emulateMedia({ reducedMotion: 'reduce' })
    await player.goto('/?mode=daily')
    await expect(player.locator('.daily-info')).toContainText('2026-04-04 UTC')
    await expect(player.getByRole('button', { name: /Undo|New Game/ })).toHaveCount(0)
    await player.keyboard.press('a')
    await player.keyboard.press('s')
    await expect(player.locator('.counters')).toContainText('2 moves')
    if (player === page) {
      await choose(player, 'Classic')
      await player.reload()
      await expect(player.getByRole('button', { name: 'Game mode: Classic' })).toBeVisible()
      await choose(player, 'Daily')
    }
    await player.keyboard.press('d')
    await expect(player.locator('.counters')).toContainText('3 moves')
  }
  const board = (p: Page) => p.evaluate((key) => JSON.parse(localStorage.getItem(key)!).game, key)
  expect(await board(page)).toEqual(await board(other))
  await other.close()
})

test('Daily locks a win across reloads, then archives it once at midnight', async ({ page }) => {
  await finish(page, [1024, 1024])
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('You reached 2048!')
  await page.reload()
  await expect(dialog).toContainText('1-day streak')
  await expect(dialog.getByRole('button', { name: /Undo|Try again|Keep playing/ })).toHaveCount(0)
  await page.clock.fastForward(35000)
  await expect(dialog).toHaveCount(0)
  await expect(page.locator('.daily-info')).toContainText('2026-04-05 UTC')
  await expect(page.locator('.scores strong')).toHaveText(['0', '2,048'])
  await expect(page.locator('.counters')).toContainText('0 moves')
  await page.reload()
  await page.getByLabel('Statistics').click()
  await expect(page.locator('.records dd').first()).toHaveText('1')
  await expect(dialog).toContainText('Daily streak · 1 day')
})

test('a loss completes Daily and a missed date clears the streak while playing another mode', async ({
  page,
}) => {
  await finish(page, [4, 8, 16, 2, 8, 16, 2, 4, 16, 2, 4, 8, 2, 2, 8, 16])
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Daily complete')
  await dialog.getByText('Switch mode').click()
  await dialog.getByRole('button', { name: /^Mini/ }).click()
  await expect(page.locator('.cell')).toHaveCount(9)
  await page.clock.fastForward(86435000)
  await expect(page.locator('.cell')).toHaveCount(9)
  await choose(page, 'Daily')
  await expect(page.locator('.daily-info')).toContainText('2026-04-06 UTC')
  await page.getByLabel('Statistics').click()
  await expect(dialog).toContainText('Daily streak · 0 days · Longest 1 day')
})

test('copy and download the winning board with date, score and streak', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await finish(page, [1024, 1024])
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Share result').click()
  await dialog.getByText('Copy text').click()
  await expect(dialog.getByText('Copied')).toBeVisible()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toContain('2048 · Daily · 2026-04-04 · Won')
  expect(text).toContain('Score 2,048 · Top tile 2048')
  expect(text).toContain('Daily streak · 1 day\nhttps://2048.dovudkhon.com/?mode=daily')
  const download = page.waitForEvent('download')
  await dialog.getByRole('link', { name: 'Save PNG' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe('2048-Daily-2026-04-04.png')
  const png = await readFile(await file.path())
  expect(png.toString('ascii', 1, 4)).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([900, 1160])
  // The first square should be filled down to its lower edge.
  const color = await page
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement) =>
      Array.from(canvas.getContext('2d')!.getImageData(100, 400, 1, 1).data),
    )
  expect(color).toEqual([240, 82, 53, 255])
})

test('Statistics offers a selectable result when clipboard access is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.goto('/')
  await expect(page.locator('.tile')).toHaveCount(2)
  await page.keyboard.press('a')
  await page.keyboard.press('s')
  await expect(page.locator('.counters')).toContainText(/[12] move/)
  await page.getByLabel('Statistics').click()
  await page.getByRole('dialog').getByText('Share result').click()
  await page.getByText('Copy text').click()
  await expect(page.getByRole('textbox')).toHaveValue(/2048 · Classic · In progress/)
})

test('the native share menu keeps the original result if midnight passes with the card open', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'share', {
      value: async ({ text }: ShareData) => {
        document.body.dataset.shared = text
      },
    }),
  )
  await finish(page, [1024, 1024])
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Share result').click()
  await page.clock.fastForward(35000)
  await dialog.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(page.locator('body')).toHaveAttribute('data-shared', /2026-04-04 · Won/)
  await dialog.getByLabel('Close').click()
  await expect(page.locator('.daily-info')).toContainText('2026-04-05 UTC')
})
