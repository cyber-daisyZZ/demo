// 移动端软键盘高度监听 Hook（基于 window.visualViewport + 捕获阶段 focus/blur）
import { useEffect, useState } from 'react'
import { detectIsIOS as isIOS } from '../mockTelegramBridge'

const useKeybordHeight = ({ targetElementId }: { targetElementId?: string }) => {
  // const { isIOS } = useIsIOS()
  const [focus, setFocus] = useState(false)
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  const [visualViewportHeight, setVisualViewportHeight] = useState(
    window.visualViewport?.height || 0
  )

  const setNewVisualViewportHeight = (newHeight: number) => {
    setVisualViewportHeight(newHeight)
  }

  useEffect(() => {
    const inputFocus = (event: FocusEvent) => {
      if (
        (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) &&
        (event.target.type === 'text' ||
          event.target.type === 'number' ||
          event.target.type === 'textarea')
      ) {
        setFocus(true)
      }
    }

    const inputBlur = (event: FocusEvent) => {
      if (
        (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) &&
        (event.target.type === 'text' ||
          event.target.type === 'number' ||
          event.target.type === 'textarea')
      ) {
        setFocus(false)
      }
    }

    const handleResize = () => {
      if (window.visualViewport) {
        const newViewportHeight = window.visualViewport.height
        const fullHeight = window.innerHeight
        // if (isIOS()) {
        // IOS 里 fullHeight - viewportHeight 为键盘弹起高度
        if (newViewportHeight < fullHeight) {
          const newKeyboardHeight = fullHeight - newViewportHeight
          console.log('键盘弹起, 键盘高度为', isIOS(), newKeyboardHeight, fullHeight, newViewportHeight)
          setKeyboardHeight(newKeyboardHeight)
        } else {
          setKeyboardHeight(0)
        }
        // } else {
        //   // Android 里 fullHeight === viewportHeight， 因此使用 visualViewportHeight 和 prevVisualViewportHeight 进行比较来判断键盘是否弹起
        // }

        // 更新 visualViewportHeight
        setNewVisualViewportHeight(newViewportHeight)
      }
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize)

      if (targetElementId) {
        const targetElement = document.getElementById(targetElementId)
        targetElement?.addEventListener('focus', inputFocus, true)
        targetElement?.addEventListener('blur', inputBlur, true)
      } else {
        document?.addEventListener('focus', inputFocus, true)
        document?.addEventListener('blur', inputBlur, true)
      }
    }
    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize)

        if (targetElementId) {
          const targetElement = document.getElementById(targetElementId)
          targetElement?.removeEventListener('focus', inputFocus, true)
          targetElement?.removeEventListener('blur', inputBlur, true)
        } else {
          document?.removeEventListener('focus', inputFocus, true)
          document?.removeEventListener('blur', inputBlur, true)
        }
      }
    }
  }, [targetElementId])

  return {
    keyboardHeight,
    focus,
    visualViewportHeight,
  }
}

export default useKeybordHeight
