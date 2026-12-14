import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { JobFiltersSchema, JobStatus, JobSourceType } from '@/lib/types'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const filters = JobFiltersSchema.parse({
      search: searchParams.get('search') || undefined,
      roles: searchParams.get('roles')?.split(',') || undefined,
      locations: searchParams.get('locations')?.split(',') || undefined,
      sources: searchParams.get('sources')?.split(',') as JobSourceType[] | undefined,
      status: searchParams.get('status')?.split(',') as JobStatus[] | undefined,
      minScore: searchParams.get('minScore') ? parseFloat(searchParams.get('minScore')!) : undefined,
      maxScore: searchParams.get('maxScore') ? parseFloat(searchParams.get('maxScore')!) : undefined,
      dateFrom: searchParams.get('dateFrom') ? new Date(searchParams.get('dateFrom')!) : undefined,
      dateTo: searchParams.get('dateTo') ? new Date(searchParams.get('dateTo')!) : undefined,
      isRemote: searchParams.get('isRemote') === 'true' ? true : searchParams.get('isRemote') === 'false' ? false : undefined,
      isHybrid: searchParams.get('isHybrid') === 'true' ? true : searchParams.get('isHybrid') === 'false' ? false : undefined,
      salaryMin: searchParams.get('salaryMin') ? parseInt(searchParams.get('salaryMin')!) : undefined,
      salaryMax: searchParams.get('salaryMax') ? parseInt(searchParams.get('salaryMax')!) : undefined,
      sortBy: searchParams.get('sortBy') || 'matchScore',
      sortOrder: searchParams.get('sortOrder') || 'desc',
      page: parseInt(searchParams.get('page') || '1'),
      limit: parseInt(searchParams.get('limit') || '20'),
    })

    const where: any = { userId: session.user.id }

    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { company: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ]
    }

    if (filters.roles?.length) {
      where.title = { contains: filters.roles[0], mode: 'insensitive' }
    }

    if (filters.locations?.length) {
      where.location = { in: filters.locations, mode: 'insensitive' }
    }

    if (filters.sources?.length) {
      where.source = { in: filters.sources }
    }

    if (filters.status?.length) {
      where.status = { in: filters.status }
    }

    if (filters.minScore !== undefined) {
      where.matchScore = { ...where.matchScore, gte: filters.minScore }
    }

    if (filters.maxScore !== undefined) {
      where.matchScore = { ...where.matchScore, lte: filters.maxScore }
    }

    if (filters.dateFrom || filters.dateTo) {
      where.postedDate = {}
      if (filters.dateFrom) where.postedDate.gte = filters.dateFrom
      if (filters.dateTo) where.postedDate.lte = filters.dateTo
    }

    if (filters.isRemote !== undefined) {
      where.isRemote = filters.isRemote
    }

    if (filters.isHybrid !== undefined) {
      where.isHybrid = filters.isHybrid
    }

    if (filters.salaryMin !== undefined || filters.salaryMax !== undefined) {
      where.salaryMax = {}
      if (filters.salaryMin !== undefined) where.salaryMax.gte = filters.salaryMin
      if (filters.salaryMax !== undefined) where.salaryMax.lte = filters.salaryMax
    }

    const orderBy: any = {}
    orderBy[filters.sortBy] = filters.sortOrder

    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        orderBy,
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
        include: {
          applications: { select: { id: true, status: true } },
          savedJobs: { select: { id: true } },
        },
      }),
      prisma.job.count({ where }),
    ])

    return NextResponse.json({
      success: true,
      data: jobs,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    })
  } catch (error) {
    console.error('[API] Jobs GET error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to fetch jobs' },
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
    const { url, title, company, location, description, source, ...rest } = body

    if (!url || !title || !company || !location || !description) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Check for duplicate
    const existing = await prisma.job.findFirst({
      where: {
        userId: session.user.id,
        OR: [
          { url },
          { AND: [{ title }, { company }] },
        ],
      },
    })

    if (existing) {
      return NextResponse.json(
        { success: false, error: 'Job already exists', data: existing },
        { status: 409 }
      )
    }

    const job = await prisma.job.create({
      data: {
        userId: session.user.id,
        title,
        company,
        location,
        url,
        description,
        source: source || JobSourceType.OTHER,
        postedDate: new Date(),
        status: JobStatus.NEW,
        ...rest,
      },
    })

    return NextResponse.json({ success: true, data: job }, { status: 201 })
  } catch (error) {
    console.error('[API] Jobs POST error:', error)
    return NextResponse.json(
      { success: false, error: 'Failed to create job' },
      { status: 500 }
    )
  }
}