import { DemoGuideConfig } from '@/components/GuideBottomDrawer'

export const TELEGRAM_CHAT_GUIDE: DemoGuideConfig = {
  title: 'Telegram 聊天列表核心架构（双向无限滚动 · 离岛 · 多区域合并）',
  subtitle:
    '提炼自 Telegram Web 核心源码：Budget Preload 预加载、80 条重叠滑动窗口、同帧渲染锚定、6 次方定向惯性缓动与严格方向防震荡锁',
  sourceNote:
    'core/regionMerge.ts、core/animateScroll.ts、store/useTelegramChatStore.ts、view/TelegramChatDemoPage.tsx',
  tags: [
    '420px 预触达哨兵',
    'Budget Preload 预加载',
    '80条重叠滑动窗口',
    '渲染同步锚定 + resetScroll',
    'animateScroll 6次方缓动',
    '离岛 outlyingLists',
    'mergeIdRanges 区间归并',
    '严格方向防震荡锁',
  ],
  flowSteps: [
    {
      title: '1. 持久单一哨兵 + Budget Preload 静默预加载（消除撞墙卡顿）',
      subtitle: 'view/TelegramChatDemoPage.tsx + store/useTelegramChatStore.ts',
      badge: '丝滑核心 ①',
      detail:
        '顶部/底部 1px 哨兵由整个生命周期只创建一次的 IntersectionObserver（rootMargin: 420px）持续监听；同时每次正常加载完一页，store 会在微任务里后台发起一次 isBudgetPreload: true 的静默预拉取，只充实缓存池与 listedIds/outlyingLists 而不改写 viewportIds。用户滑入敏感区时本地缓存直接 0ms 命中拼接！',
      stateTransition:
        '消费当前页 → queueMicrotask(Budget Preload) → 写入 messagesById & listedIds → 下次滑动 0ms 本地切片命中',
      edgeCases: [
        '若后台 Budget Preload 正在网络传输途中，用户突然快速滑入敏感区触发真实加载，不直接丢单而是将该在途请求原地升级为 upgradeToViewport = true，响应一到立刻更新视口，彻底杜绝上滑卡死',
        'Observer 绝不随 viewportIds 变化反复 disconnect/observe，消除重观察瞬间补发相交回调引发的误翻页',
      ],
    },
    {
      title: '2. 80 条不对称重叠滑动窗口（SLICE=40, LIMIT=80）',
      subtitle: 'core/regionMerge.ts -> getViewportSlice()',
      badge: '丝滑核心 ②',
      detail:
        '向上加载更早历史（Backwards）时，以当前视口顶部第一条 viewportIds[0] 为基准，向前后各取 40 条（[index - 40, index + 39]，共 80 条）。屏幕内正在看以及下方邻屏的 40 条消息 DOM 全部保留不被卸载，新历史在视口上方 420px 之外静默就位，彻底消灭内容闪烁。',
      stateTransition:
        'viewportIds(40条) + 向上触发 → getViewportSlice(Backwards) → 新 40 条 + 留存 40 条 = 80 条重叠窗',
      edgeCases: [
        '跳楼定位（Around 模式）采用半窗 sliceSize = 20，围绕目标消息左右各取 20 条（共 40 条）减少首屏 DOM 压力',
        '服务端分页统一请求 limit = SLICE + 1（41 条），携带 1 条边界重叠，即使存在消息删除空洞也能确保区间相交触发合并',
      ],
    },
    {
      title: '3. 渲染同步阶段锚定 + iOS 安全 resetScroll + 防震荡方向锁',
      subtitle: 'view/TelegramChatDemoPage.tsx + core/animateScroll.ts',
      badge: '丝滑核心 ③',
      detail:
        '严禁在异步请求前记录旧坐标（请求期间用户仍在滑动，旧坐标会导致暴力回跳）。我们在 viewportIds 替换的同一渲染帧同步挑选「当前视口内可见」的留存元素记录 top，在 useLayoutEffect 浏览器绘制前调用 resetScroll 像素级拉回，并通过双 rAF 锁 isScrollTopJustUpdatedRef + 严格方向门控 userScrollDirRef 彻底消灭快速滑动停下后「上滑 ↔ 下滑」自激震荡！',
      stateTransition:
        'render(抓视口内留存节点 top) → DOM 提交 → useLayoutEffect(resetScroll + 同步 lastScrollTopRef) → 双 rAF 解锁',
      edgeCases: [
        'CSS 必须显式设置 overflowAnchor: "none"，关闭浏览器自带滚动锚定以免与代码手动补偿打架',
        'resetScroll 在 iOS 下瞬切 overflow: hidden → 写 scrollTop → 还原，防止原生惯性动画覆写补偿坐标',
        '用户停止滚动 240ms 后清空 userScrollDirRef，静止状态下绝不发生任何方向自激翻页',
      ],
    },
    {
      title: '4. 定向惯性滚动 animateScroll（跳楼 & 回到底部不再闪现）',
      subtitle: 'core/animateScroll.ts (FocusDirection.Up / Down · 800px · 1 - (1-t)^6)',
      badge: '丝滑核心 ④',
      detail:
        '点击引用回复跳到历史离岛（FocusDirection.Up）或点击右下角 ↓ 回到底部（FocusDirection.Down）时，并不直接生硬瞬移，而是先将起点瞬移到距离目标最多 800px 处，再以 6 次方缓动曲线（300~600ms）极速滑入并柔顺制动；一旦用户手指触摸或滚轮介入，立刻 cancelScrollAnimation() 归还控制权。',
      stateTransition:
        'focusMessage(targetId) → 判定 Up/Down 方向 → 瞬移至距目标 ≤800px 起跑点 → rAF 6 次方缓动滑入 + 高亮闪烁',
    },
    {
      title: '5. 离岛建岛、多岛接壤合并与离岛并入主干',
      subtitle: 'core/regionMerge.ts -> mergeIdRanges() & mergeRegions()',
      badge: '多区域合并',
      detail:
        '跳楼至远距消息（如 #120）会以 Around 模式建立独立离岛存入 outlyingLists，跳过中间数百条无用历史；当两座离岛通过滚动接壤（prev[end] + 1 >= next[0]）时由 mergeIdRanges 自动融合成一座大岛；一旦任意离岛触碰主干 listedIds，立刻整座吸收并入主干并删除孤岛。',
      stateTransition:
        'Jump #120 → outlyingLists[0] · Jump #180 → outlyingLists[1] → 滚动接壤 → mergeIdRanges 合并 → 触碰主干 → 吸收进 listedIds',
    },
  ],
  keyVariables: [
    {
      name: 'messagesById',
      type: 'Record<number, ChatMessage>',
      location: 'store/useTelegramChatStore.ts',
      role: '规范化消息实体字典。无论视口在主干还是多个离岛之间反复切换，消息对象只存一份，避免重复深拷贝和内存膨胀。',
      lifecycle: '每次服务端返回后增量合并；离开页面调用 disposeChat() 时彻底清空释放。',
    },
    {
      name: 'listedIds / outlyingLists / viewportIds',
      type: 'number[] · number[][] · number[]',
      location: 'store/useTelegramChatStore.ts',
      role: '三层有序 ID 索引：listedIds 是连接最新消息 #1000 的连续主干；outlyingLists 存互不相交的独立历史离岛数组；viewportIds 是当前真正渲染到 DOM 的 ≤80 条滑动窗口切片。',
      lifecycle: '严格维持单调递增与连续性不变量，不把相隔百条的两段强塞进同一数组。',
    },
    {
      name: 'inFlightRequests',
      type: 'Map<string, { upgradeToViewport: boolean; offsetId: number }>',
      location: 'store/useTelegramChatStore.ts',
      role: '在途网络请求登记表（key 为 direction:fetchAnchor）。核心作用是支持「后台预算预加载原地升级为视口加载」，防止重复请求同时彻底杜绝丢单卡死。',
      lifecycle: '请求发出前写入，finally 删除；disposeChat() / initChat() 清空。',
    },
    {
      name: 'sessionEpoch',
      type: 'let number (模块级会话代数)',
      location: 'store/useTelegramChatStore.ts',
      role: '每次 initChat() 或 disposeChat() 自增 1。所有异步请求返回前校验 myEpoch === sessionEpoch，立即丢弃离开页面或重置前的陈旧响应。',
      lifecycle: '单调递增，确保跨路由切换零脏状态回写。',
    },
    {
      name: 'isScrollTopJustUpdatedRef / isReplacingHistoryRef',
      type: 'MutableRefObject<boolean> × 2',
      location: 'view/TelegramChatDemoPage.tsx',
      role: '防自激震荡双保险锁。resetScroll 写 scrollTop 后浏览器会异步派发 scroll 事件，若不靠这两把锁过滤，列表会把锚点补偿误当成用户反向滚动而触发无限上下闪跳！',
      lifecycle: 'viewportIds 变更渲染帧置 true；useLayoutEffect 后经双 rAF 释放。',
    },
    {
      name: 'userScrollDirRef / lastScrollTopRef / lastLoadAtRef',
      type: 'MutableRefObject<"up" | "down" | null> · number · { up, down }',
      location: 'view/TelegramChatDemoPage.tsx',
      role: '严格方向门控与单向 180ms 冷却节流。只有 delta < -0.5（真实上滑）放行 Backwards，delta > 0.5（真实下滑）放行 Forwards；停滑 240ms 自动置 null 彻底静默。',
      lifecycle: 'onScroll / onWheel 实时更新，resetScroll 后同步覆写 lastScrollTopRef。',
    },
    {
      name: 'anchorMsgIdRef / anchorTopRef',
      type: 'MutableRefObject<number | undefined> × 2',
      location: 'view/TelegramChatDemoPage.tsx',
      role: '同帧锚定快照。在 viewportIds 刚变但旧 DOM 尚未卸载的 render 阶段，优先挑视口内可见留存消息记录 ID 与屏幕 top 坐标，供 useLayoutEffect 精准拉回。',
      lifecycle: 'render 同步写入，useLayoutEffect 补偿完毕后立刻清零。',
    },
    {
      name: 'MESSAGE_LIST_SLICE / VIEWPORT_LIMIT / SENSITIVE_AREA',
      type: 'const 40 · 80 · 420',
      location: 'core/regionMerge.ts',
      role: '决定滑动窗口几何稳定性的三个核心常量：单片 40 条、最大 80 条重叠窗、420px 敏感区满足 2 * 420 + 视口高 < 40 条短消息总高，从几何上杜绝顶部与底部哨兵同时相交。',
      lifecycle: '模块级只读配置常量。',
    },
  ],
  keyFunctions: [
    {
      name: 'getViewportSlice',
      signature: 'getViewportSlice(sourceIds: number[], offsetId: number | undefined, direction: LoadDirection): ViewportSliceResult',
      location: 'core/regionMerge.ts',
      timing: '每次上滑、下滑或跳楼切窗时调用',
      logic:
        '用 O(log N) 二分查找定位 offsetId 在当前区域有序数组中的索引，按方向切出 80 条重叠窗口（或 Around 40 条），同时精确算出 areSomeLocal（本地是否有部分可用）与 areAllLocal（本地是否已 100% 满足无需发请求）。',
      complexityOrNote: '查找 O(log N) + 切片 O(80)，是实现 0ms 缓存命中的核心判定器。',
    },
    {
      name: 'mergeIdRanges & mergeRegions',
      signature: 'mergeIdRanges(ranges: number[][], idsUpdate: number[]): number[][] · mergeRegions(input): RegionMergeOutput',
      location: 'core/regionMerge.ts',
      timing: '任意网络分页或跳楼响应返回时执行',
      logic:
        '先判断新区间是否直接连接主干 listedIds；若属离岛则插入 outlyingLists 按首 ID 排序后一次线性扫描归并所有相交或紧邻（prev[end] + 1 >= next[0]）的离岛；最后检查剩余离岛是否触碰主干，若触碰则整座吸收进 listedIds 并输出结构化合并日志。',
      complexityOrNote: '经典 LeetCode 56 区间合并在 IM 客户端里的完整生产落地，配合双指针 O(N + M) 去重归并。',
    },
    {
      name: 'loadViewportMessages',
      signature: 'async loadViewportMessages(direction, options?: { isBudgetPreload?: boolean }): Promise<void>',
      location: 'store/useTelegramChatStore.ts',
      timing: '用户滚入顶部/底部敏感区，或每次翻页完成后的微任务预加载',
      logic:
        '三步流水线：① 非预加载模式下若本地有足够切片，立刻 0ms 切换 viewportIds；② 本地不足则检查 inFlightRequests（命中在途预加载时原地升级为 upgradeToViewport = true），拉取 SLICE+1 条后执行 mergeRegions；③ 本次消费完毕后立即在 queueMicrotask 静默预拉取下一页。',
      complexityOrNote: '兼顾 0ms 首帧响应、零重复请求与永不丢单防卡死。',
    },
    {
      name: 'focusMessage',
      signature: 'async focusMessage(targetId: number): Promise<void>',
      location: 'store/useTelegramChatStore.ts',
      timing: '点击消息引用回复，或通过监控面板指定 ID 跳楼时调用',
      logic:
        '按三层优先级命中：① 若目标已在当前 viewportIds 内直接滚过去居中高亮；② 若在本地 listedIds 或某座离岛内，0ms 切区切片并带方向感缓动滚入；③ 本地均未缓存时以 Around 模式请求服务端新建离岛，再触发 animateScroll。',
    },
    {
      name: 'animateScroll & resetScroll',
      signature: 'animateScroll(options: AnimateScrollOptions): void · resetScroll(container, scrollTop?): void',
      location: 'core/animateScroll.ts',
      timing: 'useLayoutEffect 中响应跳楼/回底（animateScroll）或翻页锚点补偿（resetScroll）',
      logic:
        'animateScroll 先把最大起跑距离裁剪到 800px，短距离（≤150px）用 3.5 次方缓动、长距离用 6 次方缓动在 300~600ms 内完成滑入，触摸/滚轮可随时打断；resetScroll 在 iOS 下瞬切 overflow: hidden 后改写 scrollTop 再还原，破解惯性滚动覆写。',
    },
    {
      name: 'requestLoad & handleContainerScroll',
      signature: 'requestLoad(direction): void · handleContainerScroll(): void',
      location: 'view/TelegramChatDemoPage.tsx',
      timing: '持久单实例 IntersectionObserver 回调、容器 scroll 与 wheel 事件',
      logic:
        'handleContainerScroll 首先过滤程序性滚动锁，精确计算 scrollTop 差值更新 userScrollDirRef 并重置 240ms 静止清空定时器；requestLoad 严格核对方向门控 + 180ms 冷却 + 非替换/非动画状态后才放行翻页，且不带 trailing 尾调，彻底杜绝停滑后自激震荡。',
    },
  ],
  knowledgePoints: [
    {
      category: '滚动体验本质',
      title: '为什么普通上拉加载会“一闪一闪”，而 Telegram 丝滑如原生？',
      summary: '四个工程细节缺一不可：预加载、重叠窗、同帧锚定、防震荡方向锁',
      bullets: [
        '没有 Budget Preload + 提前敏感区触达，用户必先撞顶停顿，等接口返回再突然塞进 DOM',
        '在异步请求前抓 scrollTop/offsetTop 会拿到 200ms 前的陈旧坐标，还原时会把用户往回拽；必须在 DOM 替换前那一帧同步抓取当前可见留存节点',
        '必须关闭 overflow-anchor: none 避免浏览器自带锚定与手动 resetScroll 互相打架',
        'iOS Safari 惯性滑动中直接赋值 scrollTop 易被下一帧惯性覆写，需用 overflow: hidden 瞬切复位（resetScroll）',
      ],
    },
    {
      category: '双向滚动避坑',
      title: '为什么快速滑动停下后容易出现「上滑 ↔ 下滑」反复闪跳？',
      summary: '双向无限列表最隐蔽的自激震荡闭环及其根治方法',
      bullets: [
        '根因 ①：每次 viewportIds 更新都重建 IntersectionObserver，新 observe 瞬间浏览器会立刻补发初始相交回调',
        '根因 ②：resetScroll 修改 scrollTop 会派发异步 scroll 事件，若不靠双 rAF 锁与 lastScrollTopRef 同步过滤，会被误判成用户反向猛滚了上千像素',
        '根因 ③：缺乏方向门控与 trailing 防抖延迟补刀，导致单侧更新完又把另一侧哨兵推入敏感区形成死循环',
      ],
    },
    {
      category: '状态架构',
      title: 'byId / listedIds / outlyingLists / viewportIds 四层解耦',
      summary: '同时兼顾百万历史容量、低 DOM 内存与零重复请求',
      bullets: [
        'byId 字典存实体，任意区域切来切去都不重复拷贝对象',
        'listedIds 与 outlyingLists 严格维护连续性不变量，绝不把相隔几百条的两段塞进同一数组',
        '分页请求携带边界重叠（limit = SLICE + 1），即使真实业务存在消息删除空洞也能通过区间交集精确触发合并',
      ],
    },
    {
      category: '动画工程',
      title: '为什么手写 rAF animateScroll 而不是 scrollIntoView({ behavior: "smooth" })？',
      summary: '跨区跳楼无法用原生 smooth 实现方向感与可控时长',
      bullets: [
        'DOM 跨区替换后，原生 smooth 往往从 0 或不可控位置长距离狂飙甚至丢帧',
        '手写 animateScroll 配合 calculateScrollFrom 将最大动画行程封顶在 800px，无论跨越 100 条还是 10 万条都能稳定在 300~600ms 内带方向感丝滑到达',
        '短距离用 3.5 次方缓动、长距离用 6 次方缓动，并配合 isReplacingHistoryRef 屏蔽动画与替换期间的过期 Observer 回调',
      ],
    },
  ],
  codeInsights: [
    {
      kind: 'highlight',
      title: '核心同帧锚定：优先选「视口内可见」的留存消息',
      file: 'view/TelegramChatDemoPage.tsx',
      explanation:
        '在 viewportIds 真正变化的渲染帧同步筛选新旧交集元素，并优先挑正在屏幕内可见的留存消息记录 top；随后在 useLayoutEffect 浏览器绘制前调用 resetScroll 像素级拉回，并同步更新 lastScrollTopRef。',
      code: `if (prevViewportIdsRef.current !== viewportIds) {
  isReplacingHistoryRef.current = true
  const newIdSet = new Set(viewportIds)
  const preserved = listItemElementsRef.current.filter((el) =>
    newIdSet.has(Number(el.dataset.msgId))
  )
  const visibleAnchor = preserved.find((el) => {
    const r = el.getBoundingClientRect()
    return r.bottom > cRect.top + 4 && r.top < cRect.bottom - 4
  })
  const anchor = visibleAnchor || preserved[1] || preserved[0]
  anchorMsgIdRef.current = Number(anchor?.dataset.msgId)
  anchorTopRef.current = anchor?.getBoundingClientRect().top
}`,
    },
    {
      kind: 'highlight',
      title: '在途 Budget Preload 原地升级，根治上滑卡死',
      file: 'store/useTelegramChatStore.ts',
      explanation:
        '若后台预算预加载正在网络途中，用户此刻恰好滑入顶部敏感区触发真实加载，不直接 return 丢弃，而是把在途请求原地升级为 upgradeToViewport = true，响应一到立即拼接视口。',
      code: `const existingFlight = inFlightRequests.get(reqKey)
if (existingFlight) {
  if (!isBudgetPreload) {
    existingFlight.upgradeToViewport = true
    existingFlight.offsetId = offsetId
    set(direction === LoadDirection.Backwards ? { isLoadingTop: true } : { isLoadingBottom: true })
  }
  return
}`,
    },
    {
      kind: 'pitfall',
      title: '避坑：持久单实例 Observer + 双 rAF 锁 + 方向门控根治闪跳震荡',
      file: 'view/TelegramChatDemoPage.tsx',
      explanation:
        'Observer 只在挂载时创建一次；resetScroll 后置位 isScrollTopJustUpdatedRef 并在双 rAF 后才释放，期间所有异步 scroll 只同步 lastScrollTopRef 不判断方向；requestLoad 必须校验 userScrollDirRef 与目标方向一致，停滑 240ms 自动归零。',
      code: `const requiredDir = direction === LoadDirection.Backwards ? 'up' : 'down'
if (userScrollDirRef.current !== requiredDir) return
if (isReplacingHistoryRef.current || isScrollTopJustUpdatedRef.current || isAnimatingScroll()) return`,
    },
  ],
  experiments: [
    {
      title: '体验高速连续上滑后急停（零震荡 & 0ms 预算命中）',
      action:
        '从底部 #1000 高速向上滑动 200~300 条后突然松手停住，观察画面是否静止稳定，并打开监控抽屉查看缓存命中与预算预加载计数。',
      expected:
        '一路顺滑无停顿，松手即稳稳停住绝不出现上下闪跳；监控中「0ms 缓存命中」与「预算预加载」持续同步增长。',
    },
    {
      title: '体验定向惯性跳楼（animateScroll）与离岛创建',
      action:
        '点击消息 #988 里的回复引用（或打开监控抽屉点「#120 离岛 A」），随后点击右下角 ↓ 回到底部。',
      expected:
        '向上跳去 #120 时出现明显的 800px 向上高速缓动滑入并高亮闪烁；点 ↓ 回底部时从上方 800px 丝滑滑落至 #1000。',
    },
    {
      title: '验证两座离岛接壤合并 & 离岛并入主干',
      action:
        '在监控抽屉依次点「#120 离岛 A」→「#180 邻岛 B」，向上滑一屏触发岛岛合并；再点「#870 近主干」向下滑一屏触发并入主干。',
      expected:
        '拓扑条上两段橙色离岛合并为一条连续大岛，近主干离岛下滑后瞬间融进紫色主干并清除孤岛。',
    },
  ],
}
