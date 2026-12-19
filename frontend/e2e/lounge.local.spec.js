import { expect, test } from '@playwright/test'
import {
  apiURL,
  callApi,
  fakeMediaLaunchOptions,
  isLocalStackEnabled,
  localStackSkipReason,
  micIsLive,
  micIsReleased,
  navigateInApp,
  openSignedInPage,
  registerUser,
  trackMicrophone,
} from './support/localStack.js'

// Anonymous lounge between two throwaway users on a local stack; setup is described in support/localStack.js.
test.use({ launchOptions: fakeMediaLaunchOptions })

function roomInput(page, roomName) {
  return page.getByPlaceholder(`${roomName} anonim mesaj yaz...`)
}

function directInput(page, partnerAlias) {
  return page.getByPlaceholder(`${partnerAlias} kullanıcısına mesaj gönder...`)
}

async function openLoungeRoom(page, roomName) {
  await page.goto('/tr/lounge')
  await page.getByText(roomName, { exact: true }).first().click()
  await expect(roomInput(page, roomName)).toBeVisible()
}

async function sendInto(input, text) {
  await input.fill(text)
  await input.press('Enter')
}

test.describe('anonymous lounge on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.skip(({ browserName }) => browserName !== 'chromium', 'Uses Chromium fake media devices.')
  test.describe.configure({ mode: 'serial' })

  let alice
  let bob
  let roomName

  test.beforeAll(async ({ playwright, baseURL }) => {
    alice = await registerUser(playwright, baseURL, 'a')
    bob = await registerUser(playwright, baseURL, 'b')
    alice.alias = `GolgeA${alice.runId}`.slice(0, 20)
    bob.alias = `GolgeB${bob.runId}`.slice(0, 20)
    // A configured anonymous profile skips the first-visit profile dialog.
    for (const user of [alice, bob]) {
      await callApi(playwright, baseURL, user, 'PUT', '/anonymous/profile', {
        alias: user.alias,
        gender: 'unspecified',
        ageRange: '25-34',
      })
    }
    roomName = `E2E Oda ${alice.runId}`.slice(0, 30)
    await callApi(playwright, baseURL, alice, 'POST', '/anonymous/rooms', { name: roomName, topic: 'e2e', isPrivate: false })
  })

  test('room messages reach the other member in real time', async ({ browser, baseURL }) => {
    const a = await openSignedInPage(browser, baseURL, alice)
    const b = await openSignedInPage(browser, baseURL, bob)
    await openLoungeRoom(a.page, roomName)
    await openLoungeRoom(b.page, roomName)

    await sendInto(roomInput(a.page, roomName), 'Odaya ilk anonim mesaj')
    await expect(a.page.getByText('Odaya ilk anonim mesaj', { exact: true }).last()).toBeVisible()
    await expect(b.page.getByText('Odaya ilk anonim mesaj', { exact: true }).last()).toBeVisible()

    await sendInto(roomInput(b.page, roomName), 'Odadan canli cevap')
    await expect(a.page.getByText('Odadan canli cevap', { exact: true }).last()).toBeVisible()

    await a.context.close()
    await b.context.close()
  })

  test('a one-to-one chat is requested, accepted and used, including a voice call', async ({ browser, baseURL }) => {
    const micOptions = { permissions: ['microphone'] }
    const a = await openSignedInPage(browser, baseURL, alice, undefined, micOptions)
    await trackMicrophone(a.context)
    const b = await openSignedInPage(browser, baseURL, bob, undefined, micOptions)
    await openLoungeRoom(a.page, roomName)
    await openLoungeRoom(b.page, roomName)

    await b.page.getByRole('button', { name: /Çevrimiçi/ }).first().click()
    const aliceRow = b.page.locator('div').filter({ hasText: alice.alias }).filter({ has: b.page.getByRole('button', { name: 'Sohbet Başlat' }) }).last()
    await aliceRow.getByRole('button', { name: 'Sohbet Başlat' }).click()
    await b.page.getByRole('button', { name: 'Tamam, Bekliyorum' }).click()

    // The banner's button reads 'Kabul Et' on desktop and 'Kabul Et ve Başla' on wider layouts.
    await a.page.getByRole('button', { name: /^Kabul Et/ }).click()
    await expect(directInput(a.page, bob.alias)).toBeVisible()
    await expect(directInput(b.page, alice.alias)).toBeVisible()

    await sendInto(directInput(a.page, bob.alias), 'Birebir gizli selam')
    await expect(b.page.getByText('Birebir gizli selam', { exact: true }).last()).toBeVisible()
    await sendInto(directInput(b.page, alice.alias), 'Birebir cevap')
    await expect(a.page.getByText('Birebir cevap', { exact: true }).last()).toBeVisible()

    // Voice call: Alice calls, Bob answers, both are connected and the caller's timer runs.
    await a.page.getByRole('button', { name: 'Sesli Arama' }).first().click()
    const incoming = b.page.getByRole('alertdialog', { name: alice.alias })
    await expect(incoming).toBeVisible()
    await incoming.getByRole('button', { name: /Cevapla/ }).click()
    const aliceCall = a.page.getByRole('dialog', { name: bob.alias })
    const bobCall = b.page.getByRole('dialog', { name: alice.alias })
    await expect(bobCall).toContainText(/\d:\d\d/)
    await expect(aliceCall).toContainText(/0:0[2-9]/, { timeout: 15_000 })

    // Alice leaves the lounge mid-call: Bob's call screen closes, Alice's microphone is released.
    await navigateInApp(a.page, '/tr/home')
    await expect(bobCall).toHaveCount(0, { timeout: 15_000 })
    await expect.poll(() => micIsReleased(a.page)).toBe(true)

    await a.context.close()
    await b.context.close()
  })

  test('voice message in a room; leaving the lounge releases the microphone', async ({ browser, baseURL }) => {
    const a = await openSignedInPage(browser, baseURL, alice, undefined, { permissions: ['microphone'] })
    await trackMicrophone(a.context)
    const b = await openSignedInPage(browser, baseURL, bob)
    await openLoungeRoom(a.page, roomName)
    await openLoungeRoom(b.page, roomName)

    const bobPlayButtons = b.page.getByRole('button', { name: 'Oynat' })
    const bobBefore = await bobPlayButtons.count()

    await a.page.getByTitle('Sesli mesaj kaydet').click()
    await expect.poll(() => micIsLive(a.page)).toBe(true)
    await a.page.waitForTimeout(1500)
    await a.page.getByTitle('Gönder', { exact: true }).first().click()
    await expect(bobPlayButtons).toHaveCount(bobBefore + 1, { timeout: 30_000 })
    expect(await micIsReleased(a.page)).toBe(true)

    // Record again, then leave inside the app (no reload): the microphone must be released.
    await a.page.getByTitle('Sesli mesaj kaydet').click()
    await expect.poll(() => micIsLive(a.page)).toBe(true)
    await navigateInApp(a.page, '/tr/home')
    await expect(roomInput(a.page, roomName)).toHaveCount(0)
    await expect.poll(() => micIsReleased(a.page)).toBe(true)

    await a.context.close()
    await b.context.close()
  })

  test('mobile: room list, open the room, send, back to the list', async ({ browser, baseURL }) => {
    const b = await openSignedInPage(browser, baseURL, bob, { width: 390, height: 844 })
    await b.page.goto('/tr/lounge')
    await b.page.getByText(roomName, { exact: true }).first().click()
    const input = roomInput(b.page, roomName)
    await expect(input).toBeVisible()
    await sendInto(input, 'Mobilden oda mesaji')
    await expect(b.page.getByText('Mobilden oda mesaji', { exact: true }).last()).toBeVisible()

    await b.page.getByRole('button', { name: 'Geri Dön' }).first().click()
    await expect(input).toBeHidden()
    await expect(b.page.getByText(roomName, { exact: true }).first()).toBeVisible()
    await b.context.close()
  })

  test('private room: join request approved from notifications; own message deleted from its menu', async ({ browser, playwright, baseURL }) => {
    const privateRoom = `E2E Ozel ${alice.runId}`.slice(0, 30)
    await callApi(playwright, baseURL, alice, 'POST', '/anonymous/rooms', { name: privateRoom, topic: 'e2e', isPrivate: true })

    const a = await openSignedInPage(browser, baseURL, alice)
    const b = await openSignedInPage(browser, baseURL, bob)
    await openLoungeRoom(a.page, privateRoom)

    // Bob only sees the locked screen until the owner approves him.
    await b.page.goto('/tr/lounge')
    await b.page.getByText(privateRoom, { exact: true }).first().click()
    await expect(roomInput(b.page, privateRoom)).toHaveCount(0)
    await b.page.getByRole('button', { name: /Katılma İsteği Gönder/ }).click()

    await a.page.getByRole('button', { name: 'Gölge Bildirimleri' }).click()
    await a.page.getByRole('button', { name: /Onayla/ }).first().click()
    await expect(roomInput(b.page, privateRoom)).toBeVisible({ timeout: 15_000 })

    await sendInto(roomInput(b.page, privateRoom), 'Ozel odaya girdim')
    await expect(a.page.getByText('Ozel odaya girdim', { exact: true }).last()).toBeVisible()

    // Alice deletes her own message; it disappears for both.
    await sendInto(roomInput(a.page, privateRoom), 'Silinecek anonim mesaj')
    const mine = a.page.getByText('Silinecek anonim mesaj', { exact: true }).last()
    await expect(b.page.getByText('Silinecek anonim mesaj', { exact: true }).last()).toBeVisible()
    const row = a.page.locator('div').filter({ has: mine }).filter({ has: a.page.getByRole('button', { name: 'İşlemler' }) }).last()
    await row.hover()
    await row.getByRole('button', { name: 'İşlemler' }).click()
    await a.page.getByRole('button', { name: /Mesajı Sil/ }).click()
    await a.page.getByRole('alertdialog').getByRole('button', { name: 'Evet, Sil' }).click()
    await expect(a.page.getByText('Silinecek anonim mesaj', { exact: true })).toHaveCount(0)
    await expect(b.page.getByText('Silinecek anonim mesaj', { exact: true })).toHaveCount(0)

    await a.context.close()
    await b.context.close()
  })

  test('an anonymous chat list left in the browser by another account is never shown, and is removed', async ({ browser, baseURL }) => {
    const { context, page } = await openSignedInPage(browser, baseURL, bob)
    // What an earlier account's session used to leave behind on a shared browser.
    await context.addInitScript(() => {
      if (window.sessionStorage.getItem('e2e-seeded')) return
      window.sessionStorage.setItem('e2e-seeded', '1')
      window.localStorage.setItem('nest_anon_direct_chats', JSON.stringify([{
        id: 'leftover', sessionId: 'leftover', chatKey: 'leftover',
        partner: { anonymousId: 'leftover-partner', alias: 'SizintiOrtak' },
        lastMessage: 'onceki hesabin sohbeti', lastMessageAt: new Date().toISOString(),
      }]))
    })
    // Bob's own list answers slowly, so anything listed meanwhile came from the browser.
    await page.route('**/anonymous/direct-chats', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500))
      await route.continue()
    })
    await page.goto('/tr/lounge')
    await page.getByText(/^Sohbet \(\d+\)$/).first().click()
    await page.waitForTimeout(600)
    expect(await page.getByText('SizintiOrtak').count(), 'previous account\'s anonymous chat').toBe(0)
    expect(await page.evaluate(() => window.localStorage.getItem('nest_anon_direct_chats'))).toBeNull()
    await page.unrouteAll({ behavior: 'ignoreErrors' })
    await context.close()
  })

  test('a first visit opens the anonymous identity editor and lists the rooms', async ({ browser, baseURL, playwright }) => {
    const newcomer = await registerUser(playwright, baseURL, 'n')
    const { context, page } = await openSignedInPage(browser, baseURL, newcomer)
    await page.goto('/tr/lounge')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Anonim Kimliğini Düzenle' })).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Kapat' }).first().click()
    await expect(page.getByText(roomName, { exact: true }).first()).toBeVisible()
    await context.close()
  })
})
