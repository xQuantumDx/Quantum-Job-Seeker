import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { UserPreferencesSchema } from '@/lib/types'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { preferences: true, telegramChatId: true, telegramId: true },
    })

    return NextResponse.json({
      success: true,
      data: {
        preferences: user?.preferences || {},
        telegramConnected: !!user?.telegramChatId,
      },
    })
  } catch (error) {
    console.error('[API] Preferences GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch preferences' },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validated = UserPreferencesSchema.parse(body)

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: { preferences: validated },
      select: { preferences: true },
    })

    return NextResponse.json({ success: true, data: user.preferences })
  } catch (error) {
    console.error('[API] Preferences PATCH error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to update preferences' },
      { status: 500 }
    )
  }
}