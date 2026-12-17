/** Open any record form from anywhere: the dashboard, a table, a record page or the board. */
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react'
import type { Activity, Contact, Deal, Organization } from '../../api/types'
import { ActivityForm, type ActivityTarget } from './ActivityForm'
import { ContactForm, type ContactDefaults } from './ContactForm'
import { DealForm, type DealDefaults } from './DealForm'
import { OrganizationForm } from './OrganizationForm'
import { Sheet } from './Sheet'

type Open =
  | { kind: 'organization'; organization?: Organization }
  | { kind: 'contact'; contact?: Contact; defaults?: ContactDefaults }
  | { kind: 'deal'; deal?: Deal; defaults?: DealDefaults }
  | { kind: 'activity'; activity?: Activity; fixed?: ActivityTarget }

interface FormsApi {
  openOrganization: (organization?: Organization) => void
  openContact: (contact?: Contact, defaults?: ContactDefaults) => void
  openDeal: (deal?: Deal, defaults?: DealDefaults) => void
  openActivity: (activity?: Activity, fixed?: ActivityTarget, returnFocus?: HTMLElement | null) => void
}

const Ctx = createContext<FormsApi | null>(null)

export function useForms(): FormsApi {
  const api = useContext(Ctx)
  if (!api) throw new Error('useForms must be used inside FormsProvider')
  return api
}

function titleFor(open: Open): string {
  switch (open.kind) {
    case 'organization':
      return open.organization ? `Edit ${open.organization.name}` : 'New organization'
    case 'contact':
      return open.contact ? `Edit ${open.contact.name}` : 'New contact'
    case 'deal':
      return open.deal ? `Edit ${open.deal.name}` : 'New deal'
    case 'activity':
      return open.activity ? 'Edit activity' : 'Log activity'
  }
}

export function FormsProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open | null>(null)
  const [returnFocus, setReturnFocus] = useState<HTMLElement | null>(null)
  const show = useCallback((next: Open, focus?: HTMLElement | null) => {
    setReturnFocus(focus ?? (document.activeElement as HTMLElement | null))
    setOpen(next)
  }, [])
  const api = useMemo<FormsApi>(
    () => ({
      openOrganization: (organization) => show({ kind: 'organization', organization }),
      openContact: (contact, defaults) => show({ kind: 'contact', contact, defaults }),
      openDeal: (deal, defaults) => show({ kind: 'deal', deal, defaults }),
      openActivity: (activity, fixed, focus) => show({ kind: 'activity', activity, fixed }, focus),
    }),
    [show],
  )
  const close = () => setOpen(null)
  return (
    <Ctx.Provider value={api}>
      {children}
      <Sheet open={open !== null} title={open ? titleFor(open) : ''} onClose={close} returnFocus={returnFocus}>
        {open?.kind === 'organization' ? <OrganizationForm organization={open.organization} onDone={close} /> : null}
        {open?.kind === 'contact' ? (
          <ContactForm contact={open.contact} defaults={open.defaults} onDone={close} />
        ) : null}
        {open?.kind === 'deal' ? <DealForm deal={open.deal} defaults={open.defaults} onDone={close} /> : null}
        {open?.kind === 'activity' ? <ActivityForm activity={open.activity} fixed={open.fixed} onDone={close} /> : null}
      </Sheet>
    </Ctx.Provider>
  )
}
