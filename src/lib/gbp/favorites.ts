// Favoritos do seletor de local (doc 24, §2.1): só existe no navegador, não há coluna no banco ainda.
const KEY = 'gbp_favorite_locations'

function read(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY)
    return new Set(raw ? (JSON.parse(raw) as string[]) : [])
  } catch {
    return new Set()
  }
}

function write(set: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set]))
  } catch {
    // armazenamento indisponível (modo privado, etc.): favorito não persiste, mas a tela continua funcionando.
  }
}

export function getFavoriteIds(): Set<string> {
  return read()
}

export function toggleFavoriteId(id: string): Set<string> {
  const set = read()
  if (set.has(id)) set.delete(id)
  else set.add(id)
  write(set)
  return set
}
