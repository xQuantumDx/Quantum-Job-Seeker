'use client'

import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from '@/components/ui/pagination'
import {
  Search,
  Filter,
  X,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Star,
  MapPin,
  Building2,
  Clock,
  Download,
  RefreshCw,
  Save,
  EyeOff,
  Send,
  FileText,
} from 'lucide-react'
import { formatSalary, formatRelativeTime, getMatchScoreColor, cn, JobSourceType, JobStatus } from '@/lib/utils'
import { JobFiltersSchema, JobFilters } from '@/lib/types'
import { z } from 'zod'

interface Job {
  id: string
  title: string
  company: string
  companyLogo: string | null
  location: string
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string
  salaryPeriod: string
  url: string
  description: string
  postedDate: string
  source: JobSourceType
  matchScore: number | null
  matchReasons: string[]
  missingSkills: string[]
  resumeKeywords: string[]
  isRemote: boolean
  isHybrid: boolean
  status: JobStatus
  createdAt: string
  applications: Array<{ id: string; status: string }>
  savedJobs: Array<{ id: string }>
}

interface JobsResponse {
  success: boolean
  data: Job[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const SOURCE_OPTIONS = [
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'STEPSTONE', label: 'StepStone' },
  { value: 'INDEED', label: 'Indeed' },
  { value: 'BUNDESAGENTUR', label: 'Bundesagentur' },
  { value: 'HEISE', label: 'Heise Jobs' },
  { value: 'OTHER', label: 'Other' },
]

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'SAVED', label: 'Saved' },
  { value: 'IGNORED', label: 'Ignored' },
  { value: 'APPLIED', label: 'Applied' },
  { value: 'INTERVIEWING', label: 'Interviewing' },
  { value: 'OFFER', label: 'Offer' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ARCHIVED', label: 'Archived' },
]

const SORT_OPTIONS = [
  { value: 'matchScore', label: 'Match Score' },
  { value: 'postedDate', label: 'Posted Date' },
  { value: 'createdAt', label: 'Added Date' },
  { value: 'salary', label: 'Salary' },
  { value: 'company', label: 'Company' },
]

export default function JobsPage() {
  const queryClient = useQueryClient()
  const [filters, setFilters] = useState<JobFilters>({
    page: 1,
    limit: 20,
    sortBy: 'matchScore',
    sortOrder: 'desc',
  })
  const [showFilters, setShowFilters] = useState(false)
  const [selectedJobs, setSelectedJobs] = useState<string[]>([])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['jobs', filters],
    queryFn: async () => {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          if (Array.isArray(value)) {
            value.forEach(v => params.append(key, v))
          } else {
            params.set(key, String(value))
          }
        }
      })
      const res = await fetch(`/api/jobs?${params.toString()}`)
      if (!res.ok) throw new Error('Failed to fetch jobs')
      return res.json() as Promise<JobsResponse>
    },
    placeholderData: (previousData) => previousData,
  })

  const updateFilters = useCallback((newFilters: Partial<JobFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters, page: 1 }))
  }, [])

  const clearFilters = useCallback(() => {
    setFilters({
      page: 1,
      limit: 20,
      sortBy: 'matchScore',
      sortOrder: 'desc',
    })
  }, [])

  const hasActiveFilters = Object.entries(filters).some(([key, value]) => {
    if (['page', 'limit', 'sortBy', 'sortOrder'].includes(key)) return false
    if (value === undefined || value === null || value === '') return false
    if (Array.isArray(value) && value.length === 0) return false
    return true
  })

  // Mutations
  const saveJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch('/api/saved-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      })
      if (!res.ok) throw new Error('Failed to save job')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  const ignoreJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch(`/api/jobs/${jobId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'IGNORED' }),
      })
      if (!res.ok) throw new Error('Failed to ignore job')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })

  const applyJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      })
      if (!res.ok) throw new Error('Failed to create application')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedJobs(data?.data.map(j => j.id) || [])
    } else {
      setSelectedJobs([])
    }
  }

  const handleSelectJob = (jobId: string, checked: boolean) => {
    setSelectedJobs(prev => checked ? [...prev, jobId] : prev.filter(id => id !== jobId))
  }

  if (isLoading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <Card className="skeleton h-40" />
        <Card className="skeleton h-[500px]" />
      </div>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-destructive">Failed to load jobs</p>
          <Button onClick={() => refetch()} className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  const jobs = data?.data || []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Jobs</h1>
          <p className="text-muted-foreground mt-1">
            {meta?.total || 0} jobs found • {meta?.totalPages || 0} pages
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button asChild>
            <a href="/dashboard/jobs?action=scan">
              <Search className="h-4 w-4 mr-2" />
              Scan Now
            </a>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className={cn('overflow-hidden transition-all duration-300', showFilters ? '' : 'h-0 p-0 border-0')}>
        <CardContent className="pt-0">
          <div className="flex flex-col sm:flex-row gap-4 p-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search jobs..."
                value={filters.search || ''}
                onChange={(e) => updateFilters({ search: e.target.value || undefined })}
                className="pl-10"
              />
            </div>

            <Select
              value={filters.sources?.join(',') || ''}
              onValueChange={(value) => updateFilters({ sources: value ? value.split(',') as JobSourceType[] : undefined })}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Sources" />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.status?.join(',') || ''}
              onValueChange={(value) => updateFilters({ status: value ? value.split(',') as JobStatus[] : undefined })}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.sortBy}
              onValueChange={(value) => updateFilters({ sortBy: value as JobFilters['sortBy'] })}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.sortOrder}
              onValueChange={(value) => updateFilters({ sortOrder: value as JobFilters['sortOrder'] })}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Order" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Descending</SelectItem>
                <SelectItem value="asc">Ascending</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowFilters(!showFilters)}
              >
                {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="h-4 w-4 mr-2" />
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Jobs Table */}
      <Card>
        <CardContent className="p-0">
          {selectedJobs.length > 0 && (
            <div className="px-4 py-2 bg-primary/5 border-b border-border flex items-center justify-between">
              <span className="text-sm font-medium">{selectedJobs.length} selected</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => selectedJobs.forEach(id => saveJobMutation.mutate(id))}>
                  <Save className="h-4 w-4 mr-2" />
                  Save
                </Button>
                <Button variant="outline" size="sm" onClick={() => selectedJobs.forEach(id => ignoreJobMutation.mutate(id))}>
                  <EyeOff className="h-4 w-4 mr-2" />
                  Ignore
                </Button>
                <Button variant="outline" size="sm" onClick={() => selectedJobs.forEach(id => applyJobMutation.mutate(id))}>
                  <Send className="h-4 w-4 mr-2" />
                  Apply
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setSelectedJobs([])}>
                  <X className="h-4 w-4 mr-2" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          <div className="table-container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <input
                      type="checkbox"
                      checked={jobs.length > 0 && selectedJobs.length === jobs.length}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      className="rounded border-input"
                    />
                  </TableHead>
                  <TableHead className="w-[35%]">Job</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="hidden md:table-cell w-[80px]">Match</TableHead>
                  <TableHead className="hidden lg:table-cell">Location</TableHead>
                  <TableHead className="hidden xl:table-cell w-[120px]">Source</TableHead>
                  <TableHead className="w-[100px]">Status</TableHead>
                  <TableHead className="w-[120px]">Added</TableHead>
                  <TableHead className="w-[60px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.map((job) => (
                  <TableRow key={job.id} className="hover:bg-accent/50">
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedJobs.includes(job.id)}
                        onChange={(e) => handleSelectJob(job.id, e.target.checked)}
                        className="rounded border-input"
                      />
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="font-medium truncate max-w-[350px]">{job.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {job.isRemote && <Badge variant="info" size="sm">Remote</Badge>}
                          {job.isHybrid && <Badge variant="warning" size="sm">Hybrid</Badge>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{job.company}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      {job.matchScore !== null ? (
                        <div className="flex items-center gap-1">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-xs font-medium',
                              getMatchScoreColor(job.matchScore)
                            )}
                          >
                            {job.matchScore.toFixed(1)}
                          </span>
                          <Star className="h-3 w-3 text-yellow-400" />
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        <span className="truncate max-w-[200px]">{job.location}</span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden xl:table-cell">
                      <Badge variant="secondary" size="sm">{job.source}</Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          job.status === 'NEW' ? 'default' :
                          job.status === 'SAVED' ? 'success' :
                          job.status === 'APPLIED' ? 'info' :
                          job.status === 'INTERVIEWING' ? 'warning' :
                          job.status === 'OFFER' ? 'success' :
                          job.status === 'REJECTED' ? 'destructive' :
                          job.status === 'IGNORED' ? 'secondary' : 'default'
                        }
                        size="sm"
                      >
                        {job.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatRelativeTime(job.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <a
                              href={job.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-2"
                            >
                              <ExternalLink className="h-4 w-4" />
                              View Job
                            </a>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => saveJobMutation.mutate(job.id)}
                            disabled={saveJobMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <Save className="h-4 w-4" />
                            Save
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => applyJobMutation.mutate(job.id)}
                            disabled={applyJobMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <Send className="h-4 w-4" />
                            Apply
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => ignoreJobMutation.mutate(job.id)}
                            disabled={ignoreJobMutation.isPending}
                            className="flex items-center gap-2 text-destructive"
                          >
                            <EyeOff className="h-4 w-4" />
                            Ignore
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <a
                              href={`/dashboard/jobs/${job.id}`}
                              className="flex items-center gap-2"
                            >
                              <FileText className="h-4 w-4" />
                              Details
                            </a>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border">
              <Pagination>
                <PaginationContent>
                  <PaginationPrevious
                    href={meta.page > 1 ? `?page=${meta.page - 1}&${new URLSearchParams(filters as any).toString()}` : undefined}
                  />
                  {Array.from({ length: Math.min(meta.totalPages, 5) }, (_, i) => {
                    let pageNum: number
                    if (meta.totalPages <= 5) {
                      pageNum = i + 1
                    } else if (meta.page <= 3) {
                      pageNum = i + 1
                    } else if (meta.page >= meta.totalPages - 2) {
                      pageNum = meta.totalPages - 4 + i
                    } else {
                      pageNum = meta.page - 2 + i
                    }
                    return (
                      <PaginationItem key={pageNum}>
                        <PaginationLink
                          isActive={pageNum === meta.page}
                          href={`?page=${pageNum}&${new URLSearchParams(filters as any).toString()}`}
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  )}
                  <PaginationNext
                    href={meta.page < meta.totalPages ? `?page=${meta.page + 1}&${new URLSearchParams(filters as any).toString()}` : undefined}
                  />
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}