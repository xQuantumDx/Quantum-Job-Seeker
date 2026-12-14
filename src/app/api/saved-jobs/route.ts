import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '20')

    const [savedJobs, total] = await Promise.all([
      prisma.savedJob.findMany({
        where: { userId: session.user.id },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          job: {
            include: {
              applications: { select: { id: true, status: true } },
            },
          },
        },
      }),
      prisma.savedJob.count({ where: { userId: session.user.id } }),
    ])

    return NextResponse.json({
      success: true,
      data: savedJobs,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('[API] SavedJobs GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch saved jobs' },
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
    const { jobId, notes, tags } = body

    if (!jobId) {
      return NextResponse.json({ success: false, error: 'Job ID required' }, { status: 400 })
    }

    const job = await prisma.job.findFirst({
      where: { id: jobId, userId: session.user.id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
    }

    const saved = await prisma.savedJob.upsert({
      where: { userId_jobId: { userId: session.user.id, jobId } },
      create: {
        userId: session.user.id,
        jobId,
        notes,
        tags: tags || [],
      },
      update: {
        notes,
        tags: tags || [],
      },
      include: { job: true },
    })

    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'SAVED' },
    })

    return NextResponse.json({ success: true, data: saved })
  } catch (error) {
    console.error('[API] SavedJobs POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to save job' },
      { status: 500 }
    )
  }
}