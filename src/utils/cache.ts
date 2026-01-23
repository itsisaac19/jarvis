interface CacheItem<T> {
    data: T;
    timestamp: number;
}

export class LocalStorageCache {
    private readonly CACHE_SECONDS = 120;
    private readonly CACHE_DURATION = this.CACHE_SECONDS * 1000;

    set<T>(key: string, data: T): void {
        try {
            const item: CacheItem<T> = {
                data,
                timestamp: Date.now()
            };
            localStorage.setItem(`cache_${key}`, JSON.stringify(item));
        } catch (error) {
            console.warn(`Failed to cache ${key}:`, error);
        }
    }

    get<T>(key: string): T | null {
        try {
            const stored = localStorage.getItem(`cache_${key}`);
            if (!stored) return null;

            const item: CacheItem<T> = JSON.parse(stored);
            const isExpired = (Date.now() - item.timestamp) > this.CACHE_DURATION;
            
            if (isExpired) {
                this.clear(key);
                return null;
            }

            console.log(`%c[CACHE HIT] for key: ${key} (${(Date.now() - item.timestamp) / 1000}s stale)`, 'color: #1be752; font-weight: bold;');

            return item.data;
        } catch (error) {
            console.warn(`Failed to get cached ${key}:`, error);
            return null;
        }
    }

    clear(key: string): void {
        try {
            localStorage.removeItem(`cache_${key}`);
            console.log(`%c[CACHE CLEARED] for key: ${key}`, 'color: #f39c12; font-weight: bold;');
        } catch (error) {
            console.warn(`Failed to clear cache ${key}:`, error);
        }
    }
}

export const dataCache = new LocalStorageCache();