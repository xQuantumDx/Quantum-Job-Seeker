'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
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
  Bookmark,
  ExternalLink,
  Trash2,
  Eye,
  Send,
  FileText,
  Tag,
  Edit2,
  X,
} from 'lucide-react'
import { formatSalary, formatRelativeTime, getMatchScoreColor, cn } from '@/lib/utils'
import { JobStatus } from '@prisma/client'

interface SavedJob {
  id: string
  notes: string | null
  tags: string[]
  createdAt: string
  job: {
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
    matchScore: number | null
    matchReasons: string[]
    missingSkills: string[]
    isRemote: boolean
    isHybrid: boolean
    status: JobStatus
    source: string
  }
}

interface SavedJobsResponse {
  success: boolean
  data: SavedJob[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export default function SavedJobsPage() {
  const queryClient = useQueryClient()
  const [page, setPage] = useState(1)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editNotes, setEditNotes] = useState('')
  const [editTags, setEditTags] = useState<string[]>([])

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['saved-jobs', page],
    queryFn: async () => {
      const res = await fetch(`/api/saved-jobs?page=${page}&limit=20`)
      if (!res.ok) throw new Error('Failed to fetch saved jobs')
      return res.json() as Promise<SavedJobsResponse>
    },
  })

  const removeSavedJob = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/saved-jobs/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to remove saved job')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-jobs'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] })
    },
  })

  const updateSavedJob = useMutation({
    mutationFn: async ({ id, notes, tags }: { id: string; notes: string; tags: string[] }) => {
      const res = await fetch(`/api/saved-jobs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes, tags }),
      })
      if (!res.ok) throw new Error('Failed to update saved job')
      return res.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-jobs'] })
      setEditingId(null)
    },
  })

  const startEdit = (savedJob: SavedJob) => {
    setEditingId(savedJob.id)
    setEditNotes(savedJob.notes || '')
    setEditTags(savedJob.tags || [])
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditNotes('')
    setEditTags([])
  }

  const handleSaveEdit = (id: string) => {
    updateSavedJob.mutate({ id, notes: editNotes, tags: editTags })
  }

  const handleTagInput = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && e.currentTarget.value.trim()) {
      e.preventDefault()
      setEditTags(prev => [...prev, e.currentTarget.value.trim()])
      e.currentTarget.value = ''
    }
  }

  const removeTag = (tag: string) => {
    setEditTags(prev => prev.filter(t => t !== tag))
  }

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
          <p className="text-destructive">Failed to load saved jobs</p>
          <Button onClick={() => refetch()} className="mt-4">Retry</Button>
        </CardContent>
      </Card>
    )
  }

  const savedJobs = data?.data || []
  const meta = data?.meta

  if (savedJobs.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Bookmark className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No saved jobs yet</h3>
          <p className="text-muted-foreground mb-4 max-w-sm mx-auto">
            Save interesting jobs from the Jobs page to track them here.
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
          <h1 className="text-3xl font-bold tracking-tight">Saved Jobs</h1>
          <p className="text-muted-foreground mt-1">
            {meta?.total || 0} saved job{meta?.total !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="table-container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[35%]">Job</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead className="hidden md:table-cell w-[80px]">Match</TableHead>
                  <TableHead className="hidden lg:table-cell">Location</TableHead>
                  <TableHead className="w-[120px]">Saved</TableHead>
                  <TableHead className="w-[100px]">Tags</TableHead>
                  <TableHead className="w-[60px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {savedJobs.map((saved) => {
                  const job = saved.job
                  const isEditing = editingId === saved.id
                  return (
                    <TableRow key={saved.id} className="hover:bg-accent/50">
                      <TableCell>
                        {isEditing ? (
                          <div className="space-y-2 p-2 bg-background rounded-lg border border-border">
                            <input
                              type="text"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Notes..."
                              className="w-full px-3 py-2 text-sm rounded border border-input bg-background"
                            />
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Add tag + Enter"
                                onKeyDown={handleTagInput}
                                className="flex-1 px-3 py-2 text-sm rounded border border-input bg-background"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {editTags.map((tag) => (
                                <Badge key={tag} variant="secondary" className="gap-1">
                                  {tag}
                                  <button
                                    onClick={() => removeTag(tag)}
                                    className="p-0 hover:text-destructive"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" onClick={() => handleSaveEdit(saved.id)}>
                                Save
                              </Button>
                              <Button size="sm" variant="ghost" onClick={cancelEdit}>
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <p className="font-medium truncate max-w-[350px]">{job.title}</p>
                            <div className="flex items-center gap-2 mt-1">
                              {job.isRemote && <Badge variant="info" size="sm">Remote</Badge>}
                              {job.isHybrid && <Badge variant="warning" size="sm">Hybrid</Badge>}
                            </div>
                            {saved.notes && (
                              <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{saved.notes}</p>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{job.company}</TableCell>
                      <TableCell className="hidden md:table-cell">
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
                      <TableCell className="hidden lg:table-cell">
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          <span className="truncate max-w-[200px]">{job.location}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatRelativeTime(saved.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {saved.tags.slice(0, 3).map((tag) => (
                            <Badge key={tag} variant="secondary" size="sm">{tag}</Badge>
                          ))}
                          {saved.tags.length > 3 && (
                            <Badge variant="outline" size="sm">+{saved.tags.length - 3}</Badge>
                          )}
                        </div>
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
                            <DropdownMenuItem
                              onClick={() => startEdit(saved)}
                              className="flex items-center gap-2"
                            >
                              <Edit2 className="h-4 w-4" />
                              Edit Notes/Tags
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              asChild
                              className="flex items-center gap-2"
                            >
                              <a href={`/dashboard/jobs/${job.id}`}>
                                <FileText className="h-4 w-4" />
                                Details
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => removeSavedJob.mutate(saved.id)}
                              disabled={removeSavedJob.isPending}
                              className="flex items-center gap-2 text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                              Remove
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
                    href={page > 1 ? `?page=${page - 1}` : undefined}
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
                          href={`?page=${pageNum}`}
                        >
                          {pageNum}
                        </PaginationLink>
                      </PaginationItem>
                    )
                  })}
                  <PaginationNext
                    href={page < meta.totalPages ? `?page=${page + 1}` : undefined}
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