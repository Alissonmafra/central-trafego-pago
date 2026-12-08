// Texto das avaliações em português. O Google traduz avaliações e acrescenta o original em inglês
// depois do marcador "(Translated by Google)". Usamos só a versão em português.
const MARKER = /\(translated by google\)/i

export function ptText(comment: string | null | undefined): string | null {
  if (!comment) return null
  const pt = comment.split(MARKER)[0].trim()
  return pt.length > 0 ? pt : null
}

// Palavras comuns em inglês que ainda aparecem em avaliações sem tradução.
export const ENGLISH_STOPWORDS = ['the', 'and', 'was', 'for', 'that', 'with', 'because', 'but', 'you', 'very', 'best', 'excellent', 'service', 'place', 'great', 'good', 'nice', 'this', 'have', 'they', 'what', 'when', 'would', 'could', 'there', 'their', 'from', 'just', 'like', 'really', 'highly', 'recommend', 'translated', 'original', 'google', 'not', 'are', 'had', 'very', 'also', 'app', 'car', 'driver', 'late', 'cancel', 'dog', 'coffee', 'ride', 'rides', 'time', 'minute', 'minutes', 'Saturday', 'night']

// Texto da avaliação em português: a versão que o Google já traz, ou a tradução por IA salva.
export function reviewPt(r: { comment: string | null; comment_pt?: string | null }): string | null {
  return ptText(r.comment) ?? (r.comment_pt && r.comment_pt.trim() ? r.comment_pt.trim() : null)
}

export function foldAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
