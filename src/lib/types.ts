import { z } from 'zod'
import { JobSourceType, JobStatus, NotificationType, ApplicationStatus } from '@prisma/client'

// User Profile Schema
export const UserProfileSchema = z.object({
  location: z.string().default('Hannover, Germany'),
  targetRoles: z.array(z.string()).default([
    'AI Engineer',
    'AI Developer',
    'LLM Engineer',
    'MLOps Engineer',
    'AI Platform Engineer',
    'Full Stack Developer',
    'React Developer',
    'TypeScript Developer',
    'Next.js Developer',
    'Junior Software Engineer',
  ]),
  preferredLocations: z.array(z.string()).default([
    'Hannover',
    'Niedersachsen',
    'Germany Remote',
    'Hybrid Germany',
  ]),
  preferredTechnologies: z.array(z.string()).default([
    'TypeScript',
    'React',
    'Next.js',
    'OpenAI',
    'Anthropic',
    'OpenRouter',
    'Docker',
    'PostgreSQL',
    'GitHub',
    'AI Agents',
    'RAG',
    'LLMs',
    'Python',
    'Node.js',
  ]),
  minSalary: z.number().optional(),
  maxSalary: z.number().optional(),
  experienceYears: z.number().optional(),
  remotePreference: z.enum(['remote', 'hybrid', 'onsite', 'any']).default('any'),
  visaSponsorship: z.boolean().default(false),
})

export type UserProfile = z.infer<typeof UserProfileSchema>

// Job Scraping Schemas
export const ScrapedJobSchema = z.object({
  externalId: z.string().optional(),
  title: z.string().min(1),
  company: z.string().min(1),
  companyLogo: z.string().url().optional().nullable(),
  location: z.string().min(1),
  salaryMin: z.number().optional().nullable(),
  salaryMax: z.number().optional().nullable(),
  salaryCurrency: z.string().default('EUR'),
  salaryPeriod: z.string().default('year'),
  url: z.string().url(),
  description: z.string().min(10),
  postedDate: z.date(),
  source: z.nativeEnum(JobSourceType),
  sourceJobId: z.string().optional(),
  rawData: z.record(z.unknown()).default({}),
  isRemote: z.boolean().default(false),
  isHybrid: z.boolean().default(false),
  experienceLevel: z.string().optional(),
})

export type ScrapedJob = z.infer<typeof ScrapedJobSchema>

// AI Match Result Schema
export const AIMatchResultSchema = z.object({
  matchScore: z.number().min(1).max(10),
  matchReasons: z.array(z.string()),
  missingSkills: z.array(z.string()),
  resumeKeywords: z.array(z.string()),
  summary: z.string().optional(),
  experienceMatch: z.enum(['excellent', 'good', 'fair', 'poor']).optional(),
  locationMatch: z.enum(['perfect', 'good', 'fair', 'poor']).optional(),
  salaryMatch: z.enum(['excellent', 'good', 'fair', 'poor']).optional(),
})

export type AIMatchResult = z.infer<typeof AIMatchResultSchema>

// Job Filters Schema
export const JobFiltersSchema = z.object({
  search: z.string().optional(),
  roles: z.array(z.string()).optional(),
  locations: z.array(z.string()).optional(),
  sources: z.array(z.nativeEnum(JobSourceType)).optional(),
  status: z.array(z.nativeEnum(JobStatus)).optional(),
  minScore: z.number().min(1).max(10).optional(),
  maxScore: z.number().min(1).max(10).optional(),
  dateFrom: z.date().optional(),
  dateTo: z.date().optional(),
  isRemote: z.boolean().optional(),
  isHybrid: z.boolean().optional(),
  salaryMin: z.number().optional(),
  salaryMax: z.number().optional(),
  sortBy: z.enum(['matchScore', 'postedDate', 'createdAt', 'salary', 'company']).default('matchScore'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
})

export type JobFilters = z.infer<typeof JobFiltersSchema>

// Pagination Schema
export const PaginationSchema = z.object({
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
})

export type Pagination = z.infer<typeof PaginationSchema>

// API Response Schemas
export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: z.string().optional(),
    message: z.string().optional(),
    meta: z.object({
      page: z.number().optional(),
      limit: z.number().optional(),
      total: z.number().optional(),
      totalPages: z.number().optional(),
    }).optional(),
  })

// Dashboard Stats Schema
export const DashboardStatsSchema = z.object({
  totalJobs: z.number(),
  newJobsToday: z.number(),
  highScoreJobs: z.number(),
  notificationsSent: z.number(),
  applicationsCount: z.number(),
  avgMatchScore: z.number(),
  topSkills: z.array(z.object({
    skill: z.string(),
    count: z.number(),
  })),
  topCompanies: z.array(z.object({
    company: z.string(),
    count: z.number(),
  })),
  topLocations: z.array(z.object({
    location: z.string(),
    count: z.number(),
  })),
  jobsByDay: z.array(z.object({
    date: z.string(),
    count: z.number(),
  })),
  jobsBySource: z.array(z.object({
    source: z.string(),
    count: z.number(),
  })),
  scoreDistribution: z.array(z.object({
    range: z.string(),
    count: z.number(),
  })),
})

export type DashboardStats = z.infer<typeof DashboardStatsSchema>

// Notification Payload
export const NotificationPayloadSchema = z.object({
  jobId: z.string(),
  title: z.string(),
  company: z.string(),
  matchScore: z.number(),
  location: z.string(),
  url: z.string().url(),
  matchReasons: z.array(z.string()),
  missingSkills: z.array(z.string()),
})

export type NotificationPayload = z.infer<typeof NotificationPayloadSchema>

// Scraping Config
export const ScrapingConfigSchema = z.object({
  maxPages: z.number().default(5),
  delayMs: z.number().default(2000),
  userAgent: z.string().default('Mozilla/5.0 (compatible; QuantumJobHunter/1.0)'),
  headers: z.record(z.string()).default({}),
  selectors: z.object({
    jobList: z.string(),
    jobItem: z.string(),
    title: z.string(),
    company: z.string(),
    location: z.string(),
    salary: z.string().optional(),
    url: z.string(),
    description: z.string().optional(),
    postedDate: z.string().optional(),
  }),
})

export type ScrapingConfig = z.infer<typeof ScrapingConfigSchema>

// Cron Job Result
export const CronJobResultSchema = z.object({
  success: z.boolean(),
  jobsFound: z.number(),
  jobsNew: z.number(),
  jobsAnalyzed: z.number(),
  notificationsSent: z.number(),
  errors: z.array(z.string()),
  durationMs: z.number(),
  source: z.nativeEnum(JobSourceType).optional(),
})

export type CronJobResult = z.infer<typeof CronJobResultSchema>

// Application Create Schema
export const ApplicationCreateSchema = z.object({
  jobId: z.string(),
  coverLetter: z.string().optional(),
  resumeUrl: z.string().url().optional(),
  notes: z.string().optional(),
  followUpDate: z.date().optional(),
})

export type ApplicationCreate = z.infer<typeof ApplicationCreateSchema>

// Saved Job Create Schema
export const SavedJobCreateSchema = z.object({
  jobId: z.string(),
  notes: z.string().optional(),
  tags: z.array(z.string()).default([]),
})

export type SavedJobCreate = z.infer<typeof SavedJobCreateSchema>

// User Preferences Schema
export const UserPreferencesSchema = z.object({
  profile: UserProfileSchema,
  notifications: z.object({
    enabled: z.boolean().default(true),
    minScore: z.number().min(1).max(10).default(7),
    dailyDigest: z.boolean().default(true),
    weeklyReport: z.boolean().default(true),
    telegram: z.boolean().default(true),
    email: z.boolean().default(false),
  }).default({}),
  scanning: z.object({
    enabled: z.boolean().default(true),
    frequency: z.enum(['daily', 'weekly', 'manual']).default('daily'),
    time: z.string().default('08:00'),
    sources: z.array(z.nativeEnum(JobSourceType)).default([
      JobSourceType.LINKEDIN,
      JobSourceType.STEPSTONE,
      JobSourceType.INDEED,
      JobSourceType.BUNDESAGENTUR,
      JobSourceType.HEISE,
    ]),
  }).default({}),
  dashboard: z.object({
    defaultView: z.enum(['overview', 'jobs', 'analytics', 'applications']).default('overview'),
    itemsPerPage: z.number().default(20),
    chartType: z.enum(['bar', 'line', 'area']).default('bar'),
  }).default({}),
})

export type UserPreferences = z.infer<typeof UserPreferencesSchema>

// Job Board Selectors Configuration
export const JOB_BOARD_SELECTORS: Record<JobSourceType, ScrapingConfig['selectors']> = {
  [JobSourceType.LINKEDIN]: {
    jobList: '[data-job-id]',
    jobItem: '[data-job-id]',
    title: 'h3 a, .job-card-title',
    company: '.job-card-company, .company-name',
    location: '.job-card-location, .location',
    salary: '.salary, .job-salary',
    url: 'h3 a, .job-card-title a',
    description: '.job-description, .description',
    postedDate: '.posted-date, time',
  },
  [JobSourceType.STEPSTONE]: {
    jobList: '[data-at="job-item"]',
    jobItem: '[data-at="job-item"]',
    title: '[data-at="job-item-title"]',
    company: '[data-at="job-item-company"]',
    location: '[data-at="job-item-location"]',
    salary: '[data-at="job-item-salary"]',
    url: '[data-at="job-item-title"] a',
    description: '.job-description',
    postedDate: '[data-at="job-item-date"]',
  },
  [JobSourceType.INDEED]: {
    jobList: '.job_seen_beacon',
    jobItem: '.job_seen_beacon',
    title: 'h2 a, .jobTitle',
    company: '.companyName, [data-testid="company-name"]',
    location: '.companyLocation, [data-testid="job-location"]',
    salary: '.salary-snippet, [data-testid="salary"]',
    url: 'h2 a, .jobTitle a',
    description: '.job-snippet, [data-testid="job-snippet"]',
    postedDate: '.date, [data-testid="job-age"]',
  },
  [JobSourceType.BUNDESAGENTUR]: {
    jobList: '.job-listing-item',
    jobItem: '.job-listing-item',
    title: '.job-title a, h3 a',
    company: '.company-name, .employer',
    location: '.location, .job-location',
    salary: '.salary, .compensation',
    url: '.job-title a, h3 a',
    description: '.description, .job-description',
    postedDate: '.date, .posted',
  },
  [JobSourceType.HEISE]: {
    jobList: '.job-listing',
    jobItem: '.job-listing',
    title: '.job-title a, h3 a',
    company: '.company, .employer-name',
    location: '.location, .job-location',
    salary: '.salary',
    url: '.job-title a, h3 a',
    description: '.description, .teaser',
    postedDate: '.date, time',
  },
  [JobSourceType.OTHER]: {
    jobList: '.job, .listing, [class*="job"]',
    jobItem: '.job, .listing, [class*="job"]',
    title: 'h2 a, h3 a, .title a',
    company: '.company, .employer',
    location: '.location',
    salary: '.salary',
    url: 'h2 a, h3 a, .title a',
    description: '.description',
    postedDate: '.date, time',
  },
}

// Experience Levels
export const EXPERIENCE_LEVELS = [
  'Entry Level',
  'Junior',
  'Mid Level',
  'Senior',
  'Lead',
  'Principal',
  'Staff',
  'Director',
  'VP',
  'C-Level',
] as const

// Job Status Labels
export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  NEW: 'New',
  SAVED: 'Saved',
  IGNORED: 'Ignored',
  APPLIED: 'Applied',
  INTERVIEWING: 'Interviewing',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
  ARCHIVED: 'Archived',
}

// Job Status Colors
export const JOB_STATUS_COLORS: Record<JobStatus, string> = {
  NEW: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  SAVED: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  IGNORED: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  APPLIED: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
  INTERVIEWING: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  OFFER: 'bg-green-500/10 text-green-400 border-green-500/20',
  REJECTED: 'bg-red-500/10 text-red-400 border-red-500/20',
  ARCHIVED: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

// Application Status Labels
export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  INTERVIEW_SCHEDULED: 'Interview Scheduled',
  INTERVIEW_COMPLETED: 'Interview Completed',
  OFFER_RECEIVED: 'Offer Received',
  OFFER_ACCEPTED: 'Offer Accepted',
  OFFER_DECLINED: 'Offer Declined',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

// Application Status Colors
export const APPLICATION_STATUS_COLORS: Record<ApplicationStatus, string> = {
  DRAFT: 'bg-gray-500/10 text-gray-400 border-gray-500/20',
  SUBMITTED: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  UNDER_REVIEW: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  INTERVIEW_SCHEDULED: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  INTERVIEW_COMPLETED: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  OFFER_RECEIVED: 'bg-green-500/10 text-green-400 border-green-500/20',
  OFFER_ACCEPTED: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  OFFER_DECLINED: 'bg-red-500/10 text-red-400 border-red-500/20',
  REJECTED: 'bg-red-500/10 text-red-400 border-red-500/20',
  WITHDRAWN: 'bg-slate-500/10 text-slate-400 border-slate-500/20',
}

// Source Labels
export const SOURCE_LABELS: Record<JobSourceType, string> = {
  LINKEDIN: 'LinkedIn',
  STEPSTONE: 'StepStone',
  INDEED: 'Indeed',
  BUNDESAGENTUR: 'Bundesagentur',
  HEISE: 'Heise Jobs',
  OTHER: 'Other',
}

// Source Colors
export const SOURCE_COLORS: Record<JobSourceType, string> = {
  LINKEDIN: 'bg-blue-600/20 text-blue-400 border-blue-500/30',
  STEPSTONE: 'bg-green-600/20 text-green-400 border-green-500/30',
  INDEED: 'bg-orange-600/20 text-orange-400 border-orange-500/30',
  BUNDESAGENTUR: 'bg-red-600/20 text-red-400 border-red-500/30',
  HEISE: 'bg-purple-600/20 text-purple-400 border-purple-500/30',
  OTHER: 'bg-gray-600/20 text-gray-400 border-gray-500/30',
}