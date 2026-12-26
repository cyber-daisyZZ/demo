// 虚拟瀑布流列表页与 ItemCard 渐进加载核心实现（1:1 原版保留：含下拉刷新、骨架屏、底部加载动画）
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  forwardRef,
} from 'react'
import { Lock, Play, Sparkles } from 'lucide-react'
import { FormatterListItem } from './types'
import { throttle } from './schedulers'
import MasonrySkeleton from './MasonrySkeleton'
import { VirtualViewItem, VirtualWaterfall } from './VirtualWaterfall'
import { MultiColumnVirtualWaterfall } from './MultiColumnVirtualWaterfall'
import { useSafeEventListener } from './listener'
import {
  formatRawPosts,
  getMockPostsByTag,
  MOCK_CURRENT_UID,
} from '../mockFeedApi'

const COLUMN_GUTTER = 8
const MULTI_COLUMN_GUTTER = 14
const MULTI_CARD_WIDTH = 210
const PULL_THRESHOLD = 54

const shouldShowPrice = (item: VirtualViewItem) => {
  if (item.price > 0) {
    if (item.isPay && !item.isMe) {
      return false
    }

    if (item.freeForSub === 1 && !item.isMe && item.isSubscribed) {
      return false
    }

    return true
  }
  return false
}

const lowQualityUrl = (baseUrl: string) => {
  const filename = baseUrl.split('/').pop()
  const formateFilename = `cdn-cgi/image/width=200,fit=contain,quality=15/${filename}`
  return baseUrl.replace(filename as string, formateFilename as string)
}

const needPay = (item: VirtualViewItem) => {
  if (item.isMe) {
    return false
  }
  // 没付钱 没订阅
  if (item.price > 0 && !item.isPay && !item.isSubscribed) {
    return true
  }
  // 没付钱 订阅了 但是 订阅者不免费
  if (item.price > 0 && !item.isPay && item.freeForSub === 2 && item.isSubscribed) {
    return true
  }

  if (item.price > 0 && !item.isPay && !item.freeForSub) {
    return true
  }
  return false
}

export interface WaterfallTelemetry {
  totalLoaded: number
  renderedCount: number
  containerHeight: number
  columnNumber: number
  cardWidth: number
  scrollTop: number
  isLoading: boolean
  hasMore: boolean
}

export interface VerbatimNewTagTabHandle {
  reset: () => void
  freeze: () => void
  unfreeze: () => void
  scrollToTop: () => void
}

interface VerbatimNewTagTabProps {
  mode: 'mobile-2col' | 'web-multicol'
  isActive: boolean
  mockDelayMs: number
  onSelectItem?: (item: FormatterListItem, viewItem: VirtualViewItem) => void
  onTelemetryChange?: (telemetry: WaterfallTelemetry) => void
}

export const VerbatimNewTagTab = memo(
  forwardRef<VerbatimNewTagTabHandle, VerbatimNewTagTabProps>(function VerbatimNewTagTab(
    { mode, isActive, mockDelayMs, onSelectItem, onTelemetryChange },
    ref
  ) {
    const [isLoading, setIsLoading] = useState(true)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [pullDistance, setPullDistance] = useState(0)
    const [hasMore, setHasMore] = useState(true)
    const [items, setItems] = useState<FormatterListItem[]>([])
    const [viewPortItems, setViewPortItems] = useState<VirtualViewItem[]>([])
    const [height, setHeight] = useState(0)
    const [columnNumber, setColumnNumber] = useState(2)
    const [cardWidth, setCardWidth] = useState(MULTI_CARD_WIDTH)
    const [scrollTop, setScrollTop] = useState(0)

    const virtualWaterfallRef = useRef<VirtualWaterfall | MultiColumnVirtualWaterfall | null>(null)
    const containerRef = useRef<HTMLDivElement>(null)
    const isActiveRef = useRef(isActive)
    const mockDelayRef = useRef(mockDelayMs)
    const pullStartYRef = useRef<number | null>(null)

    useEffect(() => {
      mockDelayRef.current = mockDelayMs
    }, [mockDelayMs])

    const current_uid = MOCK_CURRENT_UID

    // 1:1 复刻原版 getItems 数据清洗流程
    const getItems = useCallback(
      async (page: number, pageSize: number): Promise<FormatterListItem[]> => {
        const { posts } = await getMockPostsByTag({
          page_num: page,
          records: pageSize || 20,
          id: 1,
          simulatedDelayMs: mockDelayRef.current,
        })
        return formatRawPosts(posts)
      },
      []
    )

    const handleItemClick = useCallback(
      (post: VirtualViewItem) => {
        const originItem = items.find((item) => item.id === post.id)
        if (!originItem) return
        onSelectItem?.(originItem, post)
      },
      [items, onSelectItem]
    )

    const handleRefresh = useCallback(async () => {
      setIsRefreshing(true)
      setHasMore(true)
      virtualWaterfallRef.current?.reset()
      await new Promise((r) => setTimeout(r, Math.max(400, mockDelayRef.current)))
      setIsRefreshing(false)
      setPullDistance(0)
    }, [])

    useImperativeHandle(ref, () => ({
      reset: () => {
        void handleRefresh()
      },
      freeze: () => {
        virtualWaterfallRef.current?.freeze()
      },
      unfreeze: () => {
        virtualWaterfallRef.current?.unfreeze()
      },
      scrollToTop: () => {
        document.dispatchEvent(new CustomEvent('GoToTop'))
      },
    }))

    useEffect(() => {
      isActiveRef.current = isActive
      if (isActive) {
        virtualWaterfallRef.current?.unfreeze()
        virtualWaterfallRef.current?.run()
      } else {
        virtualWaterfallRef.current?.freeze()
      }
    }, [isActive])

    useEffect(() => {
      const container = containerRef.current
      if (!container) return
      const handleScroll = throttle(() => {
        setScrollTop(Math.round(container.scrollTop || 0))
      }, 120)

      container.addEventListener('scroll', handleScroll)
      return () => {
        container.removeEventListener('scroll', handleScroll)
      }
    }, [])

    useEffect(() => {
      if (!containerRef.current || !current_uid) return

      // 关键：防范 React 19 StrictMode 双挂载或切 Tab 时，已 destroy 的旧实例异步 loadMore 回来后
      // 用 container=null (兜底宽 150px → 71px 小卡片) 污染当前实例的 state 与 ItemCard React.memo！
      let disposed = false

      setItems([])
      setViewPortItems([])
      setHeight(0)
      setHasMore(true)
      setIsLoading(true)
      containerRef.current.scrollTop = 0

      const safeGetItems = async (page: number, pageSize: number): Promise<FormatterListItem[]> => {
        const list = await getItems(page, pageSize)
        // 若实例已销毁，主动 reject 阻断旧实例后续 transformOriginItems & onViewportItemsChange
        if (disposed) {
          throw new Error('WATERFALL_DISPOSED')
        }
        return list
      }

      if (mode === 'mobile-2col') {
        setColumnNumber(2)
        const estimatedWidth = Math.floor((containerRef.current.clientWidth - COLUMN_GUTTER) / 2)
        setCardWidth(estimatedWidth)

        const instance = new VirtualWaterfall(containerRef.current, {
          loadMore: safeGetItems,
          currentUid: current_uid,
          gap: COLUMN_GUTTER,
          size: 7,
          pageSize: 30,
          onLoadingChange: (loading) => {
            if (!disposed) setIsLoading(loading)
          },
          onOriginItemsChange: (originItems) => {
            if (!disposed) setItems(originItems)
          },
          onViewportItemsChange: (vpItems) => {
            if (!disposed) setViewPortItems(vpItems)
          },
          onHeightChange: (nextHeight) => {
            if (!disposed) setHeight(nextHeight)
          },
          onHasMoreChange: (more) => {
            if (!disposed) setHasMore(more)
          },
        })
        virtualWaterfallRef.current = instance
        if (isActiveRef.current) {
          instance.run()
        }
      } else {
        const instance = new MultiColumnVirtualWaterfall(containerRef.current, {
          loadMore: safeGetItems,
          currentUid: current_uid,
          gap: MULTI_COLUMN_GUTTER,
          cardWidth: MULTI_CARD_WIDTH,
          size: 12,
          pageSize: 30,
          onLoadingChange: (loading) => {
            if (!disposed) setIsLoading(loading)
          },
          onOriginItemsChange: (originItems) => {
            if (!disposed) setItems(originItems)
          },
          onViewportItemsChange: (vpItems) => {
            if (!disposed) setViewPortItems(vpItems)
          },
          onHeightChange: (nextHeight) => {
            if (!disposed) setHeight(nextHeight)
          },
          onHasMoreChange: (more) => {
            if (!disposed) setHasMore(more)
          },
          onColumnNumberChange: (cols) => {
            if (!disposed) setColumnNumber(cols)
          },
          onCardWidthChange: (cw) => {
            if (!disposed) setCardWidth(cw)
          },
        })
        virtualWaterfallRef.current = instance
        if (isActiveRef.current) {
          instance.run()
        }
      }

      return () => {
        disposed = true
        virtualWaterfallRef.current?.destroy()
        virtualWaterfallRef.current = null
        setItems([])
        setViewPortItems([])
        setHeight(0)
      }
    }, [mode, current_uid, getItems])

    useEffect(() => {
      onTelemetryChange?.({
        totalLoaded: items.length,
        renderedCount: viewPortItems.length,
        containerHeight: Math.round(height),
        columnNumber,
        cardWidth,
        scrollTop,
        isLoading,
        hasMore,
      })
    }, [
      items.length,
      viewPortItems.length,
      height,
      columnNumber,
      cardWidth,
      scrollTop,
      isLoading,
      hasMore,
      onTelemetryChange,
    ])

    useSafeEventListener('GoToTop', () => {
      if (isActiveRef.current && containerRef.current) {
        containerRef.current.scrollTo({
          top: 0,
          behavior: 'smooth',
        })
      }
    })

    // 复刻原版 PullToRefresh 下拉刷新手势
    const handleTouchStart = (e: React.TouchEvent) => {
      if ((containerRef.current?.scrollTop || 0) <= 0 && !isRefreshing) {
        pullStartYRef.current = e.touches[0].clientY
      }
    }

    const handleTouchMove = (e: React.TouchEvent) => {
      if (pullStartYRef.current === null || isRefreshing) return
      const delta = e.touches[0].clientY - pullStartYRef.current
      if (delta > 0 && (containerRef.current?.scrollTop || 0) <= 0) {
        setPullDistance(Math.min(82, delta * 0.5))
      } else {
        setPullDistance(0)
      }
    }

    const handleTouchEnd = () => {
      if (pullStartYRef.current === null) return
      pullStartYRef.current = null
      if (pullDistance >= PULL_THRESHOLD) {
        setPullDistance(48)
        void handleRefresh()
      } else {
        setPullDistance(0)
      }
    }

    const indicatorHeight = isRefreshing ? 48 : pullDistance

    return (
      <div className="h-full w-full px-2">
        <div
          className="h-full w-full overflow-auto no-scrollbar pt-2"
          ref={containerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* 下拉刷新 Loading 指示区（复刻 PullToRefresh） */}
          <div
            className="flex items-center justify-center overflow-hidden transition-[height] duration-200"
            style={{ height: indicatorHeight }}
          >
            {indicatorHeight > 12 && (
              <span
                className={`inline-block h-5 w-5 rounded-full border-2 border-[#EBEBF4] border-t-[#6254FF] ${
                  isRefreshing || pullDistance >= PULL_THRESHOLD ? 'animate-spin' : ''
                }`}
                style={
                  !isRefreshing
                    ? { transform: `rotate(${Math.round(pullDistance * 4)}deg)` }
                    : undefined
                }
              />
            )}
          </div>

          <div
            className="relative"
            style={{
              height: viewPortItems.length === 0 ? 'auto' : height + 50,
              paddingBottom: 40,
            }}
            onClick={(e) => {
              const target = e.target as HTMLElement
              const itemElement = target.closest('[data-index]')
              if (itemElement) {
                const id = itemElement.getAttribute('data-id')
                const item = viewPortItems.find((vpItem) => vpItem.id.toString() === id)
                if (item) {
                  handleItemClick(item)
                }
              }
            }}
          >
            {viewPortItems.map((item) => (
              <ItemCard item={item} key={item.index} />
            ))}

            {/* 首屏骨架屏（1:1 复刻 MasonrySkeleton） */}
            {isLoading && viewPortItems.length === 0 && (
              <MasonrySkeleton gap={mode === 'mobile-2col' ? COLUMN_GUTTER : MULTI_COLUMN_GUTTER} />
            )}

            {/* 底部加载下一页 Loading 动画（1:1 复刻 bottom-loading） */}
            {isLoading && viewPortItems.length > 0 && (
              <div className="absolute bottom-0 left-0 right-0 flex h-[44px] items-center justify-center bg-white">
                <span className="inline-block h-[18px] w-[18px] animate-spin rounded-full border-2 border-[#EBEBF4] border-t-[#6254FF]" />
              </div>
            )}
          </div>
        </div>
      </div>
    )
  })
)

const ItemCard = memo(
  function ItemCard({ item }: { item: VirtualViewItem }) {
    const [shouldLoad, setShouldLoad] = useState(false)
    const [lowQualityIsLoaded, setLowQualityIsLoaded] = useState(false)
    const [highQualityIsLoaded, setHighQualityIsLoaded] = useState(false)
    const timerRef = useRef<number | undefined>(undefined)

    useEffect(() => {
      timerRef.current = window.setTimeout(() => {
        setShouldLoad(true)
      }, 140)

      return () => {
        if (timerRef.current) {
          window.clearTimeout(timerRef.current)
        }
      }
    }, [])

    return (
      <div
        className="overflow-hidden rounded-md cursor-pointer group absolute top-0 left-0"
        data-index={item.index}
        data-id={item.id}
        style={{
          height: item.height,
          width: item.width,
          transform: `translate(${item.left}px,${item.top}px)`,
          backgroundColor: '#F7F9FC',
        }}
      >
        {shouldLoad && (
          <div className="absolute inset-0 flex overflow-hidden z-0">
            <img
              src={lowQualityUrl(item.media)}
              alt=""
              className="w-full h-full object-cover object-center blur-sm"
              onLoad={() => {
                setTimeout(() => {
                  setLowQualityIsLoaded(true)
                }, 800)
              }}
              onError={(e) => {
                const target = e.target as HTMLImageElement
                target.style.display = 'none'

                setTimeout(() => {
                  setLowQualityIsLoaded(true)
                }, 800)
              }}
            />
          </div>
        )}
        {lowQualityIsLoaded && (
          <div className="absolute inset-0 flex overflow-hidden z-1">
            <img
              loading="lazy"
              src={item.media}
              alt=""
              className="w-full h-full object-cover object-center z-1"
              style={{
                opacity: highQualityIsLoaded ? 1 : 0,
                transition: 'opacity 0.3s ease-in-out',
              }}
              onLoad={() => {
                setHighQualityIsLoaded(true)
              }}
            />
          </div>
        )}

        {lowQualityIsLoaded && needPay(item) && (
          <div
            className="absolute top-0 left-0 right-0 bottom-0 z-[2]"
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.2)',
            }}
          ></div>
        )}

        {/* Gradient */}
        {shouldLoad && item.isMe && (
          <div
            className="absolute bottom-0 left-0 right-0 top-0 z-[2]"
            style={{
              background: `linear-gradient(
                to bottom,
                hsla(0, 0%, 0%, 0) 0%,
                hsla(0, 0%, 0%, 0.005) 18.6%,
                hsla(0, 0%, 0%, 0.02) 34.5%,
                hsla(0, 0%, 0%, 0.044) 48%,
                hsla(0, 0%, 0%, 0.077) 59.3%,
                hsla(0, 0%, 0%, 0.117) 68.6%,
                hsla(0, 0%, 0%, 0.164) 76.1%,
                hsla(0, 0%, 0%, 0.218) 82%,
                hsla(0, 0%, 0%, 0.277) 86.7%,
                hsla(0, 0%, 0%, 0.341) 90.1%,
                hsla(0, 0%, 0%, 0.41) 92.7%,
                hsla(0, 0%, 0%, 0.481) 94.7%,
                hsla(0, 0%, 0%, 0.556) 96.1%,
                hsla(0, 0%, 0%, 0.633) 97.4%,
                hsla(0, 0%, 0%, 0.711) 98.6%,
                hsla(0, 0%, 0%, 0.79) 100%
              )`,
            }}
          ></div>
        )}

        {/* Video Icon*/}
        {shouldLoad && item.type === 0 && (
          <div className="absolute top-2 right-2 z-[3] w-6 h-6 rounded-full bg-[#00000066] flex items-center justify-center">
            <Play className="w-3 h-3 fill-white text-white ml-0.5" />
          </div>
        )}

        {/* Price */}
        {shouldLoad && shouldShowPrice(item) && (
          <div className="absolute bottom-4 left-0 right-0 z-[3] flex items-center justify-center">
            <div className="h-[28px] w-[98px] rounded-full border border-white bg-black/35 backdrop-blur-[2px] flex items-center justify-center gap-1">
              <Lock className="w-3 h-3 text-white" />
              <span className="text-white text-[12px] font-medium">{item.price}</span>
              <Sparkles className="w-3 h-3 text-[#FFC700]" />
            </div>
          </div>
        )}
      </div>
    )
  },
  (prevProps, nextProps) => {
    return prevProps.item.index === nextProps.item.index
  }
)
