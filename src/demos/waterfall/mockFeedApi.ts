import { FormatterListItem } from './verbatim/types'

interface MediaPresetMeta {
  id: number
  w: number
  h: number
  label: string
  title: string
}

const PRESETS: MediaPresetMeta[] = [
  { id: 1, w: 900, h: 1600, label: '9:16 竖图 (触发 3:4 截断)', title: 'Neon Kyoto' },
  { id: 2, w: 900, h: 1200, label: '3:4 竖图', title: 'Alpine Dusk' },
  { id: 3, w: 1000, h: 1000, label: '1:1 方图', title: 'Solar Orbit' },
  { id: 4, w: 1200, h: 900, label: '4:3 横图', title: 'Desert Dunes' },
  { id: 5, w: 1600, h: 900, label: '16:9 宽图 (触发 3:2 截断)', title: 'Cyber Horizon' },
  { id: 6, w: 800, h: 1100, label: '8:11 竖图', title: 'Botanical Glass' },
  { id: 7, w: 1080, h: 1350, label: '4:5 人像', title: 'Velvet Studio' },
  { id: 8, w: 1200, h: 800, label: '3:2 宽图', title: 'Nordic Fjord' },
  { id: 9, w: 720, h: 1280, label: '9:16 视频封面', title: 'Midnight Drift' },
  { id: 10, w: 960, h: 1080, label: '8:9 微竖图', title: 'Amber Mist' },
  { id: 11, w: 1300, h: 920, label: '1.41:1 宽图', title: 'Coral Reef' },
  { id: 12, w: 840, h: 1120, label: '3:4 竖图', title: 'Prism Gallery' },
  { id: 13, w: 1100, h: 1100, label: '1:1 方图', title: 'Mono Geometry' },
  { id: 14, w: 900, h: 1450, label: '超竖海报', title: 'Sakura Night' },
  { id: 15, w: 1500, h: 850, label: '超宽帧', title: 'Horizon Frame' },
  { id: 16, w: 900, h: 1000, label: '9:10 轻竖图', title: 'Matcha Zen' },
  { id: 17, w: 1080, h: 1440, label: '3:4 海报', title: 'Cobalt Wave' },
  { id: 18, w: 1200, h: 1050, label: '8:7 微横图', title: 'Terracotta Sun' },
  { id: 19, w: 820, h: 1230, label: '2:3 竖拍', title: 'Aurora Light' },
  { id: 20, w: 1400, h: 980, label: '10:7 横拍', title: 'Golden Bridge' },
  { id: 21, w: 950, h: 1180, label: '4:5 杂志图', title: 'Lavender Field' },
  { id: 22, w: 1150, h: 860, label: '4:3 风景', title: 'Glacier Lake' },
  { id: 23, w: 880, h: 1320, label: '2:3 建筑', title: 'Brutalist Light' },
  { id: 24, w: 1000, h: 920, label: '近方图', title: 'Synthwave Pulse' },
]

const AUTHORS = [
  'Kira.lens',
  'MomoStudio',
  'PixelArchive',
  'PixelNoir',
  'SoraFilms',
  'VeloArt',
  'LuminaLab',
  'NekoVisual',
]

export const MOCK_CURRENT_UID = 10001

export interface RawApiPostItem {
  user: {
    uid: number
    username: string
    ended_at?: string | null
    closed_at?: string | null
  }
  post: {
    id: number
    uid: number
    title: string
    type: number // 1=image, 0=video
    media: string
    thumbnail?: string
    pic_width?: string
    pic_height?: string
    width?: number
    height?: number
    price: number
    is_pay?: boolean
    free_for_sub?: number
    aspectLabel?: string
  }
}

const futureDate = new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString()

/**
 * 动态按需生成任意索引的帖子（真正支持无限加载，不设固定 360 条上限！）
 */
function buildRawPost(idx: number): RawApiPostItem {
  const id = 1000 + idx + 1
  const preset = PRESETS[(idx * 7 + Math.floor(idx / 5)) % PRESETS.length]
  const fileNum = String(preset.id).padStart(2, '0')
  const url = `/mock-media/photo-${fileNum}.svg`
  const isVideo = idx % 5 === 2
  const isMe = idx % 11 === 0
  const hasPrice = !isMe && idx % 6 === 3
  const isPay = hasPrice && idx % 18 === 3
  const isSubscribed = idx % 4 === 0
  const uid = isMe ? MOCK_CURRENT_UID : 20000 + (idx % 40)

  return {
    user: {
      uid,
      username: AUTHORS[idx % AUTHORS.length],
      ended_at: isSubscribed ? futureDate : null,
      closed_at: null,
    },
    post: {
      id,
      uid,
      title: `${preset.title} #${idx + 1}`,
      type: isVideo ? 0 : 1,
      media: isVideo ? `${url},/mock-media/video-${fileNum}.mp4` : `${url},${url}`,
      thumbnail: url,
      pic_width: `${preset.w}:1`,
      pic_height: `${preset.h}:1`,
      width: preset.w,
      height: preset.h,
      price: hasPrice ? (idx % 3 === 0 ? 120 : 50) : 0,
      is_pay: isPay,
      free_for_sub: idx % 2 === 0 ? 1 : 2,
      aspectLabel: preset.label,
    },
  }
}

/**
 * 1:1 模拟后端无限分页 getPostsByTag({ page_num, records, id })
 * 每次均稳定返回 records 条新数据，支持真正无限滚动测试
 */
export async function getMockPostsByTag({
  page_num,
  records = 20,
  simulatedDelayMs = 750,
}: {
  page_num: number
  records?: number
  id?: number
  simulatedDelayMs?: number
}): Promise<{ posts: RawApiPostItem[] }> {
  if (simulatedDelayMs > 0) {
    const jitter = Math.round((Math.random() - 0.5) * Math.min(200, simulatedDelayMs * 0.25))
    await new Promise((resolve) => setTimeout(resolve, Math.max(80, simulatedDelayMs + jitter)))
  }
  const start = (page_num - 1) * records
  const posts = Array.from({ length: records }, (_, i) => buildRawPost(start + i))
  return { posts }
}

const MP4_REGEX = /\.mp4(\?.*)?$/i

export function formatRawPosts(posts: RawApiPostItem[]): FormatterListItem[] {
  return posts.map(({ post, user }) => ({
    ...user,
    ...post,
    media:
      post.type === 1 && typeof post.media === 'string'
        ? post.media.split(',')
        : post.media.split(',').length > 1
          ? [post.media.split(',').find((item: string) => MP4_REGEX.test(item)) || '']
          : [post.media],
  }))
}
