import { prisma } from '@/lib/prisma'
import { sendDailyDigest, sendWeeklyReport } from '@/lib/services/telegram'

async function main() {
  const args = process.argv.slice(2)
  const type = args.includes('--weekly') ? 'weekly' : 'daily'

  console.log(`🕐 Starting ${type} notifications...`)
  const startTime = Date.now()

  try {
    const users = await prisma.user.findMany({
      where: { telegramChatId: { not: null } },
      select: { id: true },
    })

    console.log(`📱 Found ${users.length} users with Telegram`)

    let sent = 0
    let failed = 0

    for (const user of users) {
      try {
        const success = type === 'weekly'
          ? await sendWeeklyReport(user.id)
          : await sendDailyDigest(user.id)

        if (success) {
          sent++
          console.log(`  ✅ Sent to user ${user.id}`)
        } else {
          failed++
          console.log(`  ⚠️ Skipped user ${user.id} (disabled or no new jobs)`)
        }
      } catch (error) {
        failed++
        console.error(`  ❌ Failed for user ${user.id}:`, error)
      }
    }

    console.log('📊 Notification Results:')
    console.log(`  Sent: ${sent}`)
    console.log(`  Failed/Skipped: ${failed}`)
    console.log(`  Duration: ${Date.now() - startTime}ms`)

    if (failed > 0 && sent === 0) {
      process.exit(1)
    }
  } catch (error) {
    console.error('💥 Notifications failed:', error)
    process.exit(1)
  }
}

main()