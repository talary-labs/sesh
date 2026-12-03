import { describe, expect, it } from 'vitest'
import { firstFloatBounds, fitOnScreen, keepOnScreen, placeExactly, type Placeable, type Rect } from './placement'

const laptop: Rect = { x: 0, y: 0, width: 1920, height: 1040 }
const rightScreen: Rect = { x: 1920, y: 0, width: 2560, height: 1400 }

describe('firstFloatBounds', () => {
  const main: Rect = { x: 100, y: 50, width: 1200, height: 800 }

  it('opens against the right of the main window, below its header, on its screen', () => {
    const bounds = firstFloatBounds(main, laptop, 0)
    expect(bounds).toEqual({ x: 100 + 1200 - 960 - 24, y: 150, width: 960, height: 624 })
    expect(bounds.y).toBeGreaterThan(main.y + 40)
  })

  it('moves each further first float down and right', () => {
    const first = firstFloatBounds(main, laptop, 0)
    const second = firstFloatBounds(main, laptop, 1)
    expect(second.x - first.x).toBe(32)
    expect(second.y - first.y).toBe(32)
  })

  it('fits on a small screen', () => {
    const small: Rect = { x: 0, y: 0, width: 800, height: 600 }
    const bounds = firstFloatBounds({ x: 0, y: 0, width: 800, height: 600 }, small, 5)
    expect(bounds.width).toBe(480)
    expect(bounds.height).toBe(360)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(800)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(600)
  })
})

describe('keepOnScreen', () => {
  it('keeps a window whose centre is on a screen', () => {
    const bounds = { x: 2000, y: 100, width: 800, height: 600 }
    expect(keepOnScreen(bounds, [laptop, rightScreen], laptop)).toBe(bounds)
  })

  it('keeps a window whose centre falls in a small gap between screens with different scaling', () => {
    const left: Rect = { x: 0, y: 0, width: 1280, height: 720 }
    const right: Rect = { x: 1281, y: 0, width: 1920, height: 1080 }
    const bounds = { x: 880, y: 100, width: 801, height: 400 }
    expect(keepOnScreen(bounds, [left, right], left)).toBe(bounds)
  })

  it('moves a window from a screen that is gone to the primary screen', () => {
    const bounds = { x: 2200, y: 200, width: 800, height: 600 }
    expect(keepOnScreen(bounds, [laptop], laptop)).toEqual({ x: 1120, y: 200, width: 800, height: 600 })
  })

  it('moves a window mostly off screen onto the screen it overlaps most', () => {
    const bounds = { x: 1700, y: 300, width: 800, height: 600 }
    expect(keepOnScreen(bounds, [laptop], { x: -5000, y: 0, width: 100, height: 100 })).toEqual({
      x: 1120,
      y: 300,
      width: 800,
      height: 600,
    })
  })

  it('shrinks a window too big for the screen left', () => {
    const bounds = { x: 2000, y: 0, width: 2400, height: 1300 }
    expect(keepOnScreen(bounds, [laptop], laptop)).toEqual({ x: 0, y: 0, width: 1920, height: 1040 })
  })
})

describe('fitOnScreen', () => {
  it('leaves bounds fully on a screen as they are', () => {
    const bounds = { x: 2000, y: 100, width: 800, height: 600 }
    expect(fitOnScreen(bounds, [laptop, rightScreen], laptop)).toBe(bounds)
  })

  it('moves bounds partly off every screen fully onto the one they overlap most', () => {
    expect(fitOnScreen({ x: 1500, y: 600, width: 800, height: 600 }, [laptop], laptop)).toEqual({
      x: 1120,
      y: 440,
      width: 800,
      height: 600,
    })
  })

  it('brings bounds on an unplugged screen to the primary screen, shrunk to fit', () => {
    expect(fitOnScreen({ x: 2000, y: 0, width: 2400, height: 1300 }, [laptop], laptop)).toEqual(laptop)
  })
})

/**
 * A window on a scaled screen whose size comes back a pixel larger than it was set, as when its frame is rounded up to
 * whole device pixels, so setting the size it reported grows it again.
 */
class GrowingWindow implements Placeable {
  private bounds: Rect
  sets = 0

  constructor(bounds: Rect) {
    this.bounds = grown(bounds)
  }

  getNormalBounds(): Rect {
    return this.bounds
  }

  setBounds(bounds: Rect): void {
    this.sets++
    this.bounds = grown(bounds)
  }
}

function grown(rect: Rect): Rect {
  return { ...rect, width: rect.width + 1, height: rect.height + 1 }
}

describe('placeExactly', () => {
  it('leaves a window that is where it was asked to be', () => {
    const window = new GrowingWindow({ x: 220, y: 160, width: 639, height: 419 })
    placeExactly(window, { x: 220, y: 160, width: 640, height: 420 })
    expect(window.sets).toBe(0)
  })

  it('corrects the rounding of a scaled screen, so a window comes back as it reported itself', () => {
    const reported = { x: 220, y: 160, width: 641, height: 421 }
    const window = new GrowingWindow(reported)
    expect(window.getNormalBounds()).toEqual({ ...reported, width: 642, height: 422 })
    placeExactly(window, reported)
    expect(window.getNormalBounds()).toEqual(reported)
    expect(window.sets).toBe(1)
  })

  it('gives up after a few tries on a place that cannot be reached', () => {
    const stuck: Placeable & { sets: number } = {
      sets: 0,
      getNormalBounds: () => ({ x: 0, y: 0, width: 400, height: 300 }),
      setBounds() {
        this.sets++
      },
    }
    placeExactly(stuck, { x: 0, y: 0, width: 320, height: 200 })
    expect(stuck.sets).toBe(3)
  })
})
