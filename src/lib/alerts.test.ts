import { describe, expect, it } from 'vitest'
import type { AnomalyRow } from '@/types'
import { ALERT_GROUPS, CATEGORY_LABEL, compareAlerts } from './alerts'

function alert(id: number, severity: AnomalyRow['severity'], date: string, resolved = false) {
  return { id, severity, date, resolved } as AnomalyRow
}

describe('compareAlerts', () => {
  it('abertos antes, depois Alta, Média, Baixa, e os mais novos primeiro', () => {
    const list = [
      alert(1, 'high', '2026-11-20', true),
      alert(2, 'low', '2026-11-23'),
      alert(3, 'medium', '2026-11-22'),
      alert(4, 'high', '2026-11-21'),
      alert(5, 'high', '2026-11-22'),
    ]
    expect([...list].sort(compareAlerts).map((a) => a.id)).toEqual([5, 4, 3, 2, 1])
  })
})

it('toda categoria de alerta tem cartão em Diagnósticos', () => {
  expect(ALERT_GROUPS.map((g) => g.category).sort()).toEqual(Object.keys(CATEGORY_LABEL).sort())
})
