import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, CheckCircle2, Loader2, Megaphone, XCircle } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getCommunityById, getCommunityMembers, getCommunityMembership, notifyCommunityAnnouncement, reviewJoinRequest, subscribeCommunityJoinRequests } from '@/services/communityService'
import type { Community, CommunityJoinRequest, CommunityRole } from '@/types/community'
import { subscribeCommunityReports, subscribeModerationLogs, updateReportStatus } from '@/services/moderationService'
import type { ModerationActionLog, ModerationReport } from '@/types/moderation'
import { useToast } from '@/context/ToastContext'

export function CommunityModerationPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const { showToast } = useToast()
  const [community, setCommunity] = useState<Community | null>(null)
  const [membershipRole, setMembershipRole] = useState<CommunityRole | null>(null)
  const [requests, setRequests] = useState<CommunityJoinRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reports, setReports] = useState<ModerationReport[]>([])
  const [logs, setLogs] = useState<ModerationActionLog[]>([])

  useEffect(() => {
    if (!id) return
    void loadData(id)

    const unsubs = [
      subscribeCommunityJoinRequests(id, setRequests),
      subscribeCommunityReports(id, setReports),
      subscribeModerationLogs(id, setLogs),
    ]

    return () => {
      unsubs.forEach((unsubscribe) => unsubscribe())
    }
  }, [id])

  const loadData = async (communityId: string) => {
    setLoading(true)
    setError(null)
    try {
      const nextCommunity = await getCommunityById(communityId)
      if (!nextCommunity) {
        setError('Community not found.')
        return
      }
      setCommunity(nextCommunity)
      const membership = await getCommunityMembership(communityId)
      setMembershipRole(membership?.role ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load moderation queue.')
    } finally {
      setLoading(false)
    }
  }

  const canManage = useMemo(() => membershipRole === 'owner' || membershipRole === 'moderator', [membershipRole])

  const handleReview = async (requestId: string, decision: 'approved' | 'rejected') => {
    if (!community) return
    setBusyId(requestId)
    try {
      await reviewJoinRequest(community.id, requestId, decision)
      showToast(decision === 'approved' ? 'Join request approved' : 'Join request rejected', 'success')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review the request.')
      showToast(err instanceof Error ? err.message : 'Unable to review the request.', 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleReportReview = async (reportId: string, status: 'resolved' | 'rejected') => {
    try {
      await updateReportStatus(reportId, status, status === 'resolved' ? 'Handled by moderator.' : 'Rejected by moderator.')
      showToast(status === 'resolved' ? 'Report resolved' : 'Report rejected', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to review report.', 'error')
    }
  }

  const handleAnnouncement = async () => {
    if (!community) return
    const message = window.prompt('Announcement message for this community')
    if (!message?.trim()) return

    try {
      const members = await getCommunityMembers(community.id)
      const recipients = members.map((member) => member.uid)
      await notifyCommunityAnnouncement(community.id, recipients, 'Community announcement', message.trim())
      showToast('Announcement sent', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send announcement.', 'error')
    }
  }

  if (!profile) return null

  return (
    <PageShell title="Pending requests" description="Review join requests for this community." maxWidth="4xl" actions={
      <Button variant="secondary" onClick={() => navigate(`/communities/${id}`)}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back
      </Button>
    }>
      <Card className="p-6 sm:p-8">
        {canManage ? (
          <div className="mb-4 flex justify-end">
            <Button variant="secondary" onClick={handleAnnouncement}>
              <Megaphone className="mr-2 h-4 w-4" />
              Create announcement
            </Button>
          </div>
        ) : null}
        {!canManage ? (
          <p className="text-sm text-rose-600">Only owners and moderators can review requests.</p>
        ) : loading ? (
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading requests...
          </div>
        ) : error ? (
          <p className="mt-4 text-sm text-rose-600">{error}</p>
        ) : requests.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
            No pending join requests.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {requests.map((request) => (
              <div key={request.id} className="rounded-3xl border border-slate-200 bg-slate-50/80 p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{request.displayName}</h3>
                    <p className="mt-2 text-sm leading-7 text-slate-600">{request.message || 'No note provided.'}</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="success" onClick={() => handleReview(request.id, 'approved')} isLoading={busyId === request.id}>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Approve
                    </Button>
                    <Button variant="secondary" onClick={() => handleReview(request.id, 'rejected')} isLoading={busyId === request.id}>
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

      {canManage ? (
        <Card className="p-6 sm:p-8">
          <h3 className="text-lg font-semibold text-slate-900">Reports queue</h3>
          {!reports.length ? (
            <p className="mt-3 text-sm text-slate-600">No open reports.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {reports.map((report) => (
                <div key={report.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{report.targetType} report: {report.reason}</p>
                      <p className="mt-1 text-xs text-slate-600">{report.details || 'No details provided.'}</p>
                    </div>
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button onClick={() => void handleReportReview(report.id, 'resolved')}>Resolve</Button>
                    <Button variant="secondary" onClick={() => void handleReportReview(report.id, 'rejected')}>Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      {canManage ? (
        <Card className="p-6 sm:p-8">
          <h3 className="text-lg font-semibold text-slate-900">Moderation logs</h3>
          {!logs.length ? (
            <p className="mt-3 text-sm text-slate-600">No moderation actions logged yet.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {logs.slice(0, 20).map((log) => (
                <p key={log.id} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {log.action} {log.targetUid ? `(${log.targetUid})` : ''} {log.createdAt ? `• ${log.createdAt.toLocaleString()}` : ''}
                </p>
              ))}
            </div>
          )}
        </Card>
      ) : null}
    </PageShell>
  )
}
