import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Loader2, Settings2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getCommunityById, getCommunityMembership, updateCommunity } from '@/services/communityService'
import type { Community, CommunityCategory, CommunityRole, CommunityVisibility } from '@/types/community'

const categories: CommunityCategory[] = ['study', 'social', 'clubs', 'sports', 'arts', 'events', 'gaming', 'wellbeing', 'misc']
const visibilities: CommunityVisibility[] = ['public', 'school-only', 'private']

export function CommunitySettingsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [community, setCommunity] = useState<Community | null>(null)
  const [membershipRole, setMembershipRole] = useState<CommunityRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<CommunityCategory>('misc')
  const [visibility, setVisibility] = useState<CommunityVisibility>('public')
  const [rulesText, setRulesText] = useState('')
  const [tagsText, setTagsText] = useState('')

  useEffect(() => {
    if (!id) return
    void loadCommunity(id)
  }, [id])

  const loadCommunity = async (communityId: string) => {
    setLoading(true)
    setError(null)
    try {
      const nextCommunity = await getCommunityById(communityId)
      if (!nextCommunity) {
        setError('Community not found.')
        return
      }
      setCommunity(nextCommunity)
      setName(nextCommunity.name)
      setDescription(nextCommunity.description)
      setCategory(nextCommunity.category)
      setVisibility(nextCommunity.visibility)
      setRulesText(nextCommunity.rules.join('\n'))
      setTagsText(nextCommunity.tags.join(', '))
      const membership = await getCommunityMembership(communityId)
      setMembershipRole(membership?.role ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load community settings.')
    } finally {
      setLoading(false)
    }
  }

  const canManage = useMemo(() => membershipRole === 'owner' || membershipRole === 'moderator', [membershipRole])

  const handleSave = async () => {
    if (!community || !id) return
    if (!canManage) {
      setError('Only owners and moderators can update community settings.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await updateCommunity(id, {
        name,
        description,
        category,
        visibility,
        rules: rulesText.split('\n').map((rule) => rule.trim()).filter(Boolean),
        tags: tagsText.split(',').map((tag) => tag.trim()).filter(Boolean),
      })
      await loadCommunity(id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save community settings.')
    } finally {
      setSaving(false)
    }
  }

  if (!profile) return null

  return (
    <PageShell title="Community settings" description="Manage the basics of your community." maxWidth="2xl" actions={
      <Button variant="secondary" onClick={() => navigate(`/communities/${id}`)}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back
      </Button>
    }>
      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyberblue/10 text-cyberblue">
            <Settings2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Manage community details</h2>
            <p className="mt-1 text-sm text-slate-600">Owners and moderators can shape how the community appears to members.</p>
          </div>
        </div>

        {loading ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading settings...
          </div>
        ) : error ? (
          <p className="mt-6 text-sm text-rose-600">{error}</p>
        ) : (
          <div className="mt-6 space-y-4">
            <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} />
            <div className="space-y-2">
              <label className="cyber-label block">Description</label>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <label className="cyber-label block">Category</label>
                <select value={category} onChange={(event) => setCategory(event.target.value as CommunityCategory)} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  {categories.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="cyber-label block">Visibility</label>
                <select value={visibility} onChange={(event) => setVisibility(event.target.value as CommunityVisibility)} className="w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm">
                  {visibilities.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <label className="cyber-label block">Rules (one per line)</label>
              <textarea value={rulesText} onChange={(event) => setRulesText(event.target.value)} rows={5} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" />
            </div>
            <div className="space-y-2">
              <label className="cyber-label block">Tags (comma separated)</label>
              <input value={tagsText} onChange={(event) => setTagsText(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <Button onClick={handleSave} isLoading={saving}>Save changes</Button>
              <Button variant="secondary" onClick={() => navigate(`/communities/${id}`)}>Cancel</Button>
            </div>
          </div>
        )}
      </Card>
    </PageShell>
  )
}
