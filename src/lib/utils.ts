import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatSalary(min: number | null, max: number | null, currency = 'EUR', period = 'year'): string {
  if (!min && !max) return 'Negotiable'
  const formatter = new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
  if (min && max) {
    return `${formatter.format(min)} - ${formatter.format(max)} / ${period}`
  }
  if (min) {
    return `From ${formatter.format(min)} / ${period}`
  }
  return `Up to ${formatter.format(max!)} / ${period}`
}

export function formatDate(date: Date | string): string {
  const d = new Date(date)
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatRelativeTime(date: Date | string): string {
  const d = new Date(date)
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffMinutes = Math.floor(diffMs / (1000 * 60))

  if (diffDays > 0) {
    return diffDays === 1 ? 'Yesterday' : `${diffDays} days ago`
  }
  if (diffHours > 0) {
    return `${diffHours}h ago`
  }
  if (diffMinutes > 0) {
    return `${diffMinutes}m ago`
  }
  return 'Just now'
}

export function getMatchScoreColor(score: number): string {
  if (score >= 8) return 'text-green-400 bg-green-500/10 border-green-500/20'
  if (score >= 6) return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20'
  if (score >= 4) return 'text-orange-400 bg-orange-500/10 border-orange-500/20'
  return 'text-red-400 bg-red-500/10 border-red-500/20'
}

export function getMatchScoreLabel(score: number): string {
  if (score >= 9) return 'Perfect Match'
  if (score >= 8) return 'Excellent Match'
  if (score >= 7) return 'Strong Match'
  if (score >= 6) return 'Good Match'
  if (score >= 5) return 'Fair Match'
  if (score >= 4) return 'Weak Match'
  return 'Poor Match'
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.slice(0, length).trim() + '...'
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  ms: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout>
  return (...args: Parameters<T>) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn(...args), ms)
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
}

export function parseJobUrl(url: string): { source: string; jobId: string } | null {
  try {
    const urlObj = new URL(url)
    const hostname = urlObj.hostname.replace('www.', '')

    if (hostname.includes('linkedin.com')) {
      const match = urlObj.pathname.match(/\/jobs\/view\/(\d+)/)
      return { source: 'LINKEDIN', jobId: match?.[1] || '' }
    }
    if (hostname.includes('stepstone.de')) {
      const match = urlObj.pathname.match(/\/job\/(\d+)/)
      return { source: 'STEPSTONE', jobId: match?.[1] || '' }
    }
    if (hostname.includes('indeed.com') || hostname.includes('indeed.de')) {
      const match = urlObj.searchParams.get('jk') || urlObj.pathname.match(/\/viewjob\?jk=([a-f0-9]+)/)?.[1]
      return { source: 'INDEED', jobId: match || '' }
    }
    if (hostname.includes('arbeitsagentur.de')) {
      const match = urlObj.pathname.match(/\/jobsuche\/job\/(\d+)/)
      return { source: 'BUNDESAGENTUR', jobId: match?.[1] || '' }
    }
    if (hostname.includes('heise.de')) {
      const match = urlObj.pathname.match(/\/jobs\/(\d+)/)
      return { source: 'HEISE', jobId: match?.[1] || '' }
    }
    return { source: 'OTHER', jobId: url }
  } catch {
    return null
  }
}

export function isValidUrl(url: string): boolean {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '')
  } catch {
    return ''
  }
}