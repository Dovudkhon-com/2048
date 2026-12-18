import { test, expect, type Page } from '@playwright/test'

const key = 'meadow-2048-v1'

async function choose(page: Page, mode: string) {
  await page.getByRole('button', { name: /Game mode:/ }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: new RegExp('^' + mode) })
    .click()
  await expect(page.getByRole('button', { name: 'Game mode: ' + mode })).toBeVisible()
}

async function position(page: Page) {
  return page
    .locator('.tile')
    .evaluateAll((tiles) =>
      tiles.map((t) => [t.getAttribute('data-pos'), t.textContent].join(':')).sort(),
    )
}

async function seed(page: Page, mode: string, value = 2) {
  await page.addInitScript(
    ({ key, mode, value }) => {
      if (localStorage.getItem(key)) return
      const game = {
        score: 0,
        nextId: 3,
        continued: false,
        tiles: [
          { id: 1, pos: 0, value },
          { id: 2, pos: 1, value },
        ],
      }
      localStorage.setItem(
        key,
        JSON.stringify({ mode, game, previous: null, best: 0, sound: false, reduce: true }),
      )
    },
    { key, mode, value },
  )
  await page.goto('/')
  await expect(page.locator('.tile')).toHaveCount(2)
}

test('Mini wins at 512, tracks its own records and restores after switching and reloading', async ({
  page,
}) => {
  await seed(page, 'mini', 256)
  await expect(page.locator('.cell')).toHaveCount(9)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('dialog')).toContainText('You reached 512!')
  await page.getByText('Keep playing').click()
  await expect(page.locator('[data-pos="2"]')).toHaveText('512')
  const saved = await position(page)
  await page.getByLabel('Statistics').click()
  await expect(page.locator('.records dd').nth(1)).toHaveText('1')
  await expect(page.getByText('Fastest 512')).toBeVisible()
  await page.keyboard.press('Escape')
  await choose(page, 'Classic')
  await expect(page.locator('.cell')).toHaveCount(16)
  await expect(page.locator('.scores strong')).toHaveText(['0', '0'])
  await page.reload()
  await choose(page, 'Mini')
  expect(await position(page)).toEqual(saved)
  await expect(page.locator('.scores strong')).toHaveText(['512', '512'])
  await page.getByText('Undo', { exact: true }).click()
  await expect(page.locator('.tile')).toHaveText(['256', '256'])
  await expect(page.getByText('Undo', { exact: true })).toBeDisabled()
})

test('Zen restores every undo across reloads, then clears history on a new game', async ({
  page,
}) => {
  await seed(page, 'zen')
  await expect(page.locator('.cell')).toHaveCount(25)
  const boards: string[][] = []
  for (const [i, letter] of [...'dsawdsaw'].entries()) {
    boards.push(await position(page))
    await page.keyboard.press(letter)
    await expect(page.locator('.counters')).toContainText(i + 1 + ' move')
  }
  await choose(page, 'Mini')
  await choose(page, 'Zen')
  await page.reload()
  const undo = page.getByText('Undo', { exact: true })
  for (const board of boards.reverse()) {
    await undo.click()
    expect(await position(page)).toEqual(board)
  }
  await expect(undo).toBeDisabled()
  await page.keyboard.press('d')
  await expect(undo).toBeEnabled()
  await page.getByText('New Game').click()
  await page.getByText('Start new game').click()
  await expect(undo).toBeDisabled()
})

test('Blitz countdown starts on valid input and pauses away from the board, then locks the score', async ({
  page,
}) => {
  await page.clock.install()
  await seed(page, 'blitz')
  const timer = page.getByRole('timer')
  await page.keyboard.press('w')
  await page.clock.fastForward(6000)
  await expect(timer).toHaveText('02:00')
  await expect(page.getByText('Undo', { exact: true })).toHaveCount(0)
  await page.keyboard.press('d')
  await expect(page.locator('.scores strong').first()).toHaveText('4')
  await page.clock.fastForward(15000)
  await expect(timer).toHaveText(/01:4[45]/)
  await choose(page, 'Zen')
  await page.clock.fastForward(130000)
  await choose(page, 'Blitz')
  await expect(timer).toHaveText(/01:4[0-5]/)
  await page.reload()
  await expect(timer).toHaveText(/01:4[0-5]/)
  await page.clock.fastForward(106000)
  await expect(page.getByRole('dialog')).toContainText('Time’s up')
  const saved = await position(page)
  await page.keyboard.press('s')
  expect(await position(page)).toEqual(saved)
  await page.reload()
  await expect(page.getByRole('dialog')).toContainText('Time’s up')
  await page.getByText('Try again').click()
  await expect(timer).toHaveText('02:00')
  await expect(page.locator('.scores strong')).toHaveText(['0', '4'])
})

test('all board sizes keep tiles in their cells on a narrow phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  for (const name of ['Mini', 'Zen', 'Blitz', 'Classic']) {
    await choose(page, name)
    await page.evaluate(() => document.fonts.ready)
    await expect
      .poll(() =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll<HTMLElement>('.tile')).every((tile) => {
            const cell = document
              .querySelectorAll('.cell')
              [Number(tile.dataset.pos)].getBoundingClientRect()
            const rect = tile.getBoundingClientRect()
            return (
              Math.abs(rect.left - cell.left) < 1 &&
              Math.abs(rect.top - cell.top) < 1 &&
              Math.abs(rect.width - cell.width) < 1
            )
          }),
        ),
      )
      .toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(568)
  }
})
