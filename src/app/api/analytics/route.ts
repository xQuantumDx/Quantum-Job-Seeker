import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const period = searchParams.get('period') || '30d'

    let daysBack = 30
    if (period === '7d') daysBack = 7
    else if (period === '30d') daysBack = 30
    else if (period === '90d') daysBack = 90
    else if (period === '1y') daysBack = 365

    const since = new Date()
    since.setDate(since.getDate() - daysBack)

    const [
      totalJobs,
      newJobsPeriod,
      highScoreJobs,
      avgMatchScore,
      applicationsCount,
      topSkills,
      topCompanies,
      topLocations,
      jobsByDay,
      jobsBySource,
      scoreDistribution,
      salaryTrends,
      recentSnapshots,
    ] = await Promise.all([
      prisma.job.count({ where: { userId: session.user.id } }),
      prisma.job.count({ where: { userId: session.user.id, createdAt: { gte: since } } }),
      prisma.job.count({ where: { userId: session.user.id, matchScore: { gte: 7 } } }),
      prisma.job.aggregate({
        where: { userId: session.user.id, matchScore: { not: null } },
        _avg: { matchScore: true },
      }),
      prisma.application.count({ where: { userId: session.user.id } }),
      getTopSkills(session.user.id),
      getTopCompanies(session.user.id),
      getTopLocations(session.user.id),
      getJobsByDay(session.user.id, since),
      getJobsBySource(session.user.id),
      getScoreDistribution(session.user.id),
      getSalaryTrends(session.user.id),
      prisma.analyticsSnapshot.findMany({
        where: { date: { gte: since } },
        orderBy: { date: 'asc' },
        take: 90,
      }),
    ])

    const stats = {
      overview: {
        totalJobs,
        newJobsPeriod,
        highScoreJobs,
        avgMatchScore: avgMatchScore._avg.matchScore || 0,
        applicationsCount,
      },
      charts: {
        topSkills,
        topCompanies,
        topLocations,
        jobsByDay,
        jobsBySource,
        scoreDistribution,
        salaryTrends,
      },
      snapshots: recentSnapshots,
    }

    return NextResponse.json({ success: true, data: stats })
  } catch (error) {
    console.error('[API] Analytics GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch analytics' },
      { status: 500 }
    )
  }
}

async function getTopSkills(userId: string) {
  const jobs = await prisma.job.findMany({
    where: { userId, matchReasons: { not: { equals: [] } } },
    select: { matchReasons: true, missingSkills: true },
  })

  const skillCounts: Record<string, number> = {}
  for (const job of jobs) {
    for (const skill of [...job.matchReasons, ...job.missingSkills]) {
      skillCounts[skill] = (skillCounts[skill] || 0) + 1
    }
  }

  return Object.entries(skillCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 20)
    .map(([skill, count]) => ({ skill, count }))
}

async function getTopCompanies(userId: string) {
  const companies = await prisma.job.groupBy({
    by: ['company'],
    where: { userId },
    _count: { company: true },
    orderBy: { _count: { company: 'desc' } },
    take: 20,
  })

  return companies.map(c => ({ company: c.company, count: c._count.company }))
}

async function getTopLocations(userId: string) {
  const locations = await prisma.job.groupBy({
    by: ['location'],
    where: { userId },
    _count: { location: true },
    orderBy: { _count: { location: 'desc' } },
    take: 20,
  })

  return locations.map(l => ({ location: l.location, count: l._count.location }))
}

async function getJobsByDay(userId: string, since: Date) {
  const jobs = await prisma.job.findMany({
    where: { userId, createdAt: { gte: since } },
    select: { createdAt: true, matchScore: true },
  })

  const dayData: Record<string, { count: number; highScore: number; avgScore: number; scores: number[] }> = {}
  for (const job of jobs) {
    const day = job.createdAt.toISOString().split('T')[0]
    if (!dayData[day]) dayData[day] = { count: 0, highScore: 0, avgScore: 0, scores: [] }
    dayData[day].count++
    if (job.matchScore && job.matchScore >= 7) dayData[day].highScore++
    if (job.matchScore) dayData[day].scores.push(job.matchScore)
  }

  return Object.entries(dayData)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      date,
      count: data.count,
      highScore: data.highScore,
      avgScore: data.scores.length > 0
        ? Math.round((data.scores.reduce((a, b) => a + b, 0) / data.scores.length) * 10) / 10
        : 0,
    }))
}

async function getJobsBySource(userId: string) {
  const sources = await prisma.job.groupBy({
    by: ['source'],
    where: { userId },
    _count: { source: true },
  })

  return sources.map(s => ({ source: s.source, count: s._count.source }))
}

async function getScoreDistribution(userId: string) {
  const jobs = await prisma.job.findMany({
    where: { userId, matchScore: { not: null } },
    select: { matchScore: true },
  })

  const ranges = [
    { range: '9-10', min: 9, max: 10 },
    { range: '8-9', min: 8, max: 9 },
    { range: '7-8', min: 7, max: 8 },
    { range: '6-7', min: 6, max: 7 },
    { range: '5-6', min: 5, max: 6 },
    { range: '4-5', min: 4, max: 5 },
    { range: '3-4', min: 3, max: 4 },
    { range: '2-3', min: 2, max: 3 },
    { range: '1-2', min: 1, max: 2 },
  ]

  return ranges.map(r => ({
    range: r.range,
    count: jobs.filter(j => j.matchScore! >= r.min && j.matchScore! < r.max).length,
  }))
}

async function getSalaryTrends(userId: string) {
  const jobs = await prisma.job.findMany({
    where: {
      userId,
      salaryMax: { not: null },
      postedDate: { not: null },
    },
    select: { salaryMin: true, salaryMax: true, postedDate: true, source: true },
    orderBy: { postedDate: 'asc' },
  })

  const monthlyData: Record<string, { min: number[]; max: number[]; count: number }> = {}
  for (const job of jobs) {
    if (!job.postedDate) continue
    const month = job.postedDate.toISOString().slice(0, 7)
    if (!monthlyData[month]) monthlyData[month] = { min: [], max: [], count: 0 }
    if (job.salaryMin) monthlyData[month].min.push(job.salaryMin)
    if (job.salaryMax) monthlyData[month].max.push(job.salaryMax)
    monthlyData[month].count++
  }

  return Object.entries(monthlyData)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => ({
      month,
      avgMin: data.min.length > 0 ? Math.round(data.min.reduce((a, b) => a + b, 0) / data.min.length) : 0,
      avgMax: data.max.length > 0 ? Math.round(data.max.reduce((a, b) => a + b, 0) / data.max.length) : 0,
      count: data.count,
    }))
}