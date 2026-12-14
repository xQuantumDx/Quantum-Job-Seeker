import { Telegraf, Markup, Context } from 'telegraf'
import { prisma } from '@/lib/prisma'
import { NotificationType } from '@prisma/client'
import { formatSalary, formatDate } from '@/lib/utils'

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID

let bot: Telegraf<Context> | null = null

export function getBot(): Telegraf<Context> | null {
  if (!bot && TELEGRAM_BOT_TOKEN) {
    bot = new Telegraf(TELEGRAM_BOT_TOKEN)
    setupBotCommands(bot)
  }
  return bot
}

function setupBotCommands(bot: Telegraf<Context>) {
  bot.start(async (ctx) => {
    const chatId = ctx.chat.id.toString()
    await prisma.user.updateMany({
      where: { telegramChatId: chatId },
      data: { telegramChatId: chatId },
    })
    await ctx.reply(
      '🤖 Welcome to Quantum Job Hunter AI!\n\n' +
      'I\'ll notify you about new job matches with high AI match scores.\n\n' +
      'Commands:\n' +
      '/status - Check bot status\n' +
      '/settings - Notification settings\n' +
      '/help - Show help'
    )
  })

  bot.command('status', async (ctx) => {
    const chatId = ctx.chat.id.toString()
    const user = await prisma.user.findFirst({ where: { telegramChatId: chatId } })
    if (!user) {
      await ctx.reply('❌ Not linked to any account. Use the web app to connect.')
      return
    }
    const stats = await getUserStats(user.id)
    await ctx.reply(
      `📊 Your Job Hunter Status:\n\n` +
      `Total Jobs: ${stats.totalJobs}\n` +
      `High Matches (≥7): ${stats.highScoreJobs}\n` +
      `New Today: ${stats.newToday}\n` +
      `Applications: ${stats.applications}\n` +
      `Notifications Sent: ${stats.notificationsSent}`
    )
  })

  bot.command('settings', async (ctx) => {
    const chatId = ctx.chat.id.toString()
    const user = await prisma.user.findFirst({ where: { telegramChatId: chatId } })
    if (!user) {
      await ctx.reply('❌ Not linked to any account.')
      return
    }
    const prefs = (user.preferences as any)?.notifications || {}
    await ctx.reply(
      `⚙️ Notification Settings:\n\n` +
      `Min Score: ${prefs.minScore || 7}\n` +
      `Daily Digest: ${prefs.dailyDigest ? '✅' : '❌'}\n` +
      `Weekly Report: ${prefs.weeklyReport ? '✅' : '❌'}\n` +
      `Telegram: ${prefs.telegram ? '✅' : '❌'}\n\n` +
      `Change settings in the web dashboard.`
    )
  })

  bot.command('help', async (ctx) => {
    await ctx.reply(
      `🤖 Quantum Job Hunter AI - Help\n\n` +
      `This bot sends you notifications when new high-match jobs are found.\n\n` +
      `Commands:\n` +
      `/start - Initialize bot\n` +
      `/status - View your stats\n` +
      `/settings - View notification settings\n` +
      `/help - Show this help\n\n` +
      `Notification format:\n` +
      `🚀 New Job Match\n` +
      `Title: AI Engineer\n` +
      `Company: Example GmbH\n` +
      `Match: 9.3/10 ✅\n` +
      `Location: Hannover (Hybrid)\n` +
      `Salary: €70,000 - €90,000/year\n` +
      `🔗 Apply: https://job.url\n\n` +
      `Configure preferences in the web dashboard.`
    )
  })

  bot.on('text', async (ctx) => {
    await ctx.reply('Use /help to see available commands.')
  })

  bot.catch((err, ctx) => {
    console.error('[Telegram] Bot error:', err)
  })
}

export async function initializeBot(): Promise<Telegraf<Context> | null> {
  if (!TELEGRAM_BOT_TOKEN) {
    console.warn('[Telegram] Bot token not configured')
    return null
  }

  const bot = getBot()
  if (bot) {
    try {
      await bot.launch()
      console.log('[Telegram] Bot started successfully')
      return bot
    } catch (error) {
      console.error('[Telegram] Failed to start bot:', error)
    }
  }
  return null
}

export async function stopBot(): Promise<void> {
  if (bot) {
    await bot.stop()
    console.log('[Telegram] Bot stopped')
  }
}

async function getUserStats(userId: string) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [totalJobs, highScoreJobs, newToday, applications, notificationsSent] = await Promise.all([
    prisma.job.count({ where: { userId } }),
    prisma.job.count({ where: { userId, matchScore: { gte: 7 } } }),
    prisma.job.count({ where: { userId, createdAt: { gte: today } } }),
    prisma.application.count({ where: { userId } }),
    prisma.notification.count({ where: { userId, isSent: true } }),
  ])

  return { totalJobs, highScoreJobs, newToday, applications, notificationsSent }
}

export interface JobNotificationData {
  jobId: string
  title: string
  company: string
  matchScore: number
  location: string
  url: string
  salaryMin?: number | null
  salaryMax?: number | null
  salaryCurrency?: string
  salaryPeriod?: string
  isRemote?: boolean
  isHybrid?: boolean
  matchReasons: string[]
  missingSkills: string[]
}

export async function sendTelegramNotification(
  userId: string,
  job: any,
  matchResult: any
): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramChatId: true, preferences: true },
  })

  if (!user?.telegramChatId) {
    console.log('[Telegram] No chat ID for user', userId)
    return false
  }

  const prefs = (user.preferences as any)?.notifications || {}
  if (prefs.telegram === false) {
    console.log('[Telegram] Notifications disabled for user', userId)
    return false
  }

  const minScore = prefs.minScore || 7
  if (matchResult.matchScore < minScore) {
    console.log('[Telegram] Score below threshold', matchResult.matchScore, minScore)
    return false
  }

  const bot = getBot()
  if (!bot) {
    console.warn('[Telegram] Bot not initialized')
    return false
  }

  try {
    const message = formatJobNotification(job, matchResult)
    const keyboard = Markup.inlineKeyboard([
      [Markup.button.url('🔗 Apply Now', job.url)],
      [
        Markup.button.callback('✅ Save', `save_${job.id}`),
        Markup.button.callback('❌ Ignore', `ignore_${job.id}`),
      ],
      [Markup.button.callback('📝 Apply', `apply_${job.id}`)],
    ])

    await bot.telegram.sendMessage(user.telegramChatId, message, {
      parse_mode: 'HTML',
      ...keyboard,
      disable_web_page_preview: true,
    })

    // Record notification
    await prisma.notification.create({
      data: {
        userId,
        type: NotificationType.NEW_JOB_MATCH,
        title: `New Match: ${job.title}`,
        message: `Match score: ${matchResult.matchScore}/10`,
        data: { jobId: job.id, matchScore: matchResult.matchScore },
        isSent: true,
        sentAt: new Date(),
        jobId: job.id,
      },
    })

    console.log('[Telegram] Notification sent for job', job.id)
    return true
  } catch (error) {
    console.error('[Telegram] Failed to send notification:', error)

    // Record failed notification
    await prisma.notification.create({
      data: {
        userId,
        type: NotificationType.NEW_JOB_MATCH,
        title: `New Match: ${job.title}`,
        message: `Match score: ${matchResult.matchScore}/10`,
        data: { jobId: job.id, matchScore: matchResult.matchScore, error: String(error) },
        isSent: false,
        jobId: job.id,
      },
    })

    return false
  }
}

function formatJobNotification(job: any, matchResult: any): string {
  const scoreEmoji = matchResult.matchScore >= 9 ? '🌟' : matchResult.matchScore >= 8 ? '⭐' : matchResult.matchScore >= 7 ? '✅' : '📋'
  const locationParts = [job.location]
  if (job.isRemote) locationParts.push('🏠 Remote')
  if (job.isHybrid) locationParts.push('🏢 Hybrid')

  return (
    `<b>${scoreEmoji} New Job Match</b>\n\n` +
    `<b>Title:</b> ${escapeHtml(job.title)}\n` +
    `<b>Company:</b> ${escapeHtml(job.company)}\n` +
    `<b>Match Score:</b> ${matchResult.matchScore.toFixed(1)}/10\n` +
    `<b>Location:</b> ${escapeHtml(locationParts.join(' • '))}\n` +
    (job.salaryMin || job.salaryMax
      ? `<b>Salary:</b> ${formatSalary(job.salaryMin, job.salaryMax, job.salaryCurrency, job.salaryPeriod)}\n`
      : '') +
    `\n<b>Why it matches:</b>\n` +
    matchResult.matchReasons.slice(0, 5).map(r => `✅ ${escapeHtml(r)}`).join('\n') +
    (matchResult.missingSkills.length > 0
      ? `\n\n<b>Missing:</b>\n` + matchResult.missingSkills.slice(0, 3).map(s => `⚠ ${escapeHtml(s)}`).join('\n')
      : '') +
    `\n\n🔗 <a href="${escapeHtml(job.url)}">Apply Now</a>`
  )
}

export async function sendDailyDigest(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramChatId: true, preferences: true },
  })

  if (!user?.telegramChatId) return false

  const prefs = (user.preferences as any)?.notifications || {}
  if (prefs.dailyDigest === false || prefs.telegram === false) return false

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const jobs = await prisma.job.findMany({
    where: {
      userId,
      createdAt: { gte: today },
      matchScore: { gte: prefs.minScore || 7 },
    },
    orderBy: { matchScore: 'desc' },
    take: 10,
  })

  if (jobs.length === 0) return false

  const bot = getBot()
  if (!bot) return false

  try {
    const message = [
      `📅 <b>Daily Job Digest - ${today.toLocaleDateString('de-DE')}</b>\n`,
      `Found <b>${jobs.length}</b> new matches:\n`,
      ...jobs.map((job, i) =>
        `${i + 1}. <b>${escapeHtml(job.title)}</b> at ${escapeHtml(job.company)} — ${job.matchScore?.toFixed(1)}/10\n   ${escapeHtml(job.location)}${job.isRemote ? ' 🏠' : ''}${job.isHybrid ? ' 🏢' : ''}`
      ),
      '\n<a href="https://yourdomain.com/dashboard">View Dashboard →</a>',
    ].join('\n')

    await bot.telegram.sendMessage(user.telegramChatId, message, {
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    })

    await prisma.notification.create({
      data: {
        userId,
        type: NotificationType.DAILY_DIGEST,
        title: `Daily Digest - ${jobs.length} new matches`,
        message: `Found ${jobs.length} new job matches today`,
        data: { jobIds: jobs.map(j => j.id) },
        isSent: true,
        sentAt: new Date(),
      },
    })

    return true
  } catch (error) {
    console.error('[Telegram] Daily digest failed:', error)
    return false
  }
}

export async function sendWeeklyReport(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { telegramChatId: true, preferences: true },
  })

  if (!user?.telegramChatId) return false

  const prefs = (user.preferences as any)?.notifications || {}
  if (prefs.weeklyReport === false || prefs.telegram === false) return false

  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)

  const [totalJobs, newJobs, highMatches, applications, topSkills] = await Promise.all([
    prisma.job.count({ where: { userId } }),
    prisma.job.count({ where: { userId, createdAt: { gte: weekAgo } } }),
    prisma.job.count({ where: { userId, matchScore: { gte: 7 }, createdAt: { gte: weekAgo } } }),
    prisma.application.count({ where: { userId, createdAt: { gte: weekAgo } } }),
    getTopSkillsForPeriod(userId, weekAgo),
  ])

  const bot = getBot()
  if (!bot) return false

  try {
    const message = [
      `📊 <b>Weekly Report</b>\n`,
      `📈 <b>This Week:</b>`,
      `• New Jobs Found: ${newJobs}`,
      `• High Matches (≥7): ${highMatches}`,
      `• Applications Sent: ${applications}`,
      `\n🎯 <b>Total Stats:</b>`,
      `• Total Jobs Tracked: ${totalJobs}`,
      `\n🔥 <b>Top Skills in Demand:</b>`,
      ...topSkills.slice(0, 5).map((s, i) => `${i + 1}. ${s.skill} (${s.count})`),
      `\n<a href="https://yourdomain.com/analytics">View Full Analytics →</a>`,
    ].join('\n')

    await bot.telegram.sendMessage(user.telegramChatId, message, {
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    })

    await prisma.notification.create({
      data: {
        userId,
        type: NotificationType.WEEKLY_REPORT,
        title: 'Weekly Report',
        message: `Weekly summary: ${newJobs} new jobs, ${highMatches} high matches`,
        data: { newJobs, highMatches, applications },
        isSent: true,
        sentAt: new Date(),
      },
    })

    return true
  } catch (error) {
    console.error('[Telegram] Weekly report failed:', error)
    return false
  }
}

async function getTopSkillsForPeriod(userId: string, since: Date) {
  const jobs = await prisma.job.findMany({
    where: { userId, createdAt: { gte: since }, matchReasons: { not: { equals: [] } } },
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
    .map(([skill, count]) => ({ skill, count }))
}

export async function handleCallbackQuery(callbackQuery: any): Promise<void> {
  const bot = getBot()
  if (!bot) return

  const data = callbackQuery.data
  const chatId = callbackQuery.message.chat.id
  const messageId = callbackQuery.message.message_id

  if (data.startsWith('save_')) {
    const jobId = data.replace('save_', '')
    await handleSaveJob(chatId, jobId)
    await bot.telegram.answerCbQuery(callbackQuery.id, '✅ Job saved!')
  } else if (data.startsWith('ignore_')) {
    const jobId = data.replace('ignore_', '')
    await handleIgnoreJob(chatId, jobId)
    await bot.telegram.answerCbQuery(callbackQuery.id, '❌ Job ignored!')
  } else if (data.startsWith('apply_')) {
    const jobId = data.replace('apply_', '')
    await handleApplyJob(chatId, jobId)
    await bot.telegram.answerCbQuery(callbackQuery.id, '📝 Application started!')
  }

  // Update message to remove buttons
  try {
    await bot.telegram.editMessageReplyMarkup(chatId, messageId, undefined, { inline_keyboard: [] })
  } catch {}
}

async function handleSaveJob(chatId: string, jobId: string): Promise<void> {
  const user = await prisma.user.findFirst({ where: { telegramChatId: chatId } })
  if (!user) return

  await prisma.savedJob.upsert({
    where: { userId_jobId: { userId: user.id, jobId } },
    create: { userId: user.id, jobId },
    update: {},
  })

  await prisma.job.update({
    where: { id: jobId },
    data: { status: 'SAVED' },
  })
}

async function handleIgnoreJob(chatId: string, jobId: string): Promise<void> {
  const user = await prisma.user.findFirst({ where: { telegramChatId: chatId } })
  if (!user) return

  await prisma.job.update({
    where: { id: jobId },
    data: { status: 'IGNORED' },
  })
}

async function handleApplyJob(chatId: string, jobId: string): Promise<void> {
  const user = await prisma.user.findFirst({ where: { telegramChatId: chatId } })
  if (!user) return

  await prisma.application.create({
    data: {
      userId: user.id,
      jobId,
      status: 'DRAFT',
    },
  })

  await prisma.job.update({
    where: { id: jobId },
    data: { status: 'APPLIED' },
  })
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function testTelegramConnection(): Promise<{ success: boolean; message: string }> {
  if (!TELEGRAM_BOT_TOKEN) {
    return { success: false, message: 'Bot token not configured' }
  }

  try {
    const bot = getBot()
    if (!bot) return { success: false, message: 'Bot not initialized' }

    const me = await bot.telegram.getMe()
    return { success: true, message: `Connected as @${me.username}` }
  } catch (error) {
    return { success: false, message: `Connection failed: ${error}` }
  }
}