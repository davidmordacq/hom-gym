import { describe, expect, it } from 'vitest'
import { cardioTotals } from './analysis.js'
import { CARDIO_VIDEOS, cardioExerciseCount, doneCardioSession, findCardioVideo } from './cardioLibrary.js'
import { historyGroup, listHistory, sessionLine, weekProgress } from './history.js'
import { toQuickDraft, validateQuickLog } from './workout.js'

const now = new Date(2026, 11, 30, 19, 0)
const video = CARDIO_VIDEOS[0]
const seconds = (at) => at.split(':').reduce((total, n) => total * 60 + Number(n), 0)

describe('vídeos de cardio', () => {
  it('cada vídeo tiene enlace válido, id propio y ejercicios en orden dentro de su duración', () => {
    expect(new Set(CARDIO_VIDEOS.map((v) => v.id)).size).toBe(CARDIO_VIDEOS.length)
    for (const v of CARDIO_VIDEOS) {
      expect(v.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/)
      const times = v.parts.flatMap((p) => p.items).map((i) => seconds(i.at))
      expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true)
      expect(times.at(-1)).toBeLessThan(v.minutes * 60)
      expect(findCardioVideo(v.id)).toBe(v)
    }
  })

  it('el primer vídeo tiene 30 intervalos y 11 estiramientos', () => {
    expect(video.parts.map((p) => p.items.length)).toEqual([30, 11])
    expect(cardioExerciseCount(video)).toBe(41)
  })
})

describe('cardio hecho', () => {
  const done = doneCardioSession(video, { now })

  it('se guarda hoy con la duración del vídeo y tiene su filtro y su semana', () => {
    expect(done).toMatchObject({ type: 'cardio', status: 'done', date: '2026-12-30', durationMin: 36, cardioId: video.id })
    expect(historyGroup(done.type)).toBe('cardio')
    expect(listHistory([done], 'cardio')).toHaveLength(1)
    expect(listHistory([done], 'bike')).toHaveLength(0)
    expect(sessionLine(done, [], [])).toBe('36 min')
    expect(weekProgress({ plan: [], sessions: [done], today: now }).cardio).toEqual({ done: 1, planned: 0 })
  })

  it('al corregirlo no pierde de qué vídeo era', () => {
    const { session } = validateQuickLog({ ...toQuickDraft(done), durationMin: '30' }, { now })
    expect(session).toMatchObject({ id: done.id, type: 'cardio', cardioId: video.id, durationMin: 30 })
  })

  it('suma sesiones y minutos del periodo', () => {
    const skipped = { ...done, id: 'x', status: 'skipped' }
    expect(cardioTotals({ sessions: [done, skipped], from: '2026-12-01', to: '2026-12-31' })).toEqual({ count: 1, minutes: 36 })
    expect(cardioTotals({ sessions: [done], from: '2027-01-01', to: '2027-01-31' })).toEqual({ count: 0, minutes: 0 })
  })
})
