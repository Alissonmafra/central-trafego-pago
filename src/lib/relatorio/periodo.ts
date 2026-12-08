// Período fechado do relatório avançado do GMN (link com ?from=&to=, usado no envio mensal).
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

/** ?from=AAAA-MM-DD&to=AAAA-MM-DD (envio mensal). Inválido ou ausente: sem período fechado. */
export function periodFromParams(from: string | null, to: string | null): { from: string; to: string; label: string } | null {
  const ok = (v: string | null) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v)
  if (!ok(from) || !ok(to) || from! > to!) return null
  const [fy, fm, fd] = from!.split('-').map(Number)
  const [ty, tm, td] = to!.split('-').map(Number)
  const lastDay = new Date(ty, tm, 0).getDate()
  const fullMonth = fd === 1 && fy === ty && fm === tm && td === lastDay
  const br = (v: string) => v.split('-').reverse().join('/')
  const label = fullMonth ? `${MONTHS[fm - 1].charAt(0).toUpperCase()}${MONTHS[fm - 1].slice(1)}/${fy}` : `${br(from!)} a ${br(to!)}`
  return { from: from!, to: to!, label }
}
