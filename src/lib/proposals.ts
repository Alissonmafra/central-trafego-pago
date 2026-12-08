export interface ProposalLine {
  serviceId: number
  title: string
  unitPrice: number
  quantity: number
  itemDiscountPct: number
}

export type DiscountType = 'none' | 'total' | 'item'

export interface ProposalInput {
  lines: ProposalLine[]
  discountType: DiscountType
  discountPct: number
  installments: number
}

export interface ProposalTotals {
  subtotal: number
  itemDiscount: number
  totalDiscount: number
  total: number
  installmentValue: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

// Calcula a proposta: desconto por item aplica antes; desconto total incide sobre o restante.
export function computeProposal(input: ProposalInput): ProposalTotals {
  const clampPct = (p: number) => Math.min(100, Math.max(0, Number.isFinite(p) ? p : 0))
  let subtotal = 0
  let itemDiscount = 0
  for (const line of input.lines) {
    const gross = line.unitPrice * Math.max(0, line.quantity)
    const discount = input.discountType === 'item' ? gross * (clampPct(line.itemDiscountPct) / 100) : 0
    subtotal += gross
    itemDiscount += discount
  }
  const afterItems = subtotal - itemDiscount
  const totalDiscount = input.discountType === 'total' ? afterItems * (clampPct(input.discountPct) / 100) : 0
  const total = afterItems - totalDiscount
  const n = Math.max(1, Math.min(24, Math.floor(input.installments) || 1))
  return {
    subtotal: round2(subtotal),
    itemDiscount: round2(itemDiscount),
    totalDiscount: round2(totalDiscount),
    total: round2(total),
    installmentValue: round2(total / n),
  }
}
