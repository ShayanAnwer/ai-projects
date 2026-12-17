import { render, screen } from '@testing-library/react'
import type { StatusKey } from '../../lib/stages'
import { LateBadge, StageBadge, StatusBadge } from './Badges'

describe('badges', () => {
  it('a stage badge names the stage', () => {
    render(<StageBadge value="negotiation" />)
    expect(screen.getByText('Negotiation')).toHaveClass('badge')
  })

  it('a status badge names the status, and falls back to the first for an unknown one', () => {
    const { rerender } = render(<StatusBadge value="customer" />)
    expect(screen.getByText('Customer')).toBeInTheDocument()
    rerender(<StatusBadge value={'archived' as StatusKey} />)
    expect(screen.getByText('Lead')).toBeInTheDocument()
  })

  it('stage and status badges take their colours from tokens, so they follow the mode', () => {
    render(
      <>
        <StageBadge value="proposal" />
        <StatusBadge value="customer" />
      </>,
    )
    for (const label of ['Proposal', 'Customer']) {
      const badge = screen.getByText(label)
      expect(badge.style.background).toMatch(/^var\(--[\w-]+\)$/)
      expect(badge.style.color).toMatch(/^var\(--[\w-]+\)$/)
    }
    expect((screen.getByText('Proposal').firstElementChild as HTMLElement).style.background).toBe(
      'var(--stage-proposal)',
    )
  })

  it('the Late badge says Late', () => {
    render(<LateBadge />)
    expect(screen.getByText('Late')).toHaveClass('badge', 'late')
  })
})
