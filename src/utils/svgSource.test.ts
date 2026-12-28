import { describe, expect, it } from 'vitest'
import { countShapes, extractSvgs, repairSvg } from './svgSource'

const NS = 'xmlns="http://www.w3.org/2000/svg"'
const good = `<svg ${NS} viewBox="0 0 10 10"><rect width="4" height="4"/></svg>`

describe('extractSvgs', () => {
    it('takes each drawing out of a chat reply and ignores a tag named in the prose', () => {
        const reply = `Here is the <svg> code:\n\`\`\`svg\n${good}\n\`\`\`\nAnd a second:\n\`\`\`\n${good}\n\`\`\``
        expect(extractSvgs(reply)).toEqual([good, good])
    })

    it('keeps a nested drawing whole, and is not fooled by tags in comments', () => {
        const nested = '<svg><!-- </svg> --><svg x="1"><rect/></svg><circle/></svg>'
        expect(extractSvgs(`a ${nested} b`)).toEqual([nested])
    })

    it('returns code that was cut off, without the closing fence', () => {
        expect(extractSvgs('```\n<svg viewBox="0 0 1 1"><rect/>\n```')).toEqual(['<svg viewBox="0 0 1 1"><rect/>'])
    })

    it('finds nothing in ordinary text', () => {
        expect(extractSvgs('The <svg> element draws vectors.')).toEqual([])
    })
})

describe('repairSvg', () => {
    it('returns a healthy file exactly as it was', () => {
        const source = `<?xml version="1.0"?>\n<!-- logo -->\n${good}\n`
        expect(repairSvg(source)).toEqual({ source, fixes: [] })
    })

    it('adds the namespace and escapes a bare ampersand', () => {
        const { source, fixes } = repairSvg('<svg viewBox="0 0 9 9"><text>R&D</text></svg>')
        expect(source).toContain(NS)
        expect(source).toContain('R&amp;D')
        expect(fixes).toHaveLength(2)
    })

    it('strips fences from a file', () => {
        expect(repairSvg(`\`\`\`svg\n${good}\n\`\`\``).source).toBe(good)
    })

    it('rebuilds repeated attributes and says when code was cut off', () => {
        const twice = repairSvg(`<svg ${NS} viewBox="0 0 9 9"><rect fill="red" fill="blue"/></svg>`)
        expect(twice.source).toContain('fill="red"')
        expect(twice.source).not.toContain('blue')
        const cut = repairSvg(`<svg ${NS} viewBox="0 0 9 9"><g><rect width="2"/><path d="M0`)
        expect(countShapes(cut.source)).toBe(1)
        expect(cut.fixes[0]).toMatch(/cut off/)
    })

    it('adds a viewBox only when asked', () => {
        const source = `<svg ${NS} width="40" height="20"/>`
        expect(repairSvg(source).source).toBe(source)
        expect(repairSvg(source, { addViewBox: true }).source).toContain('viewBox="0 0 40 20"')
    })

    it('refuses text with no drawing in it', () => {
        expect(() => repairSvg('hello')).toThrow(/No SVG/)
    })
})
