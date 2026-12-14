import { runDailyCollection } from '@/lib/services/job-collection'

async function main() {
  console.log('🕐 Starting daily job collection...')
  const startTime = Date.now()

  try {
    const result = await runDailyCollection()

    console.log('📊 Collection Results:')
    console.log(`  Jobs Found: ${result.jobsFound}`)
    console.log(`  New Jobs: ${result.jobsNew}`)
    console.log(`  Jobs Analyzed: ${result.jobsAnalyzed}`)
    console.log(`  Notifications Sent: ${result.notificationsSent}`)
    console.log(`  Duration: ${Date.now() - startTime}ms`)

    if (result.errors.length > 0) {
      console.log('⚠️ Errors:')
      result.errors.forEach(err => console.log(`  - ${err}`))
    }

    if (result.success) {
      console.log('✅ Daily collection completed successfully')
      process.exit(0)
    } else {
      console.log('❌ Daily collection completed with errors')
      process.exit(1)
    }
  } catch (error) {
    console.error('💥 Daily collection failed:', error)
    process.exit(1)
  }
}

main()