/**
 * 瀑布流无虚拟滚动对照组（Control Group）
 * 支持与虚拟滚动组一致的无限分页加载，但不做视口裁剪、不做 140ms 防甩动延迟：
 * 所有已加载的卡片（30 → 60 → 120 → 300+）全部常驻 DOM，直观对比 FPS、内存与 DOM 节点数！
 */

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Lock, Play, Sparkles } from 'lucide-react'
import { FormatterListItem } from './verbatim/types'
import { isExpired, VirtualViewItem } from './verbatim/VirtualWaterfall'
import MasonrySkeleton from './verbatim/MasonrySkeleton'
import {
  formatRawPosts,
  getMockPostsByTag,
  MOCK_CURRENT_UID,
} from './mockFeedApi'
import { VerbatimNewTagTabHandle, WaterfallTelemetry } from './verbatim/NewTagTab'

const COLUMN_GUTTER = 8
const PAGE_SIZE = 30

interface NonVirtualWaterfallTabProps {
  mockDelayMs: number
  onSelectItem?: (item: FormatterListItem, viewItem: VirtualViewItem) => void
  onTelemetryChange?: (telemetry: WaterfallTelemetry) => void
}

function layoutTwoColumns(
  originItems: FormatterListItem[],
  containerWidth: number
): { items: VirtualViewItem[]; totalHeight: number; cardWidth: number } {
  const colHeights = [0, 0]
  const rawItemWidth = ((containerWidth || 360) - COLUMN_GUTTER) / 2
  const cardWidth = Math.floor(rawItemWidth)

  const items: VirtualViewItem[] = originItems.map((item, index) => {
    let media = ''
    let w = 0
    let h = 0
    if (item.type === 1) {
      media = item.media[0] || ''
      h = Number(item.pic_height?.split(':')[0]) || 0
      w = Number(item.pic_width?.split(':')[0]) || 0
    } else {
      media = item.thumbnail || ''
      h = Number(item.height) || 0
      w = Number(item.width) || 0
    }

    const originSize = { width: w, height: h }
    if (w === 0 || h === 0) {
      h = (4 * rawItemWidth) / 3
    } else {
      const ratio = w / h
      if (ratio <= 3 / 4) h = (4 * rawItemWidth) / 3
      else if (ratio >= 3 / 2) h = (2 * rawItemWidth) / 3
      else h = (rawItemWidth * h) / w
    }
    const height = Math.floor(h)
    const col = colHeights[0] <= colHeights[1] ? 0 : 1
    const top = colHeights[col] + COLUMN_GUTTER
    const left = col === 0 ? 0 : (containerWidth || 360) / 2 + COLUMN_GUTTER / 2
    colHeights[col] += height + COLUMN_GUTTER

    return {
      id: item.id,
      index,
      originSize,
      width: cardWidth,
      height,
      left,
      top,
      media,
      price: item.price,
      type: item.type,
      isMe: item.uid === MOCK_CURRENT_UID,
      isPay: !!item.is_pay,
      freeForSub: item.free_for_sub || 1,
      isSubscribed: !isExpired(item),
    }
  })

  return {
    items,
    totalHeight: Math.max(colHeights[0], colHeights[1]) + COLUMN_GUTTER,
    cardWidth,
  }
}

export const NonVirtualWaterfallTab = forwardRef<
  VerbatimNewTagTabHandle,
  NonVirtualWaterfallTabProps
>(function NonVirtualWaterfallTab({ mockDelayMs, onSelectItem, onTelemetryChange }, ref) {
  const [originItems, setOriginItems] = useState<FormatterListItem[]>([])
  const [viewItems, setViewItems] = useState<VirtualViewItem[]>([])
  const [totalHeight, setTotalHeight] = useState(0)
  const [cardWidth, setCardWidth] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [scrollTop, setScrollTop] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef(1)
  const loadingRef = useRef(false)
  const delayRef = useRef(mockDelayMs)
  const mountedRef = useRef(true)

  useEffect(() => {
    delayRef.current = mockDelayMs
  }, [mockDelayMs])

  const loadNextPage = useCallback(async (reset = false) => {
    if (loadingRef.current) return
    loadingRef.current = true
    if (mountedRef.current) setIsLoading(true)

    const targetPage = reset ? 1 : pageRef.current
    try {
      const { posts } = await getMockPostsByTag({
        page_num: targetPage,
        records: PAGE_SIZE,
        simulatedDelayMs: delayRef.current,
      })
      if (!mountedRef.current) return

      const formatted = formatRawPosts(posts)
      pageRef.current = targetPage + 1

      setOriginItems((prev) => {
        const merged = reset ? formatted : [...prev, ...formatted]
        const width = containerRef.current?.clientWidth || 360
        const laidOut = layoutTwoColumns(merged, width)
        setViewItems(laidOut.items)
        setTotalHeight(laidOut.totalHeight)
        setCardWidth(laidOut.cardWidth)
        return merged
      })
    } finally {
      loadingRef.current = false
      if (mountedRef.current) setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    loadingRef.current = false
    pageRef.current = 1
    void loadNextPage(true)

    return () => {
      mountedRef.current = false
      loadingRef.current = false
      setOriginItems([])
      setViewItems([])
      setTotalHeight(0)
    }
  }, [loadNextPage])

  useImperativeHandle(ref, () => ({
    reset: () => {
      pageRef.current = 1
      setOriginItems([])
      setViewItems([])
      setTotalHeight(0)
      if (containerRef.current) containerRef.current.scrollTop = 0
      void loadNextPage(true)
    },
    freeze: () => {},
    unfreeze: () => {},
    scrollToTop: () => {
      containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    },
  }))

  useEffect(() => {
    onTelemetryChange?.({
      totalLoaded: originItems.length,
      renderedCount: viewItems.length,
      containerHeight: Math.round(totalHeight),
      columnNumber: 2,
      cardWidth,
      scrollTop,
      isLoading,
      hasMore: true,
    })
  }, [
    originItems.length,
    viewItems.length,
    totalHeight,
    cardWidth,
    scrollTop,
    isLoading,
    onTelemetryChange,
  ])

  const handleScroll = () => {
    const el = containerRef.current
    if (!el) return
    setScrollTop(Math.round(el.scrollTop))
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 320) {
      void loadNextPage(false)
    }
  }

  return (
    <div className="h-full w-full px-2">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="h-full w-full overflow-auto no-scrollbar pt-2"
      >
        <div
          className="relative"
          style={{
            height: viewItems.length === 0 ? 'auto' : totalHeight + 50,
            paddingBottom: 40,
          }}
        >
          {viewItems.map((item) => {
            const showPrice =
              item.price > 0 &&
              !(item.isPay && !item.isMe) &&
              !(item.freeForSub === 1 && !item.isMe && item.isSubscribed)

            return (
              <div
                key={item.id}
                onClick={() => {
                  const origin = originItems.find((o) => o.id === item.id)
                  if (origin) onSelectItem?.(origin, item)
                }}
                className="overflow-hidden rounded-md cursor-pointer absolute top-0 left-0 bg-[#F7F9FC]"
                style={{
                  height: item.height,
                  width: item.width,
                  transform: `translate(${item.left}px,${item.top}px)`,
                }}
              >
                <img
                  src={item.media}
                  alt=""
                  className="w-full h-full object-cover object-center"
                />
                {item.type === 0 && (
                  <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#00000066] flex items-center justify-center">
                    <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                  </div>
                )}
                {showPrice && (
                  <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center">
                    <div className="h-[28px] w-[98px] rounded-full border border-white bg-black/35 flex items-center justify-center gap-1">
                      <Lock className="w-3 h-3 text-white" />
                      <span className="text-white text-[12px] font-medium">{item.price}</span>
                      <Sparkles className="w-3 h-3 text-[#FFC700]" />
                    </div>
                  </div>
                )}
              </div>
            )
          })}

          {isLoading && viewItems.length === 0 && <MasonrySkeleton gap={COLUMN_GUTTER} />}

          {isLoading && viewItems.length > 0 && (
            <div className="absolute bottom-0 left-0 right-0 flex h-[44px] items-center justify-center bg-white">
              <span className="inline-block h-[18px] w-[18px] animate-spin rounded-full border-2 border-[#EBEBF4] border-t-[#6254FF]" />
            </div>
          )}
        </div>
      </div>
    </div>
  )
})
