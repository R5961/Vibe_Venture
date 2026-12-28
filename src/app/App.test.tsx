import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

function renderApp() {
  return render(<App />);
}

describe('App: сценарий «оставить заявку»', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  it('показывает все основные блоки лендинга', () => {
    renderApp();

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Что мы предлагаем' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Как проходит первичный отбор' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ответы на вопросы основателей' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Оставьте заявку/ })).toBeInTheDocument();
  });

  it('валидирует форму и не отправляет пустые поля', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(screen.getByRole('button', { name: /Отправить заявку/ }));

    expect(screen.getByText('Укажите имя')).toBeInTheDocument();
    expect(screen.getByText('Укажите email')).toBeInTheDocument();
    expect(screen.getByText('Опишите проблему и решение')).toBeInTheDocument();
  });

  it('сохраняет заявку, показывает успех и добавляет её в «Мои заявки»', async () => {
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

    expect(screen.getByText('Заявка получена')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Vision OCR' })).toBeInTheDocument();
    expect(screen.getByText('отправлено')).toBeInTheDocument();

    // Поля сброшены после успешной отправки.
    expect(scope.getByLabelText(/Имя/)).toHaveValue('');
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
