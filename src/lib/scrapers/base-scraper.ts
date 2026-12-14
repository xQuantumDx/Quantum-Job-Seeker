import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'
import * as cheerio from 'cheerio'
import { ScrapedJob, ScrapingConfig, JOB_BOARD_SELECTORS, JobSourceType } from '@/lib/types'
import { parseJobUrl, sleep, generateId } from '@/lib/utils'
import { prisma } from '@/lib/prisma'

export interface ScraperOptions {
  source: JobSourceType
  baseUrl: string
  searchParams?: Record<string, string>
  headers?: Record<string, string>
  maxPages?: number
  delayMs?: number
}

export interface ScrapeResult {
  jobs: ScrapedJob[]
  errors: string[]
  pagesScraped: number
}

export abstract class BaseScraper {
  protected client: AxiosInstance
  protected source: JobSourceType
  protected baseUrl: string
  protected searchParams: Record<string, string>
  protected maxPages: number
  protected delayMs: number
  protected selectors: ScrapingConfig['selectors']

  constructor(options: ScraperOptions) {
    this.source = options.source
    this.baseUrl = options.baseUrl
    this.searchParams = options.searchParams || {}
    this.maxPages = options.maxPages || 5
    this.delayMs = options.delayMs || 2000
    this.selectors = JOB_BOARD_SELECTORS[this.source] || JOB_BOARD_SELECTORS.OTHER

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; QuantumJobHunter/1.0; +https://github.com/quantum-job-hunter)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'de-DE,de;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Cache-Control': 'max-age=0',
        ...options.headers,
      },
    })

    this.client.interceptors.response.use(
      response => response,
      error => {
        console.error(`[${this.source}] Request error:`, error.message)
        return Promise.reject(error)
      }
    )
  }

  abstract buildSearchUrl(page: number): string
  abstract parseJobList($: cheerio.CheerioAPI): ScrapedJob[]
  abstract parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null

  async scrape(): Promise<ScrapeResult> {
    const allJobs: ScrapedJob[] = []
    const errors: string[] = []
    let pagesScraped = 0

    console.log(`[${this.source}] Starting scrape...`)

    for (let page = 1; page <= this.maxPages; page++) {
      try {
        console.log(`[${this.source}] Scraping page ${page}/${this.maxPages}`)
        const url = this.buildSearchUrl(page)

        const response = await this.client.get(url)
        const $ = cheerio.load(response.data)

        const jobs = this.parseJobList($)

        if (jobs.length === 0) {
          console.log(`[${this.source}] No jobs found on page ${page}, stopping`)
          break
        }

        for (const job of jobs) {
          try {
            const detail = await this.scrapeJobDetail(job.url)
            if (detail) {
              allJobs.push({ ...job, ...detail } as ScrapedJob)
            } else {
              allJobs.push(job)
            }
          } catch (error) {
            const msg = `Failed to scrape detail for ${job.url}: ${error}`
            console.error(`[${this.source}] ${msg}`)
            errors.push(msg)
            allJobs.push(job)
          }
        }

        pagesScraped++

        if (page < this.maxPages) {
          await sleep(this.delayMs)
        }
      } catch (error) {
        const msg = `Failed to scrape page ${page}: ${error}`
        console.error(`[${this.source}] ${msg}`)
        errors.push(msg)

        if (page === 1) {
          break
        }
      }
    }

    console.log(`[${this.source}] Scraped ${allJobs.length} jobs from ${pagesScraped} pages`)

    return { jobs: allJobs, errors, pagesScraped }
  }

  private async scrapeJobDetail(url: string): Promise<Partial<ScrapedJob> | null> {
    try {
      const response = await this.client.get(url)
      const $ = cheerio.load(response.data)
      return this.parseJobDetail($, url)
    } catch (error) {
      console.error(`[${this.source}] Detail scrape failed for ${url}:`, error)
      return null
    }
  }

  protected extractText($: cheerio.CheerioAPI, selector: string): string {
    return $(selector).first().text().trim()
  }

  protected extractAttribute($: cheerio.CheerioAPI, selector: string, attr: string): string {
    return $(selector).first().attr(attr) || ''
  }

  protected parseSalary(text: string): { min: number | null; max: number | null; currency: string; period: string } {
    if (!text) return { min: null, max: null, currency: 'EUR', period: 'year' }

    const cleaned = text.replace(/[^\d.,€$£kK]/g, ' ').trim()
    const ranges = cleaned.match(/(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)/)

    if (ranges) {
      const min = parseFloat(ranges[1].replace(',', '.')) * (ranges[1].includes('k') || ranges[1].includes('K') ? 1000 : 1)
      const max = parseFloat(ranges[2].replace(',', '.')) * (ranges[2].includes('k') || ranges[2].includes('K') ? 1000 : 1)
      return { min: Math.round(min), max: Math.round(max), currency: 'EUR', period: 'year' }
    }

    const single = cleaned.match(/(\d+(?:[.,]\d+)?)/)
    if (single) {
      const val = parseFloat(single[1].replace(',', '.')) * (single[1].includes('k') || single[1].includes('K') ? 1000 : 1)
      return { min: Math.round(val), max: Math.round(val), currency: 'EUR', period: 'year' }
    }

    return { min: null, max: null, currency: 'EUR', period: 'year' }
  }

  protected parseDate(text: string): Date {
    const now = new Date()
    const lower = text.toLowerCase()

    if (lower.includes('today') || lower.includes('just now') || lower.includes('gerade')) {
      return now
    }
    if (lower.includes('yesterday') || lower.includes('gestern')) {
      const d = new Date(now)
      d.setDate(d.getDate() - 1)
      return d
    }

    const daysAgo = lower.match(/(\d+)\s*(day|tag)/)
    if (daysAgo) {
      const d = new Date(now)
      d.setDate(d.getDate() - parseInt(daysAgo[1]))
      return d
    }

    const hoursAgo = lower.match(/(\d+)\s*(hour|stunde)/)
    if (hoursAgo) {
      const d = new Date(now)
      d.setHours(d.getHours() - parseInt(hoursAgo[1]))
      return d
    }

    const dateMatch = text.match(/(\d{1,2})[.\/\-](\d{1,2})[.\/\-](\d{4})/)
    if (dateMatch) {
      return new Date(parseInt(dateMatch[3]), parseInt(dateMatch[2]) - 1, parseInt(dateMatch[1]))
    }

    const parsed = new Date(text)
    return isNaN(parsed.getTime()) ? now : parsed
  }

  protected isRemote(location: string): boolean {
    const lower = location.toLowerCase()
    return lower.includes('remote') ||
      lower.includes('home office') ||
      lower.includes('anywhere') ||
      lower.includes('worldwide') ||
      lower.includes('deutschlandweit')
  }

  protected isHybrid(location: string): boolean {
    const lower = location.toLowerCase()
    return lower.includes('hybrid') ||
      lower.includes('teilweise remote') ||
      lower.includes('flexibel')
  }

  protected extractExperienceLevel(text: string): string | undefined {
    const lower = text.toLowerCase()
    if (lower.includes('entry') || lower.includes('junior') || lower.includes('berufseinsteiger') || lower.includes('0-2')) return 'Junior'
    if (lower.includes('mid') || lower.includes('2-5') || lower.includes('3-5')) return 'Mid Level'
    if (lower.includes('senior') || lower.includes('5+') || lower.includes('5-') || lower.includes('lead')) return 'Senior'
    if (lower.includes('principal') || lower.includes('staff') || lower.includes('architect')) return 'Principal'
    return undefined
  }
}

export function createScraper(source: JobSourceType, config?: Partial<ScraperOptions>): BaseScraper {
  switch (source) {
    case JobSourceType.LINKEDIN:
      return new LinkedInScraper(config)
    case JobSourceType.STEPSTONE:
      return new StepStoneScraper(config)
    case JobSourceType.INDEED:
      return new IndeedScraper(config)
    case JobSourceType.BUNDESAGENTUR:
      return new BundesagenturScraper(config)
    case JobSourceType.HEISE:
      return new HeiseScraper(config)
    default:
      throw new Error(`Unknown source: ${source}`)
  }
}

class LinkedInScraper extends BaseScraper {
  constructor(config?: Partial<ScraperOptions>) {
    super({
      source: JobSourceType.LINKEDIN,
      baseUrl: 'https://www.linkedin.com',
      searchParams: {
        keywords: 'AI Engineer OR AI Developer OR LLM Engineer OR MLOps Engineer OR Full Stack Developer OR React Developer OR TypeScript Developer OR Next.js Developer',
        location: 'Hannover, Niedersachsen, Germany',
        f_TPR: 'r86400',
        f_WT: '2,3',
        ...config?.searchParams,
      },
      maxPages: config?.maxPages || 3,
      delayMs: config?.delayMs || 3000,
    })
  }

  buildSearchUrl(page: number): string {
    const params = new URLSearchParams({
      ...this.searchParams,
      start: ((page - 1) * 25).toString(),
    })
    return `/jobs-guest/jobs/api/seeMoreJobPostings/search?${params.toString()}`
  }

  parseJobList($: cheerio.CheerioAPI): ScrapedJob[] {
    const jobs: ScrapedJob[] = []

    $('.base-card').each((_, element) => {
      const $el = $(element)
      const url = $el.find('a.base-card__full-link').attr('href') || ''
      const title = $el.find('.base-search-card__title').text().trim()
      const company = $el.find('.base-search-card__subtitle').text().trim()
      const location = $el.find('.job-search-card__location').text().trim()
      const postedText = $el.find('time').attr('datetime') || $el.find('.job-search-card__listdate').text().trim()

      if (title && company && url) {
        const parsed = parseJobUrl(url)
        jobs.push({
          externalId: parsed?.jobId,
          title,
          company,
          location,
          url: url.startsWith('http') ? url : `https://www.linkedin.com${url}`,
          description: '',
          postedDate: this.parseDate(postedText),
          source: JobSourceType.LINKEDIN,
          sourceJobId: parsed?.jobId,
          isRemote: this.isRemote(location),
          isHybrid: this.isHybrid(location),
          experienceLevel: this.extractExperienceLevel(title + ' ' + location),
          rawData: { html: $el.html() || '' },
        })
      }
    })

    return jobs
  }

  parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null {
    const description = $('.description__text, .show-more-less-html__markup').text().trim()
    const salaryText = $('.salary, .compensation__salary').text().trim()
    const salary = this.parseSalary(salaryText)

    return {
      description: description || $('main').text().trim().slice(0, 5000),
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.currency,
      salaryPeriod: salary.period,
      companyLogo: $('.top-card-layout__entity-image, .company-logo img').attr('src'),
      rawData: { html: $('main').html() || '' },
    }
  }
}

class StepStoneScraper extends BaseScraper {
  constructor(config?: Partial<ScraperOptions>) {
    super({
      source: JobSourceType.STEPSTONE,
      baseUrl: 'https://www.stepstone.de',
      searchParams: {
        q: 'AI Engineer OR KI Engineer OR LLM Engineer OR MLOps OR Full Stack Developer OR React Developer OR TypeScript Developer OR Next.js Developer',
        where: 'Hannover',
        radius: '50',
        page: '1',
        ...config?.searchParams,
      },
      maxPages: config?.maxPages || 5,
      delayMs: config?.delayMs || 2000,
    })
  }

  buildSearchUrl(page: number): string {
    return `/jobs?${new URLSearchParams({ ...this.searchParams, page: page.toString() }).toString()}`
  }

  parseJobList($: cheerio.CheerioAPI): ScrapedJob[] {
    const jobs: ScrapedJob[] = []

   ('[data-at="job-item"]').each((_, element) => {
      const $el = $(element)
      const url = $el.find('[data-at="job-item-title"] a').attr('href') || ''
      const title = $el.find('[data-at="job-item-title"]').text().trim()
      const company = $el.find('[data-at="job-item-company"]').text().trim()
      const location = $el.find('[data-at="job-item-location"]').text().trim()
      const postedText = $el.find('[data-at="job-item-date"]').text().trim()

      if (title && company && url) {
        const fullUrl = url.startsWith('http') ? url : `https://www.stepstone.de${url}`
        const parsed = parseJobUrl(fullUrl)
        jobs.push({
          externalId: parsed?.jobId,
          title,
          company,
          location,
          url: fullUrl,
          description: '',
          postedDate: this.parseDate(postedText),
          source: JobSourceType.STEPSTONE,
          sourceJobId: parsed?.jobId,
          isRemote: this.isRemote(location),
          isHybrid: this.isHybrid(location),
          experienceLevel: this.extractExperienceLevel(title + ' ' + location),
          rawData: { html: $el.html() || '' },
        })
      }
    })

    return jobs
  }

  parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null {
    const description = $('[data-at="job-description"], .job-description').text().trim()
    const salaryText = $('[data-at="job-salary"], .salary').text().trim()
    const salary = this.parseSalary(salaryText)

    return {
      description: description || $('main').text().trim().slice(0, 5000),
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.currency,
      salaryPeriod: salary.period,
      companyLogo: $('[data-at="company-logo"] img, .company-logo img').attr('src'),
      rawData: { html: $('main').html() || '' },
    }
  }
}

class IndeedScraper extends BaseScraper {
  constructor(config?: Partial<ScraperOptions>) {
    super({
      source: JobSourceType.INDEED,
      baseUrl: 'https://de.indeed.com',
      searchParams: {
        q: 'AI Engineer OR KI Engineer OR LLM Engineer OR MLOps OR Full Stack Developer OR React Developer OR TypeScript Developer OR Next.js Developer',
        l: 'Hannover, Niedersachsen',
        radius: '50',
        fromage: '1',
        ...config?.searchParams,
      },
      maxPages: config?.maxPages || 5,
      delayMs: config?.delayMs || 2500,
    })
  }

  buildSearchUrl(page: number): string {
    const start = (page - 1) * 10
    return `/jobs?${new URLSearchParams({ ...this.searchParams, start: start.toString() }).toString()}`
  }

  parseJobList($: cheerio.CheerioAPI): ScrapedJob[] {
    const jobs: ScrapedJob[] = []

    $('.job_seen_beacon').each((_, element) => {
      const $el = $(element)
      const titleEl = $el.find('h2 a, .jobTitle a').first()
      const url = titleEl.attr('href') || ''
      const title = titleEl.text().trim()
      const company = $el.find('.companyName, [data-testid="company-name"]').text().trim()
      const location = $el.find('.companyLocation, [data-testid="job-location"]').text().trim()
      const postedText = $el.find('.date, [data-testid="job-age"]').text().trim()

      if (title && company && url) {
        const fullUrl = url.startsWith('http') ? url : `https://de.indeed.com${url}`
        const parsed = parseJobUrl(fullUrl)
        jobs.push({
          externalId: parsed?.jobId,
          title,
          company,
          location,
          url: fullUrl,
          description: '',
          postedDate: this.parseDate(postedText),
          source: JobSourceType.INDEED,
          sourceJobId: parsed?.jobId,
          isRemote: this.isRemote(location),
          isHybrid: this.isHybrid(location),
          experienceLevel: this.extractExperienceLevel(title + ' ' + location),
          rawData: { html: $el.html() || '' },
        })
      }
    })

    return jobs
  }

  parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null {
    const description = $('#jobDescriptionText, .jobsearch-jobDescriptionText').text().trim()
    const salaryText = $('.salary-snippet, [data-testid="salary"]').text().trim()
    const salary = this.parseSalary(salaryText)

    return {
      description: description || $('main').text().trim().slice(0, 5000),
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.currency,
      salaryPeriod: salary.period,
      companyLogo: $('.company-logo img, [data-testid="company-logo"] img').attr('src'),
      rawData: { html: $('main').html() || '' },
    }
  }
}

class BundesagenturScraper extends BaseScraper {
  constructor(config?: Partial<ScraperOptions>) {
    super({
      source: JobSourceType.BUNDESAGENTUR,
      baseUrl: 'https://jobboerse.arbeitsagentur.de',
      searchParams: {
        what: 'KI Engineer OR AI Engineer OR LLM Engineer OR MLOps OR Full Stack Entwickler OR React Entwickler OR TypeScript Entwickler OR Next.js Entwickler',
        where: 'Hannover',
        radius: '50',
        page: '1',
        ...config?.searchParams,
      },
      maxPages: config?.maxPages || 5,
      delayMs: config?.delayMs || 2000,
    })
  }

  buildSearchUrl(page: number): string {
    return `/vamJB/erstelleSuchergebnis?${new URLSearchParams({ ...this.searchParams, page: page.toString() }).toString()}`
  }

  parseJobList($: cheerio.CheerioAPI): ScrapedJob[] {
    const jobs: ScrapedJob[] = []

    $('.job-listing-item, .ergebnis-liste-item').each((_, element) => {
      const $el = $(element)
      const titleEl = $el.find('.job-title a, h3 a, .titel a').first()
      const url = titleEl.attr('href') || ''
      const title = titleEl.text().trim()
      const company = $el.find('.company-name, .arbeitgeber, .firma').text().trim()
      const location = $el.find('.location, .ort, .standort').text().trim()
      const postedText = $el.find('.date, .veroeffentlicht, .datum').text().trim()

      if (title && company && url) {
        const fullUrl = url.startsWith('http') ? url : `https://jobboerse.arbeitsagentur.de${url}`
        const parsed = parseJobUrl(fullUrl)
        jobs.push({
          externalId: parsed?.jobId,
          title,
          company,
          location,
          url: fullUrl,
          description: '',
          postedDate: this.parseDate(postedText),
          source: JobSourceType.BUNDESAGENTUR,
          sourceJobId: parsed?.jobId,
          isRemote: this.isRemote(location),
          isHybrid: this.isHybrid(location),
          experienceLevel: this.extractExperienceLevel(title + ' ' + location),
          rawData: { html: $el.html() || '' },
        })
      }
    })

    return jobs
  }

  parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null {
    const description = $('.job-beschreibung, .description, .stellenbeschreibung').text().trim()
    const salaryText = $('.gehalt, .salary, .verguetung').text().trim()
    const salary = this.parseSalary(salaryText)

    return {
      description: description || $('main').text().trim().slice(0, 5000),
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.currency,
      salaryPeriod: salary.period,
      companyLogo: $('.arbeitgeber-logo img, .company-logo img').attr('src'),
      rawData: { html: $('main').html() || '' },
    }
  }
}

class HeiseScraper extends BaseScraper {
  constructor(config?: Partial<ScraperOptions>) {
    super({
      source: JobSourceType.HEISE,
      baseUrl: 'https://jobs.heise.de',
      searchParams: {
        q: 'KI Engineer OR AI Engineer OR LLM Engineer OR MLOps OR Full Stack Entwickler OR React Entwickler OR TypeScript Entwickler OR Next.js Entwickler',
        location: 'Hannover',
        radius: '50',
        page: '1',
        ...config?.searchParams,
      },
      maxPages: config?.maxPages || 5,
      delayMs: config?.delayMs || 2000,
    })
  }

  buildSearchUrl(page: number): string {
    return `/jobs?${new URLSearchParams({ ...this.searchParams, page: page.toString() }).toString()}`
  }

  parseJobList($: cheerio.CheerioAPI): ScrapedJob[] {
    const jobs: ScrapedJob[] = []

    $('.job-listing, .job-item, [class*="job-listing"]').each((_, element) => {
      const $el = $(element)
      const titleEl = $el.find('.job-title a, h3 a, .title a').first()
      const url = titleEl.attr('href') || ''
      const title = titleEl.text().trim()
      const company = $el.find('.company, .employer-name, .firma').text().trim()
      const location = $el.find('.location, .job-location, .ort').text().trim()
      const postedText = $el.find('.date, time, .datum').text().trim()

      if (title && company && url) {
        const fullUrl = url.startsWith('http') ? url : `https://jobs.heise.de${url}`
        const parsed = parseJobUrl(fullUrl)
        jobs.push({
          externalId: parsed?.jobId,
          title,
          company,
          location,
          url: fullUrl,
          description: '',
          postedDate: this.parseDate(postedText),
          source: JobSourceType.HEISE,
          sourceJobId: parsed?.jobId,
          isRemote: this.isRemote(location),
          isHybrid: this.isHybrid(location),
          experienceLevel: this.extractExperienceLevel(title + ' ' + location),
          rawData: { html: $el.html() || '' },
        })
      }
    })

    return jobs
  }

  parseJobDetail($: cheerio.CheerioAPI, url: string): Partial<ScrapedJob> | null {
    const description = $('.job-description, .description, .details').text().trim()
    const salaryText = $('.salary, .gehalt').text().trim()
    const salary = this.parseSalary(salaryText)

    return {
      description: description || $('main').text().trim().slice(0, 5000),
      salaryMin: salary.min,
      salaryMax: salary.max,
      salaryCurrency: salary.currency,
      salaryPeriod: salary.period,
      companyLogo: $('.company-logo img, .employer-logo img').attr('src'),
      rawData: { html: $('main').html() || '' },
    }
  }
}