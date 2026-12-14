'use client'

import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Briefcase,
  PlusCircle,
  TrendingUp,
  Bell,
  Target,
  ExternalLink,
  Star,
  MapPin,
  Building2,
  Clock,
} from 'lucide-react'
import { formatSalary, formatRelativeTime, getMatchScoreColor, getMatchScoreLabel, cn } from '@/lib/utils'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts'

interface DashboardStats {
  overview: {
    totalJobs: number
    newJobsToday: number
    highScoreJobs: number
    notificationsSent: number
    applicationsCount: number
    avgMatchScore: number
  }
  recentJobs: Array<{
    id: string
    title: string
    company: string
    location: string
    matchScore: number | null
    source: string
    createdAt: string
    isRemote: boolean
    isHybrid: boolean
    status: string
  }>
  topMatches: Array<{
    id: string
    title: string
    company: string
    location: string
    matchScore: number | null
    matchReasons: string[]
    missingSkills: string[]
    url: string
    isRemote: boolean
    isHybrid: boolean
  }>
  charts: {
    jobsBySource: Array<{ source: string; count: number }>
    scoreDistribution: Array<{ range: string; count: number }>
  }
}

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']

function StatCard({ title, value, icon: Icon, change, trend = 'up', className }: {
  title: string
  value: number | string
  icon: React.ComponentType<{ className?: string }>
  change?: string
  trend?: 'up' | 'down' | 'neutral'
  className?: string
}) {
  return (
    <Card className={cn('hover-card', className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className="h-5 w-5 text-muted-foreground/50" />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold">{value}</div>
        {change && (
          <p className={cn('text-xs mt-1', trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-muted-foreground')}>
            {trend === 'up' && <TrendingUp className="inline h-3 w-3 mr-1" />}
            {trend === 'down' && <TrendingUp className="inline h-3 w-3 mr-1 rotate-180" />}
            {change}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

function RecentJobsTable({ jobs }: { jobs: DashboardStats['recentJobs'] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Recent Jobs</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <a href="/dashboard/jobs">View all</a>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th className="w-[40%]">Job</th>
                <th>Company</th>
                <th className="hidden md:table-cell">Match</th>
                <th className="hidden lg:table-cell">Location</th>
                <th className="hidden xl:table-cell">Source</th>
                <th className="w-[80px]">Status</th>
                <th className="w-[100px]">Added</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td>
                    <div>
                      <p className="font-medium truncate max-w-[300px]">{job.title}</p>
                      <div className="flex items-center gap-2 mt-1">
                        {job.isRemote && <Badge variant="info" size="sm">Remote</Badge>}
                        {job.isHybrid && <Badge variant="warning" size="sm">Hybrid</Badge>}
                      </div>
                    </div>
                  </td>
                  <td className="font-medium">{job.company}</td>
                  <td className="hidden md:table-cell">
                    {job.matchScore !== null ? (
                      <div className="flex items-center gap-2">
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
                  </td>
                  <td className="hidden lg:table-cell">
                    <div className="flex items-center gap-1 text-sm text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span className="truncate max-w-[150px]">{job.location}</span>
                    </div>
                  </td>
                  <td className="hidden xl:table-cell">
                    <Badge variant="secondary" size="sm">{job.source}</Badge>
                  </td>
                  <td>
                    <Badge
                      variant={
                        job.status === 'NEW' ? 'default' :
                        job.status === 'SAVED' ? 'success' :
                        job.status === 'APPLIED' ? 'info' :
                        job.status === 'IGNORED' ? 'secondary' : 'default'
                      }
                      size="sm"
                    >
                      {job.status}
                    </Badge>
                  </td>
                  <td className="text-muted-foreground text-sm">
                    {formatRelativeTime(job.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}

function TopMatchesCard({ jobs }: { jobs: DashboardStats['topMatches'] }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Top Matches</CardTitle>
        <Button variant="ghost" size="sm" asChild>
          <a href="/dashboard/jobs?minScore=7">View all</a>
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {jobs.map((job, index) => (
          <div key={job.id} className="group relative p-4 rounded-xl bg-gradient-to-r from-primary/5 to-transparent border border-primary/10 hover:border-primary/20 transition-all">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-2">
                  <span className="text-lg font-bold text-primary">{index + 1}</span>
                  <h4 className="font-semibold truncate">{job.title}</h4>
                  <Badge variant="gradient" size="sm">
                    {job.matchScore?.toFixed(1)}/10
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground flex items-center gap-2">
                  <Building2 className="h-3 w-3" />
                  {job.company}
                  <span className="mx-1">•</span>
                  <MapPin className="h-3 w-3" />
                  {job.location}
                  {job.isRemote && <Badge variant="info" size="sm">Remote</Badge>}
                  {job.isHybrid && <Badge variant="warning" size="sm">Hybrid</Badge>}
                </p>
              </div>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors shrink-0"
                aria-label="Apply now"
              >
                <ExternalLink className="h-5 w-5" />
              </a>
            </div>
            <div className="mt-3 pt-3 border-t border-primary/10">
              <div className="flex flex-wrap gap-1 mb-2">
                {job.matchReasons.slice(0, 4).map((reason, i) => (
                  <Badge key={i} variant="success" size="sm">
                    ✅ {reason}
                  </Badge>
                ))}
                {job.matchReasons.length > 4 && (
                  <Badge variant="secondary" size="sm">+{job.matchReasons.length - 4} more</Badge>
                )}
              </div>
              {job.missingSkills.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {job.missingSkills.slice(0, 3).map((skill, i) => (
                    <Badge key={i} variant="warning" size="sm">
                      ⚠ {skill}
                    </Badge>
                  ))}
                  {job.missingSkills.length > 3 && (
                    <Badge variant="secondary" size="sm">+{job.missingSkills.length - 3} more</Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function JobsBySourceChart({ data }: { data: DashboardStats['charts']['jobsBySource'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Jobs by Source</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis
                dataKey="source"
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                  boxShadow: '0 10px 40px rgba(0,0,0,0.3)',
                }}
              />
              <Bar
                dataKey="count"
                fill="url(#colorSource)"
                radius={[6, 6, 0, 0]}
                maxBarWidth={50}
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
              <defs>
                <linearGradient id="colorSource" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={COLORS[0]} stopOpacity={0.8} />
                  <stop offset="95%" stopColor={COLORS[0]} stopOpacity={0.2} />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

function ScoreDistributionChart({ data }: { data: DashboardStats['charts']['scoreDistribution'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Match Score Distribution</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
              <XAxis
                type="number"
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
              />
              <YAxis
                dataKey="range"
                type="category"
                tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 12 }}
                axisLine={{ stroke: 'hsl(var(--border))' }}
                width={60}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '12px',
                }}
              />
              <Bar
                dataKey="count"
                fill="url(#colorScore)"
                radius={[0, 6, 6, 0]}
                maxBarWidth={40}
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[7 - (index % COLORS.length)]} />
                ))}
              </Bar>
              <defs>
                <linearGradient id="colorScore" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="5%" stopColor={COLORS[7]} stopOpacity={0.8} />
                  <stop offset="95%" stopColor={COLORS[7]} stopOpacity={0.2} />
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

export default function DashboardPage() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const res = await fetch('/api/dashboard/stats')
      if (!res.ok) throw new Error('Failed to fetch dashboard stats')
      return res.json() as Promise<{ success: boolean; data: DashboardStats }>
    },
    refetchInterval: 5 * 60 * 1000,
  })

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {[...Array(6)].map((_, i) => (
            <Card key={i} className="skeleton h-24" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="skeleton h-[400px]" />
          ))}
        </div>
      </div>
    )
  }

  if (error || !data?.success) {
    return (
      <div className="text-center py-12">
        <p className="text-destructive">Failed to load dashboard</p>
        <Button onClick={() => refetch()} className="mt-4">
          Retry
        </Button>
      </div>
    )
  }

  const stats = data.data

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Overview of your job hunting progress
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button asChild>
            <a href="/dashboard/jobs?action=scan">
              <PlusCircle className="h-4 w-4 mr-2" />
              Scan Now
            </a>
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          title="Total Jobs"
          value={stats.overview.totalJobs}
          icon={Briefcase}
          change="+12 this week"
          trend="up"
        />
        <StatCard
          title="New Today"
          value={stats.overview.newJobsToday}
          icon={PlusCircle}
          change="vs yesterday"
          trend="up"
        />
        <StatCard
          title="High Matches"
          value={stats.overview.highScoreJobs}
          icon={Target}
          change={`${Math.round((stats.overview.highScoreJobs / Math.max(stats.overview.totalJobs, 1)) * 100)}% of total`}
          trend="neutral"
        />
        <StatCard
          title="Avg Match Score"
          value={stats.overview.avgMatchScore.toFixed(1)}
          icon={Star}
          change="out of 10"
          trend="neutral"
        />
        <StatCard
          title="Applications"
          value={stats.overview.applicationsCount}
          icon={Briefcase}
          change="submitted"
          trend="up"
        />
        <StatCard
          title="Notifications"
          value={stats.overview.notificationsSent}
          icon={Bell}
          change="sent today"
          trend="up"
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <JobsBySourceChart data={stats.charts.jobsBySource} />
        <ScoreDistributionChart data={stats.charts.scoreDistribution} />
      </div>

      {/* Recent Jobs & Top Matches */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RecentJobsTable jobs={stats.recentJobs} />
        <TopMatchesCard jobs={stats.topMatches} />
      </div>
    </div>
  )
}

// Add missing import
import { RefreshCw } from 'lucide-react'