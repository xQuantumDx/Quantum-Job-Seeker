import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { JobStatus } from '@prisma/client'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const job = await prisma.job.findFirst({
      where: { id, userId: session.user.id },
      include: {
        applications: true,
        savedJobs: true,
        notifications: true,
      },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: job })
  } catch (error) {
    console.error('[API] Job GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch job' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { status, matchScore, matchReasons, missingSkills, resumeKeywords, ...rest } = body

    const job = await prisma.job.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
    }

    const updated = await prisma.job.update({
      where: { id },
      data: {
        ...(status && { status: status as JobStatus }),
        ...(matchScore !== undefined && { matchScore }),
        ...(matchReasons && { matchReasons }),
        ...(missingSkills && { missingSkills }),
        ...(resumeKeywords && { resumeKeywords }),
        ...rest,
      },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error('[API] Job PATCH error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update job' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const job = await prisma.job.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!job) {
      return NextResponse.json({ success: false, error: 'Job not found' }, { status: 404 })
    }

    await prisma.job.delete({ where: { id } })

    return NextResponse.json({ success: true, message: 'Job deleted' })
  } catch (error) {
    console.error('[API] Job DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete job' },
      { status: 500 }
    )
  }
}