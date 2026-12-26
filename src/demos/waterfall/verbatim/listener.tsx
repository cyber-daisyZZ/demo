// 安全事件监听 Hook（useRef 保存最新回调，避免重复解绑重绑）
import { useEffect, useRef } from 'react'

export function useSafeEventListener<K extends string>(
  type: K,
  listener: (ev: Event) => void,
  options?: boolean | AddEventListenerOptions,
  target: Document | HTMLElement = document
) {
  const savedListener = useRef<typeof listener | null>(null)

  useEffect(() => {
    savedListener.current = listener

    const eventHandler = (event: Event) => {
      if (savedListener.current) {
        savedListener.current(event)
      }
    }

    target.addEventListener(type, eventHandler, options)

    return () => {
      target.removeEventListener(type, eventHandler, options)
      savedListener.current = null
    }
  }, [type, options, target])
}
