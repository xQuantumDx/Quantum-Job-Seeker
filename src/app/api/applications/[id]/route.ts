import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { ApplicationStatus } from '@prisma/client'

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
    const application = await prisma.application.findFirst({
      where: { id, userId: session.user.id },
      include: { job: true },
    })

    if (!application) {
      return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 })
    }

    return NextResponse.json({ success: true, data: application })
  } catch (error) {
    console.error('[API] Application GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch application' },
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
    const { status, coverLetter, resumeUrl, notes, followUpDate, responseAt } = body

    const application = await prisma.application.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!application) {
      return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 })
    }

    const updated = await prisma.application.update({
      where: { id },
      data: {
        ...(status && { status: status as ApplicationStatus }),
        ...(coverLetter !== undefined && { coverLetter }),
        ...(resumeUrl !== undefined && { resumeUrl }),
        ...(notes !== undefined && { notes }),
        ...(followUpDate !== undefined && { followUpDate: followUpDate ? new Date(followUpDate) : null }),
        ...(responseAt !== undefined && { responseAt: responseAt ? new Date(responseAt) : null }),
        ...(status === 'SUBMITTED' && !application.appliedAt && { appliedAt: new Date() }),
      },
      include: { job: true },
    })

    // Update job status based on application status
    if (status) {
      const jobStatusMap: Record<ApplicationStatus, string> = {
        DRAFT: 'APPLIED',
        SUBMITTED: 'APPLIED',
        UNDER_REVIEW: 'APPLIED',
        INTERVIEW_SCHEDULED: 'INTERVIEWING',
        INTERVIEW_COMPLETED: 'INTERVIEWING',
        OFFER_RECEIVED: 'OFFER',
        OFFER_ACCEPTED: 'OFFER',
        OFFER_DECLINED: 'REJECTED',
        REJECTED: 'REJECTED',
        WITHDRAWN: 'IGNORED',
      }
      await prisma.job.update({
        where: { id: application.jobId },
        data: { status: jobStatusMap[status] || 'APPLIED' },
      })
    }

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error('[API] Application PATCH error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update application' },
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
    const application = await prisma.application.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!application) {
      return NextResponse.json({ success: false, error: 'Application not found' }, { status: 404 })
    }

    await prisma.application.delete({ where: { id } })

    // Check if there are other applications for this job
    const otherApps = await prisma.application.count({ where: { jobId: application.jobId } })
    if (otherApps === 0) {
      await prisma.job.update({
        where: { id: application.jobId },
        data: { status: 'NEW' },
      })
    }

    return NextResponse.json({ success: true, message: 'Application deleted' })
  } catch (error) {
    console.error('[API] Application DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to delete application' },
      { status: 500 }
    )
  }
}