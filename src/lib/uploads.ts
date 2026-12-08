import { getToken } from '@/lib/auth'

// Webhook do n8n que grava a imagem no bucket público do MinIO e devolve a URL.
// Só aceita requisições com o token de login da aplicação.
// O n8n registra este webhook com o ID do workflow no caminho (confirmado: sem login responde 401).
export const GBP_UPLOAD_URL = 'https://nnwb.example.com/webhook/gbpUploadImage01/webhook/gbp-upload'

export const GBP_IMAGE_TYPES = ['image/jpeg'] as const
export const GBP_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export function validateGbpImage(file: { type: string; size: number }): string | null {
  if (!(GBP_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Envie uma imagem JPEG. Ela é necessária para a geotag.'
  if (file.size > GBP_IMAGE_MAX_BYTES) return 'A imagem precisa ter no máximo 5 MB.'
  if (file.size === 0) return 'O arquivo está vazio.'
  return null
}

export function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

// Envia a imagem e devolve a URL pública. Lança erro com mensagem legível em caso de falha.
export async function uploadGbpImage(file: File, locationId: number): Promise<string> {
  const problem = validateGbpImage(file)
  if (problem) throw new Error(problem)
  const token = getToken()
  if (!token) throw new Error('Sua sessão expirou. Entre de novo para enviar a imagem.')

  const data = toBase64(await file.arrayBuffer())
  const res = await fetch(GBP_UPLOAD_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ filename: file.name, contentType: file.type, data, locationId }),
  })
  if (res.status === 401 || res.status === 403) throw new Error('Sem permissão para enviar a imagem. Entre de novo.')
  if (!res.ok) throw new Error('Não foi possível enviar a imagem. Tente novamente.')
  const body = (await res.json()) as { url?: string }
  if (!body.url || !/^https:\/\//.test(body.url)) throw new Error('Resposta inesperada do envio.')
  return body.url
}

// Webhook do n8n que baixa a foto de um post do Instagram do cliente, aplica a mesma geotag das
// imagens enviadas manualmente e grava no mesmo bucket público do GBP. Devolve a URL pública, a
// legenda original e o permalink. Só aceita posts de foto ligados ao cliente da localização
// (o n8n valida isso de novo no banco, não confia só no que o front manda).
export const GBP_INSTAGRAM_IMPORT_URL = 'https://nnwb.example.com/webhook/gbpInstagramImport01/webhook/gbp-instagram-import'

export async function importGbpPostFromInstagram(locationId: number, instagramPostId: number): Promise<{ url: string; caption: string; permalink: string }> {
  const token = getToken()
  if (!token) throw new Error('Sua sessão expirou. Entre de novo para importar o post.')

  const res = await fetch(GBP_INSTAGRAM_IMPORT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ locationId, instagramPostId }),
  })
  if (res.status === 401 || res.status === 403) throw new Error('Sem permissão para importar o post. Entre de novo.')
  if (res.status === 404) throw new Error('Esse post não foi encontrado ou não é uma foto (vídeos não são aceitos em postagens do Google Meu Negócio).')
  if (!res.ok) throw new Error('Não foi possível importar o post do Instagram. Tente novamente.')
  const body = (await res.json()) as { url?: string; caption?: string; permalink?: string }
  if (!body.url || !/^https:\/\//.test(body.url)) throw new Error('Resposta inesperada da importação.')
  return { url: body.url, caption: body.caption ?? '', permalink: body.permalink ?? '' }
}

// Webhook do n8n que grava fotos/vídeos de postagens no bucket público do MinIO (reaproveita o
// mesmo bucket das stories já sincronizadas) e devolve a URL. Mesma regra de login do upload GBP.
// Envia o arquivo direto como multipart/form-data (sem base64) — o n8n aceita até 400 MB por
// arquivo nesse caminho (N8N_FORMDATA_FILE_SIZE_MAX), bem acima do antigo limite de ~12 MB que o
// base64-dentro-de-JSON esbarrava no teto geral de payload do n8n.
export const SOCIAL_UPLOAD_URL = 'https://nnwb.example.com/webhook/socialUploadMedia01/webhook/social-upload-media'

export const SOCIAL_MEDIA_TYPES = ['image/jpeg', 'image/png', 'video/mp4', 'video/quicktime'] as const

// Limites reais da Meta (confirmados na documentação oficial, não inventados):
// foto Instagram até 8 MB, foto Facebook até 4 MB, Stories em vídeo até 100 MB,
// Reels/vídeo com Instagram envolvido até 300 MB. A Meta aceita vídeo só-Facebook até 1 GB, mas
// o upload do nosso sistema aguenta até ~400 MB (N8N_FORMDATA_FILE_SIZE_MAX, testado ao vivo com
// um arquivo de 280 MB) — por isso o teto de vídeo só-Facebook fica em 380 MB, não 1 GB, pra não
// prometer um tamanho que o upload não entrega.
const MB = 1024 * 1024
export const SOCIAL_IMAGE_MAX_BYTES_INSTAGRAM = 8 * MB
export const SOCIAL_IMAGE_MAX_BYTES_FACEBOOK = 4 * MB
export const SOCIAL_VIDEO_MAX_BYTES_STORIES = 100 * MB
export const SOCIAL_VIDEO_MAX_BYTES_INSTAGRAM = 300 * MB
export const SOCIAL_VIDEO_MAX_BYTES_FACEBOOK_ONLY = 380 * MB

export interface SocialMediaContext {
  networks: ('instagram' | 'facebook')[]
  contentType: 'feed' | 'reels' | 'stories'
}

export function socialMediaMaxBytes(isVideo: boolean, context: SocialMediaContext): number {
  const hasInstagram = context.networks.includes('instagram')
  if (!isVideo) return context.networks.includes('facebook') ? SOCIAL_IMAGE_MAX_BYTES_FACEBOOK : SOCIAL_IMAGE_MAX_BYTES_INSTAGRAM
  if (context.contentType === 'stories') return SOCIAL_VIDEO_MAX_BYTES_STORIES
  return hasInstagram ? SOCIAL_VIDEO_MAX_BYTES_INSTAGRAM : SOCIAL_VIDEO_MAX_BYTES_FACEBOOK_ONLY
}

export function validateSocialMedia(file: { type: string; size: number }, context: SocialMediaContext): string | null {
  if (!(SOCIAL_MEDIA_TYPES as readonly string[]).includes(file.type)) return 'Envie uma imagem (JPEG/PNG) ou um vídeo (MP4).'
  if (file.size === 0) return 'O arquivo está vazio.'
  const isVideo = file.type.startsWith('video/')
  const max = socialMediaMaxBytes(isVideo, context)
  if (file.size > max) return `Esse formato aceita no máximo ${Math.round(max / MB)} MB (o arquivo tem ${Math.round(file.size / MB)} MB).`
  return null
}

// Envia a imagem/vídeo direto (multipart) e devolve a URL pública + o tipo de mídia. Lança erro
// com mensagem legível em caso de falha.
export async function uploadSocialMedia(file: File, context: SocialMediaContext): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const problem = validateSocialMedia(file, context)
  if (problem) throw new Error(problem)
  const token = getToken()
  if (!token) throw new Error('Sua sessão expirou. Entre de novo para enviar o arquivo.')

  const form = new FormData()
  form.append('file', file, file.name)
  const res = await fetch(SOCIAL_UPLOAD_URL, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form })
  if (res.status === 401 || res.status === 403) throw new Error('Sem permissão para enviar o arquivo. Entre de novo.')
  if (!res.ok) {
    const body = await res.json().catch(() => null) as { error?: string } | null
    throw new Error(body?.error && body.error !== 'unauthorized' ? body.error : 'Não foi possível enviar o arquivo. Tente novamente.')
  }
  const body = (await res.json()) as { url?: string }
  if (!body.url || !/^https:\/\//.test(body.url)) throw new Error('Resposta inesperada do envio.')
  return { url: body.url, mediaType: file.type.startsWith('video/') ? 'video' : 'image' }
}
