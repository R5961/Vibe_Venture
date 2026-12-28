import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

function renderApp() {
  return render(<App />);
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Успешный ответ API-роута: 201. */
function mockApiSuccess() {
  return vi.fn(async () =>
    jsonResponse(201, {
      ok: true,
      id: 'lead-1',
      createdAt: '2026-01-10T10:00:00.000Z',
      message: 'Заявка получена. Мы ответим в течение 10 дней.',
    }),
  );
}

describe('App: сценарий «оставить заявку»', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('показывает все основные блоки лендинга', () => {
    renderApp();

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Что мы предлагаем' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Как проходит первичный отбор' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Ответы на вопросы основателей' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Оставьте заявку/ })).toBeInTheDocument();
  });

  it('валидирует форму на клиенте и не отправляет запрос с пустыми полями', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    expect(screen.getByText('Укажите имя')).toBeInTheDocument();
    expect(screen.getByText('Укажите email')).toBeInTheDocument();
    expect(screen.getByText('Опишите проблему и решение')).toBeInTheDocument();
    // Клиентская проверка остановила отправку: запрос в API не ушёл.
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('отправляет валидную заявку в API, показывает успех и добавляет её в «Мои заявки»', async () => {
    const fetchMock = mockApiSuccess();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderApp();

    const form = screen.getByRole('button', { name: /Отправить заявку/ }).closest('section')!;
    const scope = within(form);

    await user.type(scope.getByLabelText(/Имя/), 'Анна');
    await user.type(scope.getByLabelText(/Email/), 'anna@example.com');
    await user.type(scope.getByLabelText(/Название проекта/), 'Vision OCR');
    await user.selectOptions(scope.getByLabelText(/Стадия проекта/), 'mvp');
    await user.type(scope.getByLabelText(/Ссылка на проект/), 'https://vision-ocr.example');
    await user.type(
      scope.getByLabelText(/Проблема и решение/),
      'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
    );

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    // Запрос ушёл в API-роут заявок Vibe Venture с данными формы.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[0]).toBe('/api/leads');
    expect(call[1].method).toBe('POST');
    const sent = JSON.parse(String(call[1].body));
    expect(sent).toMatchObject({
      name: 'Анна',
      email: 'anna@example.com',
      project: 'Vision OCR',
      stage: 'mvp',
      link: 'https://vision-ocr.example',
    });

    expect(await screen.findByText('Заявка получена')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Vision OCR' })).toBeInTheDocument();
    expect(screen.getByText('отправлено')).toBeInTheDocument();

    // Поля сброшены после успешной отправки.
    expect(scope.getByLabelText(/Имя/)).toHaveValue('');
  });

  it('показывает понятную ошибку сервера и не сохраняет заявку', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(500, { ok: false })),
    );
    const user = userEvent.setup();
    renderApp();

    const form = screen.getByRole('button', { name: /Отправить заявку/ }).closest('section')!;
    const scope = within(form);

    await user.type(scope.getByLabelText(/Имя/), 'Анна');
    await user.type(scope.getByLabelText(/Email/), 'anna@example.com');
    await user.type(scope.getByLabelText(/Название проекта/), 'Vision OCR');
    await user.selectOptions(scope.getByLabelText(/Стадия проекта/), 'mvp');
    await user.type(
      scope.getByLabelText(/Проблема и решение/),
      'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
    );

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Сервис приёма заявок временно недоступен');
    expect(screen.queryByText('Заявка получена')).not.toBeInTheDocument();
    // В «Мои заявки» ничего не попало и localStorage не тронут.
    expect(window.localStorage.getItem('vibe-venture:leads')).toBeNull();
  });

  it('показывает понятную ошибку серверной Zod-валидации и не сохраняет заявку', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(422, {
          ok: false,
          message: 'Проверьте заполнение формы: в заявке есть ошибки.',
          errors: { email: 'Проверьте адрес: похоже, в нём опечатка' },
        }),
      ),
    );
    const user = userEvent.setup();
    renderApp();

    const form = screen.getByRole('button', { name: /Отправить заявку/ }).closest('section')!;
    const scope = within(form);

    await user.type(scope.getByLabelText(/Имя/), 'Анна');
    await user.type(scope.getByLabelText(/Email/), 'anna@example.com');
    await user.type(scope.getByLabelText(/Название проекта/), 'Vision OCR');
    await user.selectOptions(scope.getByLabelText(/Стадия проекта/), 'mvp');
    await user.type(
      scope.getByLabelText(/Проблема и решение/),
      'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
    );

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    // Ошибка от сервера показана у поля и общим сообщением.
    expect(await screen.findByText('Проверьте адрес: похоже, в нём опечатка')).toBeInTheDocument();
    expect(screen.queryByText('Заявка получена')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('vibe-venture:leads')).toBeNull();
  });

  it('показывает понятную ошибку сети без текста исключения', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    const user = userEvent.setup();
    renderApp();

    const form = screen.getByRole('button', { name: /Отправить заявку/ }).closest('section')!;
    const scope = within(form);

    await user.type(scope.getByLabelText(/Имя/), 'Анна');
    await user.type(scope.getByLabelText(/Email/), 'anna@example.com');
    await user.type(scope.getByLabelText(/Название проекта/), 'Vision OCR');
    await user.selectOptions(scope.getByLabelText(/Стадия проекта/), 'mvp');
    await user.type(
      scope.getByLabelText(/Проблема и решение/),
      'Разбираем сканы накладных и достаём из них табличные данные для бухгалтерии.',
    );

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Не удалось отправить заявку');
    expect(alert).not.toHaveTextContent('Failed to fetch');
    expect(screen.queryByText('Заявка получена')).not.toBeInTheDocument();
  });

  it('показывает сохранённые заявки после «перезагрузки»', () => {
    window.localStorage.setItem(
      'vibe-venture:leads',
      JSON.stringify([
        {
          id: '1',
          createdAt: '2026-01-10T10:00:00.000Z',
          name: 'Анна',
          email: 'anna@example.com',
          project: 'Vision OCR',
          stage: 'mvp',
          link: '',
          description: 'Описание достаточно длинное, чтобы пройти проверку.',
          status: 'sent',
        },
      ]),
    );

    renderApp();

    expect(screen.getByRole('heading', { name: 'Vision OCR' })).toBeInTheDocument();
  });
});