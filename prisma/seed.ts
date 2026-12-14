import { PrismaClient, JobSourceType, JobStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create demo user
  const hashedPassword = await bcrypt.hash('demo123456', 12)

  const user = await prisma.user.upsert({
    where: { email: 'demo@quantumjobhunter.app' },
    update: {},
    create: {
      email: 'demo@quantumjobhunter.app',
      name: 'Demo User',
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
  })

  console.log('✅ Created demo user:', user.email)

  // Create job sources
  const sources = [
    { name: 'LinkedIn', type: JobSourceType.LINKEDIN, baseUrl: 'https://www.linkedin.com' },
    { name: 'StepStone', type: JobSourceType.STEPSTONE, baseUrl: 'https://www.stepstone.de' },
    { name: 'Indeed', type: JobSourceType.INDEED, baseUrl: 'https://de.indeed.com' },
    { name: 'Bundesagentur für Arbeit', type: JobSourceType.BUNDESAGENTUR, baseUrl: 'https://jobboerse.arbeitsagentur.de' },
    { name: 'Heise Jobs', type: JobSourceType.HEISE, baseUrl: 'https://jobs.heise.de' },
  ]

  for (const source of sources) {
    await prisma.jobSource.upsert({
      where: { type: source.type },
      update: {},
      create: source,
    })
  }

  console.log('✅ Created job sources')

  // Create sample jobs
  const sampleJobs = [
    {
      title: 'Senior AI Engineer',
      company: 'TechCorp GmbH',
      companyLogo: 'https://via.placeholder.com/100',
      location: 'Hannover, Germany',
      salaryMin: 80000,
      salaryMax: 110000,
      salaryCurrency: 'EUR',
      salaryPeriod: 'year',
      url: 'https://example.com/job/1',
      description: `We are looking for a Senior AI Engineer to join our growing team. You will work on building and deploying machine learning models at scale.

Requirements:
- 5+ years of experience in ML/AI
- Strong Python and TypeScript skills
- Experience with LLMs and RAG systems
- Docker and Kubernetes experience
- AWS/GCP cloud experience

Nice to have:
- Experience with OpenAI/Anthropic APIs
- MLOps experience
- Open source contributions`,
      postedDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      source: JobSourceType.LINKEDIN,
      sourceJobId: 'linkedin-123',
      matchScore: 9.2,
      matchReasons: ['TypeScript', 'React', 'AI Experience', 'Remote', 'LLM', 'RAG'],
      missingSkills: ['Azure', 'Kubernetes'],
      resumeKeywords: ['LLM', 'RAG', 'MLOps', 'Python', 'TypeScript', 'Docker'],
      isRemote: true,
      isHybrid: false,
      experienceLevel: 'Senior',
      status: JobStatus.NEW,
    },
    {
      title: 'Full Stack Developer (React/Next.js)',
      company: 'StartupXYZ',
      companyLogo: 'https://via.placeholder.com/100',
      location: 'Hannover, Hybrid',
      salaryMin: 60000,
      salaryMax: 85000,
      salaryCurrency: 'EUR',
      salaryPeriod: 'year',
      url: 'https://example.com/job/2',
      description: `Join our early-stage startup building the future of AI-powered developer tools. We're looking for a Full Stack Developer who loves building beautiful, performant web applications.

Tech Stack:
- React 18, Next.js 14, TypeScript
- Tailwind CSS, PostgreSQL, Prisma
- Vercel, Docker, GitHub Actions
- OpenAI API integration

You'll have significant ownership and impact on product direction.`,
      postedDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      source: JobSourceType.STEPSTONE,
      sourceJobId: 'stepstone-456',
      matchScore: 8.8,
      matchReasons: ['TypeScript', 'React', 'Next.js', 'Hybrid', 'Startup', 'OpenAI'],
      missingSkills: ['GraphQL', 'Redis'],
      resumeKeywords: ['Next.js', 'React', 'TypeScript', 'Tailwind', 'PostgreSQL', 'OpenAI'],
      isRemote: false,
      isHybrid: true,
      experienceLevel: 'Mid Level',
      status: JobStatus.NEW,
    },
    {
      title: 'MLOps Engineer',
      company: 'DataFlow Inc',
      companyLogo: 'https://via.placeholder.com/100',
      location: 'Germany Remote',
      salaryMin: 75000,
      salaryMax: 100000,
      salaryCurrency: 'EUR',
      salaryPeriod: 'year',
      url: 'https://example.com/job/3',
      description: `We're seeking an MLOps Engineer to build and maintain our ML infrastructure. You'll work on CI/CD pipelines for ML models, monitoring, and deployment automation.

Key Responsibilities:
- Design and implement ML pipelines
- Model deployment and monitoring
- Feature store management
- Infrastructure as Code (Terraform)
- Kubernetes orchestration

Requirements:
- 3+ years MLOps/DevOps experience
- Strong Python, Docker, Kubernetes
- MLflow, Kubeflow, or similar tools
- AWS/GCP experience`,
      postedDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      source: JobSourceType.INDEED,
      sourceJobId: 'indeed-789',
      matchScore: 8.5,
      matchReasons: ['Python', 'Docker', 'Remote', 'MLOps', 'Kubernetes', 'AWS'],
      missingSkills: ['Kubeflow', 'Terraform'],
      resumeKeywords: ['MLOps', 'Kubernetes', 'Docker', 'Python', 'CI/CD', 'MLflow'],
      isRemote: true,
      isHybrid: false,
      experienceLevel: 'Mid Level',
      status: JobStatus.SAVED,
    },
    {
      title: 'Junior Software Engineer - AI Team',
      company: 'InnovateLab',
      companyLogo: 'https://via.placeholder.com/100',
      location: 'Niedersachsen, Hybrid',
      salaryMin: 45000,
      salaryMax: 60000,
      salaryCurrency: 'EUR',
      salaryPeriod: 'year',
      url: 'https://example.com/job/4',
      description: `Great opportunity for a Junior Software Engineer to join our AI research team. We provide mentorship and growth opportunities.

What you'll do:
- Assist in building AI-powered features
- Write clean, tested code (TypeScript/Python)
- Participate in code reviews
- Learn from senior engineers

Requirements:
- Degree in CS or related field
- Basic TypeScript/JavaScript knowledge
- Interest in AI/ML
- Willingness to learn

We offer: mentorship program, learning budget, flexible hours.`,
      postedDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      source: JobSourceType.BUNDESAGENTUR,
      sourceJobId: 'ba-101',
      matchScore: 7.5,
      matchReasons: ['TypeScript', 'Junior', 'AI Team', 'Hybrid', 'Learning', 'Mentorship'],
      missingSkills: ['Python', 'React', 'Docker'],
      resumeKeywords: ['Junior', 'TypeScript', 'AI', 'Learning', 'Mentorship'],
      isRemote: false,
      isHybrid: true,
      experienceLevel: 'Junior',
      status: JobStatus.NEW,
    },
    {
      title: 'LLM Engineer',
      company: 'AI Solutions GmbH',
      companyLogo: 'https://via.placeholder.com/100',
      location: 'Hannover, Remote',
      salaryMin: 90000,
      salaryMax: 130000,
      salaryCurrency: 'EUR',
      salaryPeriod: 'year',
      url: 'https://example.com/job/5',
      description: `We're building the next generation of LLM-powered applications. Join us as an LLM Engineer to work on cutting-edge NLP projects.

Your mission:
- Fine-tune and optimize LLMs
- Build RAG systems for enterprise clients
- Develop prompt engineering frameworks
- Research new architectures (Mixture of Experts, etc.)

Requirements:
- Deep understanding of Transformer architectures
- Experience with Hugging Face, PyTorch
- Production LLM deployment experience
- Strong Python, some TypeScript`,
      postedDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      source: JobSourceType.HEISE,
      sourceJobId: 'heise-202',
      matchScore: 9.5,
      matchReasons: ['LLM', 'RAG', 'Remote', 'Python', 'AI Research', 'Transformers'],
      missingSkills: ['PyTorch', 'Hugging Face'],
      resumeKeywords: ['LLM', 'RAG', 'Fine-tuning', 'PyTorch', 'Transformers', 'Prompt Engineering'],
      isRemote: true,
      isHybrid: false,
      experienceLevel: 'Senior',
      status: JobStatus.APPLIED,
    },
  ]

  for (const jobData of sampleJobs) {
    await prisma.job.upsert({
      where: { url: jobData.url },
      update: {},
      create: {
        ...jobData,
        userId: user.id,
        rawData: {},
      },
    })
  }

  console.log('✅ Created sample jobs')

  // Create sample applications
  const appliedJob = await prisma.job.findFirst({
    where: { userId: user.id, status: JobStatus.APPLIED },
  })

  if (appliedJob) {
    await prisma.application.upsert({
      where: { userId_jobId: { userId: user.id, jobId: appliedJob.id } },
      update: {},
      create: {
        userId: user.id,
        jobId: appliedJob.id,
        status: 'SUBMITTED',
        coverLetter: 'I am very interested in this position...',
        appliedAt: new Date(),
      },
    })
  }

  // Create sample saved job
  const savedJob = await prisma.job.findFirst({
    where: { userId: user.id, status: JobStatus.SAVED },
  })

  if (savedJob) {
    await prisma.savedJob.upsert({
      where: { userId_jobId: { userId: user.id, jobId: savedJob.id } },
      update: {},
      create: {
        userId: user.id,
        jobId: savedJob.id,
        notes: 'Great match for my skills',
        tags: ['high-priority', 'ai-research'],
      },
    })
  }

  // Create sample notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: user.id,
        type: 'NEW_JOB_MATCH',
        title: 'New Match: Senior AI Engineer',
        message: 'Match score: 9.2/10',
        data: { jobId: sampleJobs[0].url, matchScore: 9.2 },
        isSent: true,
        sentAt: new Date(),
      },
      {
        userId: user.id,
        type: 'NEW_JOB_MATCH',
        title: 'New Match: Full Stack Developer',
        message: 'Match score: 8.8/10',
        data: { jobId: sampleJobs[1].url, matchScore: 8.8 },
        isSent: true,
        sentAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      },
    ],
    skipDuplicates: true,
  })

  console.log('✅ Created sample applications, saved jobs, and notifications')

  // Create analytics snapshot
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  await prisma.analyticsSnapshot.upsert({
    where: { date: today },
    update: {},
    create: {
      date: today,
      totalJobs: sampleJobs.length,
      newJobs: 2,
      highScoreJobs: sampleJobs.filter(j => (j.matchScore || 0) >= 7).length,
      notificationsSent: 2,
      applicationsCount: 1,
      avgMatchScore: sampleJobs.reduce((a, b) => a + (b.matchScore || 0), 0) / sampleJobs.length,
      topSkills: [
        { skill: 'TypeScript', count: 4 },
        { skill: 'Python', count: 3 },
        { skill: 'React', count: 3 },
        { skill: 'Docker', count: 3 },
        { skill: 'LLM', count: 2 },
        { skill: 'RAG', count: 2 },
        { skill: 'Next.js', count: 2 },
        { skill: 'MLOps', count: 1 },
      ],
      topCompanies: [
        { company: 'TechCorp GmbH', count: 1 },
        { company: 'StartupXYZ', count: 1 },
        { company: 'DataFlow Inc', count: 1 },
        { company: 'InnovateLab', count: 1 },
        { company: 'AI Solutions GmbH', count: 1 },
      ],
      topLocations: [
        { location: 'Hannover, Germany', count: 2 },
        { location: 'Germany Remote', count: 2 },
        { location: 'Hannover, Hybrid', count: 1 },
      ],
      salaryTrends: [],
      sourceBreakdown: {
        LINKEDIN: 1,
        STEPSTONE: 1,
        INDEED: 1,
        BUNDESAGENTUR: 1,
        HEISE: 1,
      },
    },
  })

  console.log('✅ Created analytics snapshot')

  console.log('🎉 Seeding completed successfully!')
  console.log('')
  console.log('Demo credentials:')
  console.log('  Email: demo@quantumjobhunter.app')
  console.log('  Password: demo123456')
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })