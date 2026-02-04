import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import {
  Cloud,
  CloudRain,
  Sun,
  CloudDrizzle,
  Loader2,
  Settings,
  MapPin,
  Droplets,
  Thermometer,
  Clock,
  RefreshCw,
  X
} from 'lucide-react'

// TypeScript interfaces from actual test response
interface WeatherResult {
  needsUmbrella: boolean;
  rainProbability: number;
  intensity: string;
  expectedTime: string;
  message: string;
  temperature: number;
  condition: string;
  location: string;
}

interface WeatherResponse extends NormalizedAgentResponse {
  result: WeatherResult;
}

// Agent ID from workflow.json
const WEATHER_AGENT_ID = "698309ac6ca97635e789a795"

// Weather icon component
function WeatherIcon({ condition, intensity }: { condition: string; intensity?: string }) {
  const conditionLower = condition.toLowerCase()
  const intensityLower = intensity?.toLowerCase() || ''

  if (intensityLower.includes('heavy') || conditionLower.includes('storm')) {
    return <CloudRain className="h-16 w-16 text-blue-400" />
  }
  if (intensityLower.includes('moderate') || conditionLower.includes('rain')) {
    return <CloudRain className="h-16 w-16 text-blue-300" />
  }
  if (intensityLower.includes('light') || intensityLower.includes('drizzle')) {
    return <CloudDrizzle className="h-16 w-16 text-blue-200" />
  }
  if (conditionLower.includes('cloud')) {
    return <Cloud className="h-16 w-16 text-gray-400" />
  }
  return <Sun className="h-16 w-16 text-yellow-400" />
}

// Umbrella reminder banner component
function UmbrellaReminderBanner({ weatherData }: { weatherData: WeatherResult }) {
  if (!weatherData.needsUmbrella) return null

  const intensityLower = weatherData.intensity.toLowerCase()
  let badgeColor = 'bg-yellow-500'
  let borderColor = 'border-yellow-500'
  let bgColor = 'bg-yellow-50'

  if (intensityLower.includes('heavy')) {
    badgeColor = 'bg-red-500'
    borderColor = 'border-red-500'
    bgColor = 'bg-red-50'
  } else if (intensityLower.includes('moderate')) {
    badgeColor = 'bg-orange-500'
    borderColor = 'border-orange-500'
    bgColor = 'bg-orange-50'
  }

  return (
    <div className={`${bgColor} border-l-4 ${borderColor} p-4 rounded-lg mb-6`}>
      <div className="flex items-start gap-3">
        <CloudRain className="h-6 w-6 text-gray-700 mt-1" />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-semibold text-gray-900">Don't Forget Your Umbrella!</h3>
            <Badge className={`${badgeColor} text-white`}>
              {weatherData.intensity.charAt(0).toUpperCase() + weatherData.intensity.slice(1)} Rain
            </Badge>
          </div>
          <p className="text-gray-700 text-sm mb-2">{weatherData.message}</p>
          {weatherData.expectedTime && (
            <div className="flex items-center gap-1 text-gray-600 text-sm">
              <Clock className="h-4 w-4" />
              <span>Expected: {weatherData.expectedTime}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// Settings modal component
function SettingsModal({
  isOpen,
  onClose,
  location,
  onSaveLocation
}: {
  isOpen: boolean;
  onClose: () => void;
  location: string;
  onSaveLocation: (loc: string) => void;
}) {
  const [tempLocation, setTempLocation] = useState(location)

  useEffect(() => {
    setTempLocation(location)
  }, [location])

  const handleSave = () => {
    if (tempLocation.trim()) {
      onSaveLocation(tempLocation.trim())
      onClose()
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Configure your location for weather updates
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-gray-500" />
              <Input
                id="location"
                placeholder="Enter city name (e.g., San Francisco)"
                value={tempLocation}
                onChange={(e) => setTempLocation(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSave()
                  }
                }}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!tempLocation.trim()}>
              Save Location
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Empty state component
function EmptyState({ onOpenSettings }: { onOpenSettings: () => void }) {
  return (
    <Card className="border-dashed">
      <CardContent className="pt-6 text-center space-y-4">
        <div className="flex justify-center">
          <MapPin className="h-16 w-16 text-gray-300" />
        </div>
        <div>
          <h3 className="font-semibold text-gray-900 mb-2">No Location Set</h3>
          <p className="text-gray-600 text-sm mb-4">
            Set your location to get weather updates and umbrella reminders
          </p>
          <Button onClick={onOpenSettings}>
            <Settings className="h-4 w-4 mr-2" />
            Set Location
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// Main Home component
export default function Home() {
  const [weatherData, setWeatherData] = useState<WeatherResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [location, setLocation] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)

  // Load location from localStorage on mount
  useEffect(() => {
    const savedLocation = localStorage.getItem('weather_location')
    if (savedLocation) {
      setLocation(savedLocation)
      fetchWeather(savedLocation)
    }
  }, [])

  const fetchWeather = async (loc: string) => {
    if (!loc.trim()) return

    setLoading(true)
    setError(null)

    try {
      // Call the Weather Reminder Agent with location data
      const message = `Check weather and umbrella needs for ${loc}`
      const result = await callAIAgent(message, WEATHER_AGENT_ID)

      if (result.success && result.response.status === 'success') {
        setWeatherData(result.response.result as WeatherResult)
      } else {
        setError(result.error || result.response.message || 'Failed to fetch weather data')
      }
    } catch (err) {
      setError('Network error. Please try again.')
      console.error('Weather fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveLocation = (newLocation: string) => {
    setLocation(newLocation)
    localStorage.setItem('weather_location', newLocation)
    fetchWeather(newLocation)
  }

  const handleRefresh = () => {
    if (location) {
      fetchWeather(location)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-100">
      {/* Header */}
      <div className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CloudRain className="h-6 w-6 text-blue-600" />
            <h1 className="text-xl font-bold text-gray-900">Umbrella Reminder</h1>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSettingsOpen(true)}
            className="text-gray-600 hover:text-gray-900"
          >
            <Settings className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        {!location ? (
          <EmptyState onOpenSettings={() => setSettingsOpen(true)} />
        ) : (
          <div className="space-y-6">
            {/* Umbrella reminder banner */}
            {weatherData && <UmbrellaReminderBanner weatherData={weatherData} />}

            {/* Error message */}
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            )}

            {/* Weather status card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Current Weather</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRefresh}
                    disabled={loading}
                  >
                    <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                  </Button>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {loading && !weatherData ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                  </div>
                ) : weatherData ? (
                  <div className="space-y-6">
                    {/* Location and condition */}
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <MapPin className="h-4 w-4 text-gray-500" />
                          <h3 className="text-lg font-semibold text-gray-900">
                            {weatherData.location}
                          </h3>
                        </div>
                        <p className="text-gray-600">{weatherData.condition}</p>
                      </div>
                      <div className="flex flex-col items-center">
                        <WeatherIcon
                          condition={weatherData.condition}
                          intensity={weatherData.intensity}
                        />
                      </div>
                    </div>

                    {/* Temperature and rain probability */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Thermometer className="h-4 w-4 text-blue-600" />
                          <span className="text-sm text-gray-600">Temperature</span>
                        </div>
                        <p className="text-2xl font-bold text-gray-900">
                          {weatherData.temperature}°F
                        </p>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-1">
                          <Droplets className="h-4 w-4 text-blue-600" />
                          <span className="text-sm text-gray-600">Rain Probability</span>
                        </div>
                        <p className="text-2xl font-bold text-gray-900">
                          {weatherData.rainProbability}%
                        </p>
                      </div>
                    </div>

                    {/* Check weather button */}
                    <Button
                      className="w-full"
                      onClick={handleRefresh}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Checking Weather...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Check Weather Again
                        </>
                      )}
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <p className="text-gray-600 mb-4">No weather data available</p>
                    <Button onClick={handleRefresh}>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Check Weather
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Settings modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        location={location}
        onSaveLocation={handleSaveLocation}
      />
    </div>
  )
}
