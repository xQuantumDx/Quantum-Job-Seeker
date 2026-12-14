import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { analyzeJobMatch, batchAnalyzeJobs, reanalyzeAllJobs } from '@/lib/services/ai-matching'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { jobId, jobIds, reanalyzeAll } = body

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { preferences: true },
    })

    const userProfile = (user?.preferences as any)?.profile || {}

    if (reanalyzeAll) {
      const result = await reanalyzeAllJobs(session.user.id)
      return NextResponse.json({ success: true, data: result })
    }

    if (jobIds && Array.isArray(jobIds)) {
      const results = await batchAnalyzeJobs(jobIds, userProfile)
      const updates = await Promise.all(
        Array.from(results.entries()).map(([id, result]) =>
          prisma.job.update({
            where: { id },
            data: {
              matchScore: result.matchScore,
              matchReasons: result.matchReasons,
              missingSkills: result.missingSkills,
              resumeKeywords: result.resumeKeywords,
              aiAnalyzedAt: new Date(),
            },
          })
        )
      )
      return NextResponse.json({ success: true, data: { updated: updates.length } })
    }

    if (jobId) {
      const job = await prisma.job.findFirst({
        where: { id: jobId, userId: session.user.id },
      })

      if (!job) {
        return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
      }

      const result = await analyzeJobMatch(job, userProfile)

      const updated = await prisma.job.update({
        where: { id: jobId },
        data: {
          matchScore: result.matchScore,
          matchReasons: result.matchReasons,
          missingSkills: result.missingSkills,
          resumeKeywords: result.resumeKeywords,
          aiAnalyzedAt: new Date(),
        },
      })

      return NextResponse.json({ success: true, data: { job: updated, analysis: result } })
    }

    return NextResponse.json({ success: false, error: 'jobId, jobIds, or reanalyzeAll required' }, { status: 400 })
  } catch (error) {
    console.error('[API] AI analyze error:', error)
    return NextResponse.json(
      { success: false, error: 'Analysis failed', details: String(error) },
      { status: 500 }
    )
  }
}