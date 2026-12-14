/**
 * Bounded LRU + TTL Map for safe in-process fallback caching without heap leaks.
 */
interface CacheEntry<V> {
  value: V;
  expiresAt: number;
}

export class BoundedTtlMap<K, V> {
  private readonly store = new Map<K, CacheEntry<V>>();
  private readonly maxSize: number;
  private readonly defaultTtlMs: number;

  constructor(options: { maxSize: number; defaultTtlMs: number }) {
    this.maxSize = Math.max(1, options.maxSize);
    this.defaultTtlMs = Math.max(100, options.defaultTtlMs);
  }

  get size(): number {
    this.pruneExpired();
    return this.store.size;
  }

  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Refresh LRU order
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  has(key: K): boolean {
    return this.get(key) !== undefined;
  }

  set(key: K, value: V, customTtlMs?: number): this {
    const ttl = customTtlMs !== undefined ? Math.max(1, customTtlMs) : this.defaultTtlMs;
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxSize) {
      this.pruneExpired();
      if (this.store.size >= this.maxSize) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttl,
    });
    return this;
  }

  delete(key: K): boolean {
    return this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }

  values(): V[] {
    this.pruneExpired();
    const result: V[] = [];
    for (const entry of this.store.values()) {
      result.push(entry.value);
    }
    return result;
  }

  entries(): Array<[K, V]> {
    this.pruneExpired();
    const result: Array<[K, V]> = [];
    for (const [k, entry] of this.store.entries()) {
      result.push([k, entry.value]);
    }
    return result;
  }

  pruneExpired(): number {
    const now = Date.now();
    let removed = 0;
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt <= now) {
        this.store.delete(key);
        removed++;
      }
    }
    return removed;
  }
}
