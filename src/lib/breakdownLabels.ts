/** Rótulos em português pros valores brutos que a Meta devolve nos breakdowns. */

export const GENDER_LABELS: Record<string, string> = {
  male: 'Masculino',
  female: 'Feminino',
  unknown: 'Não identificado',
}

export const PLATFORM_LABELS: Record<string, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  audience_network: 'Audience Network',
  messenger: 'Messenger',
  unknown: 'Não identificado',
}

export const POSITION_LABELS: Record<string, string> = {
  feed: 'Feed',
  facebook_reels: 'Reels (Facebook)',
  facebook_reels_overlay: 'Overlay de Reels (Facebook)',
  facebook_profile_feed: 'Feed do perfil (Facebook)',
  facebook_stories: 'Stories (Facebook)',
  instagram_reels: 'Reels (Instagram)',
  instagram_stories: 'Stories (Instagram)',
  instagram_profile_feed: 'Feed do perfil (Instagram)',
  instagram_explore: 'Explorar (Instagram)',
  instagram_explore_grid_home: 'Grade do Explorar (Instagram)',
  instagram_profile_reels: 'Reels do perfil (Instagram)',
  instream_video: 'Vídeo in-stream',
  marketplace: 'Marketplace',
  right_hand_column: 'Coluna lateral',
  search: 'Busca',
  video_feeds: 'Feed de vídeos',
  story: 'Stories',
  status: 'Status',
  not_applicable: 'Não aplicável',
  unknown: 'Não identificado',
}

export function genderLabel(v: string): string {
  return GENDER_LABELS[v] ?? v
}
export function platformLabel(v: string): string {
  return PLATFORM_LABELS[v] ?? v
}
export function positionLabel(v: string): string {
  return POSITION_LABELS[v] ?? v
}
