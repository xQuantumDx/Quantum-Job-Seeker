'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import {
  User,
  Bell,
  Shield,
  Database,
  Bot,
  Globe,
  Save,
  Loader2,
  TestTube,
  Link2,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import { UserPreferencesSchema, UserProfileSchema } from '@/lib/types'
import { z } from 'zod'

interface UserPreferences {
  profile: z.infer<typeof UserProfileSchema>
  notifications: {
    enabled: boolean
    minScore: number
    dailyDigest: boolean
    weeklyReport: boolean
    telegram: boolean
    email: boolean
  }
  scanning: {
    enabled: boolean
    frequency: 'daily' | 'weekly' | 'manual'
    time: string
    sources: string[]
  }
  dashboard: {
    defaultView: string
    itemsPerPage: number
    chartType: string
  }
}

const SOURCE_OPTIONS = [
  { value: 'LINKEDIN', label: 'LinkedIn' },
  { value: 'STEPSTONE', label: 'StepStone' },
  { value: 'INDEED', label: 'Indeed' },
  { value: 'BUNDESAGENTUR', label: 'Bundesagentur für Arbeit' },
  { value: 'HEISE', label: 'Heise Jobs' },
]

const TARGET_ROLES = [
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
]

const PREFERRED_LOCATIONS = [
  'Hannover',
  'Niedersachsen',
  'Germany Remote',
  'Hybrid Germany',
  'Berlin',
  'Munich',
  'Hamburg',
  'Frankfurt',
  'Cologne',
  'Stuttgart',
]

const PREFERRED_TECHNOLOGIES = [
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
  'AWS',
  'Azure',
  'GCP',
  'Kubernetes',
  'Redis',
  'GraphQL',
  'Tailwind CSS',
]

export default function SettingsPage() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('profile')
  const [isSaving, setIsSaving] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['user-preferences'],
    queryFn: async () => {
      const res = await fetch('/api/user/preferences')
      if (!res.ok) throw new Error('Failed to fetch preferences')
      return res.json() as Promise<{ success: boolean; data: { preferences: UserPreferences; telegramConnected: boolean } }>
    },
  })

  const preferences = data?.data?.preferences || {}
  const telegramConnected = data?.data?.telegramConnected || false

  const [profile, setProfile] = useState<z.infer<typeof UserProfileSchema>>(
    preferences.profile || UserProfileSchema.parse({})
  )
  const [notifications, setNotifications] = useState(preferences.notifications || {
    enabled: true,
    minScore: 7,
    dailyDigest: true,
    weeklyReport: true,
    telegram: true,
    email: false,
  })
  const [scanning, setScanning] = useState(preferences.scanning || {
    enabled: true,
    frequency: 'daily',
    time: '08:00',
    sources: ['LINKEDIN', 'STEPSTONE', 'INDEED', 'BUNDESAGENTUR', 'HEISE'],
  })
  const [dashboard, setDashboard] = useState(preferences.dashboard || {
    defaultView: 'overview',
    itemsPerPage: 20,
    chartType: 'bar',
  })

  const savePreferences = useMutation({
    mutationFn: async (prefs: UserPreferences) => {
      const res = await fetch('/api/user/preferences', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(prefs),
      })
      if (!res.ok) throw new Error('Failed to save preferences')
      return res.json()
    },
    onSuccess: () => {
      toast.success('Preferences saved')
      queryClient.invalidateQueries({ queryKey: ['user-preferences'] })
    },
    onError: () => {
      toast.error('Failed to save preferences')
    },
  })

  const handleSaveAll = () => {
    setIsSaving(true)
    savePreferences.mutate(
      { profile, notifications, scanning, dashboard },
      {
        onSettled: () => setIsSaving(false),
      }
    )
  }

  const testTelegram = async () => {
    setTestResult({ success: false, message: 'Testing...' })
    try {
      const res = await fetch('/api/telegram/test', { method: 'POST' })
      const data = await res.json()
      setTestResult(data)
      if (data.success) toast.success(data.message)
      else toast.error(data.message)
    } catch {
      setTestResult({ success: false, message: 'Test failed' })
      toast.error('Test failed')
    }
  }

  const testOpenRouter = async () => {
    setTestResult({ success: false, message: 'Testing...' })
    try {
      const res = await fetch('/api/openrouter/test', { method: 'POST' })
      const data = await res.json()
      setTestResult(data)
      if (data.success) toast.success(data.message)
      else toast.error(data.message)
    } catch {
      setTestResult({ success: false, message: 'Test failed' })
      toast.error('Test failed')
    }
  }

  const toggleArrayItem = (arr: string[], item: string) => {
    return arr.includes(item) ? arr.filter(i => i !== item) : [...arr, item]
  }

  const MultiSelect = ({ label, options, value, onChange }: {
    label: string
    options: Array<{ value: string; label: string }>
    value: string[]
    onChange: (value: string[]) => void
  }) => (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <Button
            key={opt.value}
            variant={value.includes(opt.value) ? 'default' : 'outline'}
            size="sm"
            onClick={() => onChange(toggleArrayItem(value, opt.value))}
            className="h-8"
          >
            {opt.label}
          </Button>
        ))}
      </div>
    </div>
  )

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <Card className="skeleton h-80" />
        <Card className="skeleton h-80" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your preferences and integrations</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="profile"><User className="h-4 w-4 mr-2" />Profile</TabsTrigger>
          <TabsTrigger value="notifications"><Bell className="h-4 w-4 mr-2" />Notifications</TabsTrigger>
          <TabsTrigger value="scanning"><Bot className="h-4 w-4 mr-2" />Scanning</TabsTrigger>
          <TabsTrigger value="integrations"><Link2 className="h-4 w-4 mr-2" />Integrations</TabsTrigger>
          <TabsTrigger value="dashboard"><Database className="h-4 w-4 mr-2" />Dashboard</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile & Preferences</CardTitle>
              <CardDescription>Configure your job search profile for better AI matching</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  label="Location"
                  value={profile.location}
                  onChange={(e) => setProfile(prev => ({ ...prev, location: e.target.value }))}
                  placeholder="Hannover, Germany"
                />
                <Input
                  label="Experience (years)"
                  type="number"
                  value={profile.experienceYears || ''}
                  onChange={(e) => setProfile(prev => ({ ...prev, experienceYears: parseInt(e.target.value) || undefined }))}
                  placeholder="3"
                />
              </div>

              <div>
                <Label>Target Roles</Label>
                <MultiSelect
                  label="Target Roles"
                  options={TARGET_ROLES.map(r => ({ value: r, label: r }))}
                  value={profile.targetRoles}
                  onChange={(v) => setProfile(prev => ({ ...prev, targetRoles: v }))}
                />
              </div>

              <div>
                <Label>Preferred Locations</Label>
                <MultiSelect
                  label="Preferred Locations"
                  options={PREFERRED_LOCATIONS.map(l => ({ value: l, label: l }))}
                  value={profile.preferredLocations}
                  onChange={(v) => setProfile(prev => ({ ...prev, preferredLocations: v }))}
                />
              </div>

              <div>
                <Label>Preferred Technologies</Label>
                <MultiSelect
                  label="Preferred Technologies"
                  options={PREFERRED_TECHNOLOGIES.map(t => ({ value: t, label: t }))}
                  value={profile.preferredTechnologies}
                  onChange={(v) => setProfile(prev => ({ ...prev, preferredTechnologies: v }))}
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label>Minimum Salary (EUR/year)</Label>
                  <Input
                    type="number"
                    value={profile.minSalary || ''}
                    onChange={(e) => setProfile(prev => ({ ...prev, minSalary: parseInt(e.target.value) || undefined }))}
                    placeholder="60000"
                  />
                </div>
                <div>
                  <Label>Remote Preference</Label>
                  <Select
                    value={profile.remotePreference}
                    onValueChange={(v) => setProfile(prev => ({ ...prev, remotePreference: v as any }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="any">Any</SelectItem>
                      <SelectItem value="remote">Remote only</SelectItem>
                      <SelectItem value="hybrid">Hybrid</SelectItem>
                      <SelectItem value="onsite">On-site</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="visa-sponsorship"
                  checked={profile.visaSponsorship}
                  onChange={(e) => setProfile(prev => ({ ...prev, visaSponsorship: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <Label htmlFor="visa-sponsorship">I need visa sponsorship</Label>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Notification Settings</CardTitle>
              <CardDescription>Configure when and how you receive job match notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Notifications</Label>
                  <p className="text-sm text-muted-foreground">Receive notifications for new job matches</p>
                </div>
                <Switch
                  checked={notifications.enabled}
                  onCheckedChange={(v) => setNotifications(prev => ({ ...prev, enabled: v }))}
                />
              </div>

              <Separator />

              <div>
                <Label>Minimum Match Score</Label>
                <p className="text-sm text-muted-foreground">Only notify for jobs with score above this threshold</p>
                <Select
                  value={notifications.minScore.toString()}
                  onValueChange={(v) => setNotifications(prev => ({ ...prev, minScore: parseInt(v) }))}
                >
                  <SelectTrigger className="w-[150px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 6, 7, 8, 9].map(s => (
                      <SelectItem key={s} value={s.toString()}>{s}/10</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <Label>Daily Digest</Label>
                  <p className="text-sm text-muted-foreground">Receive a summary of new matches each morning</p>
                </div>
                <Switch
                  checked={notifications.dailyDigest}
                  onCheckedChange={(v) => setNotifications(prev => ({ ...prev, dailyDigest: v }))}
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Weekly Report</Label>
                  <p className="text-sm text-muted-foreground">Receive a weekly analytics report</p>
                </div>
                <Switch
                  checked={notifications.weeklyReport}
                  onCheckedChange={(v) => setNotifications(prev => ({ ...prev, weeklyReport: v }))}
                />
              </div>

              <Separator />

              <div className="flex items-center justify-between">
                <div>
                  <Label>Telegram Notifications</Label>
                  <p className="text-sm text-muted-foreground">Send notifications via Telegram bot</p>
                </div>
                <Switch
                  checked={notifications.telegram}
                  onCheckedChange={(v) => setNotifications(prev => ({ ...prev, telegram: v }))}
                  disabled={!telegramConnected}
                />
                {!telegramConnected && (
                  <span className="text-sm text-muted-foreground ml-2">Connect Telegram first</span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Email Notifications</Label>
                  <p className="text-sm text-muted-foreground">Send notifications via email (coming soon)</p>
                </div>
                <Switch
                  checked={notifications.email}
                  onCheckedChange={(v) => setNotifications(prev => ({ ...prev, email: v }))}
                  disabled
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Scanning Tab */}
        <TabsContent value="scanning" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Job Scanning Configuration</CardTitle>
              <CardDescription>Configure automatic job board scanning</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Automatic Scanning</Label>
                  <p className="text-sm text-muted-foreground">Automatically scan job boards on schedule</p>
                </div>
                <Switch
                  checked={scanning.enabled}
                  onCheckedChange={(v) => setScanning(prev => ({ ...prev, enabled: v }))}
                />
              </div>

              <Separator />

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label>Scan Frequency</Label>
                  <Select
                    value={scanning.frequency}
                    onValueChange={(v) => setScanning(prev => ({ ...prev, frequency: v as any }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="manual">Manual only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Scan Time</Label>
                  <Input
                    type="time"
                    value={scanning.time}
                    onChange={(e) => setScanning(prev => ({ ...prev, time: e.target.value }))}
                  />
                </div>
              </div>

              <Separator />

              <div>
                <Label>Active Job Sources</Label>
                <p className="text-sm text-muted-foreground">Select which job boards to scan</p>
                <MultiSelect
                  label="Active Job Sources"
                  options={SOURCE_OPTIONS}
                  value={scanning.sources}
                  onChange={(v) => setScanning(prev => ({ ...prev, sources: v }))}
                />
              </div>

              <Separator />

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => testOpenRouter()}>
                  <TestTube className="h-4 w-4 mr-2" />
                  Test AI Connection
                </Button>
                <Button onClick={() => fetch('/api/cron/collect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ runAll: true }) })}>
                  <Loader2 className="h-4 w-4 mr-2" />
                  Trigger Scan Now
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Telegram Bot</CardTitle>
              <CardDescription>Connect your Telegram account to receive instant notifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                <div className="flex items-center gap-4">
                  <Bot className="h-8 w-8 text-primary" />
                  <div>
                    <p className="font-medium">Telegram Bot</p>
                    <p className="text-sm text-muted-foreground">
                      {telegramConnected ? 'Connected and ready' : 'Not connected'}
                    </p>
                  </div>
                </div>
                {telegramConnected ? (
                  <span className="px-3 py-1 rounded-full bg-green-500/10 text-green-400 text-sm font-medium">
                    Connected
                  </span>
                ) : (
                  <Button onClick={() => window.open('https://t.me/QuantumJobHunterBot', '_blank')}>
                    Connect Telegram
                  </Button>
                )}
              </div>

              {telegramConnected && (
                <div className="flex gap-2">
                  <Button variant="outline" onClick={testTelegram}>
                    <TestTube className="h-4 w-4 mr-2" />
                    Test Notification
                  </Button>
                </div>
              )}

              <Separator />

              <div>
                <h4 className="font-medium mb-2">How to connect:</h4>
                <ol className="list-decimal list-inside space-y-1 text-sm text-muted-foreground">
                  <li>Open Telegram and search for <strong>@QuantumJobHunterBot</strong></li>
                  <li>Click <strong>Start</strong> or send <code>/start</code></li>
                  <li>The bot will automatically link to your account</li>
                  <li>Return here and click "Test Notification" to verify</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>OpenRouter AI</CardTitle>
              <CardDescription>Configure AI matching with OpenRouter API</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                <div className="flex items-center gap-4">
                  <Bot className="h-8 w-8 text-primary" />
                  <div>
                    <p className="font-medium">OpenRouter API</p>
                    <p className="text-sm text-muted-foreground">
                      {process.env.OPENROUTER_API_KEY ? 'API key configured' : 'API key not configured'}
                    </p>
                  </div>
                </div>
                <Button variant="outline" onClick={testOpenRouter}>
                  <TestTube className="h-4 w-4 mr-2" />
                  Test Connection
                </Button>
              </div>

              <div className="text-sm text-muted-foreground">
                <p>Set your OpenRouter API key in the environment variables:</p>
                <code className="bg-muted px-2 py-1 rounded">OPENROUTER_API_KEY=sk-or-v1-...</code>
                <p className="mt-2">Model: <code>{process.env.OPENROUTER_MODEL || 'anthropic/claude-3.5-sonnet'}</code></p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Dashboard Tab */}
        <TabsContent value="dashboard" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dashboard Preferences</CardTitle>
              <CardDescription>Customize your dashboard experience</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label>Default View</Label>
                  <Select
                    value={dashboard.defaultView}
                    onValueChange={(v) => setDashboard(prev => ({ ...prev, defaultView: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="overview">Overview</SelectItem>
                      <SelectItem value="jobs">Jobs</SelectItem>
                      <SelectItem value="analytics">Analytics</SelectItem>
                      <SelectItem value="applications">Applications</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Items Per Page</Label>
                  <Select
                    value={dashboard.itemsPerPage.toString()}
                    onValueChange={(v) => setDashboard(prev => ({ ...prev, itemsPerPage: parseInt(v) }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Chart Type</Label>
                  <Select
                    value={dashboard.chartType}
                    onValueChange={(v) => setDashboard(prev => ({ ...prev, chartType: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bar">Bar</SelectItem>
                      <SelectItem value="line">Line</SelectItem>
                      <SelectItem value="area">Area</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="sticky bottom-0 bg-background/80 backdrop-blur-xl border-t border-border p-4">
        <Button onClick={handleSaveAll} disabled={isSaving} className="w-full sm:w-auto" size="lg">
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              Save All Preferences
            </>
          )}
        </Button>
      </div>
    </div>
  )
}