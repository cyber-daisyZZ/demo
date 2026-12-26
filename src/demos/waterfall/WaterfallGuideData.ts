import { DemoGuideConfig } from '@/components/GuideBottomDrawer'

export const WATERFALL_GUIDE: DemoGuideConfig = {
  title: '虚拟图片瀑布流引擎（双列 & 响应式多列）',
  subtitle:
    '通过预计算布局 + rAF 帧同步 + 二分视口裁剪 + 三段式图片防闪烁加载，解决百图无限瀑布流 DOM 膨胀、OOM 与掉帧卡顿',
  sourceNote:
    'engine/VirtualWaterfall.ts、engine/MultiColumnVirtualWaterfall.ts、components/NewTagTab.tsx',
  tags: [
    'Virtual List 虚拟滚动',
    'O(log N) 二分查找',
    'requestAnimationFrame',
    '零 CLS 比例预计算',
    '140ms 防甩动延迟',
    'LQIP 渐进加载',
    'GPU Transform 合成',
    '事件委托 + React.memo',
  ],
  flowSteps: [
    {
      title: '1. 尺寸预计算与贪心最短列排布（零 CLS）',
      subtitle: 'VirtualWaterfall.transform() & getNextColumn()',
      badge: '布局阶段',
      detail:
        '接口下发图片原始宽高（pic_width / pic_height），引擎在图片尚未下载前就将宽高比钳制在 3:4（最高）~ 3:2（最宽）区间内，直接算定每张卡片的精确 width / height，并贪心插入当前最矮列（min(columnHeights)），确定绝对坐标 (left, top)。图片下载完成后只填充已占位容器，全程零重排（CLS ≈ 0）。',
      stateTransition:
        'RawApiPostItem[] → formatRawPosts() → originItems → transform() → items (含 left/top/width/height)',
      edgeCases: [
        '当接口缺失宽高（width === 0 || height === 0）时，兜底按 3:4 竖图比例占位，防止高度塌陷成 0',
        '所有高度和宽度经 Math.floor() 取整，避免亚像素抗锯齿引发的细缝与抖动',
      ],
    },
    {
      title: '2. rAF 帧驱动滚动监听 + 脏检查节流',
      subtitle: 'startScrollListener() + performance.now()',
      badge: '滚动调度',
      detail:
        '引擎内部不直接把业务逻辑塞进高频 scroll 回调，而是用 requestAnimationFrame 轮询 container.scrollTop，配合 throttleTime（默认 8ms）与脏检查（currentScrollTop !== lastScrollTop），确保每帧最多触发一次视口窗口计算，天然对齐屏幕刷新率。',
      stateTransition:
        'rAF(checkScroll) → 距上次 >= throttleTime 且 scrollTop 变化 → handleScroll() → updateVisibleItems()',
      edgeCases: [
        'MultiColumn 版本在 isResizing 为 true 时直接跳过滚动回调，防止重算列宽期间读写错乱',
        '页面/Tab 切到后台时调用 freeze() 立即 cancelAnimationFrame，彻底消除后台空转耗电',
      ],
    },
    {
      title: '3. O(log N) 二分查找定位中心卡片 & 动态窗口切片',
      subtitle: 'updateVisibleItems(viewTop, viewHeight)',
      badge: 'O(log N)',
      detail:
        '计算视口中线 viewportCenter = viewTop + viewHeight / 2。由于贪心最短列插入保证了 items 的 top 坐标宏观单调递增，直接对 this.items 做二分查找，毫秒级锁定最接近中线的 closestIndex，仅向 React 同步 [closestIndex - size, closestIndex + size]（双列恒定约 15 个 DOM 节点）。同时若 closestIndex + size 逼近数组末尾，立即触发 loadMoreData() 无限续页。',
      stateTransition:
        'viewportCenter → binarySearch(items) → closestIndex → slice(start, end) → viewportItems (≈15 DOM)',
      edgeCases: [
        '多列版本根据列数自动扩展缓冲区：size = baseSize + (columnNumber - 2) * baseSize，防止宽屏高密度下露出空白',
        'React 19 StrictMode 双挂载或切 Tab 时通过 disposed 标志位拒绝已销毁实例的滞后异步分页，避免污染新实例布局',
      ],
    },
    {
      title: '4. GPU 合成定位 + 140ms 防甩动 + LQIP 防闪烁',
      subtitle: 'ItemCard + lowQualityUrl() + transform: translate()',
      badge: '渲染优化',
      detail:
        '卡片统一采用 absolute top-0 left-0 + transform: translate(left, top) 命中 GPU 合成层。挂载后先等待 140ms（防惯性快滑废请求），驻留超过 140ms 才加载底层低清模糊缩略图（LQIP, z-0）；低清图就绪 800ms 后叠放上层高清大图（z-1）并以 opacity 0 → 1 平滑淡入，消灭图片切换白屏闪烁。',
      stateTransition:
        'Mount → 140ms(shouldLoad) → LQIP onLoad + 800ms(lowQualityIsLoaded) → HD onLoad(highQualityIsLoaded)',
      edgeCases: [
        '快速甩动时卡片存活不足 140ms 即卸载，useEffect cleanup 立即 clearTimeout 取消本次图片网络请求',
        '若低清缩略图请求失败（onError），隐藏破损底图并继续放行高清图加载，保证内容可恢复',
      ],
    },
    {
      title: '5. 多列响应 Resize 锚点恢复 & 下拉刷新闭环',
      subtitle: 'MultiColumnVirtualWaterfall.handleResize() & PullToRefresh',
      badge: '工程韧性',
      detail:
        'Web 多列版监听窗口 resize 并经 600ms 防抖处理：先记录当前视口正中卡片的 id，调用 calculateColumn() 重算列数与列宽并清空旧 viewportItems（迫使 React.memo 卡片卸载避免复用旧坐标），全量重算 originItems 坐标后再 scrollTo 精确滚回原锚点卡片位置。移动端同时支持触摸下拉刷新（PULL_THRESHOLD = 54px）与首屏 MasonrySkeleton 骨架屏。',
      stateTransition:
        'resize (600ms debounce) → 记录锚点 id → calculateColumn() 清空视口 → 全量 transform → scrollTo(锚点) → 重建视口',
    },
  ],
  keyVariables: [
    {
      name: 'originItems',
      type: 'FormatterListItem[]',
      location: 'engine/VirtualWaterfall.ts',
      role: '原始业务数据全集（不含坐标）。之所以与 items 分离，是为了在多列 Resize 重算列宽时可以无损重新跑一遍 transform()，而无需重新请求后端。',
      lifecycle: 'loadMoreData() 成功后追加；reset() / destroy() 时清空。',
    },
    {
      name: 'items',
      type: 'VirtualViewItem[]',
      location: 'engine/VirtualWaterfall.ts',
      role: '已预计算绝对坐标 (left, top, width, height) 与递增 index 的全量虚拟布局表，作为二分查找与视口切片的唯一数据源。',
      lifecycle: '每页 transformOriginItems() 后追加；多列 Resize 时由 originItems 全量重建。',
    },
    {
      name: 'viewportItems',
      type: 'VirtualViewItem[]',
      location: 'engine/VirtualWaterfall.ts',
      role: '真正交由 React 渲染的极小视口切片（双列恒定约 15 条），通过 onViewportItemsChange 回调推送给页面 state，把真实 DOM 节点数压在常数级。',
      lifecycle: 'updateVisibleItems() 每次滚动命中节流窗口时更新；Resize 期间先置空强制卸载旧坐标节点。',
    },
    {
      name: 'columnHeights',
      type: 'number[]',
      location: 'engine/VirtualWaterfall.ts',
      role: '记录每一列当前的累计像素高度（双列为 [h0, h1]，多列为长度 columnNumber 的数组）。用于 O(cols) 贪心寻找最矮列并计算总滚动容器高度。',
      lifecycle: 'init() / calculateColumn() 归零；每张卡片 transform 后累加 height + gap。',
    },
    {
      name: 'rafId / lastScrollTop / lastUpdateTime',
      type: 'number | null · number · number',
      location: 'engine/VirtualWaterfall.ts',
      role: '构成 rAF 滚动调度引擎的三元组：rafId 用于 freeze/destroy 停止循环，lastScrollTop 做脏检查避免静止重算，lastUpdateTime 实现 8ms 最小采样间隔。',
      lifecycle: 'startScrollListener() 启动并每帧更新；freeze() / destroy() 取消。',
    },
    {
      name: 'isLoading / hasMore / options.page',
      type: 'boolean · boolean · number',
      location: 'engine/VirtualWaterfall.ts',
      role: '分页并发锁与游标状态。isLoading 防止滚动连续触发多笔重复分页请求；请求异常时在 catch 里执行 options.page-- 自动回滚页码。',
      lifecycle: 'loadMoreData() 发起前加锁递增，finally 释放；reset() 恢复 page=1, hasMore=true。',
    },
    {
      name: 'isResizing / columnNumber / columnWidth',
      type: 'boolean · number · number',
      location: 'engine/MultiColumnVirtualWaterfall.ts',
      role: '多列响应式引擎专属状态：isResizing 在 600ms Resize 重排期间屏蔽滚动与分页写入，columnNumber 与 columnWidth 按容器宽度与最小卡片宽动态推导。',
      lifecycle: 'calculateColumn() 计算写入；handleResize() 前后切换 isResizing。',
    },
    {
      name: 'disposed',
      type: 'boolean (useEffect 闭包局部变量)',
      location: 'components/NewTagTab.tsx',
      role: 'React 19 StrictMode 双挂载与切换 Tab 时的竞态保护开关。若旧引擎已 destroy 但老接口才 resolve，safeGetItems 主动 throw 阻断其用兜底宽度 150px 算出 71px 畸形卡片污染页面。',
      lifecycle: 'useEffect 创建时置 false，cleanup 卸载函数里置 true。',
    },
    {
      name: 'shouldLoad / lowQualityIsLoaded / highQualityIsLoaded',
      type: 'boolean × 3 (ItemCard 局部 state)',
      location: 'components/NewTagTab.tsx',
      role: '驱动卡片三段式加载状态机：140ms 驻留门槛 → 低清模糊图就绪 800ms → 高清图 opacity 0→1 渐显，兼顾带宽节省与零闪烁观感。',
      lifecycle: '随 ItemCard 挂载初始化；卡片滚出虚拟窗口卸载时自动清理 140ms 定时器。',
    },
  ],
  keyFunctions: [
    {
      name: 'transform',
      signature: 'transform({ item }: { item: FormatterListItem }): VirtualViewItem',
      location: 'engine/VirtualWaterfall.ts',
      timing: '每拉取一页数据或 Resize 重算全量布局时，为每条数据执行一次',
      logic:
        '提取图片/视频的原始宽高，将宽高比钳制在 [3/4, 3/2] 之间计算最终渲染高度；调用 getNextItemPosition() 获取最矮列坐标 (left, top)，再调用 updateColumnHeight() 推进该列高度。',
      complexityOrNote: '单条 O(cols)，零 DOM 测量（不读 offsetHeight），彻底杜绝强制同步布局（Forced Reflow）。',
    },
    {
      name: 'updateVisibleItems',
      signature: 'updateVisibleItems(viewTop: number, viewHeight: number): void',
      location: 'engine/VirtualWaterfall.ts',
      timing: 'rAF 检测到 scrollTop 变化，或分页/Resize 完成后触发',
      logic:
        '以 viewportCenter = viewTop + viewHeight / 2 为目标，在 this.items 上执行二分查找锁定距离中线最近的 closestIndex；截取 [closestIndex - size, closestIndex + size] 推送给 React，并同步更新总容器高度；若尾部剩余不足 size 条，自动调用 loadMoreData() 拉取下一页。',
      complexityOrNote: '查找复杂度 O(log N)，千条数据仅需 ~10 次比较即可完成视口裁剪。',
    },
    {
      name: 'startScrollListener / freeze / unfreeze',
      signature: 'startScrollListener(): void · freeze(): void · unfreeze(): void',
      location: 'engine/VirtualWaterfall.ts',
      timing: '引擎初始化启动，Tab 失活/激活时按需冻结与恢复',
      logic:
        '通过 requestAnimationFrame 循环轮询 container.scrollTop，结合 performance.now() 节流与脏值判断派发 handleScroll。当页面切到隐藏 Tab 时由外部调用 freeze() 取消 rAF 循环，切回时 unfreeze() 无缝续接。',
      complexityOrNote: '避免隐藏 Tab 持续占用主线程刷新帧率与移动端电量。',
    },
    {
      name: 'loadMoreData',
      signature: 'async loadMoreData(): Promise<void>',
      location: 'engine/VirtualWaterfall.ts',
      timing: '首屏 run() 或滚动至尾部缓冲区不足时自动调用',
      logic:
        '检查 isLoading 与 hasMore 锁后递增 options.page，await 外部注入的 loadMore(reqPage, pageSize)；若返回条数不足 pageSize 则标记 hasMore = false；拼接 originItems 与 transformOriginItems() 结果并立刻触发一次 updateVisibleItems() 把新卡片推入视口；异常时自动 page-- 回滚。',
      complexityOrNote: '内置幂等锁与异常页码回滚，确保弱网重试不丢页、不跳页。',
    },
    {
      name: 'handleResize & calculateColumn',
      signature: 'handleResize = debounce(async () => void, 600, false)',
      location: 'engine/MultiColumnVirtualWaterfall.ts',
      timing: '浏览器窗口尺寸变化停顿 600ms 后触发',
      logic:
        '先取当前 viewportItems 中位卡片的 id 作为阅读锚点；调用 calculateColumn() 按容器宽度推导最新列数与列宽并清空 viewportItems（确保 React.memo 卸载旧位置卡片）；遍历 originItems 全量重算坐标，找到锚点的新 top 后 scrollTo 恢复视口位置，最后重新切片渲染。',
      complexityOrNote: '巧妙绕开 ItemCard React.memo 仅比较 item.index 导致的旧坐标缓存问题。',
    },
    {
      name: 'lowQualityUrl',
      signature: 'lowQualityUrl(baseUrl: string): string',
      location: 'components/NewTagTab.tsx',
      timing: 'ItemCard 驻留满 140ms 后首次渲染底层 LQIP 图片时调用',
      logic:
        '将原始资源路径末段文件名改写为 cdn-cgi/image/width=200,fit=contain,quality=15/<filename>，生产环境直接命中边缘节点缩略图实时压缩，把首屏占位图体积压至原图的 5%~10%。',
    },
    {
      name: '容器事件委托 onClick + ItemCard React.memo',
      signature: 'onClick(e) -> target.closest("[data-index]") · memo(prev.index === next.index)',
      location: 'components/NewTagTab.tsx',
      timing: '卡片点击 & 视口每次滚动更新 viewportItems 时',
      logic:
        '不在每张卡片上创建独立 onClick 闭包，统一冒泡到父容器读取 data-id 反查数据；配合 React.memo 自定义比较函数，滚动时仍停留在视口内的卡片 100% 跳过 React Diff 与重渲染。',
      complexityOrNote: '事件监听器数量 O(1)，滚动期间存量卡片重渲染成本为 0。',
    },
  ],
  knowledgePoints: [
    {
      category: '算法与数据结构',
      title: '为什么瀑布流也能用二分查找？',
      summary: '贪心最短列插入保证了卡片 top 坐标宏观有序',
      bullets: [
        '每次新卡片都追加到当前最矮列，虽然相邻两项 top 可能略有交错，但整体呈强单调递增趋势',
        '二分查找只需约 9~10 次比较即可从上千条数据中定位中心卡片，时间复杂度 O(log N)，远优于 O(N) 全表遍历',
        '配合上下各 size（双列为 7，共 ~15 张）的缓冲区，足以覆盖相邻列之间的高度差与快速滑动惯性',
      ],
    },
    {
      category: '浏览器渲染管线',
      title: 'translate vs top/left 与零 CLS',
      summary: '避开 Layout（重排）阶段，直接命中 Composite 合成层',
      bullets: [
        '卡片使用 absolute top-0 left-0 + transform: translate(left, top)，只改变合成矩阵不触发整树重排',
        '通过后端返回的 pic_width / pic_height 提前撑开占位盒，Cumulative Layout Shift（CLS）趋近于 0',
        '比例截断（3:4 ~ 3:2）防止极端长条广告图或细长横图破坏瀑布流视觉节奏',
      ],
    },
    {
      category: '网络与图片性能',
      title: '140ms 防快滑废请求 & LQIP 渐进加载',
      summary: '减少无效图片带宽占用与主线程解码抖动',
      bullets: [
        '移动端高速惯性滚动（Fling）时，卡片在视口存活不足 100ms 即被销毁；140ms 定时器配合 unmount cleanup 可直接扼杀大量无意义的 <img> 请求',
        '双层叠放（底层 z-0 保持模糊底图，上层 z-1 高清图 onload 后 opacity 淡入），避免单 <img> 替换 src 时的瞬时白屏闪烁',
        '生产环境经边缘图片缩放（width=200, quality=15）将首屏图体积压到原图 5%~10%',
      ],
    },
    {
      category: 'React 工程实践',
      title: 'React 19 StrictMode 异步竞态与内存回收',
      summary: '切 Tab / 离开页面彻底释放旧引擎与图片解码内存',
      bullets: [
        '在 React 19 StrictMode 下开发环境会先执行 Mount #1 → Cleanup(destroy) → Mount #2；必须通过 disposed 标记拦截旧实例未完成的异步分页回调',
        '切换「虚拟双列 / 普通对照 / 多列响应」时通过 React key 强制卸载旧子树并调用 destroy() 释放 rAF 与数组引用',
        'useSafeEventListener 用 ref 保存最新回调，避免全局事件监听随闭包变化反复解绑重绑',
      ],
    },
  ],
  codeInsights: [
    {
      kind: 'highlight',
      title: '核心二分裁剪与自动触发分页',
      file: 'engine/VirtualWaterfall.ts',
      explanation:
        '通过二分查找锁定 closestIndex 后切片 [startIndex, endIndex]，当 closestIndex + size 越过数组末尾时自动拉取下一页，同时只向 React 同步这一小段视口数组。',
      code: `while (left <= right) {
  const mid = Math.floor((left + right) / 2)
  const item = this.items[mid]
  const distance = Math.abs(item.top - viewportCenter)
  if (distance < minDistance) {
    minDistance = distance
    closestIndex = mid
  }
  if (item.top < viewportCenter) left = mid + 1
  else right = mid - 1
}
this.viewportItems = this.items.slice(startIndex, endIndex + 1)
if (closestIndex + this.options.size > this.items.length - 1) {
  this.loadMoreData()
}`,
    },
    {
      kind: 'highlight',
      title: 'MultiColumn 响应式 Resize 与 React.memo 协同细节',
      file: 'engine/MultiColumnVirtualWaterfall.ts',
      explanation:
        '注意 ItemCard 的 React.memo 只比较 item.index。Resize 重算列数后同一张卡片的 width/left/top 全变了，原代码在 calculateColumn 中先清空 viewportItems=[] 强制卸载旧卡片，等 scrollTo 定位到锚点后再重新挂载新坐标卡片，巧妙绕开了 memo 缓存陈旧位置的问题。',
      code: `const middleIndex = Math.floor(this.viewportItems.length / 2)
const id = this.viewportItems[middleIndex]?.id || this.items[0]?.id
this.calculateColumn(this.container) // 内部清空 viewportItems 触发卸载
// ...重新 transform 所有 originItems 并定位回 id 对应的 top
await new Promise((resolve) => setTimeout(resolve, 1000))
this.updateVisibleItems(this.container.scrollTop, this.viewHeight)`,
    },
    {
      kind: 'pitfall',
      title: 'StrictMode 双挂载竞态：旧实例 71px 畸形卡片污染根因',
      file: 'components/NewTagTab.tsx',
      explanation:
        '若未在 useEffect cleanup 阻断旧实例的异步 loadMore，Mount #1 被 destroy() 后 this.container 变为 null，异步接口返回后 transform() 会回退到兜底宽 150px，算出 (150-8)/2 = 71px 的缩微卡片并覆盖到 React state，再被 ItemCard 的 React.memo 锁死！通过 disposed 标志让 safeGetItems 主动抛错即可 100% 根治。',
      code: `let disposed = false
const safeGetItems = async (page: number, pageSize: number) => {
  const list = await getItems(page, pageSize)
  if (disposed) throw new Error('WATERFALL_DISPOSED')
  return list
}`,
    },
    {
      kind: 'pitfall',
      title: '面试追问加分项：这套引擎的 2 个演进方向',
      file: 'engine/VirtualWaterfall.ts',
      explanation:
        '① startScrollListener 在页面静止时 rAF 仍在每帧读取 scrollTop，可优化为 scroll 事件唤醒 rAF、滚动停止 200ms 后自动休眠；② 当超大屏达 6+ 列且卡片高矮差异极大时，按插入序排列的 top 局部可能小幅乱序，可在二分命中后适当扩大扫描邻域或按 top 建辅助索引。',
    },
  ],
  experiments: [
    {
      title: '对比「虚拟双列」与「普通对照」的 DOM 节点增长',
      action:
        '先在「虚拟双列」向下连续滚动加载 150+ 条并查看监控抽屉；再切到顶部「普通对照」滚动加载同样数据量。',
      expected:
        '虚拟双列挂载卡片数始终锁死在 ~15 个；普通对照组的 DOM 与 <img> 节点随滚动无限线性增长，内存持续抬升。',
    },
    {
      title: '体验骨架屏、下拉刷新与底部无限加载动画',
      action: '在列表顶部下拉超过 54px 松手触发刷新，随后持续向下滑动观察底部分页加载。',
      expected:
        '首屏呈现双列 MasonrySkeleton 骨架屏；下拉触发旋转刷新；无限滚到底部持续平滑分页，不会在固定条数处停止。',
    },
    {
      title: '验证 Freeze 后台冻结 & 多列响应式 Resize 锚点',
      action: '在监控抽屉点击「冻结 rAF」后滚动页面；再切到「多列响应」并拖动浏览器宽度。',
      expected:
        '冻结后滚动不再触发视口重算；拖动窗口停顿 600ms 后自动调整列数并精确锚定回原中心卡片。',
    },
  ],
}
