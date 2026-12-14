import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ApplicationStatus } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')?.split(',') as ApplicationStatus[] | undefined
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const where: any = { userId: session.user.id }
    if (status?.length) where.status = { in: status }

    const [applications, total] = await Promise.all([
      prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          job: {
            select: {
              id: true,
              title: true,
              company: true,
              location: true,
              url: true,
              matchScore: true,
            },
          },
        },
      }),
      prisma.application.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: applications,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('[API] Applications GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch applications' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { jobId, coverLetter, resumeUrl, notes, followUpDate } = body

    if (!jobId) {
      return NextResponse.json({ success: false, error: 'Job ID required' }, { status: 400 })
    }

    const job = await prisma.job.findFirst({
      where: { id: jobId, userId: session.user.id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
    }

    const existing = await prisma.application.findUnique({
      where: { userId_jobId: { userId: session.user.id, jobId } },
    })

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Application already exists', data: existing },
        { status: 409 }
      )
    }

    const application = await prisma.application.create({
      data: {
        userId: session.user.id,
        jobId,
        coverLetter,
        resumeUrl,
        notes,
        followUpDate: followUpDate ? new Date(followUpDate) : null,
        status: ApplicationStatus.DRAFT,
      },
      include: { job: true },
    })

    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'APPLIED' },
    })

    return NextResponse.json({ success: true, data: application }, { status: 201 })
  } catch (error) {
    console.error('[API] Applications POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create application' },
      { status: 500 }
    )
  }
}