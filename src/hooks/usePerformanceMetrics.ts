import { useEffect, useState } from 'react'

export interface PerformanceSnapshot {
  fps: number
  /** 已用 JS 堆内存 (MB)，仅 Chromium 系浏览器提供 */
  usedHeapMB: number | null
  /** JS 堆上限 (MB) */
  heapLimitMB: number | null
  /** 当前移动端画幅容器内总 DOM 节点数 */
  domNodes: number
  /** 当前移动端画幅容器内 <img> 节点数 */
  imgNodes: number
}

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number
    totalJSHeapSize: number
    jsHeapSizeLimit: number
  }
}

/**
 * 轻量级实时性能监控 Hook：
 * - rAF 统计实时 FPS（每 500ms 刷新一次，避免高频 setState 自身消耗性能）
 * - 读取 performance.memory（Chrome/Edge/Android WebView）
 * - 统计 #mobile-app-viewport 内真实 DOM 总数与 <img> 总数
 * - 组件卸载时自动 cancelAnimationFrame + clearInterval
 */
export function usePerformanceMetrics(enabled = true): PerformanceSnapshot {
  const [metrics, setMetrics] = useState<PerformanceSnapshot>({
    fps: 60,
    usedHeapMB: null,
    heapLimitMB: null,
    domNodes: 0,
    imgNodes: 0,
  })

  useEffect(() => {
    if (!enabled) return

    let rafId = 0
    let frames = 0
    let lastSampleTime = performance.now()

    const tick = (now: number) => {
      frames++
      const elapsed = now - lastSampleTime
      if (elapsed >= 500) {
        const fps = Math.min(120, Math.round((frames * 1000) / elapsed))
        frames = 0
        lastSampleTime = now

        const mem = (performance as PerformanceWithMemory).memory
        const usedHeapMB = mem ? Number((mem.usedJSHeapSize / 1048576).toFixed(1)) : null
        const heapLimitMB = mem ? Math.round(mem.jsHeapSizeLimit / 1048576) : null

        const root = document.getElementById('mobile-app-viewport') || document.body
        const domNodes = root.querySelectorAll('*').length
        const imgNodes = root.querySelectorAll('img').length

        setMetrics({ fps, usedHeapMB, heapLimitMB, domNodes, imgNodes })
      }
      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(rafId)
    }
  }, [enabled])

  return metrics
}
