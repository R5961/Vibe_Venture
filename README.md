# Vibe Venture

Сайт **Vibe Venture** — небольшой венчурной фирмы, которая поддерживает ИИ-стартапы на ранних стадиях.

Фирма ищет команды с понятной проблемой и прототипом или MVP и предлагает:

- микрогрант;
- обратную связь по продукту;
- помощь с подготовкой питча;
- знакомство с потенциальными партнёрами для пилотных проектов.

Сайт адресован основателям ИИ-стартапов. Его задача — за несколько минут объяснить, что предлагает фирма, дать возможность узнать о ней подробнее и принять заявку на первичный отбор.

Цель проекта — пройти полный цикл разработки: требования → сборка → проверка → исправление ошибок → фиксация рабочей версии. Требования и граница MVP зафиксированы в [`docs/LEGEND_AND_MVP.md`](docs/LEGEND_AND_MVP.md).

> **Заявки: локальная SQLite-база.** Успешно отправленная заявка уходит в `POST /api/leads`, проходит обязательную серверную Zod-валидацию и только после неё сохраняется в локальную SQLite-базу `.data/leads.sqlite` (никаких Postgres, Prisma, ORM и миграций — встроенный модуль Node.js `node:sqlite`). Дубликат заявки остаётся в браузере (localStorage) для раздела «Мои заявки» и CSV-выгрузки.

---

## Стек

| Слой | Технология |
|------|------------|
| Язык | TypeScript |
| UI | React 19 |
| Сборка и dev-сервер | Vite 8 |
| Стили | CSS (без UI-библиотек) |
| Хранилище заявок | SQLite (встроенный Node.js `node:sqlite`, файл `.data/leads.sqlite`) |
| Unit-тесты | Vitest + Testing Library |
| E2E-тесты | Playwright |
| Линтер | ESLint (flat config + typescript-eslint) |

---

## Структура проекта

Структура на уровне модулей — подробнее в §5 `docs/LEGEND_AND_MVP.md`.

```
Vibe_Venture/
├─ docs/
│  ├─ LEGEND_AND_MVP.md      # легенда, требования, граница MVP, приёмка
│  └─ examples/
│     ├─ leads-example.csv   # пример CSV-выгрузки
│     └─ leads-example.sqlite# демо-база, из которой собран пример
├─ src/
│  ├─ main.tsx               # точка входа: монтирование React-приложения
│  ├─ app/                   # корень приложения, композиция секций страницы
│  ├─ components/            # визуальные компоненты: Header, Hero, Offers, ...
│  ├─ features/
│  │  └─ leads/              # домен заявок: форма, валидация, хранилище, «Мои заявки»
│  ├─ content/               # тексты и данные: услуги, шаги, FAQ, о фонде
│  └─ shared/                # типы, утилиты, стили-токены
├─ plugins/
│  ├─ leadsApiPlugin.ts      # API-роут POST/GET /api/leads + серверная Zod-валидация
│  └─ leadsSqliteStore.ts    # локальное SQLite-хранилище (.data/leads.sqlite)
├─ scripts/
│  ├─ export-leads-csv-sqlite.mjs  # CSV-выгрузка заявок из SQLite (основной способ)
│  ├─ export-leads-csv.mjs         # CSV-выгрузка заявок из JSON (для переноса)
│  └─ list-leads-sqlite.mjs        # просмотр заявок в SQLite для приёмки
├─ tests/                    # e2e-сценарии Playwright
├─ index.html                # HTML-шаблон (title, description, lang="ru")
├─ package.json              # скрипты и зависимости
├─ vite.config.ts            # конфигурация Vite + Vitest
├─ playwright.config.ts      # конфигурация e2e-тестов
├─ tsconfig.json             # конфигурация TypeScript (ссылки на app/node)
└─ eslint.config.js          # конфигурация линтера
```

**Граница домена.** Всё, что знает, где хранятся заявки, находится в `src/features/leads`. Внутри — `leadsRepository` с интерфейсом `list() / add() / remove()`. На серверной стороне хранилище изолировано в `plugins/leadsSqliteStore.ts` за интерфейсом `add() / list() / count() / close()`. При переходе на реальный API в v2 меняются только эти модули; интерфейс формы и компоненты не трогаются.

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
npm run export:csv   # CSV-выгрузка заявок из SQLite (.data/leads.sqlite)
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
npm run export:csv
```

> В Windows cmd.exe команды совпадают: те же `npm install` и `npm run dev`.

---

## Локальное SQLite-хранилище заявок

Успешная отправка формы идёт так:

1. форма делает `POST /api/leads` (Vite-плагин `plugins/leadsApiPlugin.ts`, работает в `npm run dev` и `npm run preview`);
2. сервер **обязательно** проверяет тело заявки Zod-схемой `leadSchema` (`parseLeadPayload`) — без пройденной проверки в базу ничего не пишется;
3. провалидированная заявка сохраняется в локальный файл SQLite **`.data/leads.sqlite`**.

**Без внешних зависимостей:** используется встроенный модуль Node.js `node:sqlite` (Node 22.5+, проверено на 24). Ни Postgres, ни Prisma, ни ORM, ни формальных миграций нет — таблица создаётся при первом открытии базы (`CREATE TABLE IF NOT EXISTS`). Папка `.data/` в `.gitignore`.

### Структура записи (таблица `leads`)

| Колонка | Что это |
|---------|---------|
| `id` | UUID заявки |
| `created_at` | Время создания (ISO 8601) |
| `name` | Имя — обязательное поле формы |
| `email` | Email — обязательное поле формы |
| `project` | Название проекта — обязательное поле формы |
| `stage` | Стадия проекта: `idea` / `prototype` / `mvp` — обязательное поле (`CHECK` в схеме) |
| `link` | Ссылка на проект (может быть пустой) |
| `description` | Проблема и решение — обязательное поле (минимум 40 символов) |
| `status` | Всегда `sent` |
| `source` | Всегда `api` (запись пришла через API-роут) |

### Как убедиться, что заявка записалась

1. **Скриптом (проще всего):**

   ```bash
   node scripts/list-leads-sqlite.mjs          # таблица заявок из .data/leads.sqlite
   node scripts/list-leads-sqlite.mjs --json   # то же в JSON
   ```

   Если базы ещё нет, скрипт подскажет запустить сервер и отправить заявку.

2. **Через API:** `GET http://localhost:5173/api/leads` (в `preview` — порт 4173) возвращает `{ ok: true, items: [...] }` — это тот же список, что прочитан из SQLite.

3. **Напрямую из базы** — любым SQLite-клиентом (например, DB Browser for SQLite) открыть `.data/leads.sqlite` и посмотреть таблицу `leads`.

Путь к базе можно переопределить переменными окружения `VIBE_LEADS_DB_DIR` и `VIBE_LEADS_DB_FILE` (например, чтобы принять тестовую заявку в отдельный файл).

### Повторная отправка и ошибки

- Повторная отправка одной и той же тестовой заявки — это две отдельные записи с разными `id`: приложение и база не ломаются.
- Если файл базы открыть не удалось (нет прав, путь занят) или запись не прошла, роут отвечает **503** с понятным сообщением «Не удалось сохранить заявку в локальное хранилище. Попробуйте ещё раз чуть позже.». Текст SQL-исключения наружу не отдаётся, заявка при этом не считается принятой (успеха на форме не будет).
- Некорректная заявка (например, невалидный email) получает **422** с ошибками у полей и в базу не попадает.

---

## CSV-выгрузка заявок

Заявки, отправленные через форму, лежат в локальной SQLite-базе `.data/leads.sqlite`. **Node.js-скрипт** читает именно эту базу и выгружает заявки в CSV — без браузера, без внешних зависимостей (используется встроенный `node:sqlite`).

### Что делает скрипт

```bash
node scripts/export-leads-csv-sqlite.mjs            # .data/leads.sqlite → vibe-venture-leads.csv
npm run export:csv                                   # то же самое
```

- **База по умолчанию:** `.data/leads.sqlite` (та же, в которую пишет форма). Путь можно переопределить аргументом или переменными `VIBE_LEADS_DB_DIR` / `VIBE_LEADS_DB_FILE`.
- **Файл по умолчанию:** `vibe-venture-leads.csv` в корне проекта. Можно указать свой вторым аргументом.
- **Порядок:** от старых заявок к новым. Флаг `--newest-first` переворачивает порядок.
- **Колонки CSV:** `id`, `name`, `email`, `project`, `stage`, `link`, `description`, `createdAt`, `status` — сначала данные заявки, потом служебные.
- **Пустая база — не ошибка:** скрипт создаёт CSV с одной строкой заголовка, печатает «Выгружено заявок: 0» и завершается с кодом 0. Если базы ещё нет — тоже пустой CSV с заголовком и подсказка отправить заявку через форму.

Кодировка — UTF-8 с BOM (чтобы Excel в Windows корректно открывал кириллицу), разделитель — `;`. Результат можно открыть в Excel двойным кликом.

### Пример CSV-файла

В проекте лежит готовый пример — результат работы того же скрипта на демо-базе из трёх заявок:

- `docs/examples/leads-example.csv` — сам пример CSV (открывается в Excel/текстовом редакторе);
- `docs/examples/leads-example.sqlite` — база, из которой он собран, чтобы пример можно было воспроизвести:

```bash
node scripts/export-leads-csv-sqlite.mjs docs/examples/leads-example.sqlite docs/examples/leads-example.csv
```

### macOS / Linux

```bash
# 1. выгрузить заявки из базы по умолчанию в vibe-venture-leads.csv
node scripts/export-leads-csv-sqlite.mjs

# 2. от своего файла базы и в свой CSV
node scripts/export-leads-csv-sqlite.mjs .data/leads.sqlite my-leads.csv

# 3. от новых заявок к старым
node scripts/export-leads-csv-sqlite.mjs --newest-first

# 4. другая база через переменные окружения
VIBE_LEADS_DB_DIR=/tmp/vibe VIBE_LEADS_DB_FILE=leads.sqlite \
  node scripts/export-leads-csv-sqlite.mjs
```

### Windows (PowerShell)

```powershell
# 1. выгрузить заявки из базы по умолчанию в vibe-venture-leads.csv
node scripts/export-leads-csv-sqlite.mjs

# 2. от своего файла базы и в свой CSV
node scripts/export-leads-csv-sqlite.mjs .data/leads.sqlite my-leads.csv

# 3. от новых заявок к старым
node scripts/export-leads-csv-sqlite.mjs --newest-first

# 4. другая база через переменные окружения
$env:VIBE_LEADS_DB_DIR = "$env:TEMP\vibe"
$env:VIBE_LEADS_DB_FILE = "leads.sqlite"
node scripts/export-leads-csv-sqlite.mjs
```

### Отдельная выгрузка из браузера и из JSON

- **Из приложения:** кнопка **«Скачать CSV»** в разделе «Мои заявки» собирает заявки текущего браузера (localStorage) и скачивает `vibe-venture-leads.csv`. Это другой источник данных — он не читает SQLite.
- **Из JSON (старый скрипт):** `node scripts/export-leads-csv.mjs [input.json] [output.csv]` — читает JSON-файл или переменную `VIBE_LEADS_JSON` и пишет CSV с теми же колонками. Полезно для переноса заявок между машинами.

---

## Проверка перед релизом

Матрица приёмки — в §6 `docs/LEGEND_AND_MVP.md`. Минимальный прогон перед фиксацией версии:

```bash
npm run lint
npm run test
npm run build
npm run test:e2e
```
