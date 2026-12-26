export type AnyToVoidFunction = (...args: any[]) => void
export type NoneToVoidFunction = () => void

export interface FormatterListItem {
  id: number
  uid: number
  username?: string
  title?: string
  type: number // 1 = image, 0 = video
  media: string[]
  thumbnail?: string
  pic_width?: string
  pic_height?: string
  width?: number
  height?: number
  price: number
  is_pay?: boolean
  free_for_sub?: number // 1 = 订阅免费, 2 = 订阅仍需付费
  ended_at?: string | null
  closed_at?: string | null
  aspectLabel?: string
}
