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

    const today = new Date()
    today.setHours(0, 0, 0, 0)

    const [
      totalJobs,
      newJobsToday,
      highScoreJobs,
      notificationsSent,
      applicationsCount,
      avgMatchScore,
      recentJobs,
      topMatches,
      jobsBySource,
      scoreDistribution,
    ] = await Promise.all([
      prisma.job.count({ where: { userId: session.user.id } }),
      prisma.job.count({ where: { userId: session.user.id, createdAt: { gte: today } } }),
      prisma.job.count({ where: { userId: session.user.id, matchScore: { gte: 7 } } }),
      prisma.notification.count({ where: { userId: session.user.id, isSent: true, createdAt: { gte: today } } }),
      prisma.application.count({ where: { userId: session.user.id } }),
      prisma.job.aggregate({
        where: { userId: session.user.id, matchScore: { not: null } },
        _avg: { matchScore: true },
      }),
      prisma.job.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          matchScore: true,
          source: true,
          createdAt: true,
          isRemote: true,
          isHybrid: true,
          status: true,
        },
      }),
      prisma.job.findMany({
        where: { userId: session.user.id, matchScore: { gte: 7 } },
        orderBy: { matchScore: 'desc' },
        take: 5,
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          matchScore: true,
          matchReasons: true,
          missingSkills: true,
          url: true,
          isRemote: true,
          isHybrid: true,
        },
      }),
      prisma.job.groupBy({
        by: ['source'],
        where: { userId: session.user.id },
        _count: { source: true },
      }),
      prisma.job.findMany({
        where: { userId: session.user.id, matchScore: { not: null } },
        select: { matchScore: true },
      }),
    ])

    const sourceBreakdown = jobsBySource.map(s => ({ source: s.source, count: s._count.source }))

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

    const scoreDist = ranges.map(r => ({
      range: r.range,
      count: scoreDistribution.filter(j => j.matchScore! >= r.min && j.matchScore! < r.max).length,
    }))

    const stats = {
      overview: {
        totalJobs,
        newJobsToday,
        highScoreJobs,
        notificationsSent,
        applicationsCount,
        avgMatchScore: avgMatchScore._avg.matchScore || 0,
      },
      recentJobs,
      topMatches,
      charts: {
        jobsBySource: sourceBreakdown,
        scoreDistribution: scoreDist,
      },
    }

    return NextResponse.json({ success: true, data: stats })
  } catch (error) {
    console.error('[API] Dashboard stats error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch dashboard stats' },
      { status: 500 }
    )
  }
}