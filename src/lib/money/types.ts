export type Category = 'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other'

export const CATEGORIES: readonly Category[] = [
  'stay',
  'food',
  'transport',
  'activities',
  'shopping',
  'other',
]

export type Member = {
  id: string
  name: string
  joinedAt: string
  leftAt: string | null
  role: 'admin' | 'member'
}

/** amount is integer paise */
export type Share = { memberId: string; amount: number }

export type Expense = {
  id: string
  amount: number
  paidBy: string
  spentOn: string // YYYY-MM-DD (trip-local, Asia/Kolkata)
  category: Category
  isFixed: boolean
  shares: Share[]
}

/** `from` pays `to` `amount` paise */
export type Transfer = { from: string; to: string; amount: number }
