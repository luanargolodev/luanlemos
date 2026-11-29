import { defaultLocale } from '@/i18n/config'
import { buildLlmsTxt } from '@/lib/llms'

export const dynamic = 'force-static'

// Served at /llms.txt with a 200 and no redirect, as required by the spec.
export async function GET() {
  const body = await buildLlmsTxt(defaultLocale)

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=86400',
    },
  })
}
