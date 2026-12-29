import { useRef, type ReactNode, type RefObject } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import type { WorkItem } from '../../types/image'
import type { Output } from '../../utils/operations'
import { ToastProvider } from '../UI/Toast'
import SaveBar from './SaveBar'
import SavePanel from './SavePanel'

const nav = vi.hoisted(() => ({ push: vi.fn(), pathname: '/resize-crop' }))
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: nav.push }),
    usePathname: () => nav.pathname,
}))

const downloads = vi.hoisted(() => ({
    downloadBlob: vi.fn(),
    canShare: vi.fn(() => false),
    copyImage: vi.fn(),
}))
vi.mock('../../utils/download', () => downloads)

const ws = vi.hoisted(() => ({
    items: [] as WorkItem[],
    selected: null as WorkItem | null,
    replaceAll: vi.fn(),
}))
vi.mock('../../hooks/useWorkspace', () => ({
    useWorkspace: () => ({
        items: ws.items,
        selected: ws.selected,
        opening: 0,
        support: null,
        select: vi.fn(),
        add: vi.fn(),
        remove: vi.fn(),
        clear: vi.fn(),
        replaceAll: ws.replaceAll,
        restore: vi.fn(),
    }),
}))

const item = (index: number): WorkItem => ({
    id: `item-${index}`,
    file: new File([new Uint8Array(100 + index)], `photo-${index}.png`, { type: 'image/png' }),
    type: 'image/png',
    url: `blob:item-${index}`,
    thumb: `blob:item-${index}`,
    width: 1600,
    height: 900,
    animated: false,
    key: `key-${index}`,
    repairs: [],
})

const output = (index: number): Output => ({
    blob: new Blob([new Uint8Array(80)], { type: 'image/png' }),
    name: `photo-${index}-small.png`,
    width: 320,
    height: 180,
    notes: [],
})

const manyItems = [0, 1, 2, 3, 4].map(item)
const outputs = Object.fromEntries(manyItems.map((entry, index) => [entry.id, output(index)]))
const stateOf = (id: string) => ({ key: 'resize', status: 'done' as const, result: outputs[id] })

const OriginalObserver = global.IntersectionObserver

const observeBelow = (below: boolean) => {
    global.IntersectionObserver = class {
        constructor(private callback: IntersectionObserverCallback) {}
        observe() {
            if (below) this.callback([{ isIntersecting: false } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
        }
        disconnect() {}
        unobserve() {}
        takeRecords() { return [] }
        root = null
        rootMargin = ''
        thresholds = []
    } as unknown as typeof IntersectionObserver
}

afterEach(() => {
    global.IntersectionObserver = OriginalObserver
})

describe('SavePanel multi-image actions', () => {
    beforeEach(() => {
        observeBelow(false)
        ws.items = manyItems
        ws.selected = manyItems[2]
        ws.replaceAll.mockReset().mockResolvedValue(undefined)
        nav.push.mockReset()
        downloads.downloadBlob.mockReset()
    })

    it('labels the ZIP action and saves only the selected image', () => {
        render(<ToastProvider><SavePanel stateOf={stateOf} zipName="picnook-resized.zip" /></ToastProvider>)
        expect(screen.getByRole('button', { name: 'Save all 5 as ZIP' })).toBeInTheDocument()
        screen.getByRole('button', { name: 'Save selected' }).click()
        expect(downloads.downloadBlob).toHaveBeenCalledTimes(1)
        expect(downloads.downloadBlob).toHaveBeenCalledWith(outputs['item-2'].blob, 'photo-2-small.png')
    })

    it('separates the original and edited paths to the next tool', async () => {
        render(<ToastProvider><SavePanel stateOf={stateOf} zipName="picnook-resized.zip" /></ToastProvider>)
        const edited = screen.getByRole('group', { name: 'Use edited image' })
        const original = screen.getByRole('group', { name: 'Use original' })

        within(original).getByRole('button', { name: 'Compress' }).click()
        expect(nav.push).toHaveBeenCalledWith('/compress')
        expect(ws.replaceAll).not.toHaveBeenCalled()

        nav.push.mockClear()
        within(edited).getByRole('button', { name: 'Compress' }).click()
        await waitFor(() => expect(nav.push).toHaveBeenCalledWith('/compress'))
        expect(ws.replaceAll).toHaveBeenCalledTimes(1)
        const carried = ws.replaceAll.mock.calls[0][0] as Map<string, File>
        expect([...carried.keys()]).toEqual(manyItems.map((entry) => entry.id))
        expect(carried.get('item-2')?.name).toBe('photo-2-small.png')
    })

    it('shows the single-image action without a selected-only copy', () => {
        ws.items = [manyItems[0]]
        ws.selected = manyItems[0]
        render(<ToastProvider><SavePanel stateOf={stateOf} zipName="picnook-resized.zip" /></ToastProvider>)
        expect(screen.getByRole('button', { name: 'Save image' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Save selected' })).not.toBeInTheDocument()
    })
})

function BarHarness({ anchor, children }: { anchor: RefObject<HTMLButtonElement | null>; children: ReactNode }) {
    return <><button ref={anchor} type="button">Real save</button>{children}</>
}

describe('SaveBar mobile actions', () => {
    beforeEach(() => {
        observeBelow(true)
    })

    it('keeps Save all, Save selected, and the edited-image path together', async () => {
        const onSave = vi.fn()
        const onSaveSelected = vi.fn()
        function Harness() {
            const anchor = useRef<HTMLButtonElement>(null)
            return (
                <BarHarness anchor={anchor}>
                    <SaveBar
                        anchor={anchor}
                        summary="5 images ready"
                        label="Save all 5 as ZIP"
                        secondary={{ label: 'Save selected', disabled: false, onSave: onSaveSelected }}
                        disabled={false}
                        onSave={onSave}
                    >
                        <div role="group" aria-label="Use edited image">
                            <p>Use edited image</p>
                            <button type="button">Compress</button>
                        </div>
                    </SaveBar>
                </BarHarness>
            )
        }
        render(<Harness />)
        expect(await screen.findByRole('button', { name: 'Save all 5 as ZIP' })).toBeInTheDocument()
        expect(screen.getByRole('group', { name: 'Use edited image' })).toBeInTheDocument()
        screen.getByRole('button', { name: 'Save selected' }).click()
        expect(onSaveSelected).toHaveBeenCalledTimes(1)
        screen.getByRole('button', { name: 'Save all 5 as ZIP' }).click()
        expect(onSave).toHaveBeenCalledTimes(1)
    })
})
