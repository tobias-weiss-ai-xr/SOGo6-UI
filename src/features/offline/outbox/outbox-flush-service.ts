/**
 * Background sync service for flushing the outbox when the browser comes back online.
 * Uses the Background Sync API if available, falls back to a visibility change handler.
 */
import { OutboxCoordinator } from './outbox-coordinator'
import { OUTBOX_FLUSH_MESSAGE_TYPE, OUTBOX_FLUSH_SYNC_TAG } from './sync-tags'

export class OutboxFlushService {
  private channel: BroadcastChannel | null = null
  private coordinator = OutboxCoordinator.instance
  private handleServiceWorkerMessage = (event: MessageEvent): void => {
    if (event.data?.type === OUTBOX_FLUSH_MESSAGE_TYPE) {
      this.flush()
    }
  }

  start(): void {
    this.setupOnlineListener()
    this.setupBackgroundSync()
    this.setupMessageListener()
  }

  stop(): void {
    if (this.channel) {
      this.channel.close()
      this.channel = null
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline)
      window.removeEventListener(
        'visibilitychange',
        this.handleVisibilityChange
      )
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.removeEventListener(
        'message',
        this.handleServiceWorkerMessage
      )
    }
  }

  private setupOnlineListener(): void {
    if (typeof window === 'undefined') return

    window.addEventListener('online', this.handleOnline)
    window.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  private handleOnline = (): void => {
    this.flush()
  }

  private handleVisibilityChange = (): void => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      this.flush()
    }
  }

  private setupBackgroundSync(): void {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('SyncManager' in window)
    ) {
      return
    }

    navigator.serviceWorker.ready.then((registration) => {
      // The sync event is dispatched in the service worker (src/app/sw.ts),
      // which then posts OUTBOX_FLUSH to its clients - i.e. to us.
      registration.sync.register(OUTBOX_FLUSH_SYNC_TAG)
    })

    navigator.serviceWorker.addEventListener(
      'message',
      this.handleServiceWorkerMessage
    )
  }

  private setupMessageListener(): void {
    // page-to-page (other tabs); not in Safari < 15.4 / jsdom
    if (typeof BroadcastChannel === 'undefined') return
    this.channel = new BroadcastChannel('sogo6-offline')
    this.channel.addEventListener('message', (event) => {
      if (event.data?.type === 'FLUSH_OUTBOX') {
        this.flush()
      }
    })
  }

  private flush(): void {
    // Debounce rapid online/visibility events
    const debouncedFlush = (): void => {
      this.coordinator.processAll()
    }

    if (typeof window !== 'undefined') {
      // Simple debounce: wait 1 second for the connection to stabilize
      setTimeout(debouncedFlush, 1000)
    }
  }
}

// Singleton instance
export const outboxFlushService = new OutboxFlushService()
