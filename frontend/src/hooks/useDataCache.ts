import { useState, useCallback, useRef } from 'react'

interface CacheItem<T> {
  data: T
  timestamp: number
}

interface DataCacheOptions {
  maxAge?: number
  maxSize?: number
}

export function useDataCache<T>(options: DataCacheOptions = {}) {
  const { maxAge = 5 * 60 * 1000, maxSize = 100 } = options
  const cacheRef = useRef<Map<string, CacheItem<T>>>(new Map())

  const get = useCallback(
    (key: string): T | null => {
      const item = cacheRef.current.get(key)
      if (!item) return null

      if (Date.now() - item.timestamp > maxAge) {
        cacheRef.current.delete(key)
        return null
      }

      return item.data
    },
    [maxAge]
  )

  const set = useCallback(
    (key: string, data: T) => {
      if (cacheRef.current.size >= maxSize) {
        const oldestKey = cacheRef.current.keys().next().value
        if (oldestKey) {
          cacheRef.current.delete(oldestKey)
        }
      }

      cacheRef.current.set(key, {
        data,
        timestamp: Date.now(),
      })
    },
    [maxSize]
  )

  const clear = useCallback(() => {
    cacheRef.current.clear()
  }, [])

  const invalidate = useCallback((key: string) => {
    cacheRef.current.delete(key)
  }, [])

  return { get, set, clear, invalidate }
}
