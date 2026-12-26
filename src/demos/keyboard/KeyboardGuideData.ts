import { DemoGuideConfig } from '@/components/GuideBottomDrawer'

export const KEYBOARD_GUIDE: DemoGuideConfig = {
  title: '移动端 H5 / iOS WKWebView 键盘适配全方案',
  subtitle:
    '系统解决软键盘弹起引发的 fixed 失效、视口上推不回落、连续发送闪收、跨宿主 API 差异与输入框位置遮挡五大顽疾',
  sourceNote:
    'chat/MessagePageIOS.tsx、bridge/viewportBridge.ts、hooks/EventDOM.tsx、hooks/useKeybordHeight.tsx',
  tags: [
    'iOS WKWebView',
    'VisualViewport API',
    '双输入框切换',
    'Non-Passive touchmove',
    '保焦连发 preventDefault',
    '--app-vh 动态视口',
    '滚动自动失焦',
    '4 组横向对比',
  ],
  flowSteps: [
    {
      title: '1. 聊天页双输入框架构（FAKE INPUT / REAL INPUT）',
      subtitle: 'chat/MessagePageIOS.tsx',
      badge: 'iOS 核心',
      detail:
        '键盘未弹起时底部仅渲染普通 div（FAKE INPUT，高 76px 含安全区），而真正承载焦点的 <input>（REAL INPUT，高 49px）提前挂在 -top-32 opacity-0。点击假输入框时调用 inputRef.current.focus({ preventScroll: true }) 唤起原生软键盘，避免 iOS 对底部 fixed input 触发剧烈页面顶起与底部工具栏错位。',
      stateTransition:
        '点击 FAKE INPUT → inputRef.focus({ preventScroll: true }) → 软键盘弹起 → showInput=true 切显 REAL INPUT',
      edgeCases: [
        '隐藏态的 REAL INPUT 绝不能加 pointer-events-none 或 display: none，否则 iOS Safari 会阻止程序调用 .focus() 唤起软键盘',
        '输入框字号固定为 16px，防止 iOS Safari 因字号 < 16px 触发自动页面放大且失焦后不缩回',
      ],
    },
    {
      title: '2. 跨端视口桥接 + 父容器顶距扣除 + 精确锁高',
      subtitle: 'bridge/viewportBridge.ts + applyViewportLayout()',
      badge: '双端兼容',
      detail:
        '原版聊天页依赖 WebView 私有接口 window.Telegram.WebApp.viewportStableHeight；在普通手机浏览器（Safari / Chrome）中该 API 不存在。桥接层自动监听 W3C window.visualViewport（resize / scroll）同步到统一事件通道，并减去父容器相对可视视口顶部的 topInset 与补偿 visualViewport.offsetTop，将聊天容器高度精准锁死在软键盘上沿。',
      stateTransition:
        'visualViewport resize/scroll → syncFromRealBrowser() → applyViewportLayout() → container.style.height = lockedPx',
      edgeCases: [
        '普通手机浏览器设置 KEYBOARD_MIN_SHRINK_PX = 80px 阈值，过滤浏览器地址栏展开/收起造成的 40~60px 误判',
        '若工具栏收起导致可视高度大于初始值，动态抬高 initViewportHeightRef；横竖屏宽度变化时自动重置基准高度',
      ],
    },
    {
      title: '3. 锁定页面外层滚动，白名单放行消息列表',
      subtitle: 'document.body.addEventListener("touchmove", stopMove, { passive: false })',
      badge: '手势防穿透',
      detail:
        '软键盘弹起后，如果用户在输入栏或页面空白区域上下拖拽，iOS WKWebView / Safari 会把整个 WebView 拖出黑边或白边。通过注册非 passive 的 touchmove 拦截，仅当 e.target 位于 .message-list-scroll-trigger 消息列表内部时放行，其余区域一律 e.preventDefault() + window.scrollTo(0, 0)。',
      stateTransition:
        'keyboardUp() → 绑定 non-passive touchmove + touchend → 白名单外全部 preventDefault + scrollTo(0,0)',
      edgeCases: [
        'stopMove 与 scroll 必须定义在同一个 useEffect 闭包内，保证 keyboardDown() removeEventListener 时函数引用严格一致，防止跨页泄漏',
      ],
    },
    {
      title: '4. 发送按钮保焦连发 & 收起后 100ms 视口复位',
      subtitle: 'onTouchStart/onMouseDown preventDefault + scrollIntoView()',
      badge: '体验闭环',
      detail:
        '普通 <button> 点击会在 click 之前先触发当前 <input> 的 blur 事件，导致键盘先闪收再发送，连续聊天非常割裂。在发送按钮的 onTouchStart 与 onMouseDown 中调用 e.preventDefault() + e.stopPropagation() 阻止默认焦点转移，实现键盘纹丝不动的连发；键盘真正收起时延迟 100ms 调用 document.body.scrollIntoView() 彻底修复 iOS 顶部残留白条。',
      stateTransition:
        'touchstart/mousedown(preventDefault) → 维持焦点 → touchend/click 发送消息 → 失焦收起后 100ms scrollIntoView()',
    },
    {
      title: '5. 长表单通用方案：--app-vh 同步 + 滚动自动失焦 + 位置根因验证',
      subtitle: 'hooks/EventDOM.tsx + useAutoBlueOnScroll.ts + InputPositionCauseDemo.tsx',
      badge: '根因剖析',
      detail:
        '键盘遮挡本质取决于输入框坐标是否落入屏幕底部 ~300px 键盘区：屏幕上方输入框无需推挤即可见，而底部输入框必触发 iOS 顶起视口（visualViewport.offsetTop > 0）或 Android 压缩 innerHeight。长表单通过 EventDOM 实时同步 --app-vh，并结合 useAutoBlurOnScroll 在滚动 > 10px 时自动收起键盘。',
      stateTransition:
        'visualViewport.resize → --app-vh / --container-vh → 容器滚动 delta > 10px → activeElement.blur()',
    },
  ],
  keyVariables: [
    {
      name: 'showInput',
      type: 'boolean (React state)',
      location: 'chat/MessagePageIOS.tsx',
      role: '双输入框切换总开关。false 时展示底栏 76px FAKE INPUT 并把 REAL INPUT 移出可视区；键盘弹起锁高后置 true，将 REAL INPUT 切至 bottom: 0 opacity-100 并联动抬高 Reply 栏与左右图标。',
      lifecycle: '键盘弹起/收起由 applyViewportLayout() 切换；桌面端由 input focus/blur 兜底。',
    },
    {
      name: 'initViewportHeightRef / lastWidthRef',
      type: 'MutableRefObject<number>',
      location: 'chat/MessagePageIOS.tsx',
      role: '保存键盘未弹起时的基准视口高度与屏幕宽度，用 ref 避免注册在 useEffect([]) 里的 debounce 回调读到陈旧闭包值。',
      lifecycle: '挂载时初始化；浏览器工具栏收起使视口变高或横竖屏旋转时动态刷新。',
    },
    {
      name: 'KEYBOARD_MIN_SHRINK_PX',
      type: 'const number = 80',
      location: 'chat/MessagePageIOS.tsx',
      role: '普通手机浏览器的键盘判定门槛。手机 Safari/Chrome 上下滑动会隐藏/显示 44~60px 地址栏，设置 80px 阈值可彻底区分「地址栏伸缩」与「软键盘弹起」。',
      lifecycle: '模块级只读常量；原生 WebView 宿主下阈值放宽为 1px。',
    },
    {
      name: 'touchMoveLocked',
      type: 'boolean (React state)',
      location: 'chat/MessagePageIOS.tsx',
      role: '标记当前是否已对 document.body 挂载非 passive touchmove 锁滚监听，用于遥测面板实时回显手势防穿透状态。',
      lifecycle: 'keyboardUp() 置 true，keyboardDown() 与 unmount 清理时置 false。',
    },
    {
      name: '__isBrowserBridge / visualViewportBound',
      type: 'boolean · boolean',
      location: 'bridge/viewportBridge.ts',
      role: '__isBrowserBridge 区分真实原生 WebView 与浏览器桥接对象（保证 WebView 原版对比页能准确识别是否缺失原生 API）；visualViewportBound 防止重复绑定全局事件。',
      lifecycle: '首次调用 ensureViewportBridge() 初始化并驻留全局单例。',
    },
    {
      name: '--app-vh / --container-vh',
      type: 'CSS Custom Properties (document.body.style)',
      location: 'hooks/EventDOM.tsx',
      role: '将实时 window.visualViewport.height 写入全局 CSS 变量，解决移动端传统 100vh 包含浏览器工具栏/被键盘遮挡导致底部按钮不可见的问题。',
      lifecycle: 'window / visualViewport resize 时实时覆写；离开案例页卸载时主动 removeProperty 清理。',
    },
    {
      name: 'keyboardHeight / visualViewportHeight / focus',
      type: 'number · number · boolean',
      location: 'hooks/useKeybordHeight.tsx',
      role: '表单页 Hook 输出的三项核心状态：iOS 下以 innerHeight - visualViewport.height 精确测量软键盘像素高度，focus 通过捕获阶段精准感知任意输入控件聚焦态。',
      lifecycle: '随 visualViewport resize 与 document 捕获阶段 focus/blur 动态更新。',
    },
  ],
  keyFunctions: [
    {
      name: 'applyViewportLayout',
      signature: 'applyViewportLayout(source: string): void',
      location: 'chat/MessagePageIOS.tsx',
      timing: '初始化执行一次；随后由 viewportChanged 与 visualViewport resize/scroll 经 80ms debounce 触发',
      logic:
        '读取最新可视视口高度 currentH 与 offsetTop，计算相对基准高度的缩减量 shrinkDelta；若达到键盘弹起阈值，扣除父容器顶部偏移 topInset 算出精确锁高 lockedPx 写入 container.style.height，调用 keyboardUp() 并切换 REAL INPUT；否则还原 height: 100%、解绑锁滚并在 100ms 后 scrollIntoView 复位。',
      complexityOrNote: '80ms 防抖避免键盘弹起过渡动画期间每帧触发布局抖动。',
    },
    {
      name: 'stopMove / keyboardUp / keyboardDown',
      signature: 'stopMove(e: TouchEvent): void · keyboardUp(): void · keyboardDown(): void',
      location: 'chat/MessagePageIOS.tsx',
      timing: '软键盘弹起时挂载，收起或组件卸载时成对解绑',
      logic:
        'stopMove 检查 e.target 是否在 .message-list-scroll-trigger 消息滚动容器内：在内部放行正常滚动，在外部立刻 e.preventDefault() + window.scrollTo(0, 0) 阻断页面整屏拖拽出白边。',
      complexityOrNote: 'touchmove 必须传 { passive: false }，否则现代移动端浏览器会直接忽略 preventDefault()。',
    },
    {
      name: 'ensureViewportBridge',
      signature: 'ensureViewportBridge(): ViewportBridgeWebApp',
      location: 'bridge/viewportBridge.ts',
      timing: '浏览器兼容版挂载时初始化调用',
      logic:
        '检测是否存在真实原生 WebView 对象；若运行在普通手机浏览器，则构建同构桥接对象并监听 window.visualViewport 的 resize/scroll 事件，把真实可视视口高度变化实时分发给 viewportChanged 订阅者。',
      complexityOrNote: '让一套聊天键盘适配代码同时运行在 WebView 与 Safari / Chrome 普通移动浏览器中。',
    },
    {
      name: 'handleSubmit + 保焦事件拦截',
      signature: 'onTouchStart/onMouseDown(e => { e.preventDefault(); e.stopPropagation() })',
      location: 'chat/MessagePageIOS.tsx',
      timing: '用户点击发送按钮发送消息时',
      logic:
        '浏览器在 touchstart / mousedown 默认阶段会触发焦点转移导致 input blur；抢先拦截默认行为后在 touchend / click 中调用 handleSendText()，即可在保持输入焦点与软键盘不收起的前提下连续发消息。',
    },
    {
      name: 'DOMEvents -> fix / handler',
      signature: 'fix(): void · document.addEventListener("focus", handler, true)',
      location: 'hooks/EventDOM.tsx',
      timing: '全局窗口/视口缩放 & 页面任意输入框聚焦（捕获阶段）',
      logic:
        'fix() 同步 visualViewport.height 到 --app-vh 与 --container-vh；handler 通过第三参数 true 在捕获阶段监听不冒泡的 focus/blur 事件，并结合 shouldExcludeElement() 过滤 checkbox/radio/date 等非文本输入控件。',
    },
    {
      name: 'useAutoBlurOnScroll',
      signature: 'useAutoBlurOnScroll(threshold = 10, containerRef, onBlurred?): void',
      location: 'hooks/useAutoBlueOnScroll.ts',
      timing: '长表单容器滚动时（passive: true 监听）',
      logic:
        '计算本次 scrollTop 与上次记录位移差绝对值，仅在超过 10px 阈值时才检查 document.activeElement 是否为 INPUT/TEXTAREA 并调用 active.blur() 收起键盘，既防手指微抖误触又释放主线程滚动合成。',
    },
  ],
  knowledgePoints: [
    {
      category: 'iOS vs Android 底层差异',
      title: '两大平台软键盘对视口的影响完全不同',
      summary: '面试高频必考：为什么一套代码不能直接通吃 iOS 和 Android？',
      bullets: [
        'Android（adjustResize）：键盘弹起时会直接压缩 window.innerHeight（Layout Viewport 同步缩小），fixed bottom 元素通常会自然顶在键盘上方',
        'iOS WKWebView / Safari：Layout Viewport（100vh / window.innerHeight）默认不变，只有 Visual Viewport（window.visualViewport.height）缩小，且系统会自动把页面整体往上滚一段距离（offsetTop > 0）',
        '这就是为什么 iOS 可用 innerHeight - visualViewport.height 算出精确键盘高度，而 Android 二者同步缩小，必须对比前后 visualViewport.height 差值',
      ],
    },
    {
      category: '事件机制',
      title: 'Passive Event Listener 与保焦原理',
      summary: '为什么 stopMove 必须传 { passive: false }，而 onScroll 要传 { passive: true }？',
      bullets: [
        '现代移动端浏览器默认将 document/body 的 touchmove 设为 passive: true 以优先保证滚动线程流畅；若不显式声明 passive: false，调用 e.preventDefault() 会被直接忽略',
        'useAutoBlurOnScroll 只读取 scrollTop 不阻止默认滚动，显式传 { passive: true } 避免阻塞浏览器的合成线程滚动',
        'mousedown / touchstart 的默认行为是切换焦点（blur 当前元素）；在发送按钮上 preventDefault() 即可在不失去 input 焦点的前提下完成发送',
      ],
    },
    {
      category: 'CSS 视口与缩放陷阱',
      title: '100vh / 100dvh / --app-vh 与 iOS 16px 防放大',
      summary: '细节决定移动端 H5 质感',
      bullets: [
        '传统 100vh 在 iOS Safari / 微信内置浏览器中等于“不含工具栏的最大高度”，底部按钮常被遮挡；实时同步 visualViewport.height 到 --app-vh 是最稳妥的跨版本兼容方案',
        'iOS Safari 规定：当 <input> / <textarea> 计算字号 < 16px 时，聚焦会自动把整页 viewport 放大且失焦后不缩回，务必保证输入框 font-size >= 16px',
      ],
    },
    {
      category: 'React 工程实践',
      title: '捕获阶段监听全局 focus/blur 与 key 误重挂避坑',
      summary: '移动端键盘交互最容易踩的两个隐蔽 React 坑',
      bullets: [
        'focus 和 blur 事件默认不冒泡，因此全局监听必须在 document.addEventListener 的第三个参数传 true（Capture 阶段）',
        '切忌把随键盘弹起变化的 viewportHeight 放进 React 组件的 key 中，否则键盘一弹起组件瞬间卸载重挂，导致刚聚焦的 <input> 被立刻强制失焦收起键盘',
      ],
    },
  ],
  codeInsights: [
    {
      kind: 'highlight',
      title: '发送按钮防失焦连发核心代码',
      file: 'chat/MessagePageIOS.tsx',
      explanation:
        '通过同时拦截 touchstart（移动端）和 mousedown（桌面/混合端）的默认焦点转移行为，在 touchend / click 中发送消息，实现键盘纹丝不动的连发体验。',
      code: `<div
  onClick={handleSubmit}
  onTouchStart={(e) => {
    e.preventDefault()
    e.stopPropagation()
  }}
  onTouchEnd={handleSubmit}
  onMouseDown={(e) => {
    e.preventDefault()
    e.stopPropagation()
  }}
>
  <Send />
</div>`,
    },
    {
      kind: 'pitfall',
      title: 'WebView 私有 API vs 普通手机浏览器 VisualViewport 桥接',
      file: 'bridge/viewportBridge.ts',
      explanation:
        '原版聊天页运行在 Mini App WebView 中，依赖宿主注入的 viewportStableHeight 与 viewportChanged。普通手机浏览器没有该私有 API，但原生提供 W3C window.visualViewport。将其桥接到统一视口接口并扣除父容器顶部偏移、补偿 offsetTop，即可双端丝滑生效。',
      code: `window.visualViewport?.addEventListener('resize', syncFromRealBrowser)
window.visualViewport?.addEventListener('scroll', syncFromRealBrowser)
// 减去顶部 Tab 栏偏移，保证底栏严丝合缝贴合键盘上沿
const topInset = Math.max(0, Math.round(parentTop - offsetTop))
container.style.height = \`\${Math.max(180, rawHeight - topInset)}px\``,
    },
    {
      kind: 'pitfall',
      title: 'Code Review 避坑：keyboardDown 解绑笔误与事件引用一致性',
      file: 'chat/MessagePageIOS.tsx',
      explanation:
        '早期线上版本曾误把 keyboardDown() 里的 removeEventListener("touchend", scroll) 写成 addEventListener，且监听器写在函数组件顶层导致每次重渲染引用变动无法卸载。将 stopMove/scroll 收敛到单个 useEffect 闭包中可彻底根治内存与事件泄漏。',
      code: `// ✅ 在同一个 useEffect 闭包内成对注册与清理：
const keyboardUp = () => {
  document.body.addEventListener('touchmove', stopMove, { passive: false })
  document.addEventListener('touchend', scroll)
}
const keyboardDown = () => {
  document.body.removeEventListener('touchmove', stopMove)
  document.removeEventListener('touchend', scroll)
}`,
    },
  ],
  experiments: [
    {
      title: '对比「浏览器兼容」vs「无处理对照」',
      action: '在手机浏览器分别于「浏览器兼容」与「无处理对照」中输入文字并连续点击发送按钮。',
      expected:
        '无处理对照组点发送时键盘会立即失焦闪收，且拖动背景能拖出空白；浏览器兼容版容器自动锁高贴合键盘，连续发送键盘纹丝不动。',
    },
    {
      title: '对比「WebView 原版」与「浏览器兼容」的宿主 API 差异',
      action: '在普通手机浏览器切到「WebView 原版」点击输入框并打开监控抽屉，再切回「浏览器兼容」。',
      expected:
        '原版因普通浏览器缺少原生 WebView viewportStableHeight API 无法自动缩高；浏览器兼容版通过 visualViewport 桥接与 offsetTop 补偿正常锁高。',
    },
    {
      title: '通过「位置原因」页验证 Input 位置与键盘遮挡根因',
      action: '切到「位置原因」Tab，在手机上先后点击屏幕上方与屏幕下方的输入框，观察中间实时视口读数。',
      expected:
        '上方输入框落于安全可视区，offsetTop 保持 0；下方输入框落入底部键盘区，iOS 强行顶起视口（offsetTop 增大），Android 压缩 innerHeight。',
    },
  ],
}
