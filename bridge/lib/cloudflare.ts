/**
 * Pushes a new EXTRACTOR_URL to the Cloudflare Pages project and makes it
 * live. Cloudflare Pages deployments are frozen snapshots — PATCHing the
 * project's env vars alone has no effect on what's already serving traffic,
 * it only changes what the *next* build receives (confirmed via Cloudflare's
 * own community docs: "a change has no effect on the deployment that's
 * already live"). So this also finds the latest production deployment and
 * retries it, which rebuilds with the new value and goes live immediately.
 */
export async function updateExtractorUrl(url: string): Promise<void> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID
  const project = process.env.CLOUDFLARE_PAGES_PROJECT
  const token = process.env.CLOUDFLARE_API_TOKEN
  if (!accountId || !project || !token) {
    throw new Error('CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_PAGES_PROJECT / CLOUDFLARE_API_TOKEN not configured')
  }

  const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${project}`
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

  const patch = await fetch(base, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      deployment_configs: {
        production: { env_vars: { EXTRACTOR_URL: { type: 'plain_text', value: url } } },
      },
    }),
  })
  if (!patch.ok) throw new Error(`env var update failed: ${patch.status} ${await patch.text()}`)

  const list = await fetch(`${base}/deployments?env=production&per_page=1`, { headers })
  if (!list.ok) throw new Error(`deployment list failed: ${list.status} ${await list.text()}`)
  const data = (await list.json()) as { result?: { id: string }[] }
  const latest = data.result?.[0]?.id
  if (!latest) throw new Error('no production deployment found to retry')

  const retry = await fetch(`${base}/deployments/${latest}/retry`, { method: 'POST', headers })
  if (!retry.ok) throw new Error(`redeploy failed: ${retry.status} ${await retry.text()}`)
}
