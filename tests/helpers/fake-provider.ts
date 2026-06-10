import fs from 'fs-extra';
import type { SkillsStorageProvider } from '../../src/providers/SkillsStorageProvider.js';
import type { Registry } from '../../src/types/registry.js';
import { SkillManagerError } from '../../src/utils/errors.js';

export class FakeStorageProvider implements SkillsStorageProvider {
  public constructor(
    private readonly registry: Registry,
    private readonly fixtureRoot: string
  ) {}

  public async getRegistry(): Promise<Registry> {
    return this.registry;
  }

  public async downloadSkill(skillName: string, destination: string): Promise<void> {
    const registrySkill = this.registry.skills.find((skill) => skill.name === skillName);
    const fixtureName = registrySkill?.path.split('/').filter(Boolean).at(-1) ?? skillName;
    const source = `${this.fixtureRoot}/${fixtureName}`;
    if (!(await fs.pathExists(source))) {
      throw new SkillManagerError('SKILL_NOT_FOUND', `Fixture skill not found: ${skillName}`);
    }

    await fs.copy(source, destination);
  }
}
