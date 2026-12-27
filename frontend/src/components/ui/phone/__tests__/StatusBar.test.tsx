import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { StatusBar } from '../StatusBar'

describe('StatusBar', () => {
  it('shows no invented clock, signal or battery', () => {
    const { container } = render(<StatusBar />)
    expect(container).toHaveTextContent('')
    expect(container.querySelector('svg')).toBeNull()
  })

  it('renders custom title', () => {
    render(<StatusBar title="Home" />)
    expect(screen.getByText('Home')).toBeInTheDocument()
  })

  it('does not render notification bell when onNotifClick is not provided', () => {
    const { container } = render(<StatusBar />)
    const notifBell = container.querySelector('.notif-bell')
    expect(notifBell).not.toBeInTheDocument()
  })

  it('renders notification bell when onNotifClick is provided', () => {
    const { container } = render(<StatusBar onNotifClick={() => {}} />)
    const notifBell = container.querySelector('.notif-bell')
    expect(notifBell).toBeInTheDocument()
  })

  it('calls onNotifClick when notification bell is clicked', () => {
    const handleClick = vi.fn()
    const { container } = render(<StatusBar onNotifClick={handleClick} />)
    const notifBell = container.querySelector('.notif-bell')
    expect(notifBell).toBeInTheDocument()
    fireEvent.click(notifBell!)
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('shows notification dot when showNotifDot is true', () => {
    const { container } = render(<StatusBar onNotifClick={() => {}} showNotifDot />)
    const dot = container.querySelector('.notif-bell > div')
    expect(dot).toBeInTheDocument()
  })

  it('has dark background with NeighborHub tokens and border', () => {
    const { container } = render(<StatusBar />)
    const bar = container.firstChild as HTMLElement
    expect(bar.className).toContain('bg-nh-bg')
    expect(bar.className).toContain('border-nh-border')
    expect(bar.className).toContain('border-b')
  })
})
