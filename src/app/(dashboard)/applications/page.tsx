'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationPrevious,
  PaginationNext,
} from '@/components/ui/pagination'
import {
  Briefcase,
  ExternalLink,
  Trash2,
  FileText,
  Edit2,
  Calendar,
  Send,
  CheckCircle,
  XCircle,
  Clock,
  AlertCircle,
} from 'lucide-react'
import { formatRelativeTime, cn, ApplicationStatus } from '@/lib/utils'
import { formatDate } from '@/lib/utils'

interface Application {
  id: string
  status: ApplicationStatus
  coverLetter: string | null
  resumeUrl: string | null
  appliedAt: string | null
  responseAt: string | null
  notes: string | null
  followUpDate: string | null
  createdAt: string
  updatedAt: string
  job: {
    id: string
    title: string
    company: string
    location: string
    url: string
    matchScore: number | null
    isRemote: boolean
    isHybrid: boolean
  }
}

interface ApplicationsResponse {
  success: boolean
  data: Application[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'INTERVIEW_SCHEDULED', label: 'Interview Scheduled' },
  { value: 'INTERVIEW_COMPLETED', label: 'Interview Completed' },
  { value: 'OFFER_RECEIVED', label: 'Offer Received' },
  { value: 'OFFER_ACCEPTED', label: 'Offer Accepted' },
  { value: 'OFFER_DECLINED', label: 'Offer Declined' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
]

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  DRAFT: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  SUBMITTED: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  UNDER_REVIEW: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  INTERVIEW_SCHEDULED: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  INTERVIEW_COMPLETED: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  OFFER_RECEIVED: 'bg-green-500/10 text-green-400 border-green-500/20',
  OFFER_ACCEPTED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  OFFER_DECLINED: 'bg-red-500/10 text-red-400 border-red-500/20',
  REJECTED: 'bg-red-500/10 text-red-400 border-red-500/20',
  WITHDRAWN: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

const STATUS_ICONS: Record<ApplicationStatus, React.ComponentType<{ className?: string }>> = {
  DRAFT: FileText,
  SUBMITTED: Send,
  UNDER_REVIEW: Clock,
  INTERVIEW_SCHEDULED: Calendar,
  INTERVIEW_COMPLETED: CheckCircle,
  OFFER_RECEIVED: CheckCircle,
  OFFER_ACCEPTED: CheckCircle,
  OFFER_DECLINED: XCircle,
  REJECTED: XCircle,
  WITHDRAWN: AlertCircle,
}

export default function ApplicationsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string>('')

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['applications', page, statusFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ page: page.toString(), limit: '20' })
      if (statusFilter) params.set('status', statusFilter)
      const res = await fetch(`/api/applications?${params.toString()}`)
      if (!res.ok) throw new Error('Failed to fetch applications')
      return res.json() as Promise<ApplicationsResponse>
    },
  })

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ApplicationStatus }) => {
      const res = await fetch(`/api/applications/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!res.ok) throw new Error('Failed to update application')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  const deleteApplication = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/applications/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete application')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['applications'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <Card className="skeleton h-[500px]" />
      </div>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-destructive">Failed to load applications</p>
          <Button onClick={() => refetch()} className="mt-4">Retry</Button>
        </CardContent>
      </Card>
    )
  }

  const applications = data?.data || []
  const meta = data?.meta

  if (applications.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Briefcase className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No applications yet</h3>
          <p className="text-muted-foreground mb-4 max-w-sm mx-auto">
            Start applying to jobs from the Jobs page to track your applications here.
          </p>
          <Button asChild>
            <a href="/dashboard/jobs">Browse Jobs</a>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Applications</h1>
          <p className="text-muted-foreground mt-1">
            {meta?.total || 0} application{meta?.total !== 1 ? 's' : ''} tracked
          </p>
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All Statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">All Statuses</SelectItem>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="table-container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[35%]">Job</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="hidden md:table-cell w-[150px]">Status</TableHead>
                  <TableHead className="hidden lg:table-cell w-[120px]">Applied</TableHead>
                  <TableHead className="hidden xl:table-cell w-[120px]">Follow-up</TableHead>
                  <TableHead className="w-[80px]">Match</TableHead>
                  <TableHead className="w-[60px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {applications.map((app) => {
                  const job = app.job
                  const Icon = STATUS_ICONS[app.status]
                  return (
                    <TableRow key={app.id} className="hover:bg-accent/50">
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
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={cn('gap-1', STATUS_COLORS[app.status])}>
                            <Icon className="h-3 w-3" />
                            {app.status.replace(/_/g, ' ')}
                          </Badge>
                          <Select
                            value={app.status}
                            onValueChange={(value) => updateStatus.mutate({ id: app.id, status: value as ApplicationStatus })}
                            disabled={updateStatus.isPending}
                          >
                            <SelectTrigger className="h-8 w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent                          />
                          </Select>
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {app.appliedAt ? formatDate(app.appliedAt) : <span className="text-muted-foreground">Not applied</span>}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        {app.followUpDate ? (
                          <div className="flex items-center gap-1 text-sm">
                            <Calendar className="h-3 w-3" />
                            <span className={new Date(app.followUpDate) < new Date() ? 'text-destructive' : ''}>
                              {formatDate(app.followUpDate)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {job.matchScore !== null ? (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-full text-xs font-medium',
                              getMatchScoreColor(job.matchScore)
                            )}
                          >
                            {job.matchScore.toFixed(1)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <ExternalLink className="h-4 w-4" />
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
                            <DropdownMenuItem asChild>
                              <a href={`/dashboard/applications/${app.id}`} className="flex items-center gap-2">
                                <FileText className="h-4 w-4" />
                                Details
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => deleteApplication.mutate(app.id)}
                              disabled={deleteApplication.isPending}
                              className="flex items-center gap-2 text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border">
              <Pagination>
                <PaginationContent>
                  <PaginationPrevious
                    href={page > 1 ? `?page=${page - 1}${statusFilter ? `&status=${statusFilter}` : ''}` : undefined}
                  />
                  {Array.from({ length: Math.min(meta.totalPages, 5) }, (_, i) => {
                    let pageNum: number
                    if (meta.totalPages <= 5) {
                      pageNum = i + 1
                    } else if (page <= 3) {
                      pageNum = i + 1
                    } else if (page >= meta.totalPages - 2) {
                      pageNum = meta.totalPages - 4 + i
                    } else {
                      pageNum = page - 2 + i
                    }
                    return (
                      <PaginationItem key={pageNum}>
                        <PaginationLink
                          isActive={pageNum === page}
                          href={`?page=${pageNum}${statusFilter ? `&status=${statusFilter}` : ''}`}
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  })}
                  <PaginationNext
                    href={page < meta.totalPages ? `?page=${page + 1}${statusFilter ? `&status=${statusFilter}` : ''}` : undefined}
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