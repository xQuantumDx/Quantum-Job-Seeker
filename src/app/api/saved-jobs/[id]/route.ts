import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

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
    const saved = await prisma.savedJob.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!saved) {
      return NextResponse.json({ success: false, error: 'Saved job not found' }, { status: 404 })
    }

    await prisma.savedJob.delete({ where: { id } })

    // Check if there are other saved entries for this job
    const otherSaved = await prisma.savedJob.count({ where: { jobId: saved.jobId } })
    if (otherSaved === 0) {
      // Check if there's an application
      const app = await prisma.application.findFirst({ where: { jobId: saved.jobId } })
      if (!app) {
        await prisma.job.update({
          where: { id: saved.jobId },
          data: { status: 'NEW' },
        })
      }
    }

    return NextResponse.json({ success: true, message: 'Saved job removed' })
  } catch (error) {
    console.error('[API] SavedJob DELETE error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to remove saved job' },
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
    const { notes, tags } = body

    const saved = await prisma.savedJob.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!saved) {
      return NextResponse.json({ success: false, error: 'Saved job not found' }, { status: 404 })
    }

    const updated = await prisma.savedJob.update({
      where: { id },
      data: {
        ...(notes !== undefined && { notes }),
        ...(tags !== undefined && { tags }),
      },
      include: { job: true },
    })

    return NextResponse.json({ success: true, data: updated })
  } catch (error) {
    console.error('[API] SavedJob PATCH error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update saved job' },
      { status: 500 }
    )
  }
}