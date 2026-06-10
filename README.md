# ai-storage

`ai-storage` is a Node.js CLI package for managing team AI skills from a shared registry.

The npm package name is `ai-storage`; the installed CLI binary is `ai-storage`.

## Install

```bash
npm install -g ai-storage
```

For local development:

```bash
npm install
npm run build
node dist/index.js --help
```

## Remote Repository Format

```text
team-skills-repository/
├── registry.json
└── skills/
    ├── go-testing/
    │   ├── skill.md
    │   ├── meta.json
    │   └── examples/
    └── laravel-review/
        ├── skill.md
        └── meta.json
```

`registry.json`:

```json
{
  "skills": [
    {
      "name": "go-testing",
      "version": "1.0.0",
      "path": "skills/go-testing",
      "dependencies": ["laravel-review"]
    },
    {
      "name": "laravel-review",
      "version": "1.2.1",
      "path": "skills/laravel-review"
    }
  ]
}
```

`dependencies` is optional. When `ai-storage install go-testing` is executed, every
listed dependency is installed before `go-testing`. Dependencies are one-way:
installing `laravel-review` does not install `go-testing` unless
`laravel-review` declares it as its own dependency.

`meta.json`:

```json
{
  "name": "go-testing",
  "version": "1.0.0",
  "description": "Go testing assistant",
  "entry": "skill.md",
  "tags": ["go", "testing"]
}
```

## Configuration

Configure a public GitHub repository:

```bash
export AI_STORAGE_GITHUB_OWNER=your-org
export AI_STORAGE_GITHUB_REPO=team-skills-repository
export AI_STORAGE_GITHUB_REF=main
```

Or provide explicit URLs:

```bash
export AI_STORAGE_REGISTRY_URL=https://raw.githubusercontent.com/your-org/team-skills-repository/main/registry.json
export AI_STORAGE_ARCHIVE_URL=https://github.com/your-org/team-skills-repository/archive/refs/heads/main.zip
```

The MVP uses GitHub raw/archive downloads. It does not use the GitHub contents tree API and does not support private repository authentication yet.

## Commands

```bash
ai-storage list
ai-storage installed
ai-storage info go-testing
ai-storage install go-testing
ai-storage install go-testing laravel-review
ai-storage update go-testing
ai-storage update
ai-storage sync
ai-storage remove go-testing
```

Commands that read or change installed skills use a local `skills` directory.
If the current directory contains `./skills`, it is used automatically:

```bash
ai-storage install go-testing
```

If the current directory does not contain `./skills`, pass the target skills
directory explicitly:

```bash
ai-storage --path="./path_to_skills" install go-testing
ai-storage --path="./path_to_skills" sync
ai-storage --path="./path_to_skills" remove go-testing
```

Local state is stored next to the selected skills directory:

```text
project-or-scope/
├── skills/
└── skills.lock.json
```

## Logging

Logs are written to stderr and are controlled by `LOG_LEVEL`:

```bash
LOG_LEVEL=debug ai-storage install go-testing
LOG_LEVEL=warn ai-storage list
```

The global CLI flag `--verbose` enables debug logs for the current command:

```bash
ai-storage --verbose install go-testing
```

## Provider Extension

CLI commands call services, and services call the `SkillsStorageProvider` interface:

```ts
export interface SkillsStorageProvider {
  getRegistry(): Promise<Registry>;
  downloadSkill(skillName: string, destination: string): Promise<void>;
}
```

Future providers can support GitLab, S3, MinIO, or a custom registry server without changing the CLI command surface.

## Future Work

- Private GitHub repositories and auth tokens
- GitLab, S3, MinIO, and registry server providers
- Version pinning, for example `ai-storage install go-testing@1.2.0`
- Rollback and changelog support
- Search by tags
