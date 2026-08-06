import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { approveSchoolRequest, getSchoolRequests, rejectSchoolRequest } from '@/services/schoolService'
import type { SchoolRegistrationRequest } from '@/types/school'

export function SchoolReviewPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [requests, setRequests] = useState<SchoolRegistrationRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'CyberBull - School review'
    void loadRequests()
  }, [])

  const loadRequests = async () => {
    setLoading(true)
    try {
      const next = await getSchoolRequests()
      setRequests(next)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to load school requests.')
    } finally {
      setLoading(false)
    }
  }

  const reviewRequest = async (requestId: string, decision: 'approved' | 'rejected') => {
    const confirmed = window.confirm(decision === 'approved' ? 'Approve this school request?' : 'Reject this school request?')
    if (!confirmed) return
    setUpdatingId(requestId)
    setNotice(null)
    try {
      const ownerNotes = decision === 'approved' ? 'Approved by the campus owner.' : 'Rejected by the campus owner.'
      if (decision === 'approved') {
        await approveSchoolRequest(requestId, ownerNotes, profile?.uid)
      } else {
        await rejectSchoolRequest(requestId, ownerNotes, profile?.uid)
      }
      await loadRequests()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to update the school request.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <PageShell title="School requests" description="Review school registration requests created by students and campus leaders." maxWidth="6xl" actions={
      <Button variant="secondary" onClick={() => navigate('/dashboard')}>Back to dashboard</Button>
    }>
      <Card className="p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Owner review queue</h2>
            <p className="mt-1 text-sm text-slate-600">Approve or reject requests to unlock a verified school campus.</p>
          </div>
        </div>

        {notice ? <p className="mt-4 text-sm text-rose-600">{notice}</p> : null}

        {loading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading requests...
          </div>
        ) : requests.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            No school requests yet.
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {requests.map((request) => (
              <div key={request.id} className="rounded-3xl border border-slate-200 bg-slate-50/70 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{request.schoolName}</h3>
                      <span className="rounded-full bg-white px-2.5 py-1 text-xs font-medium uppercase tracking-wide text-slate-600">{request.status}</span>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{request.city}, {request.country}</p>
                    <p className="mt-1 text-sm text-slate-600">Requested by {request.requesterEmail}</p>
                    <p className="mt-3 text-sm leading-7 text-slate-700">{request.message}</p>
                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                      <span>Website: {request.website}</span>
                      <span>Email domain: {request.schoolEmailDomain}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Button variant="success" onClick={() => reviewRequest(request.id, 'approved')} isLoading={updatingId === request.id}>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                    <Button variant="secondary" onClick={() => reviewRequest(request.id, 'rejected')} isLoading={updatingId === request.id}>
                      <XCircle className="mr-2 h-4 w-4" />
                      Reject
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </PageShell>
  )
}
