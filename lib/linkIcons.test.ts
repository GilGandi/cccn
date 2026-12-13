import { describe, test, expect } from 'vitest'
import { iconifyUrl, normalizarIcone, resolverIcone, normalizarUrlLink } from './linkIcons'

test('iconifyUrl monta a URL só para nomes válidos', () => {
  expect(iconifyUrl('simple-icons:instagram')).toBe('https://api.iconify.design/simple-icons/instagram.svg')
  expect(iconifyUrl('lucide:mail')).toBe('https://api.iconify.design/lucide/mail.svg')
  expect(iconifyUrl('../etc:passwd')).toBeNull()
  expect(iconifyUrl('semdoispontos')).toBeNull()
})

describe('normalizarIcone', () => {
  test('vazio ou null significa automático', () => {
    expect(normalizarIcone('')).toBeNull()
    expect(normalizarIcone(null)).toBeNull()
  })
  test('nome Iconify é normalizado para minúsculas', () => {
    expect(normalizarIcone('  Lucide:Heart ')).toBe('lucide:heart')
  })
  test('URL https é aceita; http, credenciais e lixo não', () => {
    expect(normalizarIcone('https://x.com/i.png')).toBe('https://x.com/i.png')
    expect(normalizarIcone('http://x.com/i.png')).toBeUndefined()
    expect(normalizarIcone('https://a:b@x.com/i.png')).toBeUndefined()
    expect(normalizarIcone('https://x.com/' + 'a'.repeat(500))).toBeUndefined()
    expect(normalizarIcone(42)).toBeUndefined()
    expect(normalizarIcone('<script>')).toBeUndefined()
  })
})

describe('resolverIcone', () => {
  test('detecta a rede pelo domínio, com ou sem www e subdomínios', () => {
    expect(resolverIcone('https://www.instagram.com/cccn')).toEqual({ kind: 'mask', src: 'https://api.iconify.design/simple-icons/instagram.svg' })
    expect(resolverIcone('https://wa.me/5549')).toEqual({ kind: 'mask', src: 'https://api.iconify.design/simple-icons/whatsapp.svg' })
    expect(resolverIcone('https://m.youtube.com/watch')).toEqual({ kind: 'mask', src: 'https://api.iconify.design/simple-icons/youtube.svg' })
  })
  test('mailto e tel usam ícones próprios', () => {
    expect(resolverIcone('mailto:a@b.com').kind).toBe('mask')
    expect(resolverIcone('tel:123')).toEqual({ kind: 'mask', src: 'https://api.iconify.design/lucide/phone.svg' })
  })
  test('ícone escolhido pelo admin tem prioridade', () => {
    expect(resolverIcone('https://instagram.com', 'lucide:star')).toEqual({ kind: 'mask', src: 'https://api.iconify.design/lucide/star.svg' })
    expect(resolverIcone('https://instagram.com', 'https://x.com/i.png')).toEqual({ kind: 'img', src: 'https://x.com/i.png' })
  })
  test('domínio desconhecido ou URL inválida usa o genérico', () => {
    expect(resolverIcone('https://cccn.com.br')).toEqual({ kind: 'generic' })
    expect(resolverIcone('lixo')).toEqual({ kind: 'generic' })
    expect(resolverIcone('https://notinstagram.com')).toEqual({ kind: 'generic' })
  })
})

describe('normalizarUrlLink', () => {
  test('sem esquema assume https', () => {
    expect(normalizarUrlLink('instagram.com/cccn')).toBe('https://instagram.com/cccn')
  })
  test('mantém http(s), mailto e tel', () => {
    expect(normalizarUrlLink(' http://x.com ')).toBe('http://x.com')
    expect(normalizarUrlLink('mailto:a@b.com')).toBe('mailto:a@b.com')
    expect(normalizarUrlLink('TEL:+55')).toBe('TEL:+55')
  })
  test('recusa esquemas perigosos, credenciais, host sem ponto e entradas inválidas', () => {
    expect(normalizarUrlLink('javascript:alert(1)')).toBeNull()
    expect(normalizarUrlLink('ftp://x.com')).toBeNull()
    expect(normalizarUrlLink('https://u:p@x.com')).toBeNull()
    expect(normalizarUrlLink('localhost')).toBeNull()
    expect(normalizarUrlLink('')).toBeNull()
    expect(normalizarUrlLink(null)).toBeNull()
    expect(normalizarUrlLink('x.com/' + 'a'.repeat(1000))).toBeNull()
  })
})
