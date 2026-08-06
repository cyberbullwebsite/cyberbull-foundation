import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Loader2, School2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageShell } from '@/components/ui/PageShell'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { submitSchoolRequest } from '@/services/schoolService'

const schoolRequestSchema = z.object({
  schoolName: z.string().trim().min(2, 'School name is required.'),
  city: z.string().trim().min(2, 'City is required.'),
  country: z.string().trim().min(2, 'Country is required.'),
  website: z.string().trim().url('Enter a valid website URL.'),
  schoolEmailDomain: z.string().trim().min(3, 'Provide a school email domain.'),
  requesterEmail: z.string().trim().email('Enter a valid email address.'),
  message: z.string().trim().min(10, 'Add a short note explaining the request.'),
})

type SchoolRequestForm = z.infer<typeof schoolRequestSchema>

export function SchoolRegistrationPage() {
  const navigate = useNavigate()
  const { profile, firebaseUser } = useAuth()
  const { t } = useLanguage()
  const [notice, setNotice] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState(false)

  const form = useForm<SchoolRequestForm>({
    resolver: zodResolver(schoolRequestSchema),
    defaultValues: {
      schoolName: '',
      city: '',
      country: '',
      website: '',
      schoolEmailDomain: '',
      requesterEmail: profile?.email ?? '',
      message: '',
    },
  })

  useEffect(() => {
    document.title = 'CyberBull - School registration'
  }, [])

  useEffect(() => {
    if (profile?.email) {
      form.setValue('requesterEmail', profile.email)
    }
  }, [form, profile?.email])

  const onSubmit = form.handleSubmit(async (values) => {
    setNotice(null)
    try {
      await submitSchoolRequest({
        schoolName: values.schoolName,
        city: values.city,
        country: values.country,
        website: values.website,
        schoolEmailDomain: values.schoolEmailDomain,
        requesterEmail: values.requesterEmail,
        message: values.message,
        requesterUid: firebaseUser?.uid ?? '',
      })
      setSubmitted(true)
      setNotice(t.schoolRegistration.success)
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Unable to submit the school request.')
    }
  })

  return (
    <PageShell title={t.schoolRegistration.title} description={t.schoolRegistration.subtitle} maxWidth="2xl" actions={
      <Button variant="secondary" onClick={() => navigate('/dashboard')}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        {t.schoolRegistration.back}
      </Button>
    }>
      <Card className="p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyberblue/10 text-cyberblue">
            <School2 className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Bring a school into CyberBull</h2>
            <p className="mt-1 text-sm text-slate-600">This request creates the first step for a private digital campus for students at your school.</p>
          </div>
        </div>

        {submitted ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              {notice ?? t.schoolRegistration.success}
            </div>
            <p className="mt-2">The request is now waiting for the owner team to review it.</p>
          </div>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div className="grid gap-4 md:grid-cols-2">
            <Input label={t.schoolRegistration.schoolName} placeholder="St. Mary’s College" error={form.formState.errors.schoolName?.message} {...form.register('schoolName')} />
            <Input label={t.schoolRegistration.city} placeholder="Leuven" error={form.formState.errors.city?.message} {...form.register('city')} />
            <Input label={t.schoolRegistration.country} placeholder="Belgium" error={form.formState.errors.country?.message} {...form.register('country')} />
            <Input label={t.schoolRegistration.website} placeholder="https://school.example" error={form.formState.errors.website?.message} {...form.register('website')} />
            <Input label={t.schoolRegistration.schoolEmailDomain} placeholder="student.school.be" error={form.formState.errors.schoolEmailDomain?.message} {...form.register('schoolEmailDomain')} />
            <Input label={t.schoolRegistration.requesterEmail} placeholder="you@school.be" error={form.formState.errors.requesterEmail?.message} {...form.register('requesterEmail')} />
          </div>

          <div className="space-y-2">
            <label className="cyber-label block" htmlFor="message">{t.schoolRegistration.message}</label>
            <textarea
              id="message"
              rows={5}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm outline-none transition focus:border-cyberblue focus:ring-4 focus:ring-cyberblue/10"
              placeholder="Share why this school should be part of CyberBull."
              {...form.register('message')}
            />
            {form.formState.errors.message ? <p className="text-xs font-medium text-rose-600">{form.formState.errors.message.message}</p> : null}
          </div>

          {notice && !submitted ? <p className="text-sm text-rose-600">{notice}</p> : null}

          <div className="flex flex-wrap gap-3 pt-2">
            <Button type="submit" isLoading={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {t.schoolRegistration.submit}
            </Button>
            <Button variant="secondary" type="button" onClick={() => navigate('/dashboard')}>
              {t.schoolRegistration.back}
            </Button>
          </div>
        </form>
      </Card>
    </PageShell>
  )
}
