import { NextRequest, NextResponse } from 'next/server'
import { collectJobs, runDailyCollection } from '@/lib/services/job-collection'
import { CronJobResult } from '@/lib/types'

const CRON_SECRET = process.env.CRON_SECRET

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('userId')
    const runAll = searchParams.get('runAll') === 'true'

    let result: CronJobResult

    if (runAll) {
      result = await runDailyCollection()
    } else if (userId) {
      const userResult = await collectJobs({ userId })
      result = {
        success: userResult.success,
        jobsFound: userResult.totalJobsFound,
        jobsNew: userResult.totalJobsNew,
        jobsAnalyzed: userResult.totalJobsAnalyzed,
        notificationsSent: userResult.totalNotificationsSent,
        errors: userResult.errors,
        durationMs: userResult.durationMs,
      }
    } else {
      return NextResponse.json({ success: false, error: 'userId or runAll required' }, { status: 400 })
    }

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    console.error('[CRON] Collect error:', error)
    return NextResponse.json(
      { success: false, error: 'Collection failed', details: String(error) },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { userId, sources, maxPagesPerSource, delayMs } = body

    if (!userId) {
      return NextResponse.json({ success: false, error: 'userId required' }, { status: 400 })
    }

    const result = await collectJobs({
      userId,
      sources,
      maxPagesPerSource,
      delayMs,
    })

    return NextResponse.json({
      success: true,
      data: {
        success: result.success,
        jobsFound: result.totalJobsFound,
        jobsNew: result.totalJobsNew,
        jobsAnalyzed: result.totalJobsAnalyzed,
        notificationsSent: result.totalNotificationsSent,
        errors: result.errors,
        durationMs: result.durationMs,
      },
    })
  } catch (error) {
    console.error('[CRON] Collect POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Collection failed', details: String(error) },
      { status: 500 }
    )
  }
}