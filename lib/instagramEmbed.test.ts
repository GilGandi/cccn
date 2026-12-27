import { describe, expect, it } from 'vitest'
import { alturaDoEmbed, midiaRecortavel } from './instagramEmbed'

describe('alturaDoEmbed', () => {
  it('lê a altura de mensagem em texto ou objeto', () => {
    expect(alturaDoEmbed('{"type":"MEASURE","details":{"height":711.2}}')).toBe(712)
    expect(alturaDoEmbed({ type: 'MEASURE', details: { height: 500 } })).toBe(500)
  })

  it('ignora outras mensagens, JSON inválido e alturas absurdas', () => {
    expect(alturaDoEmbed('{"type":"LOADING"}')).toBeNull()
    expect(alturaDoEmbed('não é json')).toBeNull()
    expect(alturaDoEmbed(null)).toBeNull()
    expect(alturaDoEmbed({ type: 'MEASURE' })).toBeNull()
    expect(alturaDoEmbed({ type: 'MEASURE', details: { height: '500' } })).toBeNull()
    expect(alturaDoEmbed({ type: 'MEASURE', details: { height: 0 } })).toBeNull()
    expect(alturaDoEmbed({ type: 'MEASURE', details: { height: 99999 } })).toBeNull()
  })
})

describe('midiaRecortavel', () => {
  it('aceita mídia vertical, com ou sem a linha de curtidas', () => {
    expect(midiaRecortavel(708, 400)).toBe(true)
    expect(midiaRecortavel(533, 260)).toBe(true)
    expect(midiaRecortavel(708 - 24, 400)).toBe(true)
  })

  it('recusa mídia horizontal ou quadrada, em que a barra cobre o vídeo', () => {
    expect(midiaRecortavel(508, 400)).toBe(false)
    expect(midiaRecortavel(608, 400)).toBe(false)
    expect(midiaRecortavel(708, 0)).toBe(false)
  })
})
