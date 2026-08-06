import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { markConversationRead, subscribeConversations, subscribeMessages, getOrCreateConversation, sendMessage } from '@/services/messagingService'
import type { Conversation, Message } from '@/types/messaging'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { cn } from '@/lib/cn'
import { useToast } from '@/context/ToastContext'
import { Loader2 } from 'lucide-react'

export default function MessagesPage() {
  const { profile, loading } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string>('')
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !profile) {
      navigate('/auth')
    }
  }, [loading, navigate, profile])

  useEffect(() => {
    if (!profile?.uid) return

    const unsubscribe = subscribeConversations(profile.uid, (nextConversations) => {
      setConversations(nextConversations)
      setActiveConversationId((current) => {
        if (current) return current
        return nextConversations[0]?.id ?? ''
      })
    })

    return () => unsubscribe()
  }, [profile?.uid])

  useEffect(() => {
    if (!activeConversationId) return

    const unsubscribe = subscribeMessages(activeConversationId, (nextMessages) => {
      setMessages(nextMessages)
    })

    void markConversationRead(activeConversationId)
    return () => unsubscribe()
  }, [activeConversationId])

  const activeConversation = useMemo(() => conversations.find((entry) => entry.id === activeConversationId), [activeConversationId, conversations])

  const handleSend = async () => {
    if (!activeConversationId || !draft.trim()) return

    setBusy(true)
    setError(null)
    try {
      await sendMessage(activeConversationId, draft.trim())
      setDraft('')
      showToast('Message sent', 'success')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to send message.'
      setError(message)
      showToast(message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const startConversation = async () => {
    const otherUid = window.prompt('Enter the other student UID to start a conversation')
    if (!otherUid?.trim()) return

    try {
      const conversationId = await getOrCreateConversation(otherUid.trim())
      setActiveConversationId(conversationId)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start conversation.', 'error')
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Card className="border-slate-800/80 bg-slate-900/70 p-6">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading messages...
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">Messaging</p>
          <h1 className="text-3xl font-semibold text-white">Private conversations</h1>
        </div>
        <Button onClick={startConversation}>Start chat</Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="border-slate-800/80 bg-slate-900/70 p-4">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Conversations</h2>
            <span className="text-sm text-slate-400">{conversations.length}</span>
          </div>
          <div className="space-y-2">
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => setActiveConversationId(conversation.id)}
                className={cn('w-full rounded-xl border px-3 py-3 text-left transition', conversation.id === activeConversationId ? 'border-cyan-500 bg-cyan-500/10 text-white' : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700')}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium">{conversation.id}</span>
                  <span className="text-xs text-slate-500">{conversation.unreadCount}</span>
                </div>
                <p className="mt-1 truncate text-sm text-slate-400">{conversation.lastMessage || 'No messages yet'}</p>
              </button>
            ))}
            {!conversations.length && <p className="rounded-lg border border-dashed border-slate-700 p-4 text-sm text-slate-400">No conversations yet.</p>}
          </div>
        </Card>

        <Card className="flex min-h-[520px] flex-col overflow-hidden border-slate-800/80 bg-slate-900/70 p-0">
          {error ? <div className="border-b border-rose-400/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-100">{error}</div> : null}
          {!activeConversation ? (
            <div className="flex flex-1 items-center justify-center p-8 text-slate-400">Select a conversation to view messages.</div>
          ) : (
            <>
              <div className="border-b border-slate-800/80 px-4 py-4">
                <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">Conversation</p>
                <h2 className="text-lg font-semibold text-white">{activeConversation.id}</h2>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((message) => (
                  <div key={message.id} className={cn('flex', message.senderUid === profile?.uid ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[88%] sm:max-w-[75%] rounded-2xl px-4 py-3', message.senderUid === profile?.uid ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-100')}>
                      <p className="text-sm">{message.body}</p>
                      <p className="mt-1 text-[11px] opacity-75">{message.createdAt ? new Date(message.createdAt).toLocaleString() : 'Now'}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-800/80 p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Say hello" className="flex-1" />
                  <Button onClick={handleSend} disabled={busy || !draft.trim()}>
                    Send
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  )
}
