import { useEffect, useState } from 'react'
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { createCommunity } from '@/services/communityService'
import type { CommunityCategory, CommunityVisibility } from '@/types/community'

const categories: CommunityCategory[] = ['study', 'social', 'clubs', 'sports', 'arts', 'events', 'gaming', 'wellbeing', 'misc']
const visibilities: CommunityVisibility[] = ['public', 'school-only', 'private']

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function CreateCommunityPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState<CommunityCategory>('misc')
  const [visibility, setVisibility] = useState<CommunityVisibility>('school-only')
  const [rules, setRules] = useState('Be respectful\nKeep the space useful for the school community')
  const [tags, setTags] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'CyberBull - Create community'
  }, [])

  const handleCreate = async () => {
    if (!profile?.school) {
      setError('You need a verified school before creating a community.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      await createCommunity({
        name,
        slug: slugify(name) || 'community',
        description,
        rules: rules.split('\n').map((rule) => rule.trim()).filter(Boolean),
        category,
        visibility,
        school: profile.school,
        bannerImage: '',
        avatarImage: '',
        icon: '✨',
        ownerId: '',
        isFeatured: false,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      })
      navigate('/communities')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the community.')
    } finally {
      setBusy(false)
    }
  }

  if (!profile) return null

  return (
    <PageShell title="Create a community" description="Open a new space for clubs, classes, sports, or shared interests." maxWidth="2xl" actions={
      <Button variant="secondary" onClick={() => navigate('/communities')}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back
      </Button>
    }>
      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyberblue/10 text-cyberblue">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Start a new community</h2>
            <p className="mt-1 text-sm text-slate-600">Create a place for your school community to gather around a shared interest.</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Mathletes Club" />
          <div className="space-y-2">
            <label className="cyber-label block">Description</label>
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="Explain what this community is about." />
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
            <textarea value={rules} onChange={(event) => setRules(event.target.value)} rows={4} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" />
          </div>
          <div className="space-y-2">
            <label className="cyber-label block">Tags (comma separated)</label>
            <input value={tags} onChange={(event) => setTags(event.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm" placeholder="math, club, school" />
          </div>
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={handleCreate} isLoading={busy}>
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create community
            </Button>
            <Button variant="secondary" onClick={() => navigate('/communities')}>Cancel</Button>
          </div>
        </div>
      </Card>
    </PageShell>
  )
}
