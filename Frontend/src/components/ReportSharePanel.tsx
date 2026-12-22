import { useEffect, useRef, useState } from 'react'
import { ImageDown, MessageCircle, Share2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

import { reportsApi } from '../api/reports'
import type {
  ReportingPeriodType,
  ShareableReportDto,
} from '../api/reports'

import {
  createReportImages,
  normalizeWhatsAppNumber,
} from '../lib/reportSharing'

import { useFleetText } from '../i18n/fleetText'

type Props = {
  periodType: ReportingPeriodType
  referenceDate: string
  vehicles: {
    vehicleId: number
    vehicleName: string
  }[]
}

type PreparedReport = {
  report: ShareableReportDto
  images: {
    file: File
    url: string
  }[]
}

function supportsFileShare(files: File[]) {
  try {
    return typeof navigator.share === 'function'
      && typeof navigator.canShare === 'function'
      && navigator.canShare({ files })
  } catch {
    return false
  }
}

export default function ReportSharePanel({
  periodType,
  referenceDate,
  vehicles,
}: Props) {
  const ft = useFleetText()

  const [scope, setScope] =
    useState<'fleet' | 'vehicle'>('vehicle')

  const [vehicleId, setVehicleId] = useState('')
  const [phone, setPhone] = useState('')
  const [preview, setPreview] =
    useState<PreparedReport | null>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const resourcesRef = useRef<{
    controller: AbortController | null
    urls: string[]
  }>({
    controller: null,
    urls: [],
  })

  useEffect(() => {
    const resources = resourcesRef.current

    return () => {
      resources.controller?.abort()

      resources.urls.forEach(url =>
        URL.revokeObjectURL(url)
      )

      resources.urls = []
    }
  }, [])

  function clearPreview() {
    const resources = resourcesRef.current

    resources.controller?.abort()

    resources.urls.forEach(url =>
      URL.revokeObjectURL(url)
    )

    resources.urls = []

    setPreview(null)
    setLoading(false)
    setError('')
  }

  async function prepareReport() {
    clearPreview()

    if (scope === 'vehicle' && !vehicleId) return

    const controller = new AbortController()
    resourcesRef.current.controller = controller

    setLoading(true)

    try {
      const params = {
        periodType,
        referenceDate,
        signal: controller.signal,
      }

      const response = scope === 'fleet'
        ? await reportsApi.getShareableFleet(params)
        : await reportsApi.getShareableVehicle(
            Number(vehicleId),
            params
          )

      if (controller.signal.aborted) return

      const files = await createReportImages(response.data)

      if (controller.signal.aborted) return

      const images = files.map(file => {
        const url = URL.createObjectURL(file)

        resourcesRef.current.urls.push(url)

        return { file, url }
      })

      setPreview({
        report: response.data,
        images,
      })
    } catch {
      if (!controller.signal.aborted) {
        clearPreview()
        setError('Unable to prepare report.')
      }
    } finally {
      if (!controller.signal.aborted)
        setLoading(false)
    }
  }

  async function shareImages() {
    if (!preview) return

    const files = preview.images.map(image => image.file)

    if (!supportsFileShare(files)) return

    setError('')

    try {
      await navigator.share({ files })
    } catch (err) {
      if (
        err instanceof DOMException &&
        err.name === 'AbortError'
      ) return

      setError('Unable to share image. Download it instead.')
    }
  }

  const phoneDigits = normalizeWhatsAppNumber(phone)

  function openWhatsApp() {
    if (!preview || !phoneDigits) return

    window.open(
      `https://wa.me/${phoneDigits}`,
      '_blank',
      'noopener,noreferrer'
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageCircle className="size-5 text-brand-700" />
          {ft('Share reports')}
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant={scope === 'vehicle' ? 'default' : 'outline'}
            aria-pressed={scope === 'vehicle'}
            onClick={() => {
              clearPreview()
              setScope('vehicle')
            }}
          >
            {ft('Vehicle report')}
          </Button>

          <Button
            variant={scope === 'fleet' ? 'default' : 'outline'}
            aria-pressed={scope === 'fleet'}
            onClick={() => {
              clearPreview()
              setScope('fleet')
            }}
          >
            {ft('Fleet report')}
          </Button>
        </div>

        {scope === 'vehicle' && (
          <label className="block space-y-2 text-sm">
            <span>{ft('Vehicle')}</span>

            <select
              aria-label={ft('Vehicle')}
              className="h-10 w-full rounded-md border border-input bg-background px-3"
              value={vehicleId}
              onChange={e => {
                clearPreview()
                setVehicleId(e.target.value)
              }}
            >
              <option value="">
                {ft('Select vehicle')}
              </option>

              {vehicles.map(vehicle => (
                <option
                  key={vehicle.vehicleId}
                  value={vehicle.vehicleId}
                >
                  {vehicle.vehicleName}
                </option>
              ))}
            </select>
          </label>
        )}

        <Button
          className="w-full"
          disabled={
            loading ||
            (scope === 'vehicle' && !vehicleId)
          }
          onClick={() => void prepareReport()}
        >
          {loading
            ? ft('Loading financial reports...')
            : ft('Prepare report')}
        </Button>

        {preview && (
          <div className="space-y-4 border-t pt-4">
            <h3 className="font-semibold">
              {ft('Report preview')}
            </h3>

            <p className="text-sm text-muted-foreground">
              {ft('Review this report before sharing. Only send it to the intended recipient.')}
            </p>

            {preview.images.map((image, index) => (
              <div
                key={image.url}
                className="space-y-3 rounded-lg border p-3"
              >
                <img
                  src={image.url}
                  alt={`${ft('Report image')} ${index + 1}`}
                  className="mx-auto h-auto w-full max-w-lg rounded-md border"
                />

                <a
                  href={image.url}
                  download={image.file.name}
                  className="flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium hover:bg-accent"
                >
                  <ImageDown className="size-4" />
                  {ft('Download image')} {index + 1}
                </a>
              </div>
            ))}

            {supportsFileShare(
              preview.images.map(image => image.file)
            ) && (
              <Button
                className="w-full"
                onClick={() => void shareImages()}
              >
                <Share2 className="size-4" />
                {ft('Share image')}
              </Button>
            )}

            <label className="block space-y-2 text-sm">
              <span>{ft('WhatsApp number')}</span>

              <input
                type="tel"
                inputMode="tel"
                autoComplete="off"
                dir="ltr"
                aria-label={ft('WhatsApp number')}
                placeholder="010XXXXXXXX"
                className="h-10 w-full rounded-md border bg-background px-3"
                value={phone}
                onChange={e => setPhone(e.target.value)}
              />
            </label>

            <p className="text-xs text-muted-foreground">
              {ft('Egyptian numbers use +20 automatically.')}
            </p>

            {phoneDigits && (
              <p dir="ltr" className="text-sm font-medium">
                +{phoneDigits}
              </p>
            )}

            <Button
              className="w-full"
              disabled={!phoneDigits}
              onClick={openWhatsApp}
            >
              <MessageCircle className="size-4" />
              {ft('Open WhatsApp chat')}
            </Button>

            <p className="text-xs text-muted-foreground">
              {ft('Download the image and attach it to the selected chat.')}
            </p>

            <details>
              <summary className="cursor-pointer text-sm text-muted-foreground">
                {ft('Report details')}
              </summary>

              <textarea
                aria-label={ft('Report preview')}
                readOnly
                rows={8}
                className="mt-2 w-full rounded-lg border bg-background p-3 text-sm"
                value={preview.report.text}
              />
            </details>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-red-600">
            {ft(error)}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
