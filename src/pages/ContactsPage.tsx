import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { removeContact, respondToContactRequest, searchUsers, sendContactRequest, subscribeContacts, subscribeIncomingRequests, subscribeOutgoingRequests, type SearchUserResult } from '@/services/messagingService'
import type { ContactEntry, ContactRequest } from '@/types/messaging'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { useToast } from '@/context/ToastContext'
import { Loader2 } from 'lucide-react'

export default function ContactsPage() {
  const { profile, loading } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchUserResult[]>([])
  const [contacts, setContacts] = useState<ContactEntry[]>([])
  const [incoming, setIncoming] = useState<ContactRequest[]>([])
  const [outgoing, setOutgoing] = useState<ContactRequest[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !profile) {
      navigate('/auth')
    }
  }, [loading, navigate, profile])

  useEffect(() => {
    if (!profile?.uid) return

    const unsubs = [
      subscribeContacts(profile.uid, setContacts),
      subscribeIncomingRequests(profile.uid, setIncoming),
      subscribeOutgoingRequests(profile.uid, setOutgoing),
    ]

    return () => {
      unsubs.forEach((unsubscribe) => unsubscribe())
    }
  }, [profile?.uid])

  const runSearch = async (value: string) => {
    setQuery(value)
    if (!value.trim()) {
      setResults([])
      return
    }

    try {
      const nextResults = await searchUsers(value)
      setResults(nextResults)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to search users.', 'error')
      setResults([])
    }
  }

  const handleRequest = async (toUid: string) => {
    if (!profile?.uid) return
    setError(null)
    try {
      await sendContactRequest(toUid, 'Hi! I would like to connect.')
      showToast('Contact request sent', 'success')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to send request.'
      setError(message)
      showToast(message, 'error')
    }
  }

  const handleRespond = async (requestId: string, decision: 'accepted' | 'declined') => {
    if (!profile?.uid) return
    try {
      await respondToContactRequest(requestId, decision)
      showToast(decision === 'accepted' ? 'Contact request accepted' : 'Contact request declined', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to respond to request.', 'error')
    }
  }

  const handleRemove = async (contactId: string) => {
    if (!profile?.uid) return
    try {
      await removeContact(contactId)
      showToast('Contact removed', 'info')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove contact.', 'error')
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Card className="border-slate-800/80 bg-slate-900/70 p-6">
          <div className="flex items-center gap-2 text-sm text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading contacts...
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-cyan-400">Contacts</p>
        <h1 className="text-3xl font-semibold text-white">Build your student network</h1>
      </div>

      <Card className="border-slate-800/80 bg-slate-900/70 p-6">
        <h2 className="text-xl font-semibold text-white">Find students</h2>
        <p className="mt-2 text-sm text-slate-400">Search your school community to request a contact connection.</p>
        {error ? <p className="mt-2 text-sm text-rose-400">{error}</p> : null}
        <div className="mt-4 flex flex-col gap-3 md:flex-row">
          <Input value={query} onChange={(event) => runSearch(event.target.value)} placeholder="Search by name or school" className="flex-1" />
        </div>
        <div className="mt-4 grid gap-3">
          {results.map((result) => (
            <div key={result.uid} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
              <div>
                <button onClick={() => navigate(`/students/${result.uid}`)} className="font-medium text-white hover:text-cyan-300">{result.firstName} {result.lastName}</button>
                <p className="text-sm text-slate-400">{result.school}</p>
              </div>
              <Button onClick={() => handleRequest(result.uid)}>Request</Button>
            </div>
          ))}
          {!results.length && query && <p className="text-sm text-slate-400">No matching students found.</p>}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-slate-800/80 bg-slate-900/70 p-6">
          <h2 className="text-xl font-semibold text-white">Incoming requests</h2>
          <div className="mt-4 space-y-3">
            {incoming.map((request) => (
              <div key={request.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-sm text-slate-300">{request.message}</p>
                <div className="mt-3 flex gap-2">
                  <Button onClick={() => handleRespond(request.id, 'accepted')}>Accept</Button>
                  <Button variant="secondary" onClick={() => handleRespond(request.id, 'declined')}>Decline</Button>
                </div>
              </div>
            ))}
            {!incoming.length && <p className="text-sm text-slate-400">No incoming requests.</p>}
          </div>
        </Card>

        <Card className="border-slate-800/80 bg-slate-900/70 p-6">
          <h2 className="text-xl font-semibold text-white">Your contacts</h2>
          <div className="mt-4 space-y-3">
            {contacts.map((contact) => (
              <div key={contact.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3">
                <div>
                  <button onClick={() => navigate(`/students/${contact.contactId}`)} className="font-medium text-white hover:text-cyan-300">{contact.contactName || contact.contactEmail || contact.contactId}</button>
                  <p className="text-sm text-slate-400">{contact.contactEmail}</p>
                </div>
                <Button variant="secondary" onClick={() => handleRemove(contact.contactId)}>Remove</Button>
              </div>
            ))}
            {!contacts.length && <p className="text-sm text-slate-400">No contacts added yet.</p>}
          </div>
        </Card>
      </div>

      <Card className="border-slate-800/80 bg-slate-900/70 p-6">
        <h2 className="text-xl font-semibold text-white">Outgoing requests</h2>
        <div className="mt-4 space-y-3">
          {outgoing.map((request) => (
            <div key={request.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-sm text-slate-400">Pending request to connect.</p>
              <p className="mt-1 text-sm text-slate-300">{request.message}</p>
            </div>
          ))}
          {!outgoing.length && <p className="text-sm text-slate-400">No outgoing requests.</p>}
        </div>
      </Card>
    </div>
  )
}
