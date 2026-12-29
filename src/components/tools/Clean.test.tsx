import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import Clean from './Clean'
import type { Output } from '../../utils/operations'
import type { WorkItem } from '../../types/image'

const state = vi.hoisted(() => ({
    item: null as unknown as WorkItem,
    report: null as unknown as Output & { findings: unknown[]; checked: boolean },
}))

vi.mock('../../hooks/useWorkspace', () => ({
    useWorkspace: () => ({
        items: [state.item],
        selected: state.item,
        opening: 0,
        support: {},
        select: vi.fn(),
        add: vi.fn(),
        remove: vi.fn(),
        clear: vi.fn(),
        replaceAll: vi.fn(),
        restore: vi.fn(),
    }),
}))
vi.mock('../../hooks/useJobs', () => ({
    useJobs: () => ({ get: () => ({ key: 'clean', status: 'done', result: state.report }) }),
}))
vi.mock('../workspace/Stage', () => ({ Picture: () => <div aria-hidden="true" /> }))
vi.mock('../workspace/Tray', () => ({ default: () => <div aria-hidden="true" /> }))
vi.mock('../workspace/SavePanel', () => ({ default: () => <div aria-hidden="true" /> }))

const item = (name: string, type: string): WorkItem => ({
    id: 'item-1',
    file: new File(['<svg/>'], name, { type }),
    type,
    url: 'blob:item',
    thumb: 'blob:item',
    width: 100,
    height: 100,
    animated: false,
    key: 'key',
    repairs: [],
})

const report = (): Output & { findings: never[]; checked: boolean } => ({
    blob: new Blob(['clean']),
    name: 'clean.svg',
    width: 100,
    height: 100,
    notes: [],
    findings: [],
    checked: true,
})

describe('Clean findings copy', () => {
    beforeEach(() => {
        state.report = report()
    })

    it('does not promise an SVG is free of hidden data', () => {
        state.item = item('note.svg', 'image/svg+xml')
        render(<Clean />)
        expect(screen.getByRole('heading', { name: 'No known metadata or comments found' })).toBeInTheDocument()
        expect(screen.getByText(/Invisible SVG text, such as text with opacity 0, stays in the source and can still be read\./)).toBeInTheDocument()
        expect(screen.queryByText(/No hidden data found/i)).not.toBeInTheDocument()
        expect(screen.queryByText(/share it as it is/i)).not.toBeInTheDocument()
    })

    it('keeps the invisible-text warning out of raster reports', () => {
        state.item = item('photo.png', 'image/png')
        render(<Clean />)
        expect(screen.getByRole('heading', { name: 'No known metadata or comments found' })).toBeInTheDocument()
        expect(screen.queryByText(/Invisible SVG text/i)).not.toBeInTheDocument()
    })
})
