import { describe, expect, it } from 'vitest'
import { centredCrop, cropPixels, dragCorner, fitWithin, FULL, moveCrop, sizeProblem } from './geometry'

const image = { width: 1600, height: 1000 }

describe('crop geometry', () => {
    it('centres the largest crop of a shape', () => {
        expect(cropPixels(image, centredCrop(image, 1))).toEqual({ x: 300, y: 0, width: 1000, height: 1000 })
        expect(cropPixels(image, centredCrop(image, 4))).toEqual({ x: 0, y: 300, width: 1600, height: 400 })
    })

    it('never leaves the image or becomes empty', () => {
        expect(cropPixels(image, { x: 0.9999, y: 1, width: 0, height: 0 })).toEqual({ x: 1599, y: 999, width: 1, height: 1 })
        expect(moveCrop({ x: 0.5, y: 0.5, width: 0.5, height: 0.5 }, 1, -2)).toEqual({ x: 0.5, y: 0, width: 0.5, height: 0.5 })
    })

    it('keeps the opposite corner still and the proportions fixed', () => {
        const crop = dragCorner(FULL, 'nw', 0.5, 0.2, image, 1)
        expect(crop.x + crop.width).toBeCloseTo(1)
        expect(crop.y + crop.height).toBeCloseTo(1)
        expect((crop.width * image.width) / (crop.height * image.height)).toBeCloseTo(1)
        expect(crop.x).toBeGreaterThanOrEqual(0)
        expect(crop.y).toBeGreaterThanOrEqual(0)
    })
})

describe('sizes', () => {
    it('fits inside a box without enlarging', () => {
        expect(fitWithin(image, 800, Infinity)).toEqual({ width: 800, height: 500 })
        expect(fitWithin(image, 5000, 5000)).toEqual(image)
    })

    it('explains sizes that cannot be made', () => {
        expect(sizeProblem({ width: 0, height: 10 })).toMatch(/at least 1/)
        expect(sizeProblem({ width: 20000, height: 10 })).toMatch(/16,384/)
        expect(sizeProblem(image)).toBeNull()
    })
})
