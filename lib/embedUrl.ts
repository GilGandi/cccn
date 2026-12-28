/** Link de vídeo ou publicação → endereço de incorporação (YouTube, Vimeo, Instagram). */
export function getEmbedUrl(rawUrl: string): { url: string; isInstagram: boolean } | null {
  try {
    const url = new URL(rawUrl)
    if (url.protocol !== 'https:') return null

    if (['www.youtube.com', 'youtube.com', 'youtu.be', 'www.youtu.be', 'm.youtube.com'].includes(url.hostname)) {
      const videoId = url.hostname.includes('youtu.be')
        ? url.pathname.split('/').filter(Boolean)[0]
        : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]
      if (videoId && /^[\w-]{6,20}$/.test(videoId)) {
        return { url: `https://www.youtube-nocookie.com/embed/${videoId}`, isInstagram: false }
      }
    }

    if (['vimeo.com', 'www.vimeo.com'].includes(url.hostname)) {
      const videoId = url.pathname.match(/^\/(?:video\/)?(\d+)/)?.[1]
      if (videoId) return { url: `https://player.vimeo.com/video/${videoId}`, isInstagram: false }
    }

    if (['www.instagram.com', 'instagram.com'].includes(url.hostname)) {
      const match = url.pathname.match(/^\/(p|reel|tv)\/([\w-]+)/)
      if (match) return { url: `https://www.instagram.com/${match[1]}/${match[2]}/`, isInstagram: true }
    }
  } catch {
    return null
  }
  return null
}
