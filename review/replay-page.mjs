// Regression runs start with a returning player. Install the flag before
// navigation so the game sees it on first load, reloads and course switches.
export async function replayPage(browser, options) {
  const page = await browser.newPage(options)
  await page.context().addInitScript(() => {
    if (window === window.top && location.origin !== 'null')
      localStorage.setItem('wind-rush.onboarding.v1', '1')
  })
  return page
}
