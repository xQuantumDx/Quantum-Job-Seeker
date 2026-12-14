import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import bcrypt from 'bcryptjs'
import { z } from 'zod'

const RegisterSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(100),
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validated = RegisterSchema.parse(body)

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email },
    })

    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'Email already registered' },
        { status: 409 }
      )
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(validated.password, 12)

    // Create user with default preferences
    const user = await prisma.user.create({
      data: {
        name: validated.name,
        email: validated.email,
        password: hashedPassword,
        preferences: {
          profile: {
            location: 'Hannover, Germany',
            targetRoles: [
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
            ],
            preferredLocations: [
              'Hannover',
              'Niedersachsen',
              'Germany Remote',
              'Hybrid Germany',
            ],
            preferredTechnologies: [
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
            ],
            remotePreference: 'any',
            visaSponsorship: false,
          },
          notifications: {
            enabled: true,
            minScore: 7,
            dailyDigest: true,
            weeklyReport: true,
            telegram: true,
            email: false,
          },
          scanning: {
            enabled: true,
            frequency: 'daily',
            time: '08:00',
            sources: ['LINKEDIN', 'STEPSTONE', 'INDEED', 'BUNDESAGENTUR', 'HEISE'],
          },
          dashboard: {
            defaultView: 'overview',
            itemsPerPage: 20,
            chartType: 'bar',
          },
        },
      },
      select: { id: true, name: true, email: true },
    })

    return NextResponse.json({ success: true, data: user }, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: error.errors[0].message },
        { status: 400 }
      )
    }

    console.error('[API] Register error:', error)
    return NextResponse.json(
      { success: false, error: 'Registration failed' },
      { status: 500 }
    )
  }
}