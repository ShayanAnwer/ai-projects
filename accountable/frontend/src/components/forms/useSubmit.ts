import { useState } from 'react'
import type { FieldErrors, FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { applyServerErrors } from '../../lib/validation'

/**
 * Save, toast, close; or put the messages under the fields and focus the first bad one.
 * `fields` is in the order they appear on screen, so "first" means first on screen
 * (React Hook Form's own order is registration order, which puts comboboxes last).
 */
export function useSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  fields: readonly string[],
  aliases: Record<string, string> = {},
) {
  const [formErrors, setFormErrors] = useState<string[]>([])
  async function run(save: () => Promise<unknown>, success: string, done: () => void) {
    setFormErrors([])
    try {
      await save()
      toast.success(success)
      done()
    } catch (error) {
      const { unplaced, placed } = applyServerErrors(error, form.setError, fields, aliases)
      setFormErrors(unplaced)
      const first = fields.find((f) => placed.includes(f))
      if (first) form.setFocus(first as Path<T>)
    }
  }
  function focusFirst(errors: FieldErrors<T>) {
    const first = fields.find((f) => f in errors)
    if (first) form.setFocus(first as Path<T>)
  }
  return { formErrors, run, onInvalid: focusFirst }
}
