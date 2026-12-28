import InstagramEmbed from '@/components/InstagramEmbed'
import { getEmbedUrl } from '@/lib/embedUrl'

/** Vídeo (YouTube/Vimeo) ou publicação do Instagram de uma palavra. */
export default function PalavraMedia({ videoUrl, titulo }: { videoUrl: string | null; titulo: string }) {
  const media = videoUrl ? getEmbedUrl(videoUrl) : null
  if (!media || !videoUrl) return null
  if (media.isInstagram) return <InstagramEmbed postUrl={media.url} href={videoUrl} title={titulo} />
  return (
    <div className="relative w-full overflow-hidden bg-black" style={{ aspectRatio: '16 / 9' }}>
      <iframe
        src={media.url}
        title={`Vídeo: ${titulo}`}
        className="absolute inset-0 h-full w-full border-0"
        loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  )
}
