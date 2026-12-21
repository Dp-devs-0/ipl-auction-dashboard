import { ApiError } from './provider.js'

type Result = { changed: boolean; snapshot: { version: number } }

export class Synchronizer {
  private running = false
  private retryAt = 0
  private lastSuccess?: { at: string; version: number; changed: boolean }
  private lastFailure?: { at: string; code: string }

  constructor(private readonly now = Date.now) {}

  status() {
    return {
      running: this.running,
      lastSuccess: this.lastSuccess ?? null,
      lastFailure: this.lastFailure ?? null,
      retryAt: this.retryAt > this.now() ? new Date(this.retryAt).toISOString() : null,
    }
  }

  async run<T extends Result>(refresh: () => Promise<T>): Promise<T> {
    if (this.running) throw new ApiError(409, 'SYNC_IN_PROGRESS')
    const remaining = this.retryAt - this.now()
    if (remaining > 0) throw new ApiError(429, 'SYNC_COOLDOWN', String(Math.ceil(remaining / 1000)))
    this.running = true
    try {
      const result = await refresh()
      this.lastSuccess = {
        at: new Date(this.now()).toISOString(),
        version: result.snapshot.version,
        changed: result.changed,
      }
      this.lastFailure = undefined
      return result
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'INTERNAL_ERROR'
      this.lastFailure = { at: new Date(this.now()).toISOString(), code }
      if (error instanceof ApiError && error.status === 429) {
        const seconds = Number(error.retryAfter)
        this.retryAt =
          this.now() +
          (Number.isSafeInteger(seconds) && seconds > 0 && seconds < 8e12 ? seconds : 60) * 1000
      }
      throw error
    } finally {
      this.running = false
    }
  }
}
