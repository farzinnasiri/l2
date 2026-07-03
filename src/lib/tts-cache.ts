/**
 * TTS Audio Cache using IndexedDB
 * - 3-day TTL with access-based refresh
 * - Smart LRU eviction (removes items closest to expiration)
 * - Persistent across page reloads
 */

const DB_NAME = "tts-audio-cache-pcm";
const STORE_NAME = "audio";
const DB_VERSION = 1;
const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 50;

interface CachedAudio {
    key: string;
    data: string; // base64 audio
    lastAccessed: number; // timestamp
}

class TTSCache {
    private dbPromise: Promise<IDBDatabase> | null = null;

    constructor() {
        if (typeof window !== "undefined") {
            this.dbPromise = this.initDB();
        }
    }

    private async initDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);

            request.onupgradeneeded = (event) => {
                const db = (event.target as IDBOpenDBRequest).result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
                    store.createIndex("lastAccessed", "lastAccessed", { unique: false });
                }
            };
        });
    }

    private async getDB(): Promise<IDBDatabase> {
        if (!this.dbPromise) {
            throw new Error("IndexedDB not available");
        }
        return this.dbPromise;
    }

    async get(key: string): Promise<string | null> {
        try {
            const db = await this.getDB();
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);

            const entry = await new Promise<CachedAudio | undefined>((resolve, reject) => {
                const request = store.get(key);
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });

            if (!entry) return null;

            // Check if expired
            const age = Date.now() - entry.lastAccessed;
            if (age > THREE_DAYS_MS) {
                // Expired, delete it
                await this.delete(key);
                return null;
            }

            // Refresh TTL by updating lastAccessed
            entry.lastAccessed = Date.now();
            await new Promise<void>((resolve, reject) => {
                const updateRequest = store.put(entry);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            });

            return entry.data;
        } catch (error) {
            console.error("Cache get error:", error);
            return null;
        }
    }

    async set(key: string, data: string): Promise<void> {
        try {
            const db = await this.getDB();

            // Check if we need to evict
            const stats = await this.getStats();
            if (stats.count >= MAX_ENTRIES) {
                await this.evictOldest();
            }

            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);

            const entry: CachedAudio = {
                key,
                data,
                lastAccessed: Date.now(),
            };

            await new Promise<void>((resolve, reject) => {
                const request = store.put(entry);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("Cache set error:", error);
        }
    }

    async delete(key: string): Promise<void> {
        try {
            const db = await this.getDB();
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);

            await new Promise<void>((resolve, reject) => {
                const request = store.delete(key);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("Cache delete error:", error);
        }
    }

    async clear(): Promise<void> {
        try {
            const db = await this.getDB();
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);

            await new Promise<void>((resolve, reject) => {
                const request = store.clear();
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("Cache clear error:", error);
        }
    }

    async getStats(): Promise<{ count: number; estimatedSize: number }> {
        try {
            const db = await this.getDB();
            const tx = db.transaction(STORE_NAME, "readonly");
            const store = tx.objectStore(STORE_NAME);

            const entries = await new Promise<CachedAudio[]>((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });

            const count = entries.length;
            // Estimate size: base64 length is roughly the byte size
            const estimatedSize = entries.reduce((sum, entry) => sum + entry.data.length, 0);

            return { count, estimatedSize };
        } catch (error) {
            console.error("Cache stats error:", error);
            return { count: 0, estimatedSize: 0 };
        }
    }

    private async evictOldest(): Promise<void> {
        try {
            const db = await this.getDB();
            const tx = db.transaction(STORE_NAME, "readwrite");
            const store = tx.objectStore(STORE_NAME);

            // Get all entries
            const entries = await new Promise<CachedAudio[]>((resolve, reject) => {
                const request = store.getAll();
                request.onsuccess = () => resolve(request.result);
                request.onerror = () => reject(request.error);
            });

            if (entries.length === 0) return;

            // Sort by "time remaining" (TTL - age), ascending
            // Items with less time remaining (closer to death) come first
            entries.sort((a, b) => {
                const ageA = Date.now() - a.lastAccessed;
                const ageB = Date.now() - b.lastAccessed;
                const remainingA = THREE_DAYS_MS - ageA;
                const remainingB = THREE_DAYS_MS - ageB;
                return remainingA - remainingB;
            });

            // Delete the oldest (first in sorted array)
            const toDelete = entries[0];
            await new Promise<void>((resolve, reject) => {
                const request = store.delete(toDelete.key);
                request.onsuccess = () => resolve();
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error("Cache eviction error:", error);
        }
    }
}

// Singleton instance
export const ttsCache = new TTSCache();
