import { describe, expect, it } from 'vitest'

import { orderDayLabel } from './weekdays'

describe('orderDayLabel', () => {
  it('traduz o dia que vem em inglês', () => {
    expect(orderDayLabel('saturday')).toBe('Sábado')
    expect(orderDayLabel('Monday')).toBe('Segunda')
  })

  it('traduz o número do dia, com domingo = 0', () => {
    expect(orderDayLabel('0')).toBe('Domingo')
    expect(orderDayLabel('6')).toBe('Sábado')
  })

  it('aceita o dia em português, com ou sem acento e "-feira"', () => {
    expect(orderDayLabel('sábado')).toBe('Sábado')
    expect(orderDayLabel('SABADO')).toBe('Sábado')
    expect(orderDayLabel('terça-feira')).toBe('Terça')
    expect(orderDayLabel('sex')).toBe('Sexta')
  })

  it('devolve o texto com inicial maiúscula quando não reconhece', () => {
    expect(orderDayLabel('feriado')).toBe('Feriado')
  })
})
