import { Mic, Send, Square } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { uint8ArrayToBase64 } from '../lib/base64.ts'
import { cn } from '../lib/utils.ts'
import type { LanguageCode } from '../shared/types.ts'
import { Card } from './ui/card.tsx'

export interface VoiceBarProps {
  language: LanguageCode
  activeSymbol?: string
  busy: boolean
  onSubmitText: (text: string) => void
  onSubmitAudio: (audioBase64: string, format: 'webm') => void
  onError: (message: string) => void
}

export function VoiceBar({
  language,
  activeSymbol,
  busy,
  onSubmitText,
  onSubmitAudio,
  onError,
}: VoiceBarProps) {
  const [command, setCommand] = useState('')
  const [recording, setRecording] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const streamRef = useRef<MediaStream | null>(null)
  const holdingRef = useRef(false)

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const trimmed = command.trim()
    if (!trimmed || busy) return
    onSubmitText(trimmed)
    setCommand('')
  }

  const stopRecording = () => {
    holdingRef.current = false
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      const rec = recorderRef.current
      recorderRef.current = null
      setRecording(false)
      rec.stop()
      return
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop())
      streamRef.current = null
    }
    setRecording(false)
  }

  const startRecording = async () => {
    if (recording || busy) return
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onError('Browser microphone unavailable — type a Voice Intent below.')
      return
    }
    holdingRef.current = true
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!holdingRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = ev => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        stream.getTracks().forEach(track => track.stop())
        streamRef.current = null
        if (blob.size > 0) {
          const base64 = uint8ArrayToBase64(new Uint8Array(await blob.arrayBuffer()))
          onSubmitAudio(base64, 'webm')
        }
      }
      recorderRef.current = recorder
      recorder.start()
      setRecording(true)
    } catch {
      holdingRef.current = false
      onError('Microphone permission denied — type a Voice Intent instead.')
    }
  }

  const placeholder =
    language === 'id'
      ? `Contoh: "Beli ${activeSymbol ?? 'SOL'} 150 dolar" atau "Alert +3%"`
      : `Try: "Long ${activeSymbol ?? 'SOL'} $150" or "Alert +3%"`

  return (
    <Card className="p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-neutral-900">Voice Intent Agent</span>
        <span className="text-[10.5px] text-neutral-500">
          {recording ? 'Hold & speak — release to parse...' : 'Hold mic or type · Confirm Gate'}
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onPointerDown={e => {
            e.preventDefault()
            void startRecording()
          }}
          onPointerUp={() => stopRecording()}
          onPointerCancel={() => stopRecording()}
          onPointerLeave={() => {
            if (recording) stopRecording()
          }}
          onKeyDown={e => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault()
              void startRecording()
            }
          }}
          onKeyUp={e => {
            if (e.key === ' ' || e.key === 'Enter') {
              e.preventDefault()
              stopRecording()
            }
          }}
          aria-label={recording ? 'Release to send Voice Intent' : 'Hold to speak Voice Intent'}
          title="Hold to speak Voice Intent"
          className={cn(
            'inline-flex h-9 w-9 shrink-0 select-none touch-none items-center justify-center rounded-full border transition cursor-pointer disabled:opacity-50',
            recording
              ? 'border-red-500 bg-red-600 text-white animate-pulse'
              : 'border-neutral-200 bg-neutral-950 text-white hover:bg-neutral-800',
          )}
        >
          {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-4 w-4" />}
        </button>

        <input
          type="text"
          value={command}
          disabled={busy || recording}
          onChange={e => setCommand(e.target.value)}
          placeholder={placeholder}
          aria-label="Quick Voice Intent input"
          className="h-9 min-w-0 flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 text-xs text-neutral-950 placeholder:text-neutral-400 focus:border-neutral-900 focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={busy || recording || !command.trim()}
          aria-label="Send Voice Intent"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white transition hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </Card>
  )
}
