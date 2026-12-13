import { describe, test, expect } from 'vitest'
import {
  isValidVideoUrl, isValidInstagramPostUrl, isValidPlaylistUrl, isValidMediaUrl, isValidMapsUrl,
  isValidSocialUrl, isValidHandle, isValidHexColor, isValidCuid,
} from './validators'

describe('vídeo', () => {
  test('aceita YouTube e Vimeo em https', () => {
    expect(isValidVideoUrl('https://www.youtube.com/watch?v=abc')).toBe(true)
    expect(isValidVideoUrl('https://youtu.be/abc')).toBe(true)
    expect(isValidVideoUrl('https://vimeo.com/123')).toBe(true)
  })
  test('recusa http, outros domínios e domínios parecidos', () => {
    expect(isValidVideoUrl('http://www.youtube.com/watch?v=abc')).toBe(false)
    expect(isValidVideoUrl('https://evil.com/youtube.com')).toBe(false)
    expect(isValidVideoUrl('https://youtube.com.evil.com/x')).toBe(false)
    expect(isValidVideoUrl('não é url')).toBe(false)
  })
})

test('post do Instagram só em /p, /reel ou /tv', () => {
  expect(isValidInstagramPostUrl('https://www.instagram.com/p/AbC_123/')).toBe(true)
  expect(isValidInstagramPostUrl('https://instagram.com/reel/xyz')).toBe(true)
  expect(isValidInstagramPostUrl('https://instagram.com/cccn')).toBe(false)
  expect(isValidInstagramPostUrl('https://instagram.com/p/abc/extra')).toBe(false)
  expect(isValidInstagramPostUrl('http://instagram.com/p/abc')).toBe(false)
})

test('playlist: Spotify e YouTube', () => {
  expect(isValidPlaylistUrl('https://open.spotify.com/playlist/1')).toBe(true)
  expect(isValidPlaylistUrl('https://music.youtube.com/playlist?list=1')).toBe(true)
  expect(isValidPlaylistUrl('https://deezer.com/playlist/1')).toBe(false)
})

test('mídia: qualquer https sem credenciais', () => {
  expect(isValidMediaUrl('https://cdn.exemplo.com/a.jpg')).toBe(true)
  expect(isValidMediaUrl('https://user:pass@cdn.exemplo.com/a.jpg')).toBe(false)
  expect(isValidMediaUrl('http://cdn.exemplo.com/a.jpg')).toBe(false)
  expect(isValidMediaUrl('javascript:alert(1)')).toBe(false)
})

test('maps: vazio é permitido; só domínios do Google', () => {
  expect(isValidMapsUrl('')).toBe(true)
  expect(isValidMapsUrl('https://maps.app.goo.gl/xyz')).toBe(true)
  expect(isValidMapsUrl('https://www.google.com/maps/place/x')).toBe(true)
  expect(isValidMapsUrl('https://bing.com/maps')).toBe(false)
})

test('redes sociais conferem o domínio da rede escolhida', () => {
  expect(isValidSocialUrl('', 'instagram')).toBe(true)
  expect(isValidSocialUrl('https://instagram.com/cccn', 'instagram')).toBe(true)
  expect(isValidSocialUrl('https://instagram.com/cccn', 'facebook')).toBe(false)
  expect(isValidSocialUrl('https://fb.com/cccn', 'facebook')).toBe(true)
  expect(isValidSocialUrl('https://www.tiktok.com/@cccn', 'tiktok')).toBe(true)
  expect(isValidSocialUrl('http://tiktok.com/@cccn', 'tiktok')).toBe(false)
})

test('handle, cor e cuid', () => {
  expect(isValidHandle('')).toBe(true)
  expect(isValidHandle('cccn.oficial_1')).toBe(true)
  expect(isValidHandle('@cccn')).toBe(false)
  expect(isValidHandle('a'.repeat(51))).toBe(false)

  expect(isValidHexColor('#C8b99A')).toBe(true)
  expect(isValidHexColor('#fff')).toBe(false)
  expect(isValidHexColor('c8b99a')).toBe(false)

  expect(isValidCuid('c' + 'a1'.repeat(12))).toBe(true)
  expect(isValidCuid('x' + 'a1'.repeat(12))).toBe(false)
  expect(isValidCuid('c123')).toBe(false)
  expect(isValidCuid(123 as unknown as string)).toBe(false)
})
