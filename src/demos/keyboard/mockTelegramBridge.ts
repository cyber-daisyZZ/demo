/**
 * 移动端视口桥接适配器（统一 Telegram Mini App WebView 与普通手机浏览器 Safari / Chrome）
 *
 * 原理说明：
 * - 在 Telegram Mini App WebView 中，宿主客户端原生提供 `window.Telegram.WebApp.viewportStableHeight`
 *   与 `viewportChanged` 事件。
 * - 在普通手机浏览器（iOS Safari / Android Chrome / 微信内置浏览器）中不存在 Telegram WebApp API，
 *   但现代移动浏览器原生支持 W3C `window.visualViewport` API（height / offsetTop / resize / scroll）。
 * - 本适配器在非 Telegram 环境下，自动将真实的 `window.visualViewport` 变化实时桥接到
 *   `viewportStableHeight` 与 `viewportChanged`，让原版聊天页键盘适配代码在真实手机浏览器上也能 100% 生效。
 */

export type ViewportEventHandler = () => void

export interface ViewportBridgeWebApp {
  viewportHeight: number
  viewportStableHeight: number
  isExpanded: boolean
  /** true 表示运行在普通浏览器由 visualViewport 桥接；false/undefined 表示真实 Telegram 宿主 */
  __isBrowserBridge?: boolean
  onEvent: (event: string, cb: ViewportEventHandler) => void
  offEvent: (event: string, cb: ViewportEventHandler) => void
  __emit?: (event: string) => void
}

declare global {
  interface Window {
    Telegram?: {
      WebApp: ViewportBridgeWebApp
    }
  }
}

const listeners = new Map<string, Set<ViewportEventHandler>>()
let visualViewportBound = false

export function readCurrentVisualHeight(): number {
  return Math.round(window.visualViewport?.height || window.innerHeight)
}

export function readCurrentVisualOffsetTop(): number {
  return Math.round(window.visualViewport?.offsetTop || 0)
}

export function ensureViewportBridge(): ViewportBridgeWebApp {
  // 若已处于真实 Telegram Mini App 宿主中，直接复用宿主对象
  if (window.Telegram?.WebApp && !window.Telegram.WebApp.__isBrowserBridge) {
    return window.Telegram.WebApp
  }

  const currentHeight = readCurrentVisualHeight()

  if (!window.Telegram?.WebApp) {
    const bridge: ViewportBridgeWebApp = {
      viewportHeight: currentHeight,
      viewportStableHeight: currentHeight,
      isExpanded: true,
      __isBrowserBridge: true,
      onEvent(event, cb) {
        if (!listeners.has(event)) listeners.set(event, new Set())
        listeners.get(event)!.add(cb)
      },
      offEvent(event, cb) {
        listeners.get(event)?.delete(cb)
      },
      __emit(event) {
        listeners.get(event)?.forEach((cb) => cb())
      },
    }
    window.Telegram = { WebApp: bridge }
  }

  // 在普通手机浏览器中，把真实 window.visualViewport resize/scroll 实时同步到桥接对象
  if (!visualViewportBound && typeof window !== 'undefined') {
    visualViewportBound = true
    const syncFromRealBrowser = () => {
      const tg = window.Telegram?.WebApp
      if (!tg || !tg.__isBrowserBridge) return
      const nextH = readCurrentVisualHeight()
      if (tg.viewportStableHeight !== nextH) {
        tg.viewportHeight = nextH
        tg.viewportStableHeight = nextH
        tg.__emit?.('viewportChanged')
      }
    }

    window.visualViewport?.addEventListener('resize', syncFromRealBrowser)
    window.visualViewport?.addEventListener('scroll', syncFromRealBrowser)
    window.addEventListener('resize', syncFromRealBrowser)
  }

  return window.Telegram.WebApp
}

export function isNativeTelegramWebApp(): boolean {
  return Boolean(window.Telegram?.WebApp && !window.Telegram.WebApp.__isBrowserBridge)
}

export function detectIsIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  )
}

export function detectIsMobileDevice(): boolean {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  )
}
