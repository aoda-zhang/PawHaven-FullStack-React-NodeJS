import { expect, test } from '@playwright/test';

const REPORT_ANIMAL_PATH = '/report-animal';

// The portal compresses photos in the browser before uploading, so the fixture
// must be a decodable image rather than arbitrary bytes.
const PHOTO_FIXTURE = Buffer.from(
  '/9j/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAACP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKWAChev/9k=',
  'base64',
);

const apiSuccess = (data: unknown, status = 200) => ({
  status,
  isSuccess: true,
  message: 'ok',
  code: '0',
  data,
});

test.describe('report animal', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/document/files', (route) => {
      const body = route.request().postData() ?? '';
      expect(body).toContain('name="folder"');
      expect(body).toContain('report-animal');
      const fileName = /filename="([^"]+)"/.exec(body)?.[1];
      expect(fileName).toBeDefined();
      const fileKeys: Record<string, string> = {
        'photo1.jpg': 'report-animal/photo-1.jpg',
        'photo2.jpg': 'report-animal/photo-2.jpg',
      };
      const key = fileKeys[fileName!];
      expect(key).toBeDefined();

      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          apiSuccess({
            files: [
              {
                key,
                size: 10,
                contentType: 'image/jpeg',
              },
            ],
          }),
        ),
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

  test('shows validation errors for empty required fields', async ({ page }) => {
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

  test('submits the real urgent report journey with the expected API payload', async ({
    page,
  }) => {
    let submittedReport: Record<string, unknown> | undefined;
    await page.route('**/api/core/report-animal', (route) => {
      submittedReport = route.request().postDataJSON() as Record<
        string,
        unknown
      >;
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(apiSuccess({ id: 'RPT-E2E-001' }, 201)),
      });
    });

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

    await page.locator('input[type="file"]').first().setInputFiles([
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
      timeout: 10_000,
    });
    expect(submittedReport).toMatchObject({
      animalType: 'cat',
      age: 'adult',
      size: 'small',
      animalCount: 1,
      appearance: { color: 'orange' },
      location: { address: 'Near the park entrance' },
      statusDescription: 'friendly',
      reporterPhotos: [
        'report-animal/photo-1.jpg',
        'report-animal/photo-2.jpg',
      ],
      description: 'Found a friendly orange cat',
      contactInfo: { email: 'guest@example.com' },
    });
  });

  test('shows the other animal type input when animalType is other', async ({
    page,
  }) => {
    await page.goto(REPORT_ANIMAL_PATH);

    await page.getByRole('radio', { name: /Other/i }).click();

    await expect(page.getByTestId('form-input-otherAnimalType')).toBeVisible();
  });
});
