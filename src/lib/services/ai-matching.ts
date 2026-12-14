import { AIMatchResult, UserProfile } from '@/lib/types'
import { prisma } from '@/lib/prisma'

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet'
const OPENROUTER_BASE_URL = process.env.OPENROUTER_BASE_URL || 'https://openrouter.ai/api/v1'

interface OpenRouterMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface OpenRouterResponse {
  choices: Array<{
    message: {
      content: string
    }
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

const SYSTEM_PROMPT = `You are an expert AI career coach and technical recruiter specializing in AI/ML, software engineering, and tech roles in Germany. Your task is to analyze job postings against a candidate's profile and provide a precise match assessment.

Evaluate based on:
1. Technical skills match (languages, frameworks, tools, platforms)
2. Role alignment (title, responsibilities, seniority)
3. Location preference match (remote, hybrid, specific cities)
4. Experience level match
5. Technology stack alignment
6. Domain expertise (AI/ML, LLMs, MLOps, etc.)

Return a JSON object with exactly these fields:
{
  "matchScore": number (1-10, one decimal),
  "matchReasons": string[] (specific matching skills/experiences),
  "missingSkills": string[] (important skills from job not in profile),
  "resumeKeywords": string[] (keywords to add to resume for this job),
  "summary": string (2-3 sentence summary),
  "experienceMatch": "excellent" | "good" | "fair" | "poor",
  "locationMatch": "perfect" | "good" | "fair" | "poor",
  "salaryMatch": "excellent" | "good" | "fair" | "poor"
}

Be strict but fair. Score 9-10 = near perfect match. Score 7-8 = strong match. Score 5-6 = moderate. Score 3-4 = weak. Score 1-2 = poor match.`

function buildUserProfilePrompt(profile: UserProfile): string {
  return `CANDIDATE PROFILE:
Location: ${profile.location}
Target Roles: ${profile.targetRoles.join(', ')}
Preferred Locations: ${profile.preferredLocations.join(', ')}
Preferred Technologies: ${profile.preferredTechnologies.join(', ')}
Minimum Salary: ${profile.minSalary ? `€${profile.minSalary.toLocaleString()}` : 'Not specified'}
Experience Years: ${profile.experienceYears || 'Not specified'}
Remote Preference: ${profile.remotePreference}
Visa Sponsorship Needed: ${profile.visaSponsorship ? 'Yes' : 'No'}`
}

function buildJobPrompt(job: any): string {
  return `JOB POSTING:
Title: ${job.title}
Company: ${job.company}
Location: ${job.location}
Remote: ${job.isRemote ? 'Yes' : 'No'}
Hybrid: ${job.isHybrid ? 'Yes' : 'No'}
Experience Level: ${job.experienceLevel || 'Not specified'}
Salary: ${job.salaryMin || job.salaryMax ? `${job.salaryMin || '?'} - ${job.salaryMax || '?'} ${job.salaryCurrency || 'EUR'} / ${job.salaryPeriod || 'year'}` : 'Not specified'}
Posted: ${job.postedDate ? new Date(job.postedDate).toLocaleDateString('de-DE') : 'Unknown'}
Source: ${job.source}

DESCRIPTION:
${job.description.slice(0, 4000)}`
}

export async function analyzeJobMatch(job: any, userProfile: UserProfile): Promise<AIMatchResult> {
  if (!OPENROUTER_API_KEY) {
    console.warn('[AI Matching] OpenRouter API key not configured, using fallback')
    return fallbackAnalysis(job, userProfile)
  }

  try {
    const messages: OpenRouterMessage[] = [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `${buildUserProfilePrompt(userProfile)}\n\n${buildJobPrompt(job)}` },
    ]

    const response = await fetch(`${OPENROUTER_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://quantum-job-hunter.app',
        'X-Title': 'Quantum Job Hunter AI',
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages,
        temperature: 0.3,
        max_tokens: 1500,
        response_format: { type: 'json_object' },
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`OpenRouter API error: ${response.status} ${errorText}`)
    }

    const data: OpenRouterResponse = await response.json()
    const content = data.choices[0]?.message?.content

    if (!content) {
      throw new Error('Empty response from OpenRouter')
    }

    const result = JSON.parse(content) as AIMatchResult

    // Validate and sanitize
    return {
      matchScore: Math.max(1, Math.min(10, Math.round(result.matchScore * 10) / 10)),
      matchReasons: Array.isArray(result.matchReasons) ? result.matchReasons.slice(0, 10) : [],
      missingSkills: Array.isArray(result.missingSkills) ? result.missingSkills.slice(0, 10) : [],
      resumeKeywords: Array.isArray(result.resumeKeywords) ? result.resumeKeywords.slice(0, 15) : [],
      summary: result.summary || '',
      experienceMatch: result.experienceMatch || 'fair',
      locationMatch: result.locationMatch || 'fair',
      salaryMatch: result.salaryMatch || 'fair',
    }
  } catch (error) {
    console.error('[AI Matching] Error:', error)
    return fallbackAnalysis(job, userProfile)
  }
}

function fallbackAnalysis(job: any, userProfile: UserProfile): AIMatchResult {
  const jobText = `${job.title} ${job.description} ${job.company} ${job.location}`.toLowerCase()
  const profileTechs = userProfile.preferredTechnologies.map(t => t.toLowerCase())
  const profileRoles = userProfile.targetRoles.map(r => r.toLowerCase())
  const profileLocations = userProfile.preferredLocations.map(l => l.toLowerCase())

  let score = 5 // Base score
  const matchReasons: string[] = []
  const missingSkills: string[] = []
  const resumeKeywords: string[] = []

  // Check technology matches
  for (const tech of profileTechs) {
    if (jobText.includes(tech.toLowerCase())) {
      score += 0.3
      matchReasons.push(tech)
      resumeKeywords.push(tech)
    }
  }

  // Check role matches
  for (const role of profileRoles) {
    if (jobText.includes(role.toLowerCase())) {
      score += 0.5
      matchReasons.push(role)
      resumeKeywords.push(role)
    }
  }

  // Check location matches
  for (const loc of profileLocations) {
    if (job.location.toLowerCase().includes(loc.toLowerCase())) {
      score += 0.4
      matchReasons.push(`Location: ${loc}`)
    }
  }

  // Remote/hybrid bonus
  if (job.isRemote && userProfile.remotePreference !== 'onsite') {
    score += 0.5
    matchReasons.push('Remote work available')
  }
  if (job.isHybrid && (userProfile.remotePreference === 'hybrid' || userProfile.remotePreference === 'any')) {
    score += 0.3
    matchReasons.push('Hybrid work available')
  }

  // Experience level check
  if (job.experienceLevel) {
    const expLower = job.experienceLevel.toLowerCase()
    if ((expLower.includes('junior') || expLower.includes('entry')) && (userProfile.experienceYears || 0) <= 3) {
      score += 0.3
      matchReasons.push('Junior-friendly role')
    } else if (expLower.includes('senior') && (userProfile.experienceYears || 0) >= 5) {
      score += 0.3
      matchReasons.push('Senior role matching experience')
    }
  }

  // Identify missing key skills
  const keySkills = ['TypeScript', 'React', 'Next.js', 'Python', 'Docker', 'PostgreSQL', 'AWS', 'Azure', 'GCP', 'Kubernetes', 'LLM', 'RAG', 'AI Agents', 'OpenAI', 'Anthropic']
  for (const skill of keySkills) {
    if (jobText.includes(skill.toLowerCase()) && !profileTechs.includes(skill.toLowerCase())) {
      missingSkills.push(skill)
      resumeKeywords.push(skill)
    }
  }

  // Cap score
  score = Math.max(1, Math.min(10, Math.round(score * 10) / 10))

  return {
    matchScore: score,
    matchReasons: matchReasons.slice(0, 10),
    missingSkills: missingSkills.slice(0, 10),
    resumeKeywords: [...new Set(resumeKeywords)].slice(0, 15),
    summary: `This ${job.title} role at ${job.company} shows ${score >= 7 ? 'strong' : score >= 5 ? 'moderate' : 'limited'} alignment with your profile. ${matchReasons.length > 0 ? `Key matches: ${matchReasons.slice(0, 3).join(', ')}.` : ''} ${missingSkills.length > 0 ? `Consider highlighting: ${missingSkills.slice(0, 3).join(', ')}.` : ''}`,
    experienceMatch: score >= 8 ? 'excellent' : score >= 6 ? 'good' : score >= 4 ? 'fair' : 'poor',
    locationMatch: profileLocations.some(l => job.location.toLowerCase().includes(l.toLowerCase())) ? 'perfect' : job.isRemote ? 'good' : 'fair',
    salaryMatch: 'fair',
  }
}

export async function batchAnalyzeJobs(jobIds: string[], userProfile: UserProfile): Promise<Map<string, AIMatchResult>> {
  const jobs = await prisma.job.findMany({
    where: { id: { in: jobIds } },
  })

  const results = new Map<string, AIMatchResult>()

  // Process in batches of 3 to avoid rate limits
  for (let i = 0; i < jobs.length; i += 3) {
    const batch = jobs.slice(i, i + 3)
    await Promise.all(
      batch.map(async (job) => {
        const result = await analyzeJobMatch(job, userProfile)
        results.set(job.id, result)
      })
    )

    // Small delay between batches
    if (i + 3 < jobs.length) {
      await new Promise(resolve => setTimeout(resolve, 1000))
    }
  }

  return results
}

export async function reanalyzeAllJobs(userId: string): Promise<{ updated: number; errors: string[] }> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { preferences: true },
  })

  const userProfile = (user?.preferences as any)?.profile || {}

  const jobs = await prisma.job.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })

  let updated = 0
  const errors: string[] = []

  for (const job of jobs) {
    try {
      const result = await analyzeJobMatch(job, userProfile)
      await prisma.job.update({
        where: { id: job.id },
        data: {
          matchScore: result.matchScore,
          matchReasons: result.matchReasons,
          missingSkills: result.missingSkills,
          resumeKeywords: result.resumeKeywords,
          aiAnalyzedAt: new Date(),
        },
      })
      updated++
    } catch (error) {
      errors.push(`Job ${job.id}: ${error}`)
    }
  }

  return { updated, errors }
}