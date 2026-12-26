import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  Folder,
  FolderOpen,
  Moon,
  PanelLeft,
  Sun,
  X,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import {
  type CodeLanguage,
  DARK_TOKEN_CLASSES,
  highlightCode,
  LIGHT_TOKEN_CLASSES,
} from '@/lib/syntaxHighlight'

export interface IdeSourceFile {
  /** 文件相对路径（用于构建左侧目录树，例如 engine/VirtualWaterfall.ts） */
  path: string
  /** 显示文件名 */
  name: string
  /** 语法高亮语言 */
  language: CodeLanguage
  /** 源码原文（通过 Vite ?raw 实时导入） */
  code: string
  /** 文件职责一句话说明 */
  description?: string
}

interface TreeFolderNode {
  kind: 'folder'
  name: string
  fullPath: string
  children: TreeNode[]
}

interface TreeFileNode {
  kind: 'file'
  name: string
  fullPath: string
  file: IdeSourceFile
}

type TreeNode = TreeFolderNode | TreeFileNode

function buildFileTree(files: IdeSourceFile[]): TreeNode[] {
  const root: TreeNode[] = []

  for (const file of files) {
    const segments = file.path.split('/').filter(Boolean)
    let cursor = root
    let accPath = ''

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      accPath = accPath ? `${accPath}/${seg}` : seg
      const isLast = i === segments.length - 1

      if (isLast) {
        cursor.push({
          kind: 'file',
          name: file.name,
          fullPath: file.path,
          file,
        })
      } else {
        let folder = cursor.find(
          (n): n is TreeFolderNode => n.kind === 'folder' && n.name === seg
        )
        if (!folder) {
          folder = {
            kind: 'folder',
            name: seg,
            fullPath: accPath,
            children: [],
          }
          cursor.push(folder)
        }
        cursor = folder.children
      }
    }
  }

  return root
}

function collectFolderPaths(nodes: TreeNode[]): string[] {
  const paths: string[] = []
  for (const node of nodes) {
    if (node.kind === 'folder') {
      paths.push(node.fullPath)
      paths.push(...collectFolderPaths(node.children))
    }
  }
  return paths
}

function getFileBadge(language: CodeLanguage): { label: string; color: string } {
  switch (language) {
    case 'tsx':
      return { label: 'TSX', color: 'text-[#2563EB]' }
    case 'css':
      return { label: 'CSS', color: 'text-[#7C3AED]' }
    case 'ts':
    default:
      return { label: 'TS', color: 'text-[#0E7490]' }
  }
}

interface CodeIdeModalProps {
  open: boolean
  onClose: () => void
  projectName: string
  files: IdeSourceFile[]
  /** 可选：打开时优先激活并定位到的文件路径 */
  initialFilePath?: string | null
}

/**
 * IDE 风格源码浏览器：
 * - 左侧可折叠目录文件树（移动端支持抽屉展开/收起）
 * - 顶部多文件 Tab 栏（点击切换，右侧带独立关闭按钮）
 * - 支持浅色 / 深色 IDE 主题切换、行号槽、TS/TSX/CSS 词法高亮与一键复制
 */
export function CodeIdeModal({
  open,
  onClose,
  projectName,
  files,
  initialFilePath,
}: CodeIdeModalProps) {
  const tree = useMemo(() => buildFileTree(files), [files])
  const fileMap = useMemo(() => {
    const map = new Map<string, IdeSourceFile>()
    for (const f of files) map.set(f.path, f)
    return map
  }, [files])

  const defaultOpenPaths = useMemo(() => {
    if (files.length === 0) return []
    const first = initialFilePath && fileMap.has(initialFilePath) ? initialFilePath : files[0].path
    const initial = [first]
    // 默认预开前 2 个核心文件，便于直接体验 Tab 切换与关闭
    if (files.length > 1) {
      const second = files.find((f) => f.path !== first)
      if (second) initial.push(second.path)
    }
    return initial
  }, [files, fileMap, initialFilePath])

  const [openPaths, setOpenPaths] = useState<string[]>(defaultOpenPaths)
  const [activePath, setActivePath] = useState<string | null>(defaultOpenPaths[0] ?? null)
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(
    () => new Set(collectFolderPaths(tree))
  )
  const [darkTheme, setDarkTheme] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [copiedPath, setCopiedPath] = useState<string | null>(null)

  const editorScrollRef = useRef<HTMLDivElement>(null)
  const scrollPositionsRef = useRef<Record<string, number>>({})

  // 当通过外部指定某个文件打开 IDE 时，自动切到该文件
  useEffect(() => {
    if (!open) return
    if (initialFilePath && fileMap.has(initialFilePath)) {
      setOpenPaths((prev) => (prev.includes(initialFilePath) ? prev : [...prev, initialFilePath]))
      setActivePath(initialFilePath)
    } else if (openPaths.length === 0 && files.length > 0) {
      setOpenPaths([files[0].path])
      setActivePath(files[0].path)
    }
  }, [open, initialFilePath, fileMap, files])

  // ESC 关闭 IDE
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  // 切换文件时恢复各自滚动位置
  useEffect(() => {
    if (!open || !activePath || !editorScrollRef.current) return
    editorScrollRef.current.scrollTop = scrollPositionsRef.current[activePath] ?? 0
    editorScrollRef.current.scrollLeft = 0
  }, [open, activePath])

  const activeFile = activePath ? fileMap.get(activePath) ?? null : null

  const highlightedLines = useMemo(() => {
    if (!activeFile) return []
    return highlightCode(activeFile.code, activeFile.language)
  }, [activeFile])

  const handleOpenFile = (path: string) => {
    if (activePath && editorScrollRef.current) {
      scrollPositionsRef.current[activePath] = editorScrollRef.current.scrollTop
    }
    setOpenPaths((prev) => (prev.includes(path) ? prev : [...prev, path]))
    setActivePath(path)
    setMobileSidebarOpen(false)
  }

  const handleSelectTab = (path: string) => {
    if (activePath && editorScrollRef.current) {
      scrollPositionsRef.current[activePath] = editorScrollRef.current.scrollTop
    }
    setActivePath(path)
  }

  const handleCloseTab = (e: React.MouseEvent, targetPath: string) => {
    e.stopPropagation()
    setOpenPaths((prev) => {
      const idx = prev.indexOf(targetPath)
      if (idx === -1) return prev
      const next = prev.filter((p) => p !== targetPath)
      if (activePath === targetPath) {
        const fallback = next[idx] ?? next[idx - 1] ?? null
        setActivePath(fallback)
      }
      return next
    })
  }

  const toggleFolder = (folderPath: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(folderPath)) next.delete(folderPath)
      else next.add(folderPath)
      return next
    })
  }

  const handleCopyCode = async () => {
    if (!activeFile) return
    try {
      await navigator.clipboard.writeText(activeFile.code)
      setCopiedPath(activeFile.path)
      window.setTimeout(() => {
        setCopiedPath((cur) => (cur === activeFile.path ? null : cur))
      }, 1600)
    } catch {
      // 某些非 HTTPS 环境下忽略剪贴板权限拒绝
    }
  }

  if (!open) return null

  const tokenClasses = darkTheme ? DARK_TOKEN_CLASSES : LIGHT_TOKEN_CLASSES

  const renderTreeNodes = (nodes: TreeNode[], depth = 0) => {
    return nodes.map((node) => {
      if (node.kind === 'folder') {
        const expanded = expandedFolders.has(node.fullPath)
        return (
          <div key={node.fullPath}>
            <button
              type="button"
              onClick={() => toggleFolder(node.fullPath)}
              style={{ paddingLeft: `${10 + depth * 14}px` }}
              className={cn(
                'flex w-full items-center gap-1.5 py-[6px] pr-2.5 text-left text-[12.5px] font-medium transition cursor-pointer',
                darkTheme
                  ? 'text-[#A6B2C9] hover:bg-white/[0.04] hover:text-white'
                  : 'text-[#4B5168] hover:bg-[#ECEEF6] hover:text-[#12122A]'
              )}
            >
              {expanded ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-65" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-65" />
              )}
              {expanded ? (
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#6254FF]" />
              ) : (
                <Folder className="h-3.5 w-3.5 shrink-0 text-[#8989AB]" />
              )}
              <span className="truncate">{node.name}</span>
            </button>
            {expanded && <div>{renderTreeNodes(node.children, depth + 1)}</div>}
          </div>
        )
      }

      const isActive = activePath === node.fullPath
      const isOpen = openPaths.includes(node.fullPath)
      const badge = getFileBadge(node.file.language)

      return (
        <button
          key={node.fullPath}
          type="button"
          onClick={() => handleOpenFile(node.fullPath)}
          style={{ paddingLeft: `${26 + depth * 14}px` }}
          title={node.file.description || node.fullPath}
          className={cn(
            'group flex w-full items-center gap-2 py-[6px] pr-2.5 text-left text-[12.5px] transition cursor-pointer',
            isActive
              ? darkTheme
                ? 'bg-[#6254FF]/20 text-white font-medium'
                : 'bg-[#6254FF]/10 text-[#6254FF] font-medium'
              : darkTheme
                ? 'text-[#B9C4D9] hover:bg-white/[0.04]'
                : 'text-[#333333] hover:bg-[#ECEEF6]'
          )}
        >
          <span className={cn('w-[24px] shrink-0 font-mono text-[9.5px] font-bold', badge.color)}>
            {badge.label}
          </span>
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
          {isOpen && (
            <span
              className={cn(
                'h-1.5 w-1.5 shrink-0 rounded-full',
                isActive ? 'bg-[#6254FF]' : darkTheme ? 'bg-[#636E88]' : 'bg-[#B8BCD4]'
              )}
            />
          )}
        </button>
      )
    })
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 backdrop-blur-[2px] sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="源码浏览器"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'relative flex h-full w-full flex-col overflow-hidden sm:h-[90vh] sm:max-h-[880px] sm:max-w-[1240px] sm:rounded-[16px] sm:shadow-[0_24px_70px_rgba(10,12,24,0.35)] border',
          darkTheme
            ? 'bg-[#161822] text-[#D8DEE9] border-[#252838]'
            : 'bg-white text-[#12122A] border-[#E4E6F0]'
        )}
      >
        {/* 顶部 IDE 标题栏 */}
        <header
          className={cn(
            'flex h-[44px] shrink-0 items-center justify-between gap-2 border-b px-3 select-none',
            darkTheme ? 'bg-[#11131B] border-[#252838]' : 'bg-[#F5F6FA] border-[#E4E6F0]'
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            {/* 桌面端显示/收起侧栏，移动端切换抽屉 */}
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSidebarOpen((v) => !v)
                } else {
                  setSidebarOpen((v) => !v)
                }
              }}
              title="切换文件树"
              aria-label="切换文件树"
              className={cn(
                'flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[7px] transition cursor-pointer',
                darkTheme
                  ? 'text-[#A6B2C9] hover:bg-white/[0.07] hover:text-white'
                  : 'text-[#616184] hover:bg-[#E8EAF2] hover:text-[#12122A]'
              )}
            >
              <PanelLeft className="h-[16px] w-[16px]" />
            </button>

            <FileCode2 className="h-[16px] w-[16px] shrink-0 text-[#6254FF]" />
            <span className="truncate font-mono text-[13px] font-semibold">
              {projectName}
            </span>
            <span
              className={cn(
                'hidden sm:inline-block rounded-full px-2 py-0.5 font-mono text-[10.5px]',
                darkTheme ? 'bg-white/[0.06] text-[#8995AD]' : 'bg-[#EAEBF4] text-[#616184]'
              )}
            >
              {files.length} files
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {activeFile && (
              <button
                type="button"
                onClick={handleCopyCode}
                className={cn(
                  'flex h-[28px] items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium transition cursor-pointer',
                  darkTheme
                    ? 'bg-white/[0.06] text-[#CBD5E1] hover:bg-white/[0.11]'
                    : 'bg-white text-[#333333] border border-[#E4E6F0] hover:bg-[#F1F2F8]'
                )}
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#04C159]" />
                    <span className="hidden sm:inline">已复制</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">复制源码</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => setDarkTheme((v) => !v)}
              title={darkTheme ? '切换到浅色主题' : '切换到深色主题'}
              aria-label={darkTheme ? '切换到浅色主题' : '切换到深色主题'}
              className={cn(
                'flex h-[28px] w-[28px] items-center justify-center rounded-[7px] transition cursor-pointer',
                darkTheme
                  ? 'text-[#FFCB6B] hover:bg-white/[0.07]'
                  : 'text-[#616184] hover:bg-[#E8EAF2]'
              )}
            >
              {darkTheme ? <Sun className="h-[15px] w-[15px]" /> : <Moon className="h-[15px] w-[15px]" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              title="关闭 (ESC)"
              aria-label="关闭源码浏览器"
              className={cn(
                'flex h-[28px] w-[28px] items-center justify-center rounded-[7px] transition cursor-pointer',
                darkTheme
                  ? 'text-[#A6B2C9] hover:bg-white/[0.08] hover:text-white'
                  : 'text-[#616184] hover:bg-[#E8EAF2] hover:text-[#12122A]'
              )}
            >
              <X className="h-[16px] w-[16px]" />
            </button>
          </div>
        </header>

        {/* IDE 主体：左侧文件树 + 右侧 Tab & 代码区 */}
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {/* 桌面端左侧文件树 */}
          {sidebarOpen && (
            <aside
              className={cn(
                'hidden md:flex w-[248px] shrink-0 flex-col border-r select-none',
                darkTheme ? 'bg-[#11131B] border-[#252838]' : 'bg-[#F8F9FC] border-[#E4E6F0]'
              )}
            >
              <div
                className={cn(
                  'px-3 py-2 text-[11px] font-semibold tracking-wider uppercase',
                  darkTheme ? 'text-[#636E88]' : 'text-[#8989AB]'
                )}
              >
                Explorer
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pb-4 no-scrollbar">
                {renderTreeNodes(tree)}
              </div>
            </aside>
          )}

          {/* 移动端滑出式文件树抽屉 */}
          {mobileSidebarOpen && (
            <div className="absolute inset-0 z-30 flex md:hidden">
              <div
                className={cn(
                  'flex h-full w-[260px] max-w-[80%] flex-col border-r shadow-xl select-none',
                  darkTheme ? 'bg-[#11131B] border-[#252838]' : 'bg-[#F8F9FC] border-[#E4E6F0]'
                )}
              >
                <div className="flex items-center justify-between px-3 py-2.5">
                  <span
                    className={cn(
                      'text-[11px] font-semibold tracking-wider uppercase',
                      darkTheme ? 'text-[#636E88]' : 'text-[#8989AB]'
                    )}
                  >
                    Explorer
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileSidebarOpen(false)}
                    className="p-1 text-[#8989AB] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto pb-6 no-scrollbar">
                  {renderTreeNodes(tree)}
                </div>
              </div>
              <div
                className="flex-1 bg-black/40"
                onClick={() => setMobileSidebarOpen(false)}
              />
            </div>
          )}

          {/* 右侧编辑器区 */}
          <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
            {/* 顶部打开文件 Tab 栏 */}
            <div
              className={cn(
                'flex h-[38px] shrink-0 items-stretch overflow-x-auto border-b no-scrollbar select-none',
                darkTheme ? 'bg-[#11131B] border-[#252838]' : 'bg-[#F3F4F8] border-[#E4E6F0]'
              )}
            >
              {openPaths.map((path) => {
                const file = fileMap.get(path)
                if (!file) return null
                const isActive = activePath === path
                const badge = getFileBadge(file.language)

                return (
                  <div
                    key={path}
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectTab(path)}
                    className={cn(
                      'group relative flex shrink-0 items-center gap-2 border-r pl-3 pr-2 text-[12.5px] transition cursor-pointer',
                      darkTheme ? 'border-[#252838]' : 'border-[#E4E6F0]',
                      isActive
                        ? darkTheme
                          ? 'bg-[#161822] text-white font-medium'
                          : 'bg-white text-[#12122A] font-medium'
                        : darkTheme
                          ? 'bg-[#11131B] text-[#8995AD] hover:bg-white/[0.03] hover:text-[#CBD5E1]'
                          : 'bg-[#F3F4F8] text-[#6E738D] hover:bg-[#ECEEF5] hover:text-[#12122A]'
                    )}
                  >
                    {/* 激活态顶部高亮条 */}
                    {isActive && (
                      <span className="absolute top-0 right-0 left-0 h-[2px] bg-[#6254FF]" />
                    )}

                    <span className={cn('font-mono text-[9.5px] font-bold', badge.color)}>
                      {badge.label}
                    </span>
                    <span className="max-w-[180px] truncate">{file.name}</span>

                    {/* Tab 右侧关闭按钮 */}
                    <button
                      type="button"
                      onClick={(e) => handleCloseTab(e, path)}
                      aria-label={`关闭 ${file.name}`}
                      title={`关闭 ${file.name}`}
                      className={cn(
                        'ml-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-[4px] transition cursor-pointer',
                        isActive
                          ? darkTheme
                            ? 'text-[#94A3B8] hover:bg-white/10 hover:text-white'
                            : 'text-[#8989AB] hover:bg-[#ECEEF6] hover:text-[#12122A]'
                          : darkTheme
                            ? 'text-[#636E88] opacity-75 group-hover:opacity-100 hover:bg-white/10 hover:text-white'
                            : 'text-[#8989AB] opacity-70 group-hover:opacity-100 hover:bg-[#E2E4EF] hover:text-[#12122A]'
                      )}
                    >
                      <X className="h-[12px] w-[12px]" />
                    </button>
                  </div>
                )
              })}
            </div>

            {/* 面包屑 + 文件说明 + 行数统计条 */}
            {activeFile && (
              <div
                className={cn(
                  'flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-1.5 text-[11.5px]',
                  darkTheme
                    ? 'bg-[#161822] border-[#252838] text-[#8995AD]'
                    : 'bg-[#FCFCFE] border-[#EFEFF6] text-[#616184]'
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate font-mono">{activeFile.path}</span>
                  {activeFile.description && (
                    <>
                      <span className="opacity-40">·</span>
                      <span className="hidden sm:inline truncate">{activeFile.description}</span>
                    </>
                  )}
                </div>
                <span className="shrink-0 font-mono text-[11px] opacity-75">
                  {highlightedLines.length} lines · {activeFile.language.toUpperCase()}
                </span>
              </div>
            )}

            {/* 代码展示区 / 空态 */}
            {activeFile ? (
              <div
                ref={editorScrollRef}
                onScroll={(e) => {
                  if (activePath) {
                    scrollPositionsRef.current[activePath] = e.currentTarget.scrollTop
                  }
                }}
                className="min-h-0 flex-1 overflow-auto font-mono text-[12.5px] leading-[1.68]"
              >
                <div className="min-w-max py-3">
                  {highlightedLines.map((lineTokens, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'flex px-3 transition-colors',
                        darkTheme ? 'hover:bg-white/[0.03]' : 'hover:bg-[#F5F6FB]'
                      )}
                    >
                      <span
                        className={cn(
                          'mr-4 w-[40px] shrink-0 text-right tabular-nums select-none',
                          darkTheme ? 'text-[#4B546B]' : 'text-[#A6AAC2]'
                        )}
                      >
                        {idx + 1}
                      </span>
                      <span className="whitespace-pre">
                        {lineTokens.length === 0
                          ? ' '
                          : lineTokens.map((tok, tIdx) => (
                              <span key={tIdx} className={tokenClasses[tok.kind]}>
                                {tok.text}
                              </span>
                            ))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
                <FileCode2
                  className={cn(
                    'h-10 w-10',
                    darkTheme ? 'text-[#394158]' : 'text-[#D0D2E2]'
                  )}
                />
                <div>
                  <div className="text-[14px] font-medium">未打开任何文件</div>
                  <p className="mt-1 text-[12.5px] text-[#8989AB]">
                    从左侧文件树点击文件，或点击下方快捷入口重新打开核心源码
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {files.slice(0, 3).map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => handleOpenFile(file.path)}
                      className={cn(
                        'rounded-full px-3 py-1.5 font-mono text-[12px] transition cursor-pointer',
                        darkTheme
                          ? 'bg-white/[0.07] text-[#D8DEE9] hover:bg-[#6254FF]'
                          : 'bg-[#F3F4FA] text-[#12122A] hover:bg-[#6254FF] hover:text-white'
                      )}
                    >
                      {file.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>,
    document.body
  )
}
