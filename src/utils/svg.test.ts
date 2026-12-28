import { describe, it, expect } from 'vitest'
import { cleanSvg, minifySvg, svgSize } from './svg'

describe('minifySvg', () => {
    it('leaves path data numbers exactly as authored', () => {
        const path = 'M10.123456789 20.987654321 C3.14159265 2.71828182 1.41421356 1.73205080 0.57721566 0.69314718'
        const output = minifySvg(`<svg><path d="${path}"/></svg>`)
        expect(output).toContain(`d="${path}"`)
    })

    it('keeps namespace declarations that elements reference', () => {
        const source = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use xlink:href="#logo"/></svg>'
        const output = minifySvg(source)
        expect(output).toContain('xmlns:xlink="http://www.w3.org/1999/xlink"')
        expect(output).toContain('xlink:href="#logo"')
    })

    it('removes the XML declaration, the doctype, and comments', () => {
        const source = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg><!-- drawn in an editor --><rect/></svg>'
        expect(minifySvg(source)).toBe('<svg><rect/></svg>')
    })

    it('collapses whitespace between tags and inside attribute runs', () => {
        const source = '<svg>\n\n    <rect   width="4"/>\n    <circle r="2"/>\n</svg>'
        expect(minifySvg(source)).toBe('<svg><rect width="4"/><circle r="2"/></svg>')
    })

    it('drops the legacy editor attributes that have no rendering effect', () => {
        const output = minifySvg('<svg enable-background="new 0 0 32 32"><g xml:space="preserve"><rect/></g></svg>')
        expect(output).toBe('<svg><g><rect/></g></svg>')
    })

    it('returns an empty string for empty input', () => {
        expect(minifySvg('')).toBe('')
    })

    it('removes nothing that a doctype with entities still needs', () => {
        const source = '<!DOCTYPE svg [ <!ENTITY ns "http://www.w3.org/2000/svg"> ]><svg xmlns="&ns;"><rect/></svg>'
        expect(minifySvg(source)).toBe(source)
    })

    it('removes a doctype with an empty subset completely', () => {
        expect(minifySvg('<!DOCTYPE svg [ ]><svg><rect/></svg>')).toBe('<svg><rect/></svg>')
    })

    it('keeps the spaces between words in text', () => {
        const text = '<text xml:space="preserve"><tspan>Hello</tspan> <tspan>world</tspan></text>'
        expect(minifySvg(`<svg>\n  ${text}\n</svg>`)).toBe(`<svg>${text}</svg>`)
    })
})

describe('cleanSvg', () => {
    it('removes scripts, handlers, metadata, and remote images', () => {
        const output = cleanSvg('<svg xmlns="http://www.w3.org/2000/svg" onload="x()"><metadata>me</metadata><script>x()</script><image href="https://t.example/p.gif"/><rect width="1" height="1"/></svg>')
        expect(output).toBe('<svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>')
    })
})

describe('svgSize', () => {
    it('falls back to the viewBox', () => {
        expect(svgSize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100"/>')).toEqual({ width: 400, height: 100 })
        expect(svgSize('<svg xmlns="http://www.w3.org/2000/svg" width="200" viewBox="0 0 400 100"/>')).toEqual({ width: 200, height: 50 })
    })
})
