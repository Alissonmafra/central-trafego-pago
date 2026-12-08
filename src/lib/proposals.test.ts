import { describe, expect, it } from 'vitest'
import { computeProposal } from './proposals'

const line = (unitPrice: number, quantity = 1, itemDiscountPct = 0) => ({ serviceId: 1, title: 'x', unitPrice, quantity, itemDiscountPct })

describe('computeProposal', () => {
  it('soma os serviços pela quantidade', () => {
    const t = computeProposal({ lines: [line(500, 2), line(300)], discountType: 'none', discountPct: 0, installments: 1 })
    expect(t.subtotal).toBe(1300)
    expect(t.total).toBe(1300)
  })

  it('desconto por item incide só sobre o item', () => {
    const t = computeProposal({ lines: [line(1000, 1, 10), line(500)], discountType: 'item', discountPct: 0, installments: 1 })
    expect(t.itemDiscount).toBe(100)
    expect(t.total).toBe(1400)
  })

  it('desconto total é aplicado sobre o subtotal quando o tipo é total', () => {
    const t = computeProposal({ lines: [line(1000)], discountType: 'total', discountPct: 10, installments: 1 })
    expect(t.total).toBe(900)
    expect(t.totalDiscount).toBe(100)
  })

  it('ignora descontos de tipo diferente do escolhido e limita percentuais', () => {
    const t = computeProposal({ lines: [line(1000, 1, 50)], discountType: 'total', discountPct: 150, installments: 1 })
    expect(t.itemDiscount).toBe(0)
    expect(t.total).toBe(0)
  })

  it('parcelamento divide o total e arredonda para centavos', () => {
    const t = computeProposal({ lines: [line(1000)], discountType: 'none', discountPct: 0, installments: 3 })
    expect(t.installmentValue).toBe(333.33)
  })

  it('parcelas inválidas viram 1', () => {
    const t = computeProposal({ lines: [line(100)], discountType: 'none', discountPct: 0, installments: 0 })
    expect(t.installmentValue).toBe(100)
  })
})
