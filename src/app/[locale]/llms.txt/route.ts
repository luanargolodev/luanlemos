import { buildLlmsTxt } from '@/lib/llms'
import { locales } from '@/i18n/config'

export const dynamic = 'force-static'

export function generateStaticParams() {
  return locales.map((locale) => ({ locale: locale.code }))
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ locale: string }> },
) {
  const { locale } = await params
  const body = await buildLlmsTxt(locale)

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=86400',
    },
  })
}
