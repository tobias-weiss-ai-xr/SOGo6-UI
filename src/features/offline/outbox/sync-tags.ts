/**
 * Background Sync tag shared by the page (registers it) and the service
 * worker (`src/app/sw.ts`, handles it). Keep both on the same literal.
 */
export const OUTBOX_FLUSH_SYNC_TAG = 'outbox-flush'

/** Message the service worker posts to its clients when the sync fires. */
export const OUTBOX_FLUSH_MESSAGE_TYPE = 'OUTBOX_FLUSH'
