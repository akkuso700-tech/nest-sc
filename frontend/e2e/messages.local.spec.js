import { expect, test } from '@playwright/test'
import {
  apiURL,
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

// Messaging between two throwaway users on a local stack; setup is described in support/localStack.js.
test.use({ launchOptions: fakeMediaLaunchOptions })

// A message bubble (the same text also shows up in the conversation list preview).
function bubble(page, text) {
  // desktop bubbles are titled 'double tap to like', mobile ones 'add reaction'
  return page
    .locator('[title="Beğenmek için çift dokun"], [title="Tepki ekle"]')
    .getByText(text, { exact: true })
}

// Opens the conversation with a user directly (works before any message exists).
function conversationUrl(user) {
  return `/tr/messages?recipientId=${encodeURIComponent(user.id)}&username=${encodeURIComponent(user.username)}&name=${encodeURIComponent(user.name)}`
}

function composer(page) {
  return page.getByPlaceholder('Mesajını yaz...').last()
}

async function sendMessage(page, text) {
  await composer(page).fill(text)
  await page.getByRole('button', { name: 'Mesaj gönder' }).last().click()
  await expect(bubble(page, text).last()).toBeVisible()
}

async function openMessageMenu(page, text) {
  // Innermost element that holds both the message text and its action menu (= the row).
  const row = page
    .locator('div')
    .filter({ has: bubble(page, text) })
    .filter({ has: page.locator('[data-message-menu-shell="true"]') })
    .last()
  await row.hover()
  await row.getByRole('button', { name: 'Mesaj işlemleri' }).click()
}

test.describe('messages on a local backend', () => {
  test.skip(!isLocalStackEnabled || !apiURL, localStackSkipReason)
  test.skip(({ browserName }) => browserName !== 'chromium', 'Uses Chromium fake media devices.')
  test.describe.configure({ mode: 'serial' })

  let alice
  let bob

  test.beforeAll(async ({ playwright, baseURL }) => {
    alice = await registerUser(playwright, baseURL, 'a')
    bob = await registerUser(playwright, baseURL, 'b')
  })

  test('two users exchange messages in real time', async ({ browser, baseURL }) => {
    const a = await openSignedInPage(browser, baseURL, alice)
    const b = await openSignedInPage(browser, baseURL, bob)

    await a.page.goto(conversationUrl(bob))
    await expect(composer(a.page)).toBeVisible()
    await sendMessage(a.page, 'Merhaba Bob, ilk mesaj')

    await b.page.goto('/tr/messages')
    await b.page.getByText(alice.name).first().click()
    await expect(bubble(b.page, 'Merhaba Bob, ilk mesaj')).toBeVisible()

    // Bob answers; Alice receives it over the socket without reloading.
    await sendMessage(b.page, 'Selam Alice, aldim')
    await expect(bubble(a.page, 'Selam Alice, aldim')).toBeVisible()

    // And again the other way, while both conversations are open.
    await sendMessage(a.page, 'Canli ikinci mesaj')
    await expect(bubble(b.page, 'Canli ikinci mesaj')).toBeVisible()

    await a.context.close()
    await b.context.close()
  })

  test('a user edits and deletes their own message', async ({ browser, baseURL }) => {
    const a = await openSignedInPage(browser, baseURL, alice)
    await a.page.goto('/tr/messages')
    await a.page.getByText(bob.name).first().click()
    await sendMessage(a.page, 'Duzenlenecek mesaj')

    await openMessageMenu(a.page, 'Duzenlenecek mesaj')
    await a.page.getByRole('button', { name: 'Düzenle', exact: true }).click()
    // the inline editor is the only textarea without the composer's placeholder
    const editor = a.page.locator('textarea:not([placeholder])')
    await editor.fill('Duzenlendi')
    await a.page.getByRole('button', { name: 'Kaydet', exact: true }).click()
    await expect(bubble(a.page, 'Duzenlendi')).toBeVisible()

    await openMessageMenu(a.page, 'Duzenlendi')
    await a.page.getByRole('button', { name: 'Sil', exact: true }).click()
    await expect(bubble(a.page, 'Duzenlendi')).toHaveCount(0)

    // The deletion is stored on the server, not only hidden locally.
    await a.page.reload()
    await a.page.getByText(bob.name).first().click()
    await expect(bubble(a.page, 'Canli ikinci mesaj')).toBeVisible()
    await expect(bubble(a.page, 'Duzenlendi')).toHaveCount(0)
    await a.context.close()
    // Deleting is 'delete for me' (deleteMessageForCurrentUser): Bob still has it.
  })

  test('mobile: inbox, conversation, reply and back to inbox', async ({ browser, baseURL }) => {
    const b = await openSignedInPage(browser, baseURL, bob, { width: 390, height: 844 })
    await b.page.goto('/tr/messages')

    // Conversation search overlay: filters the list, Escape closes it and returns focus.
    const searchButton = b.page.getByRole('button', { name: 'Sohbetlerde ara' })
    await searchButton.click()
    const searchDialog = b.page.getByRole('dialog', { name: 'Sohbetlerde ara' })
    await expect(searchDialog).toBeVisible()
    await searchDialog.getByPlaceholder('Sohbetlerde ara').fill('kimse-boyle-bir-isim-yok')
    await b.page.keyboard.press('Escape')
    await expect(searchDialog).toHaveCount(0)
    await expect(searchButton).toBeFocused()
    await expect(b.page.getByText(alice.name)).toHaveCount(0)
    await searchButton.click()
    await b.page.getByRole('dialog', { name: 'Sohbetlerde ara' }).getByPlaceholder('Sohbetlerde ara').fill(alice.name)
    await b.page.keyboard.press('Escape')
    await b.page.getByText(alice.name).first().click()
    await expect(bubble(b.page, 'Canli ikinci mesaj')).toBeVisible()

    await openMessageMenu(b.page, 'Canli ikinci mesaj')
    await b.page.getByRole('button', { name: 'Yanıtla', exact: true }).click()
    await expect(b.page.getByText(/kişisine yanıt veriliyor/)).toBeVisible()
    await sendMessage(b.page, 'Mobil yanit')

    await b.page.getByRole('button', { name: 'Gelen kutusuna dön' }).first().click()
    await expect(b.page.getByText(alice.name).first()).toBeVisible()
    await expect(composer(b.page)).toBeHidden()
    await b.context.close()
  })

  test('voice message: record, send, play button on both sides; leaving stops the mic', async ({ browser, baseURL }) => {
    const micOptions = { permissions: ['microphone'] }
    const a = await openSignedInPage(browser, baseURL, alice, undefined, micOptions)
    await trackMicrophone(a.context)
    const b = await openSignedInPage(browser, baseURL, bob)
    await b.page.goto(conversationUrl(alice))
    await expect(composer(b.page)).toBeVisible()
    const bobPlayButtons = b.page.getByRole('button', { name: 'Oynat' })
    const bobBefore = await bobPlayButtons.count()

    await a.page.goto(conversationUrl(bob))
    await expect(composer(a.page)).toBeVisible()
    const alicePlayButtons = a.page.getByRole('button', { name: 'Oynat' })
    const aliceBefore = await alicePlayButtons.count()

    await a.page.getByRole('button', { name: 'Sesli mesaj kaydet' }).click()
    await expect(a.page.getByText('Ses kaydediliyor...')).toBeVisible()
    await a.page.waitForTimeout(1500)
    await a.page.getByRole('button', { name: 'Sesli mesajı gönder' }).click()

    await expect(alicePlayButtons).toHaveCount(aliceBefore + 1, { timeout: 30_000 })
    await expect(bobPlayButtons).toHaveCount(bobBefore + 1, { timeout: 30_000 })
    expect(await micIsReleased(a.page)).toBe(true)

    // Start another recording, then leave the page inside the app (no reload).
    await a.page.getByRole('button', { name: 'Sesli mesaj kaydet' }).click()
    await expect(a.page.getByText('Ses kaydediliyor...')).toBeVisible()
    expect(await micIsLive(a.page)).toBe(true)
    await navigateInApp(a.page, '/tr/home')
    await expect(a.page.getByPlaceholder('Mesajını yaz...')).toHaveCount(0)
    await expect
      .poll(() => micIsReleased(a.page))
      .toBe(true)

    await a.context.close()
    await b.context.close()
  })

  test('realtime extras: typing indicator, reactions and edits reach the other side', async ({ browser, baseURL }) => {
    const a = await openSignedInPage(browser, baseURL, alice)
    const b = await openSignedInPage(browser, baseURL, bob)
    await a.page.goto(conversationUrl(bob))
    await b.page.goto(conversationUrl(alice))
    await expect(composer(a.page)).toBeVisible()
    await expect(composer(b.page)).toBeVisible()

    // Typing: Bob sees it while Alice types, and it goes away once she clears the box.
    await composer(a.page).pressSequentially('yaziyorum')
    await expect(b.page.getByText('Yazıyor...').first()).toBeVisible()
    await composer(a.page).fill('')
    await expect(b.page.getByText('Yazıyor...')).toHaveCount(0, { timeout: 10_000 })

    await sendMessage(a.page, 'Tepki bekleyen mesaj')
    await expect(bubble(b.page, 'Tepki bekleyen mesaj')).toBeVisible()

    // Bob reacts; Alice sees the reaction without reloading.
    const bobRow = b.page
      .locator('div')
      .filter({ has: bubble(b.page, 'Tepki bekleyen mesaj') })
      .filter({ has: b.page.locator('[data-reaction-btn="true"]') })
      .last()
    await bobRow.hover()
    await bobRow.locator('[data-reaction-btn="true"]').click()
    await b.page.getByRole('button', { name: '🔥', exact: true }).click()
    await expect(a.page.getByRole('button', { name: /🔥/ })).toBeVisible()

    // Alice edits; Bob's copy changes in place.
    await openMessageMenu(a.page, 'Tepki bekleyen mesaj')
    await a.page.getByRole('button', { name: 'Düzenle', exact: true }).click()
    await a.page.locator('textarea:not([placeholder])').fill('Canli duzenlendi')
    await a.page.getByRole('button', { name: 'Kaydet', exact: true }).click()
    await expect(bubble(b.page, 'Canli duzenlendi')).toBeVisible()
    await expect(bubble(b.page, 'Tepki bekleyen mesaj')).toHaveCount(0)

    await a.context.close()
    await b.context.close()
  })
})
