import { useState } from 'react'
import { Send, Trash2, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { createPost } from '@/services/postService'
import { useToast } from '@/context/ToastContext'

export function PostComposer({ onCreated, communityId = '', communityName = '', profileUid = '', placeholder = 'Share something with your campus community...' }: { onCreated?: () => void; communityId?: string; communityName?: string; profileUid?: string; placeholder?: string }) {
  const { showToast } = useToast()
  const [body, setBody] = useState('')
  const [caption, setCaption] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const pushFiles = (next: File[]) => {
    const accepted = next.filter((file) => file.type.startsWith('image/') || file.type.startsWith('video/'))
    setFiles((current) => [...current, ...accepted].slice(0, 8))
  }

  const handleSubmit = async () => {
    if (!body.trim() && !files.length) return
    setBusy(true)
    setUploadProgress(0)
    try {
      await createPost({
        body,
        caption,
        files,
        communityId,
        communityName,
        profileUid,
        onUploadProgress: setUploadProgress,
      })
      setBody('')
      setCaption('')
      setFiles([])
      setUploadProgress(0)
      showToast('Post published', 'success')
      onCreated?.()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to publish post.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="space-y-4">
        <Input label="What is happening?" value={body} onChange={(event) => setBody(event.target.value)} placeholder={placeholder} />
        <Input label="Optional caption" value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Add context or a short note" />
        <div
          onDragOver={(event) => {
            event.preventDefault()
          }}
          onDrop={(event) => {
            event.preventDefault()
            pushFiles(Array.from(event.dataTransfer.files ?? []))
          }}
          className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4"
        >
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
            <UploadCloud className="h-4 w-4" />
            <span>Drag and drop media here or click to browse</span>
            <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={(event) => pushFiles(Array.from(event.target.files ?? []))} />
          </label>
          {files.length ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {files.map((file, index) => (
                <div key={`${file.name}-${index}`} className="rounded-xl border border-slate-200 bg-white p-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs text-slate-700">{file.name}</p>
                    <button
                      onClick={() => setFiles((current) => current.filter((_, currentIndex) => currentIndex !== index))}
                      className="text-slate-500 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{Math.round(file.size / 1024)} KB</p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        {busy && files.length ? (
          <div>
            <div className="h-2 w-full rounded-full bg-slate-200">
              <div className="h-2 rounded-full bg-cyberblue transition-all" style={{ width: `${Math.round(uploadProgress * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">Uploading media {Math.round(uploadProgress * 100)}%</p>
          </div>
        ) : null}
        <div className="flex gap-3">
          <Button onClick={handleSubmit} isLoading={busy}>
            <Send className="mr-2 h-4 w-4" />
            Publish
          </Button>
          <Button variant="secondary" onClick={() => setFiles([])}>Clear media</Button>
        </div>
      </div>
    </Card>
  )
}
