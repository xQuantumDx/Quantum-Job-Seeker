import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendDailyDigest, sendWeeklyReport } from '@/lib/services/telegram'

const CRON_SECRET = process.env.CRON_SECRET

export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization')
    if (CRON_SECRET && authHeader !== `Bearer ${CRON_SECRET}`) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type') || 'daily'
    const userId = searchParams.get('userId')

    let results: Array<{ userId: string; success: boolean }> = []

    if (userId) {
      const success = type === 'weekly'
        ? await sendWeeklyReport(userId)
        : await sendDailyDigest(userId)
      results.push({ userId, success })
    } else {
      const users = await prisma.user.findMany({
        where: { telegramChatId: { not: null } },
        select: { id: true },
      })

      for (const user of users) {
        const success = type === 'weekly'
          ? await sendWeeklyReport(user.id)
          : await sendDailyDigest(user.id)
        results.push({ userId: user.id, success })
      }
    }

    return NextResponse.json({
      success: true,
      data: { type, results, sent: results.filter(r => r.success).length },
    })
  } catch (error) {
    console.error('[CRON] Notifications error:', error)
    return NextResponse.json(
      { success: false, error: 'Notifications failed', details: String(error) },
      { status: 500 }
    )
  }
}