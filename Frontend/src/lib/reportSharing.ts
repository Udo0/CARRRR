import type { ShareableReportDto } from '../api/reports'

export function normalizeWhatsAppNumber(input: string): string | null {
  const number = input
    .trim()
    .replace(/[\u0660-\u0669]/g, char =>
      String(char.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, char =>
      String(char.charCodeAt(0) - 0x6f0))
    .replace(/[\s()-]/g, '')

  if (/^01\d{9}$/.test(number))
    return `20${number.slice(1)}`

  if (/^201\d{9}$/.test(number) && number.length === 12)
    return number

  const international = number.startsWith('+')
    ? number.slice(1)
    : number.startsWith('00')
      ? number.slice(2)
      : ''

  return /^[1-9]\d{7,14}$/.test(international)
    ? international
    : null
}

type ReportLine = {
  text: string
  bold: boolean
  height: number
}

const width = 1080
const margin = 64
const fontFamily = 'Inter, "Noto Sans Arabic", Arial, sans-serif'

function wrapText(
  context: CanvasRenderingContext2D,
  value: string,
  maxWidth: number
): string[] {
  const lines: string[] = []
  let current = ''

  for (const character of value) {
    const next = current + character

    if (context.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = character
    } else {
      current = next
    }
  }

  if (current) lines.push(current)

  return lines
}

export async function createReportImages(
  report: ShareableReportDto
): Promise<File[]> {
  await document.fonts.ready

  const canvas = document.createElement('canvas')
  canvas.width = width

  const context = canvas.getContext('2d')

  if (!context)
    throw new Error('Image generation unavailable.')

  const pages: ReportLine[][] = [[]]
  let pageHeight = 0

  for (const raw of report.text.split(/\r?\n/)) {
    const line = raw.trim()

    const bold = line.startsWith('*') && line.endsWith('*')
    const italic = line.startsWith('_') && line.endsWith('_')

    const value = bold || italic
      ? line.slice(1, -1)
      : line

    if (value === report.title) continue

    context.font = `${bold ? 700 : 400} 27px ${fontFamily}`

    const wrapped = value
      ? wrapText(context, value, width - margin * 2)
      : ['']

    for (const text of wrapped) {
      const height = text ? 44 : 20

      if (pageHeight + height > 3000) {
        pages.push([])
        pageHeight = 0
      }

      pages[pages.length - 1].push({
        text,
        bold,
        height,
      })

      pageHeight += height
    }
  }

  const files: File[] = []

  for (let index = 0; index < pages.length; index++) {
    const lines = pages[index]

    const height = lines.reduce((sum, line) => sum + line.height, 0)

    canvas.height = height + 245

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, canvas.height)

    context.fillStyle = '#174c3c'
    context.fillRect(0, 0, width, 155)

    context.textBaseline = 'top'
    context.fillStyle = '#ffffff'
    context.font = `700 43px ${fontFamily}`
    context.fillText('Carrr', margin, 23)

    context.font = `600 29px ${fontFamily}`
    context.fillText(report.title, margin, 91)

    let y = 185

    for (const line of lines) {
      context.fillStyle = line.bold ? '#174c3c' : '#243630'
      context.font = `${line.bold ? 700 : 400} 27px ${fontFamily}`

      context.fillText(line.text, margin, y)

      y += line.height
    }

    context.fillStyle = '#e3eee8'
    context.fillRect(0, canvas.height - 52, width, 52)

    context.fillStyle = '#174c3c'
    context.font = `500 21px ${fontFamily}`
    context.fillText(
      `Carrr | Page ${index + 1} of ${pages.length}`,
      margin,
      canvas.height - 39
    )

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(result => {
        if (result) resolve(result)
        else reject(new Error('Unable to generate image.'))
      }, 'image/png')
    })

    files.push(new File(
      [blob],
      `carrr-report-${index + 1}.png`,
      { type: 'image/png' }
    ))
  }

  return files
}
