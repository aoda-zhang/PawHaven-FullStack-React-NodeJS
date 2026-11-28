import { expect, test } from '@playwright/test';

const REPORT_ANIMAL_PATH = '/report-animal';

// The portal compresses photos in the browser before uploading, so the fixture
// must be a decodable image rather than arbitrary bytes.
const PHOTO_FIXTURE = Buffer.from(
  '/9j/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAACP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKWAChev/9k=',
  'base64',
);

test.describe('report animal', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/document/files', (route) => {
      const body = route.request().postData() ?? '';
      expect(body).toContain('name="folder"');
      expect(body).toContain('report-animal');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 200,
          isSuccess: true,
          message: 'ok',
          code: '0',
          data: {
            files: [
              {
                key: 'report-animal/photo-1.png',
                size: 10,
                contentType: 'image/png',
              },
            ],
          },
        }),
      });
    });
  });

  test('shows the report form to a guest', async ({ page }) => {
    await page.goto(REPORT_ANIMAL_PATH);

    await expect(page).toHaveURL(/\/report-animal$/);
    await expect(page.locator('form')).toBeVisible();
    await expect(page.getByText('Tell us about the animal')).toBeVisible();
    await expect(page.getByText('Behavior & urgency')).toBeVisible();
  });

  test('shows validation errors for empty required fields', async ({
    page,
  }) => {
    await page.goto(REPORT_ANIMAL_PATH);

    await page.getByRole('button', { name: 'Submit Report' }).click();

    await expect(
      page.getByText('Please enter the address or landmark').first(),
    ).toBeVisible();
    await expect(
      page.getByText('Please enter the coat color').first(),
    ).toBeVisible();
    await expect(
      page.getByText('Please select the size').first(),
    ).toBeVisible();
    await expect(page.getByText('Please select the age').first()).toBeVisible();
  });

  test('submits a valid report and shows the success state', async ({
    page,
  }) => {
    await page.route('**/api/core/report-animal', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 201,
          isSuccess: true,
          message: 'ok',
          code: '0',
          data: { id: 'RPT-E2E-001' },
        }),
      }),
    );

    await page.goto(REPORT_ANIMAL_PATH);

    await page.getByTestId('form-input-coatColor').fill('orange');
    await page.getByTestId('form-input-coatColor').blur();

    await page.getByTestId('form-input-address').fill('Near the park entrance');
    await page.getByTestId('form-input-address').blur();

    await page.getByTestId('form-input-contactEmail').fill('guest@example.com');
    await page.getByTestId('form-input-contactEmail').blur();

    await page
      .getByTestId('form-textarea-description')
      .fill('Found a friendly orange cat');
    await page.getByTestId('form-textarea-description').blur();

    await page.getByRole('radio', { name: /Small/i }).click();
    await page.getByRole('radio', { name: /Adult/i }).click();
    await page
      .getByRole('radio', { name: /Friendly — approaches people/i })
      .click();

    const photosInput = page.locator('input[type="file"]').first();
    await photosInput.setInputFiles([
      {
        name: 'photo1.jpg',
        mimeType: 'image/jpeg',
        buffer: PHOTO_FIXTURE,
      },
      {
        name: 'photo2.jpg',
        mimeType: 'image/jpeg',
        buffer: PHOTO_FIXTURE,
      },
    ]);

    await page.getByRole('button', { name: 'Submit Report' }).click();

    await expect(page.getByText('Report submitted!')).toBeVisible({
      timeout: 10000,
    });
  });

  test('shows the other animal type input when animalType is other', async ({
    page,
  }) => {
    await page.goto(REPORT_ANIMAL_PATH);

    await page.getByRole('radio', { name: /Other/i }).click();

    await expect(page.getByTestId('form-input-otherAnimalType')).toBeVisible();
  });

  test('maps urgent checkbox to dangerous status', async ({ page }) => {
    await page.route('**/api/core/report-animal', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          status: 201,
          isSuccess: true,
          message: 'ok',
          code: '0',
          data: { id: 'RPT-E2E-002' },
        }),
      }),
    );

    await page.goto(REPORT_ANIMAL_PATH);

    await page.getByTestId('form-input-coatColor').fill('black');
    await page.getByTestId('form-input-coatColor').blur();

    await page.getByTestId('form-input-address').fill('Central Park');
    await page.getByTestId('form-input-address').blur();

    await page.getByTestId('form-input-contactEmail').fill('guest@example.com');
    await page.getByTestId('form-input-contactEmail').blur();

    await page.getByTestId('form-textarea-description').fill('Aggressive dog');
    await page.getByTestId('form-textarea-description').blur();

    await page.getByRole('radio', { name: /Large/i }).click();
    await page.getByRole('radio', { name: /Adult/i }).click();
    await page
      .getByRole('radio', { name: /Aggressive — growls or hisses/i })
      .click();

    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles([
        {
          name: 'photo1.jpg',
          mimeType: 'image/jpeg',
          buffer: PHOTO_FIXTURE,
        },
        {
          name: 'photo2.jpg',
          mimeType: 'image/jpeg',
          buffer: PHOTO_FIXTURE,
        },
      ]);

    await page.getByTestId('form-checkbox-urgent').click();

    await expect(
      page.getByText(
        'Reports marked as urgent are prioritized for volunteers.',
      ),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Submit Report' }).click();

    await expect(page.getByText('Report submitted!')).toBeVisible({
      timeout: 10000,
    });
  });
});
