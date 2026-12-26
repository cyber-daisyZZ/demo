// 双列虚拟瀑布流引擎核心实现（原版保留）
// 仅调整外部类型与工具函数相对导入路径，核心实现逐字保留
import { FormatterListItem } from './types'
import { getSubscriptionStatus } from './utils'

const EXPIRED_STATUS = 1
export const isExpired = (data: FormatterListItem) => {
  return getSubscriptionStatus(data.ended_at, data.closed_at) === EXPIRED_STATUS || !data.ended_at
}

export type VirtualViewItem = {
  id: number
  index: number
  originSize: {
    width: number
    height: number
  }
  height: number
  width: number
  left: number
  top: number
  media: string
  price: number
  type: number
  isMe: boolean
  isPay: boolean
  freeForSub: number
  isSubscribed: boolean
}

export interface VirtualWaterfallOptions {
  size?: number // 视口大小
  throttleTime?: number // 节流时间(ms)
  loadMore?: (page: number, pageSize: number) => Promise<FormatterListItem[]>
  page?: number
  pageSize?: number
  currentUid?: number
  gap?: number
  onLoadingChange?: (isLoading: boolean) => void
  onOriginItemsChange?: (items: FormatterListItem[]) => void
  onItemsChange?: (items: VirtualViewItem[]) => void
  onViewportItemsChange?: (items: VirtualViewItem[]) => void
  onHasMoreChange?: (hasMore: boolean) => void
  onHeightChange?: (height: number) => void
}

export class VirtualWaterfall {
  private originItems: FormatterListItem[] = []
  private items: VirtualViewItem[] = []
  private viewportItems: VirtualViewItem[] = []
  private columnHeights: number[] = [0, 0]

  private container: HTMLElement | null = null
  private rafId: number | null = null

  private viewTop: number = 0
  private viewHeight: number = 0
  private lastScrollTop: number = 0
  private lastUpdateTime: number = 0
  private isLoading: boolean = false
  private hasMore: boolean = true

  private options: Required<VirtualWaterfallOptions> = {
    size: 6, // 加载上下各6个元素
    throttleTime: 8, // 默认16ms(约60fps)
    loadMore: async (page) => {
      return []
    },
    page: 1,
    pageSize: 20,
    currentUid: 0,
    gap: 8,
    onLoadingChange: () => {},
    onOriginItemsChange: () => {},
    onItemsChange: () => {},
    onViewportItemsChange: () => {},
    onHeightChange: () => {},
    onHasMoreChange: () => {},
  }

  constructor(container: HTMLElement, options?: VirtualWaterfallOptions) {
    this.container = container
    this.options = { ...this.options, ...options }
    this.init(container)
  }

  private init(container: HTMLElement) {
    this.columnHeights = [0, 0]
    this.initView(container)
    this.initEvents()
  }

  private initView(container: HTMLElement) {
    this.viewHeight = container.clientHeight
    this.viewTop = container.scrollTop
  }

  private initEvents() {
    this.startScrollListener()
  }

  private startScrollListener() {
    if (!this.container) return

    const checkScroll = () => {
      if (!this.container) return

      const currentScrollTop = this.container.scrollTop
      const currentTime = performance.now()

      if (currentTime - this.lastUpdateTime >= this.options.throttleTime) {
        if (currentScrollTop !== this.lastScrollTop) {
          this.handleScroll(currentScrollTop)
          this.lastScrollTop = currentScrollTop
          this.lastUpdateTime = currentTime
        }
      }

      this.rafId = requestAnimationFrame(checkScroll)
    }

    this.rafId = requestAnimationFrame(checkScroll)
  }

  private stopScrollListener() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }
  }

  private handleScroll(scrollTop: number) {
    // console.log('VirtualWaterfall: handleScroll', scrollTop)
    // 更新需要渲染的项目
    this.updateVisibleItems(scrollTop, this.viewHeight)
  }

  private async loadMoreData() {
    if (this.isLoading || !this.hasMore) return

    try {
      const reqPage = this.options.page
      this.isLoading = true
      this.options.onLoadingChange(true)
      this.options.page++
      const newOriginItems = await this.options.loadMore(reqPage, this.options.pageSize)
      if (newOriginItems.length < this.options.pageSize) {
        this.hasMore = false
        this.options.onHasMoreChange(false)
      }
      this.originItems = [...this.originItems, ...newOriginItems]
      this.options.onOriginItemsChange(this.originItems)

      const newItems = this.transformOriginItems(newOriginItems)
      this.items = [...this.items, ...newItems]
      // 加载完成后重新计算视口元素
      this.updateVisibleItems(this.lastScrollTop, this.viewHeight)
    } catch (error) {
      this.options.page--
    } finally {
      this.isLoading = false
      this.options.onLoadingChange(false)
    }
  }

  private transformOriginItems(newOriginItems: FormatterListItem[]) {
    const lastItemIndex = this.items.length - 1
    return newOriginItems.map((item, index) => {
      return {
        ...this.transform({
          item,
        }),
        index: lastItemIndex + index + 1,
      }
    })
  }

  private transform({ item }: { item: FormatterListItem }): VirtualViewItem {
    let media = ''
    let price = item.price
    let height = 0
    let width = 0
    // 图片
    if (item.type === 1) {
      media = item.media[0] || ''
      height = Number(item.pic_height?.split(':')[0]) || 0
      width = Number(item.pic_width?.split(':')[0]) || 0
    } else {
      media = item.thumbnail || ''
      height = Number(item.height) || 0
      width = Number(item.width) || 0
    }

    const originSize = {
      width,
      height,
    }

    const itemWidth = ((this.container?.clientWidth || 150) - this.options.gap) / 2

    if (width === 0 || height === 0) {
      height = (4 * itemWidth) / 3
    } else {
      // 最高3:4
      // 最宽3:2
      const ratio = width / height
      if (ratio <= 3 / 4) {
        // 过高 则使用最大高度
        height = (4 * itemWidth) / 3
      } else if (ratio >= 3 / 2) {
        // 过宽 则使用最低高度
        height = (2 * itemWidth) / 3
      } else {
        height = (itemWidth * height) / width
      }
    }
    width = Math.floor(itemWidth)
    height = Math.floor(height)

    const { top, left } = this.getNextItemPosition()
    this.updateColumnHeight(height)

    return {
      id: item.id,
      index: 0,
      originSize,
      height,
      width,
      left,
      top,
      media,
      price,
      type: item.type,
      isMe: item.uid === this.options.currentUid,
      isPay: !!item.is_pay,
      freeForSub: item.free_for_sub || 1,
      isSubscribed: !isExpired(item),
    }
  }

  private updateVisibleItems(viewTop: number, viewHeight: number) {
    // 计算视口中心点
    const viewportCenter = viewTop + viewHeight / 2

    // 使用二分查找找到最接近视口中心的元素
    let left = 0
    let right = this.items.length - 1
    let closestIndex = 0
    let minDistance = Infinity

    while (left <= right) {
      const mid = Math.floor((left + right) / 2)
      const item = this.items[mid]
      const distance = Math.abs(item.top - viewportCenter)

      if (distance < minDistance) {
        minDistance = distance
        closestIndex = mid
      }

      if (item.top < viewportCenter) {
        left = mid + 1
      } else {
        right = mid - 1
      }
    }

    const startIndex = Math.max(0, closestIndex - this.options.size)
    const endIndex = Math.min(this.items.length - 1, closestIndex + this.options.size)

    // 更新视口中的元素
    this.viewportItems = this.items.slice(startIndex, endIndex + 1)
    this.options.onViewportItemsChange(this.viewportItems)
    this.options.onHeightChange(
      this.columnHeights[0] > this.columnHeights[1]
        ? this.columnHeights[0] + this.options.gap
        : this.columnHeights[1] + this.options.gap
    )
    // console.log('VirtualWaterfall: updateVisibleItems', this.viewportItems)

    // 如果可见元素数量不足 则触发加载更多
    if (closestIndex + this.options.size > this.items.length - 1) {
      this.loadMoreData()
    }
  }

  private getNextColumn(): number {
    return this.columnHeights[0] <= this.columnHeights[1] ? 0 : 1
  }

  private getNextItemPosition() {
    const column = this.getNextColumn()
    const top = this.columnHeights[column] + this.options.gap
    const left = column === 0 ? 0 : (this.container?.clientWidth || 150) / 2 + this.options.gap / 2
    return { top, left }
  }

  private updateColumnHeight(height: number) {
    const column = this.getNextColumn()
    this.columnHeights[column] += height + this.options.gap
  }

  public run() {
    if (!this.container) {
      console.warn('Container is not initialized')
      return
    }
    if (this.viewportItems.length === 0) {
      this.updateVisibleItems(this.container.scrollTop, this.viewHeight)
    }
  }

  public freeze() {
    this.stopScrollListener()
  }

  public unfreeze() {
    if (!this.container) {
      console.warn('Container is not initialized')
      return
    }
    if (!this.rafId) {
      this.startScrollListener()
    } else {
      console.warn('Scroll listener is already running')
    }
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }

    this.viewportItems = []
    this.items = []
    this.columnHeights = [0, 0]
    this.container = null
  }

  public reset() {
    if (!this.container) {
      console.warn('Container is not initialized')
      return
    }
    this.originItems = []
    this.items = []
    this.viewportItems = []
    this.options.page = 1
    this.hasMore = true
    this.isLoading = false
    this.init(this.container)
    this.updateVisibleItems(this.viewTop, this.viewHeight)
  }
}
