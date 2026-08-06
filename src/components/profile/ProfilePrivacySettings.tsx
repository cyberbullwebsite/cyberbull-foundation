import type { ProfileSettings } from '@/types/profile'
import { Button } from '@/components/ui/Button'

interface ProfilePrivacySettingsProps {
  value: ProfileSettings
  onChange: (value: ProfileSettings) => void
  onSave: () => Promise<void>
  saving?: boolean
}

export function ProfilePrivacySettings({ value, onChange, onSave, saving = false }: ProfilePrivacySettingsProps) {
  return (
    <div className="space-y-4">
      <div>
        <label className="text-sm font-medium text-slate-700">Who can view profile</label>
        <select
          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          value={value.profileVisibility}
          onChange={(event) => onChange({ ...value, profileVisibility: event.target.value as ProfileSettings['profileVisibility'] })}
        >
          <option value="everyone">Everyone in CyberBull</option>
          <option value="school-only">Same school only</option>
          <option value="contacts-only">Contacts only</option>
        </select>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-700">Who can send contact requests</label>
        <select
          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          value={value.contactRequestPermission}
          onChange={(event) => onChange({ ...value, contactRequestPermission: event.target.value as ProfileSettings['contactRequestPermission'] })}
        >
          <option value="everyone">Everyone</option>
          <option value="same-school">Same school only</option>
          <option value="nobody">Nobody</option>
        </select>
      </div>

      <div>
        <label className="text-sm font-medium text-slate-700">Who can send introductory messages</label>
        <select
          className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          value={value.introMessagePermission}
          onChange={(event) => onChange({ ...value, introMessagePermission: event.target.value as ProfileSettings['introMessagePermission'] })}
        >
          <option value="everyone">Everyone</option>
          <option value="same-school">Same school only</option>
          <option value="nobody">Nobody</option>
        </select>
      </div>

      <div className="flex justify-end">
        <Button onClick={() => void onSave()} isLoading={saving}>Save privacy settings</Button>
      </div>
    </div>
  )
}
