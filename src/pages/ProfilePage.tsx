import { useEffect, useMemo, useState } from 'react'
import { Loader2, MessageCircleMore, Settings2, UserX } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { ContactButton } from '@/components/profile/ContactButton'
import { InterestTags } from '@/components/profile/InterestTags'
import { ProfileCard } from '@/components/profile/ProfileCard'
import { ProfileHeader } from '@/components/profile/ProfileHeader'
import { ProfilePrivacySettings } from '@/components/profile/ProfilePrivacySettings'
import { PostCard } from '@/components/feed/PostCard'
import { PostComposer } from '@/components/feed/PostComposer'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { getProfilePosts, subscribeProfilePosts } from '@/services/postService'
import {
  ensureOwnProfileFromAuth,
  getMutualContacts,
  getProfileCommunities,
  getProfileSettings,
  getPublicProfileView,
  updateOwnProfile,
  updateProfileSettings,
  uploadProfilePicture,
} from '@/services/profileService'
import { blockUser, getOrCreateConversation, sendContactRequest, sendMessage } from '@/services/messagingService'
import { createNotification } from '@/services/notificationService'
import { useToast } from '@/context/ToastContext'
import type { ProfileSettings, PublicProfileView, UserProfile } from '@/types/profile'
import type { Community } from '@/types/community'
import type { FeedPost } from '@/types/post'

export function ProfilePage() {
  const { uid } = useParams<{ uid: string }>()
  const { profile, refreshProfile } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [profileView, setProfileView] = useState<PublicProfileView | null>(null)
  const [mutualContacts, setMutualContacts] = useState<UserProfile[]>([])
  const [communities, setCommunities] = useState<Community[]>([])
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [uploadingPicture, setUploadingPicture] = useState(false)
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [privacySettings, setPrivacySettings] = useState<ProfileSettings | null>(null)
  const [draftProfile, setDraftProfile] = useState({
    username: '',
    displayName: '',
    yearClass: '',
    bio: '',
    profilePicture: '',
    interests: '',
  })
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(true)

  const targetUid = uid ?? profile?.uid ?? ''
  const isSelf = useMemo(() => Boolean(profile?.uid && targetUid && profile.uid === targetUid), [profile?.uid, targetUid])

  useEffect(() => {
    if (!profile?.uid) return
    void ensureOwnProfileFromAuth(profile)
  }, [profile])

  useEffect(() => {
    if (!profile?.uid || !targetUid) return
    void loadProfileData(targetUid, profile.uid)
    void loadProfilePosts(targetUid)

    const unsubscribe = subscribeProfilePosts(targetUid, 20, (nextPosts) => {
      setPosts((current) => {
        if (!current.length) return nextPosts
        const pinned = current.slice(20)
        return [...nextPosts, ...pinned]
      })
    })

    return () => unsubscribe()
  }, [profile?.uid, targetUid])

  const loadProfileData = async (requestedUid: string, viewerUid: string) => {
    setLoadingProfile(true)
    setError(null)
    try {
      const [nextView, nextSettings] = await Promise.all([
        getPublicProfileView(requestedUid, viewerUid),
        requestedUid === viewerUid ? getProfileSettings(requestedUid) : Promise.resolve(null),
      ])

      if (!nextView) {
        setError('Profile not found.')
        setProfileView(null)
        return
      }

      setProfileView(nextView)
      setDraftProfile({
        username: nextView.profile.username,
        displayName: nextView.profile.displayName,
        yearClass: nextView.profile.yearClass,
        bio: nextView.profile.bio,
        profilePicture: nextView.profile.profilePicture,
        interests: nextView.profile.interests.join(', '),
      })
      setPrivacySettings(nextSettings)

      if (nextView.canView) {
        const [nextMutual, nextCommunities] = await Promise.all([
          requestedUid === viewerUid ? Promise.resolve([]) : getMutualContacts(viewerUid, requestedUid),
          getProfileCommunities(requestedUid),
        ])
        setMutualContacts(nextMutual)
        setCommunities(nextCommunities)

        if (requestedUid !== viewerUid) {
          const key = `profile-viewed:${viewerUid}:${requestedUid}`
          if (!sessionStorage.getItem(key)) {
            await createNotification({
              recipientId: requestedUid,
              type: 'profile-viewed',
              category: 'profiles',
              title: 'Profile viewed',
              body: 'Another student viewed your profile.',
              relatedId: requestedUid,
              relatedType: 'profile',
              targetPath: '/profile',
            })
            sessionStorage.setItem(key, '1')
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this profile.')
      showToast(err instanceof Error ? err.message : 'Unable to load this profile.', 'error')
    } finally {
      setLoadingProfile(false)
    }
  }

  const loadProfilePosts = async (uid: string, cursor?: string) => {
    if (cursor) {
      setLoadingMore(true)
    } else {
      setLoadingPosts(true)
    }
    try {
      const result = await getProfilePosts(uid, 6, cursor)
      setPosts((current) => cursor ? [...current, ...result.posts] : result.posts)
      setNextCursor(result.nextCursor)
      setHasMore(result.hasMore)
    } finally {
      setLoadingPosts(false)
      setLoadingMore(false)
    }
  }

  const handleSaveProfile = async () => {
    if (!profile?.uid || !isSelf) return
    setSaving(true)
    try {
      await updateOwnProfile(profile.uid, {
        username: draftProfile.username.trim(),
        displayName: draftProfile.displayName.trim(),
        yearClass: draftProfile.yearClass.trim(),
        bio: draftProfile.bio.trim(),
        profilePicture: draftProfile.profilePicture.trim(),
        interests: draftProfile.interests.split(',').map((tag) => tag.trim()).filter(Boolean),
      })
      await refreshProfile()
      await loadProfileData(profile.uid, profile.uid)
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.')
      showToast(err instanceof Error ? err.message : 'Unable to save profile.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handlePickProfilePicture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !profile?.uid) return

    try {
      setUploadingPicture(true)
      const publicUrl = await uploadProfilePicture(profile.uid, file)
      setDraftProfile((current) => ({ ...current, profilePicture: publicUrl }))
      showToast('Profile picture uploaded.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to upload profile picture.', 'error')
    } finally {
      setUploadingPicture(false)
      event.target.value = ''
    }
  }

  const handleSavePrivacy = async () => {
    if (!profile?.uid || !privacySettings || !isSelf) return
    setSettingsSaving(true)
    try {
      await updateProfileSettings(profile.uid, {
        profileVisibility: privacySettings.profileVisibility,
        contactRequestPermission: privacySettings.contactRequestPermission,
        introMessagePermission: privacySettings.introMessagePermission,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save privacy settings.')
      showToast(err instanceof Error ? err.message : 'Unable to save privacy settings.', 'error')
    } finally {
      setSettingsSaving(false)
    }
  }

  const handleSendRequest = async () => {
    if (!profileView) return
    try {
      await sendContactRequest(profileView.profile.uid, `Hi ${profileView.profile.displayName}, I would like to connect on CyberBull.`)
      if (profile?.uid) await loadProfileData(profileView.profile.uid, profile.uid)
      showToast('Contact request sent', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send contact request.', 'error')
    }
  }

  const handleSendIntro = async () => {
    if (!profileView || !profile?.uid) return
    const text = window.prompt('Write your introductory message')
    if (!text?.trim()) return
    try {
      const conversationId = await getOrCreateConversation(profileView.profile.uid)
      await sendMessage(conversationId, text.trim())
      navigate('/messages')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send introductory message.', 'error')
    }
  }

  const handleBlockUser = async () => {
    if (!profileView || !profile?.uid) return
    const confirmed = window.confirm(`Block ${profileView.profile.displayName}?`)
    if (!confirmed) return
    try {
      await blockUser(profileView.profile.uid)
      await loadProfileData(profileView.profile.uid, profile.uid)
      showToast('User blocked', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to block user.', 'error')
    }
  }

  if (!profile) return null

  if (loadingProfile) {
    return (
      <PageShell title="Profile" description="Loading student profile." maxWidth="6xl">
        <Card className="flex items-center justify-center gap-3 p-6 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-cyberblue" />
          Loading profile...
        </Card>
      </PageShell>
    )
  }

  if (error || !profileView) {
    return (
      <PageShell title="Profile" description="Profile could not be loaded." maxWidth="4xl">
        <Card className="p-6 text-sm text-rose-600">{error ?? 'Profile unavailable.'}</Card>
      </PageShell>
    )
  }

  if (!profileView.canView) {
    return (
      <PageShell title="Profile" description="This profile is private according to the user's settings." maxWidth="4xl">
        <Card className="p-6 text-sm text-slate-600">You cannot view this profile.</Card>
      </PageShell>
    )
  }

  return (
    <PageShell title={isSelf ? 'My Profile' : `@${profileView.profile.username}`} description="Student identity profile for CyberBull." maxWidth="6xl">
      <div className="space-y-6">
        <ProfileHeader
          profile={profileView.profile}
          actions={
            isSelf ? (
              <>
                <Button variant="secondary" onClick={() => setEditing((value) => !value)}>{editing ? 'Cancel edit' : 'Edit profile'}</Button>
                <Button variant="secondary" onClick={() => navigate('/settings')}>
                  <Settings2 className="h-4 w-4" />
                  Manage settings
                </Button>
              </>
            ) : (
              <>
                <ContactButton relationship={profileView.relationship} onRequest={handleSendRequest} />
                {!profileView.relationship.isContact ? (
                  <Button variant="secondary" onClick={handleSendIntro} disabled={!profileView.relationship.canSendIntroMessage}>
                    <MessageCircleMore className="h-4 w-4" />
                    Intro message
                  </Button>
                ) : null}
                <Button variant="secondary" onClick={handleBlockUser}>
                  <UserX className="h-4 w-4" />
                  Block
                </Button>
              </>
            )
          }
        />

        <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6">
            <ProfileCard title="Bio">
              <p className="text-sm leading-7 text-slate-700">{profileView.profile.bio || 'No bio added yet.'}</p>
            </ProfileCard>

            <ProfileCard title="Interests">
              <InterestTags interests={profileView.profile.interests} />
            </ProfileCard>

            {editing ? (
              <ProfileCard title="Edit profile">
                <div className="space-y-3">
                  <input className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.username} onChange={(event) => setDraftProfile((current) => ({ ...current, username: event.target.value }))} placeholder="Username" />
                  <input className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.displayName} onChange={(event) => setDraftProfile((current) => ({ ...current, displayName: event.target.value }))} placeholder="Display name" />
                  <input className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.yearClass} onChange={(event) => setDraftProfile((current) => ({ ...current, yearClass: event.target.value }))} placeholder="Year/class (optional)" />
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700">Profile picture</label>
                    <input type="file" accept="image/*" className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" onChange={handlePickProfilePicture} />
                    <p className="text-xs text-slate-500">Upload a photo to store it in Supabase Storage. You can also paste an existing image URL below.</p>
                    <input className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.profilePicture} onChange={(event) => setDraftProfile((current) => ({ ...current, profilePicture: event.target.value }))} placeholder="Profile picture URL" />
                    {uploadingPicture ? <p className="text-xs text-cyberblue">Uploading profile picture...</p> : null}
                  </div>
                  <textarea className="min-h-24 w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.bio} onChange={(event) => setDraftProfile((current) => ({ ...current, bio: event.target.value }))} placeholder="Short bio" />
                  <input className="w-full rounded-2xl border border-slate-200 px-4 py-2 text-sm" value={draftProfile.interests} onChange={(event) => setDraftProfile((current) => ({ ...current, interests: event.target.value }))} placeholder="Interests separated by commas" />
                  <div className="flex justify-end">
                    <Button onClick={handleSaveProfile} isLoading={saving}>Save profile</Button>
                  </div>
                </div>
              </ProfileCard>
            ) : null}

            <div className="space-y-4">
              {isSelf ? (
                <PostComposer onCreated={() => void loadProfilePosts(profile.uid)} profileUid={profile.uid} placeholder={`Share something with ${profile.school || 'your school'}...`} />
              ) : null}

              {loadingPosts ? (
                <Card className="flex items-center justify-center gap-3 p-6 text-sm text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-cyberblue" />
                  Loading profile feed...
                </Card>
              ) : null}

              {!loadingPosts && !posts.length ? (
                <Card className="p-6 text-sm text-slate-600">No posts yet.</Card>
              ) : null}

              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}

              {hasMore ? (
                <div className="flex justify-center">
                  <Button onClick={() => void loadProfilePosts(profileView.profile.uid, nextCursor ?? undefined)} isLoading={loadingMore}>Load more</Button>
                </div>
              ) : null}
            </div>
          </div>

          <div className="space-y-6">
            <ProfileCard title="Mutual contacts">
              {!mutualContacts.length ? (
                <p className="text-sm text-slate-500">No mutual contacts yet.</p>
              ) : (
                <div className="space-y-2">
                  {mutualContacts.map((entry) => (
                    <button key={entry.uid} onClick={() => navigate(`/students/${entry.uid}`)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">
                      {entry.displayName}
                    </button>
                  ))}
                </div>
              )}
            </ProfileCard>

            <ProfileCard title="Communities">
              {!communities.length ? (
                <p className="text-sm text-slate-500">No communities joined.</p>
              ) : (
                <div className="space-y-2">
                  {communities.map((community) => (
                    <button key={community.id} onClick={() => navigate(`/communities/${community.id}`)} className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">
                      {community.name}
                    </button>
                  ))}
                </div>
              )}
            </ProfileCard>

            {isSelf && privacySettings ? (
              <ProfileCard title="Privacy controls">
                <ProfilePrivacySettings value={privacySettings} onChange={setPrivacySettings} onSave={handleSavePrivacy} saving={settingsSaving} />
              </ProfileCard>
            ) : null}
          </div>
        </div>
      </div>
    </PageShell>
  )
}
