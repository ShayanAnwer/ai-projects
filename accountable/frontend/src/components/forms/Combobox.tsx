/** A searchable select (Radix Popover + cmdk). */
import * as Popover from '@radix-ui/react-popover'
import { Command } from 'cmdk'
import { Check, ChevronsUpDown } from 'lucide-react'
import { forwardRef, useState } from 'react'
import styles from './Forms.module.css'

export interface ComboOption {
  value: string
  label: string
  hint?: string
  group?: string
}

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
  options: ComboOption[]
  placeholder: string
  searchPlaceholder: string
  /** Label for an option that clears the choice ("No organization"). */
  noneLabel?: string
  invalid?: boolean
  describedBy?: string
  onBlur?: () => void
}

export const Combobox = forwardRef<HTMLButtonElement, Props>(function Combobox(
  { id, value, onChange, options, placeholder, searchPlaceholder, noneLabel, invalid, describedBy, onBlur },
  ref,
) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.value === value)
  const groups = [...new Set(options.map((o) => o.group ?? ''))]
  const choose = (v: string) => {
    onChange(v)
    setOpen(false)
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          ref={ref}
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={open ? `${id}-options` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          className={styles.comboTrigger}
          onBlur={onBlur}
        >
          <span className={selected ? undefined : styles.placeholder}>{selected ? selected.label : placeholder}</span>
          <ChevronsUpDown aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content id={`${id}-options`} className={styles.popover} align="start" sideOffset={4}>
          <Command label={searchPlaceholder}>
            <Command.Input placeholder={searchPlaceholder} aria-label={searchPlaceholder} />
            <Command.List>
              <Command.Empty>Nothing matches.</Command.Empty>
              {noneLabel ? (
                <Command.Item value={`__none ${noneLabel}`} onSelect={() => choose('')}>
                  {noneLabel}
                  {value === '' ? <Check size={14} aria-label="Selected" /> : null}
                </Command.Item>
              ) : null}
              {groups.map((g) => (
                <Command.Group key={g || 'all'} heading={g || undefined}>
                  {options
                    .filter((o) => (o.group ?? '') === g)
                    .map((o) => (
                      <Command.Item
                        key={o.value}
                        value={`${o.label} ${o.hint ?? ''} ${o.value}`}
                        onSelect={() => choose(o.value)}
                      >
                        {o.label}
                        {o.hint ? <small>{o.hint}</small> : null}
                        {o.value === value ? <Check size={14} aria-label="Selected" /> : null}
                      </Command.Item>
                    ))}
                </Command.Group>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
})
