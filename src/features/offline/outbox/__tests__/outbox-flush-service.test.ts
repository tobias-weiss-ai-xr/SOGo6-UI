import { OutboxCoordinator } from '../outbox-coordinator'
import { OutboxFlushService } from '../outbox-flush-service'
import { OUTBOX_FLUSH_SYNC_TAG } from '../sync-tags'

type Listener = (event: { data?: unknown }) => void

/** A `navigator.serviceWorker` stand-in that records what the page subscribed to. */
function installServiceWorkerContainer() {
  const listeners: Record<string, Listener[]> = {}
  const registered: string[] = []
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      ready: Promise.resolve({
        sync: { register: (tag: string) => registered.push(tag) },
      }),
      addEventListener: (type: string, fn: Listener) => {
        ;(listeners[type] ??= []).push(fn)
      },
      removeEventListener: (type: string, fn: Listener) => {
        listeners[type] = (listeners[type] ?? []).filter((l) => l !== fn)
      },
    },
  })
  Object.defineProperty(window, 'SyncManager', {
    configurable: true,
    value: class {},
  })
  return { listeners, registered }
}

describe('OutboxFlushService background-sync wiring', () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('registers the tag the service worker listens for', () => {
    const sw = installServiceWorkerContainer()
    const service = new OutboxFlushService()
    service.start()
    return navigator.serviceWorker.ready.then(() => {
      expect(sw.registered).toEqual([OUTBOX_FLUSH_SYNC_TAG])
      service.stop()
    })
  })

  it('flushes when the service worker posts OUTBOX_FLUSH to its clients', () => {
    const sw = installServiceWorkerContainer()
    const processAll = jest
      .spyOn(OutboxCoordinator.instance, 'processAll')
      .mockResolvedValue(undefined)
    const service = new OutboxFlushService()
    service.start()
    expect(sw.listeners.sync).toBeUndefined() // sync events never reach the page
    expect(sw.listeners.message).toHaveLength(1)
    sw.listeners.message[0]({ data: { type: 'OUTBOX_FLUSH' } })
    jest.advanceTimersByTime(1000)
    expect(processAll).toHaveBeenCalledTimes(1)
    service.stop()
    processAll.mockRestore()
  })

  it('stops listening to the service worker on stop()', () => {
    const sw = installServiceWorkerContainer()
    const service = new OutboxFlushService()
    service.start()
    const handler = sw.listeners.message[0]
    service.stop()
    expect(sw.listeners.message).not.toContain(handler)
  })
})
