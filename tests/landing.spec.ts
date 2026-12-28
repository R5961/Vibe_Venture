import { expect, test } from '@playwright/test';

test.describe('Vibe Venture — сценарий «понял → узнал → оставил заявку»', () => {
  test('проходит по блокам и отправляет заявку', async ({ page }) => {
    await page.goto('/');

    // Понял: первый экран объясняет, кто мы и что предлагаем.
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ИИ-стартапам');
    await expect(page.getByRole('link', { name: 'Оставить заявку' }).first()).toBeVisible();

    // Узнал: карточки услуг, шаги, о фонде, FAQ.
    await expect(page.locator('#offers .card')).toHaveCount(4);
    await expect(page.locator('#steps .steps__item')).toHaveCount(4);
    await expect(page.locator('#about')).toBeVisible();

    // FAQ раскрывается по клику.
    const faqTrigger = page.getByRole('button', { name: /Кого вы готовы поддержать/ });
    await faqTrigger.scrollIntoViewIfNeeded();
    await faqTrigger.click();
    await expect(faqTrigger).toHaveAttribute('aria-expanded', 'true');

    // Оставил заявку: валидация, затем успех.
    const form = page.locator('#form');
    await form.scrollIntoViewIfNeeded();
    await form.getByRole('button', { name: /Отправить заявку/ }).click();
    await expect(form.getByText('Укажите имя')).toBeVisible();

    await form.getByLabel(/Имя/).fill('Анна');
    await form.getByLabel(/Email/).fill('anna@example.com');
    await form.getByLabel(/Название проекта/).fill('Vision OCR');
    await form.getByLabel(/Стадия проекта/).selectOption('mvp');
    await form.getByLabel(/Ссылка на проект/).fill('https://vision-ocr.example');
    await form
      .getByLabel(/Проблема и решение/)
      .fill('Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.');

    await form.getByRole('button', { name: /Отправить заявку/ }).click();

    await expect(page.getByText('Заявка получена')).toBeVisible();
    await expect(page.locator('#leads').getByRole('heading', { name: 'Vision OCR' })).toBeVisible();

    // Заявка переживает перезагрузку страницы.
    await page.reload();
    await expect(page.locator('#leads').getByRole('heading', { name: 'Vision OCR' })).toBeVisible();
  });

  test('прямой заход по hash прокручивает к блоку', async ({ page }) => {
    await page.goto('/#faq');
    await expect(page.locator('#faq')).toBeInViewport();
  });

  test('якорная навигация обновляет hash и работает кнопка «назад»', async ({ page }) => {
    await page.goto('/');
    await page.setViewportSize({ width: 1280, height: 800 });

    const nav = page.locator('#site-nav');
    await nav.getByRole('link', { name: 'Вопросы' }).click();
    await expect(page).toHaveURL(/#faq$/);
    await expect(page.locator('#faq')).toBeInViewport();

    await nav.getByRole('link', { name: 'Форма' }).click();
    await expect(page).toHaveURL(/#form$/);

    await page.goBack();
    await expect(page).toHaveURL(/#faq$/);
    await expect(page.locator('#faq')).toBeInViewport();
  });

  test('битый localStorage не роняет страницу', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.setItem('vibe-venture:leads', '{broken'));
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('#leads')).toBeVisible();
  });
});

test.describe('Страница «О компании»', () => {
  test('открывается с главной и возвращает назад', async ({ page }) => {
    await page.goto('/');

    const aboutCta = page.getByRole('button', { name: /Подробнее о Vibe Venture/ });
    await aboutCta.scrollIntoViewIfNeeded();
    await aboutCta.click();

    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vibe Venture');

    await page.getByRole('link', { name: /Вернуться на главную/ }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('ИИ-стартапам');
  });

  test('открывается по прямой ссылке /about', async ({ page }) => {
    await page.goto('/about');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vibe Venture');
    await expect(page.getByRole('heading', { name: 'Кого мы ищем' })).toBeVisible();
  });
});

test.describe('Адаптив', () => {
  for (const width of [360, 768, 1280]) {
    test(`нет горизонтальной прокрутки на ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(1);
    });
  }

  test('мобильное меню открывается и закрывается при выборе пункта', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    const toggle = page.getByRole('button', { name: 'Меню' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    await page.locator('#site-nav').getByRole('link', { name: 'Вопросы' }).click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

