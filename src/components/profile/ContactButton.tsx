import { UserPlus, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { ProfileRelationship } from '@/types/profile'

interface ContactButtonProps {
  relationship: ProfileRelationship
  onRequest: () => Promise<void>
  loading?: boolean
}

export function ContactButton({ relationship, onRequest, loading = false }: ContactButtonProps) {
  if (relationship.isContact) {
    return <Button variant="secondary" disabled>Connected</Button>
  }

  if (relationship.outgoingRequestPending) {
    return <Button variant="secondary" disabled>Request sent</Button>
  }

  if (relationship.incomingRequestPending) {
    return <Button variant="secondary" disabled>Request pending</Button>
  }

  if (!relationship.canSendContactRequest) {
    return <Button variant="secondary" disabled>Cannot request</Button>
  }

  return (
    <Button onClick={() => void onRequest()} disabled={loading}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
      Add contact
    </Button>
  )
}
