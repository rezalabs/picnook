// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { detectType, isAnimated, outputName, uniqueNames } from './fileType'
import { ICON_HTML, iconManifest } from './iconCode'
import { createIco } from './ico'
import { encodeIndexedPng } from './indexedPng'
import { canStrip, inspectMetadata, stripMetadata } from './imageMetadata'
import { crc32, createZip } from './zip'

const bytes = (...parts: (string | number[])[]) =>
    new Uint8Array(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part)))
const be32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const le32 = (n: number) => be32(n).reverse()
/** Little-endian EXIF with an orientation and a GPS position of 10 N, 20 W. */
const exif = (() => {
    const entry = (tag: number, type: number, count: number, value: number[]) => [tag & 255, tag >> 8, type, 0, ...le32(count), ...value]
    const degrees = (n: number) => [n, 0, 0].flatMap((v) => [...le32(v), ...le32(1)])
    return bytes('II', [42, 0], le32(8), [2, 0], entry(0x112, 3, 1, le32(6)), entry(0x8825, 4, 1, le32(38)), le32(0),
        [4, 0], entry(1, 2, 2, [78, 0, 0, 0]), entry(2, 5, 3, le32(92)), entry(3, 2, 2, [87, 0, 0, 0]), entry(4, 5, 3, le32(116)), le32(0),
        degrees(10), degrees(20))
})()
const pngChunk = (name: string, body: Uint8Array) => bytes(be32(body.length), name, [...body], be32(crc32(bytes(name, [...body]))))
const SAMPLES: Record<string, Uint8Array> = {
    'image/jpeg': bytes([0xff, 0xd8, 0xff, 0xe1], [0, exif.length + 8], 'Exif\0\0', [...exif],
        [0xff, 0xfe, 0, 6], 'note', [0xff, 0xda, 0, 2, 1, 0xff, 0, 2, 0xff, 0xd0, 3, 0xff, 0xd9], 'hidden video'),
    'image/png': bytes([0x89], 'PNG\r\n\x1a\n', [...pngChunk('IHDR', new Uint8Array(13))], [...pngChunk('eXIf', exif)],
        [...pngChunk('tEXt', bytes('Author\0Jane'))], [...pngChunk('IDAT', bytes('pixels'))], [...pngChunk('IEND', new Uint8Array(0))]),
    'image/webp': (() => {
        const body = bytes('WEBP', 'VP8X', le32(10), [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'VP8 ', le32(6), 'pixels', 'EXIF', le32(exif.length), [...exif])
        return bytes('RIFF', le32(body.length), [...body])
    })(),
}

describe('hidden data', () => {
    for (const [type, file] of Object.entries(SAMPLES)) {
        it(`is found in and removed from ${type}, keeping only the orientation`, () => {
            const report = inspectMetadata(file, type)
            expect(report.position).toEqual({ latitude: 10, longitude: -20 })
            const clean = stripMetadata(file, type, crc32)
            const after = inspectMetadata(clean, type)
            expect(after.findings).toEqual([])
            expect(after.position).toBeUndefined()
            expect(after.orientation).toBe(6)
        })
    }

    it('reports data after the end of a JPEG and copies the scan exactly', () => {
        const file = SAMPLES['image/jpeg']
        expect(inspectMetadata(file, 'image/jpeg').findings.map((finding) => finding.kind)).toContain('trailing')
        const clean = stripMetadata(file, 'image/jpeg', crc32)
        expect([...clean.slice(-13)]).toEqual([0xff, 0xda, 0, 2, 1, 0xff, 0, 2, 0xff, 0xd0, 3, 0xff, 0xd9])
    })

    it('does not claim to have checked a format it cannot read', () => {
        expect(canStrip('image/gif')).toBe(false)
    })

    it('refuses a damaged file instead of calling it clean', () => {
        expect(() => inspectMetadata(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1]), 'image/jpeg')).toThrow(/damaged/)
    })
})

describe('file types', () => {
    it('go by content', () => {
        for (const [type, file] of Object.entries(SAMPLES)) expect(detectType(file)).toBe(type)
        expect(detectType(bytes('<svg xmlns="x"/>'))).toBe('image/svg+xml')
        expect(detectType(bytes('<?xml version="1.0"?><html/>'))).toBeNull()
        expect(detectType(bytes(be32(24), 'ftypmif1', be32(0), 'avif'))).toBe('image/avif')
        expect(detectType(bytes(be32(24), 'ftypheic', be32(0), 'mif1'))).toBe('image/heic')
        expect(isAnimated(SAMPLES['image/png'], 'image/png')).toBe(false)
    })
})

describe('saved files', () => {
    it('get honest and distinct names', () => {
        expect(outputName('trip.photo.png', 'image/webp', '-small')).toBe('trip.photo-small.webp')
        expect(uniqueNames(['a.png', 'A.png', 'a.png'])).toEqual(['a.png', 'A-2.png', 'a-3.png'])
    })

    it('are packed with a directory that matches the entries', async () => {
        expect(crc32(bytes('123456789'))).toBe(0xcbf43926)
        const zip = new Uint8Array(await (await createZip([{ name: 'é.txt', blob: new Blob(['hi']) }, { name: 'b', blob: new Blob(['yo']) }])).arrayBuffer())
        const view = new DataView(zip.buffer)
        const start = view.getUint32(zip.length - 6, true)
        expect(view.getUint16(zip.length - 12, true)).toBe(2)
        expect(view.getUint32(start, true)).toBe(0x02014b50)
        expect(view.getUint32(view.getUint32(start + 42, true), true)).toBe(0x04034b50)
    })

    it('include every icon the code refers to', async () => {
        const written = ['favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png', 'icon-192x192.png', 'icon-512x512.png', 'site.webmanifest']
        const used = [...(ICON_HTML + iconManifest('x', '#fff')).matchAll(/"\/([\w.-]+)"/g)].map((match) => match[1])
        expect(used.length).toBe(7)
        for (const name of used) expect(written).toContain(name)
        const ico = new DataView(await (await createIco([{ size: 16, blob: new Blob(['aa']) }, { size: 32, blob: new Blob(['b']) }])).arrayBuffer())
        expect(ico.getUint16(4, true)).toBe(2)
        expect(ico.getUint32(6 + 16 + 12, true)).toBe(40)
    })
})

describe('palette PNG', () => {
    it('keeps an image with few colours exact, at one bit per pixel for two', async () => {
        const data = new Uint8ClampedArray(16 * 4).map((_, i) => (i % 8 < 4 ? 255 : i % 4 === 3 ? 0 : 9))
        const png = new Uint8Array(await (await encodeIndexedPng({ width: 4, height: 4, data } as ImageData, 256)).arrayBuffer())
        expect(detectType(png)).toBe('image/png')
        expect([png[24], png[25]]).toEqual([1, 3])
        expect(inspectMetadata(png, 'image/png').findings).toEqual([])
    })
})
