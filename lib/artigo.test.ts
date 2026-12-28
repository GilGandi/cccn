import { describe, test, expect } from 'vitest'
import { prisma, ID, ID2 } from '@/test/mocks'
import { dataExtenso, idsDeImagens, minutosDeLeitura, resumir, slugify } from './artigo'
import { artigosPublicados } from './artigosPublicos'
import { getEmbedUrl } from './embedUrl'
import { cleanArtigo, cleanRich, toSafeArticleHtml, toSafeHtml } from './richtext'

const IMG = `/api/palavras/imagens/${ID}`

test('slugify tira acentos e símbolos e nunca fica vazio', () => {
  expect(slugify('  Fé, Graça & Coração!  ')).toBe('fe-graca-coracao')
  expect(slugify('🙏')).toBe('artigo')
  expect(slugify('a'.repeat(79) + ' b')).toBe('a'.repeat(79))
})

test('leitura, resumo e data', () => {
  expect(minutosDeLeitura('')).toBe(1)
  expect(minutosDeLeitura('palavra '.repeat(1000))).toBe(5)
  expect(resumir('curto')).toBe('curto')
  expect(resumir('uma frase, bem comprida', 12)).toBe('uma frase…')
  expect(dataExtenso('2026-03-01')).toBe('1 de março de 2026')
})

test('idsDeImagens junta texto e capa sem repetir', () => {
  expect(idsDeImagens(`<img src="${IMG}"><img src="${IMG}">`, `/api/palavras/imagens/${ID2}`, null)).toEqual([ID, ID2])
})

describe('texto do artigo', () => {
  test('mantém imagens do painel e linha divisória; remove imagens de fora, scripts e fonte', () => {
    const html = cleanArtigo(`<p style="font-family:Arial;color:#c8b99a">oi<script>x</script></p><hr><img src="${IMG}" alt="Culto" onerror="x()"><img src="https://evil.com/a.png"><img src="${IMG}/../../x">`)!
    expect(html).toBe(`<p style="color:#c8b99a">oi</p><hr /><img src="${IMG}" alt="Culto" />`)
  })
  test('artigo só com imagem é válido; vazio e tipo errado viram null', () => {
    expect(cleanArtigo(`<img src="${IMG}" alt="">`)).toContain(IMG)
    expect(cleanArtigo('<p></p>')).toBeNull()
    expect(cleanArtigo(3)).toBeNull()
  })
  test('na exibição a imagem vira figura, com legenda só quando há texto (escapado)', () => {
    expect(toSafeArticleHtml(`<img src="${IMG}" alt="">`)).not.toContain('figcaption')
    expect(toSafeArticleHtml(`<img src="${IMG}" alt="a &lt;b&gt; &quot;c&quot;">`)).toContain('<figcaption>a &lt;b&gt; &quot;c&quot;</figcaption></figure>')
    expect(toSafeArticleHtml(null)).toBe('')
    expect(toSafeArticleHtml('simples')).toBe('<p>simples</p>')
  })
  test('os demais textos do site continuam sem imagens', () => {
    expect(toSafeHtml(`<p>a</p><img src="${IMG}">`)).toBe('<p>a</p>')
    expect(cleanRich(`<p>a</p><hr><img src="${IMG}">`)).toBe('<p>a</p>')
  })
})

test('artigosPublicados usa o resumo escrito ou o começo do texto', async () => {
  const base = { id: ID, titulo: 'T', capaUrl: null, categoria: null, pregador: null, data: new Date() }
  prisma.palavra.findMany.mockResolvedValue([{ ...base, slug: 'a', resumo: 'R', conteudo: '<p>x</p>' }, { ...base, slug: 'b', resumo: null, conteudo: '<p>começo</p>' }])
  expect((await artigosPublicados(3)).map(a => a.resumo)).toEqual(['R', 'começo'])
  expect(prisma.palavra.findMany.mock.calls[0][0].where).toMatchObject({ publicado: true, tipo: 'artigo' })
})

test.each([
  ['https://www.youtube.com/watch?v=abcdefgh', 'https://www.youtube-nocookie.com/embed/abcdefgh'],
  ['https://youtu.be/abcdefgh', 'https://www.youtube-nocookie.com/embed/abcdefgh'],
  ['https://vimeo.com/12345', 'https://player.vimeo.com/video/12345'],
  ['https://instagram.com/reel/abc/', 'https://www.instagram.com/reel/abc/'],
  ['http://youtu.be/abcdefgh', undefined],
  ['nada', undefined],
])('getEmbedUrl %s', (url, esperado) => { expect(getEmbedUrl(url)?.url).toBe(esperado) })
