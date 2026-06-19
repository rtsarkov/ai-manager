# ai-storage

Короткая инструкция по использованию CLI для установки и обновления командных AI skills из общего GitHub-репозитория.

Пакет: `@rtsarkov/ai-storage`  
Команда после установки: `ai-storage`

## Установка

```bash
npm install -g @rtsarkov/ai-storage
```

Для локальной разработки в этом репозитории:

```bash
cd app
npm install
npm run build
node dist/index.js --help
```

## Настройка источника skills

Минимальный вариант - указать GitHub-репозиторий, где лежит `registry.json`:

```bash
export AI_STORAGE_GITHUB_OWNER=your-org
export AI_STORAGE_GITHUB_REPO=team-skills-repository
export AI_STORAGE_GITHUB_REF=main
```

Для приватного GitHub-репозитория добавьте токен:

```bash
export AI_STORAGE_GITHUB_TOKEN=ghp_xxx
```

Можно указать прямые URL:

```bash
export AI_STORAGE_REGISTRY_URL=https://raw.githubusercontent.com/your-org/team-skills-repository/main/registry.json
export AI_STORAGE_ARCHIVE_URL=https://github.com/your-org/team-skills-repository/archive/refs/heads/main.zip
```

Для публичных репозиториев CLI продолжает работать через обычные raw/archive URL. Если задан `AI_STORAGE_GITHUB_TOKEN`, `registry.json` и архив будут запрашиваться с авторизацией, поэтому можно работать и с приватными репозиториями.

## Куда ставятся skills

Команды, которые работают с локально установленными skills, используют папку `skills`.

Если в текущей директории уже есть `./skills`, путь можно не указывать:

```bash
ai-storage install go-testing
ai-storage sync
ai-storage installed
```

Если рядом нет `./skills`, укажите путь явно:

```bash
ai-storage --path="./path_to_skills" install go-testing
ai-storage --path="./path_to_skills" sync
ai-storage --path="./path_to_skills" remove go-testing
```

`skills.lock.json` создаётся рядом с выбранной папкой `skills`:

```text
project/
├── skills/
└── skills.lock.json
```

## Основные команды

```bash
ai-storage list                         # список skills из удалённого registry.json
ai-storage info go-testing              # информация о skill из удалённого источника
ai-storage install go-testing           # установить skill
ai-storage install go-testing php-review # установить несколько skills
ai-storage installed                    # список локально установленных skills
ai-storage update go-testing            # обновить один skill
ai-storage update                       # обновить все установленные skills
ai-storage sync                         # восстановить/сверить skills по skills.lock.json
ai-storage remove go-testing            # удалить локальный skill
```

Важно: `list` показывает данные из удалённого `registry.json`, а не из локальных `meta.json`. Если список выглядит старым, проверьте branch/ref, URL registry и пересборку установленного CLI.

`sync` - это не обычное обновление. Команда читает `skills.lock.json`, проверяет локальные папки и переустанавливает отсутствующие или повреждённые skills.

## Формат репозитория skills

```text
team-skills-repository/
├── registry.json
└── skills/
    ├── go-testing/
    │   ├── skill.md
    │   └── meta.json
    └── php-review/
        ├── skill.md
        └── meta.json
```

Пример `registry.json`:

```json
{
  "skills": [
    {
      "name": "go-testing",
      "version": "1.0.0",
      "path": "skills/go-testing",
      "dependencies": ["php-review"]
    }
  ]
}
```

Пример `meta.json`:

```json
{
  "name": "go-testing",
  "version": "1.0.0",
  "description": "Go testing assistant",
  "entry": "skill.md",
  "tags": ["go", "testing"]
}
```

`dependencies` необязательны. Если skill указывает зависимости, они будут установлены перед ним.

## Логи

```bash
ai-storage --verbose install go-testing
LOG_LEVEL=debug ai-storage install go-testing
LOG_LEVEL=warn ai-storage list
```
