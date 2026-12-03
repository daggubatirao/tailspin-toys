import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Locates the category filter checkbox group.
 *
 * @param page - The Playwright page.
 * @returns The "Category" fieldset locator.
 */
const categoryGroup = (page: Page): Locator => page.getByRole('group', { name: 'Category' });

/**
 * Locates the publisher filter checkbox group.
 *
 * @param page - The Playwright page.
 * @returns The "Publisher" fieldset locator.
 */
const publisherGroup = (page: Page): Locator => page.getByRole('group', { name: 'Publisher' });

/**
 * Locates the game cards currently shown by the filters.
 *
 * @param page - The Playwright page.
 * @returns A locator for visible game cards only.
 */
const visibleCards = (page: Page): Locator => page.locator('[data-testid="game-card"]:visible');

/**
 * Asserts at least one card is visible and every visible card's tag is allowed.
 *
 * @param page - The Playwright page.
 * @param testId - Tag test id to check (`game-category` or `game-publisher`).
 * @param allowed - Tag values permitted by the active filters.
 */
async function expectVisibleCardTags(page: Page, testId: string, allowed: string[]): Promise<void> {
  const cards = visibleCards(page);
  expect(await cards.count()).toBeGreaterThan(0);
  for (const card of await cards.all()) {
    expect(allowed).toContain(await card.getByTestId(testId).textContent());
  }
}

test.describe('Game Filters', () => {
  let totalGames: number;

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('games-grid')).toBeVisible();
    totalGames = await page.getByTestId('game-card').count();
    await expect(page.getByTestId('filter-results-count')).toHaveText(`Showing ${totalGames} of ${totalGames} games`);
  });

  test('Filters - filter by a single category', async ({ page }) => {
    await test.step('Select the Strategy category', async () => {
      await categoryGroup(page).getByRole('checkbox', { name: 'Strategy' }).check();
    });

    await test.step('Verify only Strategy games are shown and the URL is updated', async () => {
      await expectVisibleCardTags(page, 'game-category', ['Strategy']);
      const visible = await visibleCards(page).count();
      expect(visible).toBeLessThan(totalGames);
      await expect(page.getByTestId('filter-results-count')).toHaveText(`Showing ${visible} of ${totalGames} games`);
      await expect(page).toHaveURL(/\?category=\d+$/);
    });
  });

  test('Filters - filter by multiple categories', async ({ page }) => {
    await test.step('Select Strategy and Puzzle', async () => {
      await categoryGroup(page).getByRole('checkbox', { name: 'Strategy' }).check();
      await categoryGroup(page).getByRole('checkbox', { name: 'Puzzle' }).check();
    });

    await test.step('Verify games from either category are shown', async () => {
      await expectVisibleCardTags(page, 'game-category', ['Strategy', 'Puzzle']);
      await expect(page).toHaveURL(/\?category=\d+&category=\d+$/);
    });
  });

  test('Filters - filter by publisher', async ({ page }) => {
    await test.step('Select the GitHub Games publisher', async () => {
      await publisherGroup(page).getByRole('checkbox', { name: 'GitHub Games' }).check();
    });

    await test.step('Verify only GitHub Games titles are shown', async () => {
      await expectVisibleCardTags(page, 'game-publisher', ['GitHub Games']);
      await expect(page).toHaveURL(/\?publisher=\d+$/);
    });
  });

  test('Filters - combine category and publisher filters', async ({ page }) => {
    await test.step('Select Action and CodeForge Studios', async () => {
      await categoryGroup(page).getByRole('checkbox', { name: 'Action' }).check();
      await publisherGroup(page).getByRole('checkbox', { name: 'CodeForge Studios' }).check();
    });

    await test.step('Verify shown games match both filters', async () => {
      await expectVisibleCardTags(page, 'game-category', ['Action']);
      await expectVisibleCardTags(page, 'game-publisher', ['CodeForge Studios']);
      await expect(page).toHaveURL(/\?category=\d+&publisher=\d+$/);
    });
  });

  test('Filters - restore filters from a shared link', async ({ page }) => {
    let sharedUrl: string;

    await test.step('Apply a filter and capture the URL', async () => {
      await categoryGroup(page).getByRole('checkbox', { name: 'Adventure' }).check();
      await expect(page).toHaveURL(/category=/);
      sharedUrl = page.url();
    });

    await test.step('Open the shared link and verify the filter is restored', async () => {
      await page.goto(sharedUrl);
      await expect(categoryGroup(page).getByRole('checkbox', { name: 'Adventure' })).toBeChecked();
      await expectVisibleCardTags(page, 'game-category', ['Adventure']);
    });
  });

  test('Filters - clear filters restores all games', async ({ page }) => {
    const clearButton = page.getByTestId('clear-filters');

    await test.step('Clear button is hidden until a filter is active', async () => {
      await expect(clearButton).toBeHidden();
      await publisherGroup(page).getByRole('checkbox', { name: 'Ops Interactive' }).check();
      await expect(clearButton).toBeVisible();
    });

    await test.step('Clear filters and verify every game is shown', async () => {
      await clearButton.click();
      await expect(visibleCards(page)).toHaveCount(totalGames);
      await expect(publisherGroup(page).getByRole('checkbox', { name: 'Ops Interactive' })).not.toBeChecked();
      await expect(page).toHaveURL('/');
      await expect(clearButton).toBeHidden();
    });
  });

  test('Filters - toggle a filter with the keyboard', async ({ page }) => {
    const puzzle = categoryGroup(page).getByRole('checkbox', { name: 'Puzzle' });

    await test.step('Focus the checkbox and press Space', async () => {
      await puzzle.focus();
      await page.keyboard.press('Space');
    });

    await test.step('Verify the filter is applied', async () => {
      await expect(puzzle).toBeChecked();
      await expectVisibleCardTags(page, 'game-category', ['Puzzle']);
    });
  });
});
