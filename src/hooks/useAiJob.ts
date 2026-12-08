import { useEffect, useRef, useState } from 'react'
import { createGbpAiJob, getGbpAiJob, getGbpAiJobs } from '@/lib/api'
import type { AiJobType, GbpAiJob } from '@/types'

// Dispara um pedido de IA na fila e acompanha até concluir. Retorna o resultado ou o erro.
export function useAiJob(onDone?: (job: GbpAiJob) => void) {
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  })
  const [jobId, setJobId] = useState<number | null>(null)
  const [job, setJob] = useState<GbpAiJob | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  useEffect(() => {
    if (jobId === null) return
    let cancelled = false
    const tick = async () => {
      try {
        const j = await getGbpAiJob(jobId)
        if (cancelled || !j) return
        setJob(j as unknown as GbpAiJob)
        if (j.status === 'done') onDoneRef.current?.(j as unknown as GbpAiJob)
        if (j.status === 'done' || j.status === 'error') return
        window.setTimeout(tick, 2500)
      } catch {
        if (!cancelled) setSubmitError('Não foi possível acompanhar o pedido. Atualize a página.')
      }
    }
    tick()
    return () => {
      cancelled = true
    }
  }, [jobId])

  // Pedido de IA: a fila grava a requisição e o job é localizado pelo maior id do local e tipo.
  async function start(locationId: number, type: AiJobType, payload: Record<string, unknown>) {
    setSubmitting(true)
    setSubmitError(null)
    setJob(null)
    try {
      await createGbpAiJob(locationId, type, payload)
      const latest = await getGbpAiJobs(locationId, type)
      setJobId(latest[0]?.id ?? null)
      setJob(latest[0] ?? null)
    } catch {
      setSubmitError('Não foi possível iniciar o pedido de IA. Tente novamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const running = submitting || (job !== null && (job.status === 'pending' || job.status === 'running'))
  return { start, job, running, error: submitError ?? (job?.status === 'error' ? job.error ?? 'A IA não conseguiu gerar o texto.' : null), reset: () => { setJob(null); setJobId(null) } }
}
