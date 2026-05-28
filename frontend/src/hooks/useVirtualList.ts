import { useState, useRef, useCallback, useEffect } from 'react'

interface VirtualListOptions<T> {
  data: T[]
  itemHeight: number
  containerHeight: number
  overscan?: number
}

export function useVirtualList<T>({
  data,
  itemHeight,
  containerHeight,
  overscan = 5,
}: VirtualListOptions<T>) {
  const [scrollTop, setScrollTop] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const totalHeight = data.length * itemHeight
  const visibleCount = Math.ceil(containerHeight / itemHeight)
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan)
  const endIndex = Math.min(
    data.length,
    Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
  )

  const visibleData = data.slice(startIndex, endIndex).map((item, index) => ({
    index: startIndex + index,
    data: item,
    offsetTop: (startIndex + index) * itemHeight,
  }))

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop)
  }, [])

  const scrollToIndex = useCallback(
    (index: number) => {
      if (containerRef.current) {
        containerRef.current.scrollTop = index * itemHeight
      }
    },
    [itemHeight]
  )

  return {
    containerRef,
    handleScroll,
    visibleData,
    totalHeight,
    startIndex,
    endIndex,
    scrollToIndex,
  }
}
