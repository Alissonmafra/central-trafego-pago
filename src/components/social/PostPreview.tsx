import { useState } from 'react'
import { Heart, Camera, Monitor, Smartphone, MoreHorizontal, Users, MessageCircle, Send, Bookmark, ThumbsUp } from 'lucide-react'
import type { SocialContentType, SocialPostNetwork } from '@/types'

export interface PostPreviewProps {
  network: SocialPostNetwork
  contentType: SocialContentType
  name: string
  caption: string
  mediaUrl: string | null
  mediaType: 'image' | 'video' | null
  coverUrl?: string | null
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}

function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </div>
  )
}

function Media({ mediaUrl, mediaType, className }: { mediaUrl: string | null; mediaType: 'image' | 'video' | null; className?: string }) {
  if (!mediaUrl) {
    return <div className={`flex items-center justify-center bg-muted text-xs text-muted-foreground ${className}`}>Sem mídia ainda</div>
  }
  if (mediaType === 'video') {
    return <video src={mediaUrl} className={`object-cover ${className}`} muted loop playsInline autoPlay />
  }
  return <img src={mediaUrl} alt="" className={`object-cover ${className}`} />
}

export default function PostPreview({ network, contentType, name, caption, mediaUrl, mediaType, coverUrl = null }: PostPreviewProps) {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile')
  const [showVideo, setShowVideo] = useState(false)
  const hasCover = mediaType === 'video' && contentType !== 'stories' && !!coverUrl
  const shownUrl = hasCover && !showVideo ? coverUrl : mediaUrl
  const shownType = hasCover && !showVideo ? 'image' : mediaType
  const vertical = contentType === 'stories' || contentType === 'reels'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Prévia</h3>
        <div className="inline-flex overflow-hidden rounded-md border text-xs">
          <button
            type="button"
            onClick={() => setDevice('mobile')}
            className={`inline-flex items-center gap-1 px-2 py-1 font-medium ${device === 'mobile' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
          >
            <Smartphone className="size-3.5" aria-hidden /> Mobile
          </button>
          <button
            type="button"
            onClick={() => setDevice('desktop')}
            className={`inline-flex items-center gap-1 border-l px-2 py-1 font-medium ${device === 'desktop' ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'}`}
          >
            <Monitor className="size-3.5" aria-hidden /> Desktop
          </button>
        </div>
      </div>

      {hasCover && (
        <button type="button" onClick={() => setShowVideo((v) => !v)} className="text-xs text-sky-600 hover:underline">
          {showVideo ? 'Ver a capa' : 'Ver o vídeo'}
        </button>
      )}

      <div className="flex justify-center rounded-lg border bg-muted/30 p-4">
        {vertical ? (
          <div
            className="overflow-hidden rounded-[20px] border bg-black shadow-sm"
            style={{ width: device === 'mobile' ? 190 : 260, aspectRatio: '9 / 16' }}
          >
            <div className="relative h-full w-full">
              <Media mediaUrl={shownUrl} mediaType={shownType} className="h-full w-full" />
              <div className="absolute inset-x-0 top-0 flex items-center gap-1.5 bg-gradient-to-b from-black/60 to-transparent p-2">
                <Avatar name={name} size={22} />
                <span className="truncate text-[11px] font-semibold text-white drop-shadow">{name}</span>
              </div>
              {contentType === 'reels' && caption && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-2">
                  <p className="line-clamp-2 text-[11px] text-white drop-shadow">{caption}</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full overflow-hidden rounded-lg border bg-background shadow-sm" style={{ maxWidth: device === 'mobile' ? 240 : 380 }}>
            <div className="flex items-center gap-2 p-2.5">
              <Avatar name={name} size={28} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold">{name}</p>
                <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  {network === 'instagram' ? <Camera className="size-2.5" aria-hidden /> : <Users className="size-2.5" aria-hidden />}
                  Agora
                </p>
              </div>
              <MoreHorizontal className="size-4 text-muted-foreground" aria-hidden />
            </div>
            <Media mediaUrl={shownUrl} mediaType={shownType} className="aspect-square w-full" />
            <div className="space-y-1.5 p-2.5">
              <div className="flex items-center justify-between text-muted-foreground">
                {network === 'instagram' ? (
                  <div className="flex items-center gap-2.5">
                    <Heart className="size-4" aria-hidden />
                    <MessageCircle className="size-4" aria-hidden />
                    <Send className="size-4" aria-hidden />
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <ThumbsUp className="size-4" aria-hidden />
                    <MessageCircle className="size-4" aria-hidden />
                  </div>
                )}
                {network === 'instagram' && <Bookmark className="size-4" aria-hidden />}
              </div>
              {caption && (
                <p className="line-clamp-3 text-[11px] leading-snug">
                  <span className="font-semibold">{name}</span> {caption}
                </p>
              )}
              {!caption && <p className="text-[11px] italic text-muted-foreground">Sem legenda</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
