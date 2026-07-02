const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.clear();
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
});

test('입력 화면이 기본으로 표시된다', async ({ page }) => {
  await expect(page.getByTestId('screen-input')).toHaveClass(/active/);
  await expect(page.getByTestId('source-textarea')).toBeVisible();
});

test('자료 없이 생성 버튼을 누르면 폴백 샘플 퀴즈로 편집 화면에 진입한다', async ({ page }) => {
  await page.getByTestId('generate-btn').click();
  await expect(page.getByTestId('screen-edit')).toHaveClass(/active/);
  await expect(page.getByTestId('fallback-banner')).toBeVisible();
  await expect(page.getByTestId('question-card-0')).toBeVisible();
});

test('__triggerFallbackQuiz 헬퍼로 상태를 직접 주입할 수 있다', async ({ page }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  const state = await page.evaluate(() => window.__getState());
  expect(state.screen).toBe('edit');
  expect(state.currentQuiz.questions.length).toBeGreaterThan(0);
});

test('문항 삭제 버튼을 누르면 문항 개수가 줄어든다', async ({ page }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  const before = await page.evaluate(() => window.__getState().currentQuiz.questions.length);
  await page.getByTestId('question-delete-btn-0').click();
  const after = await page.evaluate(() => window.__getState().currentQuiz.questions.length);
  expect(after).toBe(before - 1);
});

test('풀이 모드에서 정답 보기를 누르면 정답이 강조 표시된다', async ({ page }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  await page.getByTestId('start-solve-btn').click();
  await expect(page.getByTestId('solve-overlay')).toBeVisible();
  await page.getByTestId('solve-reveal-btn').click();
  await expect(page.locator('.solve-choice.correct')).toHaveCount(1);
});

test('풀이 모드에서 다음 문제로 이동하면 진행률이 갱신된다', async ({ page }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  await page.evaluate(() => window.__startSolve());
  const firstProgress = await page.getByTestId('solve-progress').textContent();
  await page.getByTestId('solve-next-btn').click();
  const secondProgress = await page.getByTestId('solve-progress').textContent();
  expect(secondProgress).not.toBe(firstProgress);
});

test('퀴즈를 저장하면 localStorage에 영속되고 새 페이지에서도 목록에 남는다', async ({ page, context }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  await page.evaluate((title) => window.__saveCurrentQuiz(title), '테스트 퀴즈');

  const newPage = await context.newPage();
  await newPage.goto('/');
  await newPage.waitForLoadState('networkidle');
  const sets = await newPage.evaluate(() => window.__getState().savedSets);
  expect(sets.length).toBe(1);
  expect(sets[0].title).toBe('테스트 퀴즈');
});

test('저장된 퀴즈 목록 패널에서 삭제하면 목록에서 제거된다', async ({ page }) => {
  await page.evaluate(() => window.__triggerFallbackQuiz());
  const saved = await page.evaluate((title) => window.__saveCurrentQuiz(title), '삭제 테스트');
  await page.getByTestId('saved-list-btn').click();
  await expect(page.getByTestId(`saved-item-${saved.id}`)).toBeVisible();
  await page.getByTestId(`saved-item-delete-${saved.id}`).click();
  await expect(page.getByTestId(`saved-item-${saved.id}`)).toHaveCount(0);
});

test('API 키 모달에서 키를 저장하면 배지 텍스트가 바뀐다', async ({ page }) => {
  await expect(page.getByTestId('apikey-badge')).toHaveText('API 키 미설정');
  await page.getByTestId('apikey-badge').click();
  await page.getByTestId('apikey-input').fill('test-api-key-123');
  await page.getByTestId('apikey-save-btn').click();
  await expect(page.getByTestId('apikey-badge')).toHaveText('API 키 설정됨');
});
