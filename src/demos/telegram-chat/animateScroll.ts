/**
 * ============================================================================
 * 精简提炼自 Telegram Web 客户端滚动引擎：
 *   - animateScroll.ts（定向 800px 惯性缓动滚动：跳楼 / 点击回复 / 回到底部）
 *   - resetScroll.ts（iOS Safari 惯性滚动期间安全改写 scrollTop 的防回弹技巧）
 * ============================================================================
 */

import { FocusDirection } from './types'

export const SCROLL_MIN_DURATION = 300
export const SCROLL_MAX_DURATION = 600
export const SCROLL_MAX_DISTANCE = 800
export const SCROLL_SHORT_TRANSITION_MAX_DISTANCE = 150

const IS_IOS =
  typeof navigator !== 'undefined' &&
  /iPad|iPhone|iPod/.test(navigator.userAgent) &&
  !(window as unknown as { MSStream?: unknown }).MSStream

/**
 * 对应 Telegram util/resetScroll.ts：
 * 在 iOS Safari / WKWebView 惯性滚动（momentum scroll）进行中直接修改 scrollTop，
 * 下一帧很容易被原生惯性动画覆盖回弹；瞬间切一次 overflow: hidden → 写 scrollTop → 还原，
 * 可以干净地把 DOM 插入后的锚点补偿固定在目标像素上，避免闪烁。
 */
export function resetScroll(container: HTMLDivElement, scrollTop?: number) {
  if (IS_IOS) {
    container.style.overflow = 'hidden'
  }

  if (scrollTop !== undefined) {
    container.scrollTop = scrollTop
  }

  if (IS_IOS) {
    container.style.overflow = ''
  }
}

/** 计算子元素相对滚动容器内容顶部的精确偏移（不受 transform 干扰） */
function getOffsetTopRelativeToContainer(element: HTMLElement, container: HTMLElement): number {
  const elRect = element.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  return elRect.top - containerRect.top + container.scrollTop
}

/** 短距离缓动（<= 150px）：3.5 次方柔和减速 */
function shortTransition(t: number): number {
  return 1 - (1 - t) ** 3.5
}

/** 长距离缓动（> 150px）：6 次方极速切入 + 丝滑制动（Telegram 标志性手感） */
function longTransition(t: number): number {
  return 1 - (1 - t) ** 6
}

/**
 * 对应 Telegram calculateScrollFrom：
 * - 当跨区域跳楼（如从 #988 跳到离岛 #120，forceDirection = Up）时，
 *   并不直接生硬闪现到目标，而是先将起点定在目标下方 800px，再以 6 次方缓动向上滑入！
 * - 当从离岛回到底部（forceDirection = Down）时，从目标上方 800px 丝滑向下滑入！
 * - 当目标本就在当前视口附近（forceDirection = undefined），从当前 scrollTop 出发，
 *   若距离超过 800px 则裁剪起始段，保证动画始终控制在 300~600ms 内完成。
 */
function calculateScrollFrom(
  container: HTMLElement,
  scrollTo: number,
  maxDistance: number,
  forceDirection?: FocusDirection
): number {
  const { scrollTop } = container

  if (forceDirection === undefined) {
    const offset = scrollTo - scrollTop
    if (offset < -maxDistance) {
      return scrollTop + (offset + maxDistance)
    }
    if (offset > maxDistance) {
      return scrollTop + (offset - maxDistance)
    }
    return scrollTop
  }

  if (forceDirection === FocusDirection.Up) {
    return scrollTo + maxDistance
  }

  if (forceDirection === FocusDirection.Down) {
    return Math.max(0, scrollTo - maxDistance)
  }

  return scrollTop
}

export interface AnimateScrollOptions {
  container: HTMLDivElement
  element: HTMLElement
  position: 'start' | 'center' | 'end'
  margin?: number
  maxDistance?: number
  forceDirection?: FocusDirection
  forceDuration?: number
}

let activeRafId: number | null = null
let activeAnimating = false

export function isAnimatingScroll(): boolean {
  return activeAnimating
}

export function cancelScrollAnimation() {
  if (activeRafId !== null) {
    cancelAnimationFrame(activeRafId)
    activeRafId = null
  }
  activeAnimating = false
}

export function animateScroll({
  container,
  element,
  position,
  margin = 12,
  maxDistance = SCROLL_MAX_DISTANCE,
  forceDirection,
  forceDuration,
}: AnimateScrollOptions) {
  cancelScrollAnimation()

  const { clientHeight: containerHeight, scrollHeight } = container
  const elementHeight = element.offsetHeight
  const elementTop = getOffsetTopRelativeToContainer(element, container)

  let scrollTo: number
  switch (position) {
    case 'start':
      scrollTo = elementTop - margin
      break
    case 'end':
      scrollTo = elementTop + elementHeight + margin - containerHeight
      break
    case 'center':
    default:
      scrollTo =
        elementHeight < containerHeight
          ? elementTop + elementHeight / 2 - containerHeight / 2
          : elementTop - margin
      break
  }

  // 边界钳制，防止越过 [0, maxScrollTop]
  const maxScrollTop = Math.max(0, scrollHeight - containerHeight)
  scrollTo = Math.max(0, Math.min(maxScrollTop, scrollTo))

  if (forceDirection === FocusDirection.Static || forceDuration === 0) {
    resetScroll(container, Math.round(scrollTo))
    return
  }

  const scrollFrom = Math.max(
    0,
    Math.min(maxScrollTop, calculateScrollFrom(container, scrollTo, maxDistance, forceDirection))
  )
  const path = scrollTo - scrollFrom
  const absPath = Math.abs(path)

  if (absPath < 1) {
    resetScroll(container, Math.round(scrollTo))
    return
  }

  const transition =
    absPath <= SCROLL_SHORT_TRANSITION_MAX_DISTANCE ? shortTransition : longTransition
  const duration =
    forceDuration ??
    SCROLL_MIN_DURATION +
      (Math.min(absPath, maxDistance) / maxDistance) *
        (SCROLL_MAX_DURATION - SCROLL_MIN_DURATION)

  const startAt = performance.now()
  activeAnimating = true

  // 先瞬移到距离目标 <= 800px 的起跑点，再逐帧滑向目标（消除跨区闪现感）
  container.scrollTop = Math.round(scrollFrom)

  const step = (now: number) => {
    const t = Math.min((now - startAt) / duration, 1)
    const eased = transition(t)
    const nextScrollTop = Math.round(scrollFrom + path * eased)
    container.scrollTop = nextScrollTop

    if (t < 1 && Math.abs(nextScrollTop - scrollTo) >= 1) {
      activeRafId = requestAnimationFrame(step)
    } else {
      container.scrollTop = Math.round(scrollTo)
      activeRafId = null
      activeAnimating = false
    }
  }

  activeRafId = requestAnimationFrame(step)
}
