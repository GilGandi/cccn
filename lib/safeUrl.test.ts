import { describe, test, expect } from 'vitest'
import { safeHref, safeExternalHref, safeImageSrc } from './safeUrl'

describe('safeHref', () => {
  test.each([
    'javascript:alert(1)', '  JavaScript:alert(1)', 'data:text/html,<script>', 'vbscript:x', 'file:///etc/passwd', 'ftp://x.com', 'qualquer coisa',
  ])('bloqueia %s', url => expect(safeHref(url)).toBe('#'))

  test('vazio, null e undefined viram #', () => {
    expect(safeHref('')).toBe('#')
    expect(safeHref(null)).toBe('#')
    expect(safeHref(undefined)).toBe('#')
  })

  test.each([
    ['https://cccn.com.br', 'https://cccn.com.br'],
    ['  http://x.com  ', 'http://x.com'],
    ['mailto:a@b.com', 'mailto:a@b.com'],
    ['tel:+5549999999999', 'tel:+5549999999999'],
    ['/agenda', '/agenda'],
    ['#contato', '#contato'],
  ])('permite %s', (url, esperado) => expect(safeHref(url)).toBe(esperado))
})

test('safeExternalHref só aceita https sem credenciais', () => {
  expect(safeExternalHref('https://x.com/a')).toBe('https://x.com/a')
  expect(safeExternalHref('http://x.com/a')).toBeNull()
  expect(safeExternalHref('https://u:p@x.com')).toBeNull()
  expect(safeExternalHref('/local')).toBeNull()
  expect(safeExternalHref(null)).toBeNull()
})

test('safeImageSrc aceita caminho local e https, recusa protocol-relative', () => {
  expect(safeImageSrc('/logo.png')).toBe('/logo.png')
  expect(safeImageSrc('//evil.com/x.png')).toBeNull()
  expect(safeImageSrc('https://cdn.x.com/a.png')).toBe('https://cdn.x.com/a.png')
  expect(safeImageSrc('http://cdn.x.com/a.png')).toBeNull()
  expect(safeImageSrc('data:image/png;base64,AAA')).toBeNull()
  expect(safeImageSrc(undefined)).toBeNull()
})
