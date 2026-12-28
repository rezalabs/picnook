import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { WorkItem } from '../types/image'
import { useJobs } from './useJobs'

const item = (id: string) => ({ id }) as WorkItem
beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })
const settle = () => act(() => vi.advanceTimersByTimeAsync(2000))

it('cancels overtaken work and shows only the result for the current settings', async () => {
    const aborted: string[] = []
    const run = (value: string, ms: number) => (signal: AbortSignal) => new Promise<string>((resolve) => {
        signal.addEventListener('abort', () => { aborted.push(value); resolve(value) })
        setTimeout(() => resolve(value), ms)
    })
    const items = [item('a')]
    const { result, rerender } = renderHook(({ key, ms }) => useJobs(items, 'a', () => ({ key, run: run(key, ms) })), { initialProps: { key: 'slow', ms: 900 } })
    await act(() => vi.advanceTimersByTimeAsync(300))
    rerender({ key: 'fast', ms: 10 })
    expect(result.current.get('a')?.status).toBe('waiting')
    await settle()
    expect(aborted).toEqual(['slow'])
    expect(result.current.get('a')).toMatchObject({ status: 'done', result: 'fast' })
})

it('carries on with the next image after one fails, starting with the selected one', async () => {
    const order: string[] = []
    const items = [item('a'), item('b'), item('c')]
    const { result } = renderHook(() => useJobs(items, 'b', ({ id }) => ({
        key: '1', run: async () => { order.push(id); if (id === 'b') throw new Error('broken'); return id },
    })))
    await settle()
    expect(order).toEqual(['b', 'a', 'c'])
    expect(result.current.get('b')).toMatchObject({ status: 'failed', error: 'broken' })
    expect(result.current.get('c')?.status).toBe('done')
})
