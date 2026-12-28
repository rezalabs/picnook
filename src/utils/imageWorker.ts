import type { EncoderSupport, WorkerOperation, WorkerRequest, WorkerResponse, WorkerResult } from '../types/image';

const TIMEOUT_MS = 90_000;

export class CancelledError extends Error {
    constructor() {
        super('Cancelled');
        this.name = 'CancelledError';
    }
}

function spawn(): Worker {
    return new Worker(new URL('../workers/image-worker.ts', import.meta.url));
}

let worker: Worker | null = null;
let busy = false;
let nextJobId = 1;

/**
 * Runs one operation in the worker. Callers run one at a time.
 *
 * Encoding cannot be interrupted from inside, so cancelling (and timing out)
 * replaces the worker. That also means a late answer from an abandoned job can
 * never be mistaken for the current one.
 */
export function runInWorker(file: Blob, operation: WorkerOperation, signal: AbortSignal): Promise<WorkerResult> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(new CancelledError());
            return;
        }
        if (busy) throw new Error('The image worker is already running a job.');
        const current = (worker ??= spawn());
        const jobId = nextJobId++;
        busy = true;

        const settle = (finish: () => void, replace = false) => {
            clearTimeout(timer);
            signal.removeEventListener('abort', onAbort);
            current.onmessage = null;
            current.onerror = null;
            busy = false;
            if (replace) {
                current.terminate();
                worker = null;
            }
            finish();
        };
        const onAbort = () => settle(() => reject(new CancelledError()), true);
        const timer = setTimeout(() => settle(
            () => reject(new Error('This took too long and was stopped. Try a smaller image or another format.')), true,
        ), TIMEOUT_MS);

        signal.addEventListener('abort', onAbort);
        current.onmessage = (event: MessageEvent<WorkerResponse>) => {
            const message = event.data;
            if (message.type === 'support' || message.jobId !== jobId) return;
            if (message.type === 'done') settle(() => resolve(message.result));
            else settle(() => reject(new Error(message.message)));
        };
        current.onerror = () => settle(
            () => reject(new Error('The image worker stopped, usually because the image is too large for this device.')), true);
        current.postMessage({ type: 'run', jobId, file, operation } satisfies WorkerRequest);
    });
}

let support: Promise<EncoderSupport> | null = null;

/** Which formats this browser can write. Asked once, in a worker of its own. */
export function encoderSupport(): Promise<EncoderSupport> {
    return (support ??= new Promise((resolve) => {
        const fallback: EncoderSupport = { png: true, jpeg: true, webp: false, avif: false };
        try {
            const prober = spawn();
            const finish = (value: EncoderSupport) => {
                prober.terminate();
                resolve(value);
            };
            prober.onmessage = (event: MessageEvent<WorkerResponse>) => {
                if (event.data.type === 'support') finish(event.data.support);
            };
            prober.onerror = () => finish(fallback);
            prober.postMessage({ type: 'probe' } satisfies WorkerRequest);
        } catch {
            resolve(fallback);
        }
    }));
}
