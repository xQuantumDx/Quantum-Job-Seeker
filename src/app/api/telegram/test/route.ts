import { NextRequest, NextResponse } from 'next/server'
import { testTelegramConnection } from '@/lib/services/telegram'

export async function POST(request: NextRequest) {
  try {
    const result = await testTelegramConnection()
    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { success: false, message: `Test failed: ${error}` },
      { status: 500 }
    )
  }
}