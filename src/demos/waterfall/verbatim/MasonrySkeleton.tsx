// 双列瀑布流骨架屏组件
import React from 'react'

const DrawSkeletonItem: React.FC<{ className: string }> = ({ className }) => {
  return (
    <div
      className={`relative overflow-hidden skeleton-shimmer ${className ? className : ''}`}
      style={{ borderRadius: 6 }}
    />
  )
}

const number = 4
const MasonrySkeleton = ({ gap = 8 }: { gap?: number }) => {
  return (
    <div className="flex justify-between">
      <div className="flex flex-col" style={{ gap: gap, width: `calc(50% - ${gap / 2}px)` }}>
        {Array.from({ length: number }).map((_, index) => (
          <DrawSkeletonItem
            key={index}
            className={`w-full ${index % 2 === 0 ? 'h-[300px]' : 'h-[180px]'}`}
          ></DrawSkeletonItem>
        ))}
      </div>
      <div className="flex flex-col" style={{ gap: gap, width: `calc(50% - ${gap / 2}px)` }}>
        {Array.from({ length: number }).map((_, index) => (
          <DrawSkeletonItem
            key={index}
            className={`w-full ${index % 2 === 1 ? 'h-[300px]' : 'h-[180px]'}`}
          ></DrawSkeletonItem>
        ))}
      </div>
    </div>
  )
}

export default MasonrySkeleton
