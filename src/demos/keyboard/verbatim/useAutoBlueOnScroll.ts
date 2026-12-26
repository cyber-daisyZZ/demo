// 容器滚动超过阈值时自动失焦收起软键盘 Hook
import { useEffect } from 'react'

function useAutoBlurOnScroll(
  threshold = 10,
  containerRef: React.RefObject<HTMLDivElement | null>,
  onBlurred?: (tagName: string, delta: number) => void
) {
  useEffect(() => {
    const el = containerRef?.current
    if (!el) return
    let lastScroll = el.scrollTop || 0
    function onScroll() {
      const scrollY = containerRef?.current?.scrollTop || 0
      const delta = Math.abs(scrollY - lastScroll)
      if (delta > threshold) {
        const active = document.activeElement as HTMLElement | null
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
          active.blur()
          onBlurred?.(active.tagName, Math.round(delta))
        }
        lastScroll = scrollY
      }
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [threshold, containerRef, onBlurred])
}

export default useAutoBlurOnScroll
