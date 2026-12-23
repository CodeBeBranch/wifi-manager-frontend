import { expect, test } from '@playwright/test'
import { installAnonymousReadOnlyGuard } from '../support/anonymousNetwork.js'
import { getRealServiceEnvironment } from '../support/environment.js'

const realService = getRealServiceEnvironment()

test.skip(!realService.enabled, realService.skipReason)

test('real service exposes the anonymous login surface without business writes', async ({ page }) => {
  const blockedBusinessWrites = await installAnonymousReadOnlyGuard(page)

  const response = await page.goto('/')

  expect(response).not.toBeNull()
  expect(response.status()).toBeLessThan(500)
  await expect(page.getByRole('heading', { name: /从网络接入到/ })).toBeVisible()
  await page.getByRole('link', { name: '服务市场', exact: true }).click()
  await expect(page).toHaveURL(/\/market$/)
  await page.getByRole('link', { name: '控制台', exact: true }).click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/console')
  await expect(page.getByRole('heading', { name: '多服务订购平台' })).toBeVisible()
  expect(blockedBusinessWrites).toEqual([])
})
