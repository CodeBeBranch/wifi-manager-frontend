import { expect, test } from '@playwright/test'
import { installAnonymousReadOnlyGuard } from '../support/anonymousNetwork.js'

test('anonymous visitor reaches the login page without business writes', async ({ page }) => {
  const blockedBusinessWrites = await installAnonymousReadOnlyGuard(page, {
    mockReads: true
  })

  const response = await page.goto('/')

  expect(response?.ok()).toBe(true)
  await expect(page.getByRole('heading', { name: /从网络接入到/ })).toBeVisible()
  await page.getByRole('link', { name: '服务市场', exact: true }).click()
  await expect(page).toHaveURL(/\/market$/)
  await page.getByRole('link', { name: '控制台', exact: true }).click()
  await expect(page).toHaveURL(/\/login\?redirect=/)
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/console')
  await expect(page.getByRole('heading', { name: '多服务订购平台' })).toBeVisible()
  await expect(page.getByRole('button', { name: '登录', exact: true })).toBeVisible()
  expect(blockedBusinessWrites).toEqual([])
})
