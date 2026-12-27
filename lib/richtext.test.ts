import { describe, test, expect } from 'vitest'
import { looksLikeHtml, escapeHtml, plainToHtml, toEditorHtml } from './richtext-shared'
import { toSafeHtml, richToText, cleanRich } from './richtext'

describe('richtext-shared', () => {
  test('detecta HTML só pelas tags conhecidas', () => {
    expect(looksLikeHtml('<p>oi</p>')).toBe(true)
    expect(looksLikeHtml('linha<br>')).toBe(true)
    expect(looksLikeHtml('2 < 3 e 4 > 1')).toBe(false)
    expect(looksLikeHtml('texto simples')).toBe(false)
  })

  test('escapeHtml neutraliza caracteres especiais', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;')
  })

  test('plainToHtml separa parágrafos e preserva quebras de linha', () => {
    expect(plainToHtml('linha 1\r\nlinha 2\n\nparágrafo 2')).toBe('<p>linha 1<br>linha 2</p><p>parágrafo 2</p>')
    expect(plainToHtml('<b>')).toBe('<p>&lt;b&gt;</p>')
  })

  test('toEditorHtml mantém HTML e converte texto', () => {
    expect(toEditorHtml(null)).toBe('')
    expect(toEditorHtml('<p>x</p>')).toBe('<p>x</p>')
    expect(toEditorHtml('x')).toBe('<p>x</p>')
  })
})

describe('toSafeHtml: quebra de linha vira parágrafo', () => {
  test('Shift+Enter dentro do parágrafo gera parágrafos separados (mantendo o estilo)', () => {
    expect(toSafeHtml('<p style="text-align:center">a<br>b</p>')).toBe('<p style="text-align:center">a</p><p style="text-align:center">b</p>')
    expect(toSafeHtml('<p>a<br><br>b<br></p>')).toBe('<p>a</p><p>b</p>')
  })
  test('texto simples com quebra simples também separa; sem <br> nada muda', () => {
    expect(toSafeHtml('linha 1\nlinha 2')).toBe('<p>linha 1</p><p>linha 2</p>')
    expect(toSafeHtml('<p>um</p><p>dois</p>')).toBe('<p>um</p><p>dois</p>')
  })
  test('linhas em branco do editor e <br> no fim de títulos somem na exibição', () => {
    expect(toSafeHtml('<h2>Título<br></h2><p></p><p><br></p><p>&nbsp;</p><p>texto</p><p> </p>')).toBe('<h2>Título</h2><p>texto</p>')
  })
})

describe('toSafeHtml: texto corrido marcado como título', () => {
  test('título com linha em branco no meio ou longo demais vira parágrafo', () => {
    expect(toSafeHtml('<h3>um<br><br>dois</h3>')).toBe('<p>um</p><p>dois</p>')
    const longo = 'a'.repeat(201)
    expect(toSafeHtml(`<h2 style="text-align:center">${longo}</h2>`)).toBe(`<p style="text-align:center">${longo}</p>`)
  })
  test('títulos de verdade continuam títulos', () => {
    for (const h of ['<h2>Título</h2>', '<h3>linha 1<br>linha 2</h3>']) expect(toSafeHtml(h)).toBe(h.replace(/<br>/g, '<br />'))
    expect(toSafeHtml('<h3>Título<br><br></h3><p>texto</p>')).toBe('<h3>Título</h3><p>texto</p>')
  })
})

describe('toSafeHtml (XSS)', () => {
  test('remove scripts, handlers e javascript:', () => {
    const html = toSafeHtml('<p onclick="x()">oi<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:alert(1)">l</a></p>')
    expect(html).not.toMatch(/script|onclick|onerror|<img|javascript:/i)
    expect(html).toContain('oi')
  })

  test('links ganham target e rel seguros', () => {
    const html = toSafeHtml('<p><a href="https://x.com" target="_self">x</a></p>')
    expect(html).toContain('href="https://x.com"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('rel="noopener noreferrer nofollow"')
  })

  test('mantém apenas estilos permitidos', () => {
    const html = toSafeHtml('<p style="color:#ff0000;position:fixed;font-size:1.25em;background:url(x)">t</p>')
    expect(html).toContain('color:#ff0000')
    expect(html).toContain('font-size:1.25em')
    expect(html).not.toMatch(/position|background/)
  })

  test('fonte escolhida por texto é descartada: vale só a fonte do site', () => {
    const antigo = '<p><span style="font-family:var(--font-playfair), serif;color:#c8b99a">a</span></p><h2 style="font-family:Arial">b</h2>'
    const esperado = '<p><span style="color:#c8b99a">a</span></p><h2>b</h2>'
    expect(toSafeHtml(antigo)).toBe(esperado)
    expect(cleanRich(antigo)).toBe(esperado)
  })

  test('texto simples vira parágrafos escapados', () => {
    expect(toSafeHtml('a < b')).toBe('<p>a &lt; b</p>')
    expect(toSafeHtml('')).toBe('')
  })
})

test('richToText converte HTML em texto com quebras', () => {
  expect(richToText('<p>Olá &amp; bem-vindo</p><p>Linha<br>2</p>')).toBe('Olá & bem-vindo\nLinha\n2')
  expect(richToText('  simples  ')).toBe('simples')
  expect(richToText(null)).toBe('')
})

describe('cleanRich', () => {
  test('tipos inválidos e conteúdo vazio viram null', () => {
    expect(cleanRich(123)).toBeNull()
    expect(cleanRich('   ')).toBeNull()
    expect(cleanRich('<p></p>')).toBeNull()
    expect(cleanRich('<p><script>x</script></p>')).toBeNull()
  })

  test('sanitiza e respeita o limite sem deixar tag aberta', () => {
    const r = cleanRich('<p>' + 'a'.repeat(100) + '</p><p>fim</p>', 50)!
    expect(r.length).toBeLessThanOrEqual(57)
    expect(r.startsWith('<p>')).toBe(true)
    expect(r.endsWith('</p>')).toBe(true)
  })

  test('texto simples é aparado e cortado', () => {
    expect(cleanRich('  abcdef  ', 3)).toBe('abc')
  })
})

describe('cores ilegíveis no fundo escuro voltam ao branco padrão', () => {
  test('corIlegivel reconhece preto e tons escuros, e aceita a paleta do editor', async () => {
    const { corIlegivel, RICH_COLORS } = await import('./richtext-shared')
    for (const c of ['#000', '#000000', 'rgb(0, 0, 0)', 'black', '#1f1f1f', '#333333', 'rgba(0,0,0,1)']) expect(corIlegivel(c)).toBe(true)
    for (const c of RICH_COLORS) expect(corIlegivel(c)).toBe(false)
    expect(corIlegivel('#ffffff')).toBe(false)
  })

  test('preto colado do Word/Docs é removido na exibição e ao gravar', () => {
    expect(toSafeHtml('<p><span style="color:rgb(0, 0, 0)">a</span></p>')).toBe('<p><span>a</span></p>')
    expect(toSafeHtml('<p style="color:#000000;text-align:center">a</p>')).toBe('<p style="text-align:center">a</p>')
    expect(cleanRich('<p><span style="color:#111;font-size:1.25em">a</span></p>')).toBe('<p><span style="font-size:1.25em">a</span></p>')
    expect(toSafeHtml('<p><span style="color:#c8b99a">a</span></p>')).toContain('color:#c8b99a')
  })

  test('o editor abre o conteúdo antigo já sem o preto', () => {
    expect(toEditorHtml('<p><span style="color: rgb(0, 0, 0);">a</span></p>')).toBe('<p><span>a</span></p>')
  })
})
