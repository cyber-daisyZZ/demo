// 订阅到期状态判定工具函数

export const getSubscriptionStatus = (
  ended_at: string | null | undefined,
  closed_at: string | null | undefined
): 1 | 2 | 3 | null => {
  if (!ended_at) {
    return null
  }
  const now = new Date()
  const endedAt = new Date(ended_at)
  const diffDays = Math.ceil((endedAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))

  // 取消订阅，到期后 恢复状态
  if (closed_at && diffDays <= 0) {
    return null
  }

  if (diffDays <= 0) {
    return 1 // expired
  } else if (diffDays <= 7) {
    return 2 // expiring soon
  } else {
    return 3 // active
  }
}
