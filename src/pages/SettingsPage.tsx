import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, Download, Lock, MailWarning, Monitor, Moon, RefreshCcw, ShieldAlert, Smartphone, Sun, Trash2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { updateUserProfile } from '@/services/userService'
import { getNotificationSettings, updateNotificationSettings } from '@/services/notificationService'
import { getProfileSettings, updateProfileSettings } from '@/services/profileService'
import {
  addConnectedSchool,
  getBlockedUsersForSettings,
  getConnectedSchools,
  getStorageUsageEstimateMb,
  markSecurityReview,
  removeConnectedSchool,
  subscribeUserSettings,
  unblockUserFromSettings,
  updateUserSettings,
} from '@/services/settingsService'
import {
  changeCurrentUserEmail,
  changeCurrentUserPassword,
  deleteCurrentAccount,
  exportCurrentUserData,
  sendCurrentUserVerificationEmail,
  sendPasswordResetToCurrentEmail,
} from '@/services/authService'
import type { NotificationSettings } from '@/types/notification'
import type { ProfileSettings } from '@/types/profile'
import type { UserSettings } from '@/types/userSettings'

const themeStorageKey = 'cyberbull-theme-preference'

function applyTheme(theme: UserSettings['appearance']['theme']) {
  if (theme === 'system') {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light'
    document.documentElement.dataset.themeMode = 'system'
    return
  }

  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.themeMode = theme
}

export function SettingsPage() {
  const { profile, refreshProfile } = useAuth()
  const { language, setLanguage, availableLanguages } = useLanguage()
  const { showToast } = useToast()

  const [settings, setSettings] = useState<UserSettings | null>(null)
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings | null>(null)
  const [privacySettings, setPrivacySettings] = useState<ProfileSettings | null>(null)
  const [blockedUsers, setBlockedUsers] = useState<Array<{ id: string; blockedUid: string }>>([])
  const [connectedSchools, setConnectedSchools] = useState<string[]>([])
  const [newSchool, setNewSchool] = useState('')
  const [storageMb, setStorageMb] = useState(0)
  const [loading, setLoading] = useState(true)
  const [retryToken, setRetryToken] = useState(0)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [deletePassword, setDeletePassword] = useState('')

  useEffect(() => {
    if (!profile?.uid) return
    setFirstName(profile.firstName)
    setLastName(profile.lastName)
  }, [profile?.firstName, profile?.lastName, profile?.uid])

  useEffect(() => {
    if (!profile?.uid) return
    setLoading(true)

    const unsubscribe = subscribeUserSettings(profile.uid, (next) => {
      setSettings(next)
      applyTheme(next.appearance.theme)
      localStorage.setItem(themeStorageKey, next.appearance.theme)
      setLoading(false)
    })

    void Promise.all([
      getNotificationSettings(profile.uid).then(setNotificationSettings),
      getProfileSettings(profile.uid).then(setPrivacySettings),
      getBlockedUsersForSettings(profile.uid).then((entries) => setBlockedUsers(entries.map((entry) => ({ id: entry.id, blockedUid: entry.blockedUid })))),
      getConnectedSchools(profile.uid).then(setConnectedSchools),
      getStorageUsageEstimateMb(profile.uid).then(setStorageMb),
    ]).catch((err) => {
      showToast(err instanceof Error ? err.message : 'Unable to load settings.', 'error')
      setLoading(false)
    })

    return () => unsubscribe()
  }, [profile?.uid, retryToken])

  const sessionDetails = useMemo(() => {
    const userAgent = navigator.userAgent
    const isMobile = /Mobi|Android/i.test(userAgent)
    return {
      device: isMobile ? 'Mobile device' : 'Desktop device',
      browser: navigator.userAgent.split(') ')[0]?.replace('Mozilla/5.0 (', '') ?? 'Unknown browser',
    }
  }, [])

  if (!profile) return null

  if (loading || !settings) {
    return (
      <PageShell
        title="Settings"
        description="Manage your account, security, privacy, notifications, appearance, sessions, and accessibility from one place."
        maxWidth="6xl"
        actions={<Button variant="secondary" onClick={() => setRetryToken((current) => current + 1)}><RefreshCcw className="h-4 w-4" /> Retry load</Button>}
      >
        <Card className="p-6 text-sm text-slate-600">Loading settings...</Card>
      </PageShell>
    )
  }

  const withFeedback = async (action: () => Promise<void>, successMessage: string) => {
    try {
      await action()
      showToast(successMessage, 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Request failed.', 'error')
    }
  }

  const exportData = async () => {
    try {
      const payload = await exportCurrentUserData()
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = `cyberbull-data-export-${profile.uid}.json`
      link.click()
      URL.revokeObjectURL(link.href)
      showToast('Personal data export generated.', 'success')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to export personal data.', 'error')
    }
  }

  return (
    <PageShell
      title="Settings"
      description="Manage your account, security, privacy, notifications, appearance, sessions, and accessibility from one place."
      maxWidth="6xl"
      actions={<Button variant="secondary" onClick={() => setRetryToken((current) => current + 1)}><RefreshCcw className="h-4 w-4" /> Retry load</Button>}
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Account</h2>
          <div className="mt-4 space-y-3">
            <Input label="First name" value={firstName} onChange={(event) => setFirstName(event.target.value)} aria-label="First name" />
            <Input label="Last name" value={lastName} onChange={(event) => setLastName(event.target.value)} aria-label="Last name" />
            <Input label="Email" value={profile.email} disabled aria-label="Current email" />
            <Button onClick={() => void withFeedback(async () => {
              await updateUserProfile(profile.uid, { firstName: firstName.trim(), lastName: lastName.trim() })
              await refreshProfile()
            }, 'Account updated.')}>Save account changes</Button>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Security</h2>
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              Email verification: {profile.email && profile.email.length ? 'Configured' : 'Missing'}
            </div>
            <Button variant="secondary" onClick={() => void withFeedback(sendCurrentUserVerificationEmail, 'Verification email sent.')}>
              <MailWarning className="h-4 w-4" /> Send verification email
            </Button>
            <Button variant="secondary" onClick={() => void withFeedback(sendPasswordResetToCurrentEmail, 'Reset email sent to your inbox.')}>Send password reset email</Button>
            <Input label="Current password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} type="password" aria-label="Current password" />
            <Input label="New password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} type="password" aria-label="New password" />
            <Button onClick={() => void withFeedback(async () => {
              await changeCurrentUserPassword(currentPassword, newPassword)
              setCurrentPassword('')
              setNewPassword('')
            }, 'Password changed successfully.')}>Change password</Button>
            <Input label="New email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} type="email" aria-label="New email" />
            <Button variant="secondary" onClick={() => void withFeedback(async () => {
              await changeCurrentUserEmail(currentPassword, newEmail)
              setNewEmail('')
            }, 'Email changed. Please verify your new address.')}>Change email</Button>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Privacy</h2>
          <div className="mt-4 space-y-3">
            <label className="text-sm font-medium text-slate-700" htmlFor="privacyVisibility">Profile visibility</label>
            <select
              id="privacyVisibility"
              value={privacySettings?.profileVisibility ?? 'everyone'}
              onChange={(event) => {
                const value = event.target.value as ProfileSettings['profileVisibility']
                void withFeedback(async () => {
                  await updateProfileSettings(profile.uid, { profileVisibility: value })
                  setPrivacySettings((current) => current ? { ...current, profileVisibility: value } : current)
                }, 'Privacy visibility updated.')
              }}
              className="w-full rounded-2xl border border-slate-200 px-3 py-2"
              aria-label="Profile visibility"
            >
              <option value="everyone">Everyone</option>
              <option value="school-only">School only</option>
              <option value="contacts-only">Contacts only</option>
            </select>

            <ToggleRow
              label="Discoverable by name"
              checked={settings?.privacy.discoverableByName ?? true}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { privacy: { ...settings!.privacy, discoverableByName: checked } }), 'Name discovery updated.')}
            />
            <ToggleRow
              label="Discoverable by email"
              checked={settings?.privacy.discoverableByEmail ?? false}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { privacy: { ...settings!.privacy, discoverableByEmail: checked } }), 'Email discovery updated.')}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Notifications</h2>
          <div className="mt-4 space-y-3">
            <ToggleRow
              label="Email notifications"
              checked={settings?.notifications.email ?? true}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { notifications: { ...settings!.notifications, email: checked } }), 'Email notification preference updated.')}
            />
            <ToggleRow
              label="Push notifications"
              checked={settings?.notifications.push ?? true}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { notifications: { ...settings!.notifications, push: checked } }), 'Push notification preference updated.')}
            />
            <ToggleRow
              label="In-app notifications"
              checked={settings?.notifications.inApp ?? true}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { notifications: { ...settings!.notifications, inApp: checked } }), 'In-app notification preference updated.')}
            />
            <ToggleRow
              label="Community alerts"
              checked={notificationSettings?.communities ?? true}
              onChange={(checked) => void withFeedback(async () => {
                await updateNotificationSettings(profile.uid, { communities: checked })
                setNotificationSettings((current) => current ? { ...current, communities: checked } : current)
              }, 'Community notification setting updated.')}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Appearance</h2>
          <div className="mt-4 space-y-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <Button variant={settings?.appearance.theme === 'light' ? 'primary' : 'secondary'} onClick={() => void withFeedback(() => updateUserSettings(profile.uid, { appearance: { ...settings!.appearance, theme: 'light' } }), 'Theme set to light.')}><Sun className="h-4 w-4" />Light</Button>
              <Button variant={settings?.appearance.theme === 'dark' ? 'primary' : 'secondary'} onClick={() => void withFeedback(() => updateUserSettings(profile.uid, { appearance: { ...settings!.appearance, theme: 'dark' } }), 'Theme set to dark.')}><Moon className="h-4 w-4" />Dark</Button>
              <Button variant={settings?.appearance.theme === 'system' ? 'primary' : 'secondary'} onClick={() => void withFeedback(() => updateUserSettings(profile.uid, { appearance: { ...settings!.appearance, theme: 'system' } }), 'Theme set to system.')}><Monitor className="h-4 w-4" />System</Button>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Language</h2>
          <div className="mt-4 flex gap-3">
            <select
              value={language}
              onChange={(event) => {
                const next = event.target.value
                setLanguage(next)
                void withFeedback(async () => {
                  await updateUserProfile(profile.uid, { language: next })
                }, 'Language updated.')
              }}
              className="w-full rounded-2xl border border-slate-200 px-3 py-2"
              aria-label="Language selection"
            >
              {availableLanguages.map((code) => (
                <option key={code} value={code}>{code.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Accessibility</h2>
          <div className="mt-4 space-y-3">
            <ToggleRow
              label="Reduced motion"
              checked={settings?.appearance.reducedMotion ?? false}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { appearance: { ...settings!.appearance, reducedMotion: checked } }), 'Reduced motion updated.')}
            />
            <ToggleRow
              label="High contrast mode"
              checked={settings?.appearance.highContrast ?? false}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { appearance: { ...settings!.appearance, highContrast: checked } }), 'Contrast mode updated.')}
            />
            <ToggleRow
              label="Keyboard navigation hints"
              checked={settings?.accessibility.keyboardMode ?? false}
              onChange={(checked) => void withFeedback(() => updateUserSettings(profile.uid, { accessibility: { ...settings!.accessibility, keyboardMode: checked } }), 'Keyboard mode updated.')}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Storage</h2>
          <p className="mt-3 text-sm text-slate-600">Estimated media usage: <span className="font-semibold text-slate-900">{storageMb} MB</span></p>
          <div className="mt-4 space-y-3">
            <label className="text-sm font-medium text-slate-700" htmlFor="mediaAutoDelete">Auto-delete media after (days, 0 = disabled)</label>
            <Input
              id="mediaAutoDelete"
              type="number"
              value={String(settings?.storage.mediaAutoDeleteDays ?? 0)}
              onChange={(event) => {
                const value = Math.max(0, Number(event.target.value) || 0)
                void withFeedback(() => updateUserSettings(profile.uid, { storage: { mediaAutoDeleteDays: value } }), 'Storage retention updated.')
              }}
            />
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Blocked users</h2>
          {!blockedUsers.length ? <p className="mt-3 text-sm text-slate-600">No blocked users.</p> : null}
          <div className="mt-3 space-y-2">
            {blockedUsers.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                <p className="text-sm text-slate-700">{entry.blockedUid}</p>
                <Button variant="secondary" onClick={() => void withFeedback(async () => {
                  await unblockUserFromSettings(entry.blockedUid)
                  setBlockedUsers((current) => current.filter((item) => item.id !== entry.id))
                }, 'User unblocked.')}>Unblock</Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="text-lg font-semibold text-slate-900">Connected schools</h2>
          <div className="mt-3 flex gap-2">
            <Input value={newSchool} onChange={(event) => setNewSchool(event.target.value)} placeholder="Add school domain" aria-label="Add connected school" />
            <Button onClick={() => void withFeedback(async () => {
              await addConnectedSchool(profile.uid, newSchool)
              setConnectedSchools(await getConnectedSchools(profile.uid))
              setNewSchool('')
            }, 'Connected school added.')}>Add</Button>
          </div>
          <div className="mt-3 space-y-2">
            {connectedSchools.map((school) => (
              <div key={school} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                <p className="text-sm text-slate-700">{school}</p>
                {school !== profile.school ? <Button variant="secondary" onClick={() => void withFeedback(async () => {
                  await removeConnectedSchool(profile.uid, school)
                  setConnectedSchools(await getConnectedSchools(profile.uid))
                }, 'Connected school removed.')}>Remove</Button> : <span className="text-xs text-slate-500">Primary</span>}
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900">Sessions and devices</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <p className="font-semibold">Current session</p>
              <p className="mt-1 flex items-center gap-2"><Smartphone className="h-4 w-4" /> {sessionDetails.device}</p>
              <p className="mt-1">{sessionDetails.browser}</p>
              <p className="mt-1">Last login: {profile.lastLogin ? profile.lastLogin.toLocaleString() : 'Unknown'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <p className="font-semibold">Security review</p>
              <p className="mt-1">Last reviewed: {settings?.sessions.lastSecurityReviewAt ? settings.sessions.lastSecurityReviewAt.toLocaleString() : 'Never'}</p>
              <Button className="mt-2" variant="secondary" onClick={() => void withFeedback(() => markSecurityReview(profile.uid), 'Security review timestamp updated.')}>Mark reviewed</Button>
            </div>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="text-lg font-semibold text-slate-900">Data and account lifecycle</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => void exportData()}><Download className="h-4 w-4" />Export personal data</Button>
            <Input label="Password to confirm account deletion" type="password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} className="max-w-md" />
            <Button onClick={() => void withFeedback(async () => {
              await deleteCurrentAccount(deletePassword)
            }, 'Account deleted.') } className="bg-rose-600 text-white hover:bg-rose-700"><Trash2 className="h-4 w-4" />Delete account</Button>
          </div>
          <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="flex items-start gap-2"><ShieldAlert className="mt-0.5 h-4 w-4" /> Sensitive actions require a recent login via password re-authentication.</p>
            <p className="mt-2 flex items-start gap-2"><Lock className="mt-0.5 h-4 w-4" /> If this fails, sign out and sign in again before retrying.</p>
          </div>
          <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900">
            <p className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4" /> Async actions now provide explicit success/failure feedback with retry options.</p>
          </div>
        </Card>
      </div>
    </PageShell>
  )
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
      <span className="text-sm text-slate-700">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 rounded-full transition ${checked ? 'bg-cyberblue' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-6' : 'left-1'}`} />
      </button>
    </label>
  )
}
