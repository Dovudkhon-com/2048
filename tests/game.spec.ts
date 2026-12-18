import { expect, test, type Page } from '@playwright/test'

const key = 'meadow-2048-v1'

async function setup(page: Page, values: number[]) {
  await page.goto('/')
  await page.waitForSelector('.tile')
  await page.evaluate(
    ([key, values]) => {
      const tiles = values.map((value, pos) => ({ id: pos + 1, pos, value })).filter((t) => t.value)
      const game = { tiles, score: 0, continued: false, nextId: values.length + 1 }
      localStorage.setItem(
        key,
        JSON.stringify({ game, best: 0, sound: false, reduce: false, previous: null }),
      )
    },
    [key, values] as const,
  )
  await page.reload()
  await page.waitForSelector('.tile')
}

test('merge, reload, undo once, and confirm or cancel a restart', async ({ page }) => {
  await setup(page, [2, 2, 4, 4])
  await page.keyboard.press('ArrowLeft')
  const score = page.locator('.scores strong')
  await expect(score.first()).toHaveText('12')
  await expect(page.locator('.tile')).toHaveCount(3)
  await expect(page.locator('[data-pos="1"]')).toHaveText('8')
  await page.reload()
  await expect(score.first()).toHaveText('12')
  await page.getByText('Undo').click()
  await expect(score.first()).toHaveText('0')
  await expect(score.last()).toHaveText('12')
  await expect(page.getByText('Undo')).toBeDisabled()
  await page.getByText('New Game').click()
  await page.getByText('Cancel').click()
  await expect(page.locator('.tile')).toHaveCount(4)
  await page.getByText('New Game').click()
  await page.getByText('Start new game').click()
  await expect(page.locator('.tile')).toHaveCount(2)
  await expect(score.last()).toHaveText('12')
})

test('rapid WASD input produces one visible tile per saved cell', async ({ page }) => {
  await setup(page, [2, 2])
  for (const key of 'asdw'.repeat(4)) await page.keyboard.press(key)
  // Every turn moves at least one tile on this sparse board.
  await expect
    .poll(() =>
      page.evaluate((key) => {
        const { game } = JSON.parse(localStorage.getItem(key)!)
        return (game.nextId + game.tiles.length - 5) / 2
      }, key),
    )
    .toBe(16)
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).game.tiles, key)
  await expect(page.locator('.tile')).toHaveCount(saved.length)
  for (const { pos, value } of saved) {
    await expect(page.locator(`[data-pos="${pos}"]`)).toHaveText(String(value))
  }
})

test('win, continue and restore', async ({ page }) => {
  await setup(page, [1024, 1024])
  await page.keyboard.press('d')
  await expect(page.getByRole('dialog')).toContainText('You reached 2048!')
  await page.getByText('Keep playing').click()
  await page.reload()
  await expect(page.locator('.tile', { hasText: '2048' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('game over after last move and undo', async ({ page }) => {
  await setup(page, [4, 8, 16, 2, 8, 16, 2, 4, 16, 2, 4, 8, 2, 2, 8, 16])
  await page.keyboard.press('a')
  await page.getByText('Undo last move').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.tile')).toHaveCount(16)
})

test('mouse drag, help, settings and preference persistence', async ({ page }) => {
  await setup(page, [2, 2])
  await page.getByLabel('How to play').click()
  await page.keyboard.press('d')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Undo')).toBeDisabled()
  await page.getByLabel('Settings').click()
  await page.getByText('Merge sounds').click()
  await page.getByText('Reduce motion').click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(page.getByLabel('Mute sound')).toBeVisible()
  await expect(page.locator('.app')).toHaveClass(/reduced/)
  const box = (await page.locator('.board').boundingBox())!
  await page.mouse.move(box.x + 30, box.y + 60)
  await page.mouse.down()
  await page.mouse.move(box.x + 140, box.y + 60)
  await page.mouse.up()
  await expect(page.locator('[data-pos="3"]')).toHaveText('4')
})

test('phone touch swipe does not scroll and honors reduced motion', async ({ browser }) => {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    viewport: { width: 320, height: 568 },
  })
  await setup(page, [2, 2])
  await expect(page.locator('.app')).toHaveClass(/reduced/)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: 222, y: 310 }],
  })
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: 80, y: 312 }],
  })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(page.locator('[data-pos="0"]')).toHaveText('4')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.close()
})

test('board and controls fit both orientations', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('.tile')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [320, 568],
    [375, 667],
    [390, 844],
    [768, 1024],
    [1280, 720],
    [844, 390],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    expect(await page.evaluate(() => document.documentElement.scrollHeight), String(width)).toBe(
      height,
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.locator('.board')).toBeInViewport({ ratio: 1 })
  }
})

test('restores a pre-redesign save including undo, best score and preferences', async ({
  page,
}) => {
  await page.goto('/')
  await page.waitForSelector('.tile')
  await page.evaluate((key) => {
    const previous = {
      tiles: [
        { id: 1, pos: 0, value: 2 },
        { id: 2, pos: 2, value: 2 },
      ],
      nextId: 3,
      score: 0,
      continued: false,
    }
    const game = {
      tiles: [
        { id: 3, pos: 0, value: 4 },
        { id: 4, pos: 7, value: 2 },
      ],
      nextId: 5,
      score: 4,
      continued: false,
    }
    localStorage.setItem(
      key,
      JSON.stringify({ game, previous, best: 1234567, reduce: true, sound: true }),
    )
  }, key)
  await page.reload()
  await expect(page.locator('.app')).toHaveClass(/reduced/)
  await expect(page.getByLabel('Mute sound')).toBeVisible()
  await expect(page.locator('.tile[data-pos="0"]')).toHaveText('4')
  await expect(page.locator('.scores strong').first()).toHaveText('4')
  await page.getByText('Undo').click()
  await expect(page.locator('.tile[data-pos="2"]')).toHaveText('2')
  await expect(page.locator('.scores strong').first()).toHaveText('0')
  await expect(page.locator('.scores strong').last()).toHaveText((1234567).toLocaleString())
})

test('uses a side panel on desktop and a compact header on phones', async ({ page }) => {
  await page.goto('/')
  await page.waitForSelector('.tile')
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1280, 800],
    [844, 390],
    [375, 667],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height })
    const board = (await page.locator('.board').boundingBox())!
    const scores = (await page.locator('.scores').boundingBox())!
    const actions = (await page.locator('.actions').boundingBox())!
    if (width > height) {
      expect(scores.x + scores.width).toBeLessThan(board.x)
      expect(actions.x + actions.width).toBeLessThan(board.x)
    } else {
      expect(scores.y + scores.height).toBeLessThan(board.y)
      expect(actions.y).toBeGreaterThan(board.y + board.height)
    }
    expect(Math.abs(board.width - board.height)).toBeLessThan(1)
  }
})

test('progress, moves and stats follow valid play, undo and restart', async ({ page }) => {
  await setup(page, [2, 2])
  const progress = page.getByRole('progressbar')
  await expect(progress).toHaveAttribute('aria-valuenow', '1')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText('0 moves', { exact: true })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('1 move', { exact: true })).toBeVisible()
  await expect(progress).toHaveAttribute('aria-valuenow', '2')
  await page.getByText('Undo').click()
  await expect(progress).toHaveAttribute('aria-valuenow', '1')
  await expect(page.getByText('0 moves', { exact: true })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('1 move', { exact: true })).toBeVisible()
  await page.getByText('New Game').click()
  await page.getByText('Start new game').click()
  await page.reload()
  await page.getByRole('button', { name: 'Statistics' }).click()
  await expect(page.locator('.records dd')).toHaveText(['1', '0', '0%', '1', '4', '4', '4', '—'])
  await expect(page.locator('.calendar i').last()).toHaveAttribute('data-level', '1')
})

test('time starts on the first valid move, pauses in dialogs and survives reload', async ({
  page,
}) => {
  await page.clock.install()
  await setup(page, [2, 2])
  const clock = page.getByRole('timer')
  await page.keyboard.press('ArrowUp')
  await page.clock.fastForward(5000)
  await expect(clock).toHaveText('00:00')
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('1 move', { exact: true })).toBeVisible()
  await page.clock.fastForward(3100)
  await expect(clock).toHaveText('00:03')
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.clock.fastForward(10000)
  await page.getByRole('switch', { name: 'Time and moves' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.reload()
  await expect(clock).toHaveCount(0)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Time and moves' }).click()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(clock).toHaveText(/00:0[3-6]/)
  await page.getByText('New Game').click()
  await page.getByText('Start new game').click()
  await expect(clock).toHaveText('00:00')
})
