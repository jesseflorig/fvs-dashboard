import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ClimateMode } from '../../types/controls'
import type { Forecast, VehicleSnapshot } from '../../types/vehicle'
import { presenceService } from '../../services/presenceService'
import { testLightService } from '../../services/testLightService'
import { TARGET_MAX_F, TARGET_MIN_F, vanControlService } from '../../services/vanControlService'
import { THRESHOLDS, vehicleService } from '../../services/vehicleService'
import { TestLight } from '../panels/TestLight'
import { Card } from '../ui/Card'
import { Icon, type IconName } from '../ui/Icon'
import { LightTile } from '../ui/LightTile'
import { PersonCard } from '../ui/PersonCard'
import { SegmentedControl } from '../ui/SegmentedControl'
import { Stat, StatGroup } from '../ui/Stat'

const MODES: { id: ClimateMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'heat', label: 'Heat' },
  { id: 'cool', label: 'Cool' },
]

// Heat rises from the bottom in error-500. Cold air falls from the top in Untitled UI blue-light-400.
const CLIMATE_TINTS: Record<ClimateMode, string> = {
  off: '',
  heat: '[--glass-tint:linear-gradient(to_top,rgb(240_68_56/0.55),transparent_75%)]',
  cool: '[--glass-tint:linear-gradient(to_bottom,rgb(54_191_250/0.5),transparent_75%)]',
}

function ClimateStatus({ mode }: { mode: ClimateMode }) {
  if (mode === 'off') return null
  const heating = mode === 'heat'
  return (
    <span className={`flex items-center gap-1.5 pr-1 text-sm font-medium ${heating ? 'text-error-300' : 'text-primary-100'}`}>
      <Icon name={heating ? 'flame' : 'snowflake'} className="size-5" />
      {heating ? 'Heating' : 'Cooling'}
    </span>
  )
}

const FORECASTS: Record<Forecast, { icon: IconName; label: string; color: string }> = {
  clear: { icon: 'sun', label: 'Clear', color: 'text-warning-300' },
  'partly-cloudy': { icon: 'cloudSun', label: 'Partly cloudy', color: 'text-warning-300' },
  cloudy: { icon: 'cloud', label: 'Cloudy', color: 'text-gray-300' },
  fog: { icon: 'fog', label: 'Fog', color: 'text-gray-300' },
  rain: { icon: 'rain', label: 'Rain', color: 'text-primary-100' },
  storm: { icon: 'storm', label: 'Thunderstorms', color: 'text-warning-300' },
  snow: { icon: 'snow', label: 'Snow', color: 'text-white' },
}

function ForecastIcon({ forecast }: { forecast: Forecast }) {
  const { icon, label, color } = FORECASTS[forecast]
  return (
    <span title={`Forecast: ${label}`} className={`block ${color}`}>
      <Icon name={icon} className="size-7" />
      <span className="sr-only">Forecast: {label}</span>
    </span>
  )
}

const BUTTON = 'min-h-11 cursor-pointer rounded-full glass-tile font-medium text-white hover:bg-white/15 disabled:opacity-30'

function show(value: number | null, format: (value: number) => string): string {
  return value === null ? 'No data' : format(value)
}

const percent = (value: number) => `${value}%`

const isBelow = (value: number | null, limit: number) => value !== null && value < limit

const fahrenheit = (celsius: number) => `${Math.round((celsius * 9) / 5 + 32)}°F`

function VehicleStats({ status }: { status: VehicleSnapshot['status'] }) {
  const { fuelLevel, vanBattery, houseBattery, oilLife } = status
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <StatGroup icon="bolt" label="Battery" readings={[
        { label: 'Van', value: show(vanBattery, v => `${v.toFixed(1)} V`), warning: isBelow(vanBattery, THRESHOLDS.vanBatteryWarningBelow) },
        { label: 'House', value: show(houseBattery, percent), warning: isBelow(houseBattery, THRESHOLDS.houseBatteryWarningBelow) },
      ]} />
      <Stat icon="fuel" label="Fuel" value={show(fuelLevel, percent)} warning={isBelow(fuelLevel, THRESHOLDS.fuelWarningBelow)} />
      <Stat icon="droplet" label="Oil life" value={show(oilLife, percent)} warning={isBelow(oilLife, THRESHOLDS.oilLifeWarningBelow)} />
      <Stat icon="thermometer" label="Inside" value={show(status.interiorTemp, fahrenheit)} />
      <Stat icon="thermometer" label="Outside" value={show(status.exteriorTemp, fahrenheit)}
        detail={status.forecast && <ForecastIcon forecast={status.forecast} />} />
      <Stat icon="gauge" label="Mileage" value={show(status.mileage, v => `${v.toLocaleString()} mi`)} />
    </div>
  )
}

export function VanView() {
  const { lights, nightMode, climate, doorLocked } = useSyncExternalStore(vanControlService.subscribe, vanControlService.getState)
  const [vehicle, setVehicle] = useState<VehicleSnapshot | null>(null)
  const testLight = useSyncExternalStore(testLightService.subscribe, testLightService.getState)
  const anyOn = lights.some(light => light.on) || (testLight.status === 'ready' && testLight.light.on)

  function toggleNight() {
    vanControlService.setNightMode(!nightMode)
    testLightService.setNightMode(!nightMode)
  }

  function toggleAll() {
    vanControlService.setAllLights(!anyOn)
    testLightService.setLight({ on: !anyOn })
  }

  useEffect(() => {
    vehicleService.getSnapshot().then(setVehicle)
  }, [])

  return (
    <div className="space-y-4">
      {vehicle && <VehicleStats status={vehicle.status} />}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card
          title="Lights"
          className="lg:col-span-2"
          action={
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={nightMode}
                aria-label="Night mode"
                className={`${BUTTON} flex items-center gap-2 px-4 ${nightMode ? 'bg-error-700!' : ''}`}
                onClick={toggleNight}
              >
                <Icon name="moon" className="size-5" />
                Night
              </button>
              <button type="button" className={`${BUTTON} px-5`} onClick={toggleAll}>
                {anyOn ? 'All off' : 'All on'}
              </button>
            </div>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {lights.map(light => (
              <LightTile
                key={light.id}
                light={light}
                nightMode={nightMode}
                onToggle={() => vanControlService.setLight(light.id, { on: !light.on })}
                onBrightness={brightness => vanControlService.setLight(light.id, { brightness })}
                onTone={tone => vanControlService.setLight(light.id, { tone })}
              />
            ))}
            <TestLight />
          </div>
        </Card>
        <div className="grid content-start gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:grid-rows-[1fr_auto] lg:content-stretch">
          <Card
            title="Climate"
            action={<ClimateStatus mode={climate.mode} />}
            className={CLIMATE_TINTS[climate.mode]}
          >
            <div className="flex flex-1 items-center justify-between">
              <button type="button" aria-label="Lower temperature" className={`${BUTTON} size-14 text-2xl`}
                disabled={climate.mode === 'off' || climate.targetF <= TARGET_MIN_F}
                onClick={() => vanControlService.setClimate({ targetF: climate.targetF - 1 })}>−</button>
              <output className="text-5xl font-semibold text-white">
                {climate.mode === 'off' ? 'Off' : `${climate.targetF}°`}
              </output>
              <button type="button" aria-label="Raise temperature" className={`${BUTTON} size-14 text-2xl`}
                disabled={climate.mode === 'off' || climate.targetF >= TARGET_MAX_F}
                onClick={() => vanControlService.setClimate({ targetF: climate.targetF + 1 })}>+</button>
            </div>
            <SegmentedControl
              label="Climate mode"
              options={MODES}
              value={climate.mode}
              onChange={mode => vanControlService.setClimate({ mode })}
              className="mt-5"
            />
          </Card>
          <Card title="Doors">
            <button type="button" onClick={() => vanControlService.setDoorLocked(!doorLocked)}
              className={`flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-2xl px-5 text-left ${
                doorLocked ? 'glass-tile text-white' : 'bg-warning-100 text-gray-900'
              }`}>
              <Icon name={doorLocked ? 'locked' : 'unlocked'} className="size-7" />
              <span className="flex-1 text-lg font-semibold">{doorLocked ? 'Locked' : 'Unlocked'}</span>
              <span className="text-sm">{doorLocked ? 'Unlock' : 'Lock'}</span>
            </button>
          </Card>
        </div>
      </div>
      <Card title="Presence">
        <div className="grid gap-3 sm:grid-cols-3">
          {presenceService.getPeople().map(person => <PersonCard key={person.id} person={person} />)}
        </div>
      </Card>
    </div>
  )
}
