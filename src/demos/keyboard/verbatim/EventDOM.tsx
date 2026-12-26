// 全局视口高度同步组件（将 visualViewport.height 写入 --app-vh / --container-vh）
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { detectIsMobileDevice as isMobileDevice } from '../mockTelegramBridge'

function hasParentWithClass(element: HTMLElement, className: string): boolean {
  let currentElement: HTMLElement | null = element

  while (currentElement) {
    if (currentElement.classList.contains(className)) {
      return true
    }
    currentElement = currentElement.parentElement
  }

  return false
}

function hasParentWithAnyClass(element: HTMLElement, classNames: string[]): boolean {
  return classNames.some((className) => hasParentWithClass(element, className))
}

function shouldExcludeElement(element: HTMLElement): boolean {
  if (!isMobileDevice()) {
    return true
  }

  // 排除特定类型的input
  if (element.tagName === 'INPUT') {
    const input = element as HTMLInputElement
    const excludeTypes = [
      'checkbox',
      'radio',
      'file',
      'range',
      'color',
      'date',
      'time',
      'datetime-local',
    ]
    if (excludeTypes.includes(input.type)) {
      return true
    }
  }

  const includeClasses = ['scroll-focus']

  const hasParentClass = hasParentWithAnyClass(element, includeClasses)

  if (!hasParentClass) {
    return true
  }

  return false
}

export default function DOMEvents({
  onViewportSync,
}: {
  onViewportSync?: (vh: number) => void
}) {
  const location = useLocation()

  useEffect(() => {
    setTimeout(() => {
      document.querySelector('#scrollable')?.scrollTo({
        top: 0,
        behavior: 'smooth',
      })
    }, 100)
  }, [location.pathname, location.search, location.hash])

  useEffect(() => {
    function fix() {
      const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight
      localStorage.setItem('app-vh', `${vh}px`)
      document.body.style.setProperty('--app-vh', `${vh}px`)
      document.body.style.setProperty('--container-vh', `${vh - 64}px`)
      onViewportSync?.(Math.round(vh))

      // setTimeout(() => {
      //   window.scrollTo(0, 0)
      // }, 300)
    }
    fix()
    function handler(e: Event) {
      if (e.target instanceof HTMLElement) {
        if (shouldExcludeElement(e.target)) {
          return
        }

        // e.target.scrollIntoView({
        //   block: 'center',
        //   inline: 'center'
        // })
      }
    }
    function handlerBlur() {
      setTimeout(() => {
        // window.scrollTo(0, 0)
      }, 300)
    }
    document.addEventListener('focus', handler, true)
    document.addEventListener('blur', handlerBlur, true)
    window.addEventListener('resize', fix)
    window.visualViewport?.addEventListener('resize', fix)
    return () => {
      window.removeEventListener('resize', fix)
      window.visualViewport?.removeEventListener('resize', fix)
      document.removeEventListener('focus', handler, true)
      document.removeEventListener('blur', handlerBlur, true)
    }
  }, [onViewportSync])

  return null
}
