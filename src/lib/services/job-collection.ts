import { prisma } from '@/lib/prisma'
import { createScraper, ScrapeResult } from '@/lib/scrapers/base-scraper'
import { JobSourceType, JobStatus } from '@prisma/client'
import { CronJobResult } from '@/lib/types'
import { parseJobUrl, generateId } from '@/lib/utils'

export interface CollectionOptions {
  userId: string
  sources?: JobSourceType[]
  maxPagesPerSource?: number
  delayMs?: number
  forceRefresh?: boolean
}

export interface CollectionResult {
  success: boolean
  totalJobsFound: number
  totalJobsNew: number
  totalJobsAnalyzed: number
  totalNotificationsSent: number
  errors: string[]
  results: Record<JobSourceType, ScrapeResult>
  durationMs: number
}

export async function collectJobs(options: CollectionOptions): Promise<CollectionResult> {
  const startTime = Date.now()
  const {
    userId,
    sources = [
      JobSourceType.LINKEDIN,
      JobSourceType.STEPSTONE,
      JobSourceType.INDEED,
      JobSourceType.BUNDESAGENTUR,
      JobSourceType.HEISE,
    ],
    maxPagesPerSource = 5,
    delayMs = 2000,
  } = options

  const results: Record<JobSourceType, ScrapeResult> = {} as Record<JobSourceType, ScrapeResult>
  const allErrors: string[] = []
  let totalJobsFound = 0
  let totalJobsNew = 0
  let totalJobsAnalyzed = 0
  let totalNotificationsSent = 0

  console.log(`[JobCollection] Starting collection for user ${userId}`)

  // Get user profile for AI matching
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferences: true },
  })

  const userProfile = (user?.preferences as any)?.profile || {}

  for (const source of sources) {
    try {
      console.log(`[JobCollection] Scraping ${source}...`)

      const scraper = createScraper(source, {
        maxPages: maxPagesPerSource,
        delayMs,
      })

      const result = await scraper.scrape()
      results[source] = result
      totalJobsFound += result.jobs.length

      // Process each job
      for (const scrapedJob of result.jobs) {
        try {
          const isNew = await processJob(userId, scrapedJob, userProfile)
          if (isNew) totalJobsNew++
          totalJobsAnalyzed++
        } catch (error) {
          const msg = `Failed to process job ${scrapedJob.url}: ${error}`
          console.error(`[JobCollection] ${msg}`)
          allErrors.push(msg)
        }
      }

      // Update job source last scraped
      await prisma.jobSource.upsert({
        where: { type: source },
        create: {
          name: source,
          type: source,
          baseUrl: getBaseUrlForSource(source),
          lastScraped: new Date(),
        },
        update: { lastScraped: new Date() },
      })

      // Delay between sources
      if (source !== sources[sources.length - 1]) {
        await new Promise(resolve => setTimeout(resolve, delayMs))
      }
    } catch (error) {
      const msg = `Failed to scrape ${source}: ${error}`
      console.error(`[JobCollection] ${msg}`)
      allErrors.push(msg)
      results[source] = { jobs: [], errors: [msg], pagesScraped: 0 }
    }
  }

  // Generate analytics snapshot
  await generateDailyAnalytics(userId)

  const durationMs = Date.now() - startTime

  console.log(`[JobCollection] Completed in ${durationMs}ms. Found: ${totalJobsFound}, New: ${totalJobsNew}`)

  return {
    success: allErrors.length === 0,
    totalJobsFound,
    totalJobsNew,
    totalJobsAnalyzed,
    totalNotificationsSent,
    errors: allErrors,
    results,
    durationMs,
  }
}

async function processJob(
  userId: string,
  scrapedJob: any,
  userProfile: any
): Promise<boolean> {
  // Check for duplicate
  const existingJob = await prisma.job.findFirst({
    where: {
      userId,
      OR: [
        { url: scrapedJob.url },
        {
          AND: [
            { title: scrapedJob.title },
            { company: scrapedJob.company },
          ],
        },
      ],
    },
  })

  if (existingJob) {
    // Update existing job if needed
    await prisma.job.update({
      where: { id: existingJob.id },
      data: {
        description: scrapedJob.description,
        salaryMin: scrapedJob.salaryMin,
        salaryMax: scrapedJob.salaryMax,
        location: scrapedJob.location,
        isRemote: scrapedJob.isRemote,
        isHybrid: scrapedJob.isHybrid,
        experienceLevel: scrapedJob.experienceLevel,
        rawData: scrapedJob.rawData,
        updatedAt: new Date(),
      },
    })
    return false
  }

  // Create new job
  const job = await prisma.job.create({
    data: {
      userId,
      externalId: scrapedJob.externalId,
      title: scrapedJob.title,
      company: scrapedJob.company,
      companyLogo: scrapedJob.companyLogo,
      location: scrapedJob.location,
      salaryMin: scrapedJob.salaryMin,
      salaryMax: scrapedJob.salaryMax,
      salaryCurrency: scrapedJob.salaryCurrency || 'EUR',
      salaryPeriod: scrapedJob.salaryPeriod || 'year',
      url: scrapedJob.url,
      description: scrapedJob.description,
      postedDate: scrapedJob.postedDate,
      source: scrapedJob.source,
      sourceJobId: scrapedJob.sourceJobId,
      rawData: scrapedJob.rawData,
      isRemote: scrapedJob.isRemote,
      isHybrid: scrapedJob.isHybrid,
      experienceLevel: scrapedJob.experienceLevel,
      status: JobStatus.NEW,
    },
  })

  // Analyze with AI
  try {
    const matchResult = await analyzeJobWithAI(job, userProfile)
    await prisma.job.update({
      where: { id: job.id },
      data: {
        matchScore: matchResult.matchScore,
        matchReasons: matchResult.matchReasons,
        missingSkills: matchResult.missingSkills,
        resumeKeywords: matchResult.resumeKeywords,
        aiAnalyzedAt: new Date(),
      },
    })

    // Send notification if score is high enough
    if (matchResult.matchScore >= 7) {
      await sendJobNotification(userId, job.id, matchResult)
    }
  } catch (error) {
    console.error(`[JobCollection] AI analysis failed for job ${job.id}:`, error)
  }

  return true
}

async function analyzeJobWithAI(job: any, userProfile: any): Promise<any> {
  const { analyzeJobMatch } = await import('@/lib/services/ai-matching')
  return analyzeJobMatch(job, userProfile)
}

async function sendJobNotification(userId: string, jobId: string, matchResult: any): Promise<void> {
  const { sendTelegramNotification } = await import('@/lib/services/telegram')
  const job = await prisma.job.findUnique({ where: { id: jobId } })
  if (job) {
    await sendTelegramNotification(userId, job, matchResult)
  }
}

async function generateDailyAnalytics(userId: string): Promise<void> {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [
    totalJobs,
    newJobsToday,
    highScoreJobs,
    notificationsSent,
    applicationsCount,
    avgMatchScore,
    topSkills,
    topCompanies,
    topLocations,
    jobsByDay,
    jobsBySource,
    scoreDistribution,
  ] = await Promise.all([
    prisma.job.count({ where: { userId } }),
    prisma.job.count({
      where: { userId, createdAt: { gte: today } },
    }),
    prisma.job.count({
      where: { userId, matchScore: { gte: 7 } },
    }),
    prisma.notification.count({
      where: { userId, isSent: true, createdAt: { gte: today } },
    }),
    prisma.application.count({ where: { userId } }),
    prisma.job.aggregate({
      where: { userId, matchScore: { not: null } },
      _avg: { matchScore: true },
    }),
    getTopSkills(userId),
    getTopCompanies(userId),
    getTopLocations(userId),
    getJobsByDay(userId),
    getJobsBySource(userId),
    getScoreDistribution(userId),
  ])

  await prisma.analyticsSnapshot.upsert({
    where: { date: today },
    create: {
      date: today,
      totalJobs,
      newJobs: newJobsToday,
      highScoreJobs,
      notificationsSent,
      applicationsCount,
      avgMatchScore: avgMatchScore._avg.matchScore || 0,
      topSkills,
      topCompanies,
      topLocations,
      salaryTrends: [],
      sourceBreakdown: Object.fromEntries(jobsBySource.map(j => [j.source, j.count])),
    },
    update: {
      totalJobs,
      newJobs: newJobsToday,
      highScoreJobs,
      notificationsSent,
      applicationsCount,
      avgMatchScore: avgMatchScore._avg.matchScore || 0,
      topSkills,
      topCompanies,
      topLocations,
      sourceBreakdown: Object.fromEntries(jobsBySource.map(j => [j.source, j.count])),
    },
  })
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

async function getJobsByDay(userId: string) {
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const jobs = await prisma.job.findMany({
    where: { userId, createdAt: { gte: thirtyDaysAgo } },
    select: { createdAt: true },
  })

  const dayCounts: Record<string, number> = {}
  for (const job of jobs) {
    const day = job.createdAt.toISOString().split('T')[0]
    dayCounts[day] = (dayCounts[day] || 0) + 1
  }

  return Object.entries(dayCounts)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }))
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

function getBaseUrlForSource(source: JobSourceType): string {
  const urls: Record<JobSourceType, string> = {
    [JobSourceType.LINKEDIN]: 'https://www.linkedin.com',
    [JobSourceType.STEPSTONE]: 'https://www.stepstone.de',
    [JobSourceType.INDEED]: 'https://de.indeed.com',
    [JobSourceType.BUNDESAGENTUR]: 'https://jobboerse.arbeitsagentur.de',
    [JobSourceType.HEISE]: 'https://jobs.heise.de',
    [JobSourceType.OTHER]: '',
  }
  return urls[source] || ''
}

export async function runDailyCollection(): Promise<CronJobResult> {
  const users = await prisma.user.findMany({
    where: {
      preferences: {
        path: ['$.scanning.enabled'],
        equals: true,
      },
    },
    select: { id: true },
  })

  let totalJobsFound = 0
  let totalJobsNew = 0
  let totalJobsAnalyzed = 0
  let totalNotificationsSent = 0
  const allErrors: string[] = []

  for (const user of users) {
    try {
      const result = await collectJobs({ userId: user.id })
      totalJobsFound += result.totalJobsFound
      totalJobsNew += result.totalJobsNew
      totalJobsAnalyzed += result.totalJobsAnalyzed
      totalNotificationsSent += result.totalNotificationsSent
      allErrors.push(...result.errors)
    } catch (error) {
      allErrors.push(`User ${user.id}: ${error}`)
    }
  }

  return {
    success: allErrors.length === 0,
    jobsFound: totalJobsFound,
    jobsNew: totalJobsNew,
    jobsAnalyzed: totalJobsAnalyzed,
    notificationsSent: totalNotificationsSent,
    errors: allErrors,
    durationMs: 0,
  }
}