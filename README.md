# Vibe Venture

Сайт **Vibe Venture** — небольшой венчурной фирмы, которая поддерживает ИИ-стартапы на ранних стадиях.

Фирма ищет команды с понятной проблемой и прототипом или MVP и предлагает:

- микрогрант;
- обратную связь по продукту;
- помощь с подготовкой питча;
- знакомство с потенциальными партнёрами для пилотных проектов.

Сайт адресован основателям ИИ-стартапов. Его задача — за несколько минут объяснить, что предлагает фирма, дать возможность узнать о ней подробнее и принять заявку на первичный отбор.

Цель проекта — пройти полный цикл разработки: требования → сборка → проверка → исправление ошибок → фиксация рабочей версии. Требования и граница MVP зафиксированы в [`docs/LEGEND_AND_MVP.md`](docs/LEGEND_AND_MVP.md).

> **Демо-режим.** В MVP нет бэкенда: заявка сохраняется локально в браузере (localStorage) и видна в разделе «Мои заявки». Это осознанное ограничение, а не баг; место для подключения API — модуль `features/leads/leadsRepository`.

---

## Стек

| Слой | Технология |
|------|------------|
| Язык | TypeScript |
| UI | React 19 |
| Сборка и dev-сервер | Vite 8 |
| Стили | CSS (без UI-библиотек) |
| Unit-тесты | Vitest + Testing Library |
| E2E-тесты | Playwright |
| Линтер | ESLint (flat config + typescript-eslint) |

---

## Структура проекта

Структура на уровне модулей — подробнее в §5 `docs/LEGEND_AND_MVP.md`.

```
Vibe_Venture/
├─ docs/
│  └─ LEGEND_AND_MVP.md      # легенда, требования, граница MVP, приёмка
├─ src/
│  ├─ main.tsx               # точка входа: монтирование React-приложения
│  ├─ app/                   # корень приложения, композиция секций страницы
│  ├─ components/            # визуальные компоненты: Header, Hero, Offers, ...
│  ├─ features/
│  │  └─ leads/              # домен заявок: форма, валидация, хранилище, «Мои заявки»
│  ├─ content/               # тексты и данные: услуги, шаги, FAQ, о фонде
│  └─ shared/                # типы, утилиты, стили-токены
├─ tests/                    # e2e-сценарии Playwright
├─ index.html                # HTML-шаблон (title, description, lang="ru")
├─ package.json              # скрипты и зависимости
├─ vite.config.ts            # конфигурация Vite + Vitest
├─ playwright.config.ts      # конфигурация e2e-тестов
├─ tsconfig.json             # конфигурация TypeScript (ссылки на app/node)
└─ eslint.config.js          # конфигурация линтера
```

**Граница домена.** Всё, что знает, где хранятся заявки, находится в `src/features/leads`. Внутри — `leadsRepository` с интерфейсом `list() / add() / remove()`. При переходе на реальный API в v2 меняется только этот модуль; интерфейс формы и компоненты не трогаются.

---

## Запуск проекта

Требования: Node.js 20+ (проверено на 24) и npm 10+.

### macOS / Linux

```bash
# 1. перейти в папку проекта
cd Vibe_Venture

# 2. установить зависимости
npm install

# 3. запустить dev-сервер
npm run dev
```

Vite выведет адрес (по умолчанию `http://localhost:5173`) — открыть в браузере.

Остальные команды:

```bash
npm run build        # production-сборка в dist/
npm run preview      # локальный просмотр собранной версии
npm run lint         # проверка линтером
npm run test         # unit-тесты (Vitest)
npm run test:e2e     # e2e-тесты (Playwright)
```

### Windows (PowerShell)

```powershell
# 1. перейти в папку проекта
cd Vibe_Venture

# 2. установить зависимости
npm install

# 3. запустить dev-сервер
npm run dev
```

Если PowerShell блокирует запуск `npm`/`npx` (ошибка `running scripts is disabled`), разрешить выполнение скриптов для текущего пользователя один раз:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Остальные команды — те же:

```powershell
npm run build
npm run preview
npm run lint
npm run test
npm run test:e2e
```

> В Windows cmd.exe команды совпадают: те же `npm install` и `npm run dev`.

---

## CSV-выгрузка заявок

Заявки хранятся в браузере (localStorage). Для демонстрации и приёмки есть **CSV-выгрузка** — её можно сделать двумя способами:

1. **Из приложения.** Кнопка **«Скачать CSV»** в разделе «Мои заявки» собирает все заявки текущего браузера и скачивает файл `vibe-venture-leads.csv`. Основной и самый простой способ.
2. **Скриптом.** `node scripts/export-leads-csv.mjs` читает JSON-файл (или переменную окружения) и пишет CSV. Удобно для приёмки и переноса данных; дополнительных зависимостей не требует — используется уже нужный для проекта Node.

**Колонки CSV:** `id`, `createdAt`, `name`, `email`, `project`, `stage`, `link`, `description`, `status`. Кодировка — UTF-8 с BOM (чтобы Excel в Windows корректно открывал кириллицу), разделитель — `;`.

### macOS / Linux

Способ 1 — в браузере: раздел «Мои заявки» → **«Скачать CSV»** → файл `vibe-venture-leads.csv` в папке загрузок.

Способ 2 — скриптом из JSON-файла:

```bash
# 1. положить заявки в leads.json (массив объектов или одна заявка)
# 2. выполнить выгрузку
node scripts/export-leads-csv.mjs leads.json vibe-venture-leads.csv
```

Или через переменную окружения:

```bash
VIBE_LEADS_JSON='[{"name":"Анна","email":"anna@example.com","project":"Vision OCR","stage":"mvp"}]' \
  node scripts/export-leads-csv.mjs
```

Если аргументы не указаны, скрипт берёт `leads.json` из корня проекта и пишет `vibe-venture-leads.csv` рядом с ним.

### Windows (PowerShell)

Способ 1 — в браузере: раздел «Мои заявки» → **«Скачать CSV»** → файл `vibe-venture-leads.csv` в папке загрузок.

Способ 2 — скриптом из JSON-файла:

```powershell
# 1. положить заявки в leads.json (массив объектов или одна заявка)
# 2. выполнить выгрузку
node scripts/export-leads-csv.mjs leads.json vibe-venture-leads.csv
```

Через переменную окружения:

```powershell
$env:VIBE_LEADS_JSON = '[{"name":"Анна","email":"anna@example.com","project":"Vision OCR","stage":"mvp"}]'
node scripts/export-leads-csv.mjs
```

Открыть результат в Excel можно двойным кликом по `vibe-venture-leads.csv` — BOM в начале файла уже есть.

---

## Проверка перед релизом

Матрица приёмки — в §6 `docs/LEGEND_AND_MVP.md`. Минимальный прогон перед фиксацией версии:

```bash
npm run lint
npm run test
npm run build
npm run test:e2e
```
