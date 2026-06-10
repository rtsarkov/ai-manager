import semver from 'semver';
import type { SkillsStorageProvider } from '../providers/SkillsStorageProvider.js';
import type { Registry, RegistrySkill } from '../types/registry.js';
import { SkillManagerError } from '../utils/errors.js';
import type { Logger } from '../utils/logger.js';

export class RegistryService {
  public constructor(
    private readonly provider: SkillsStorageProvider,
    private readonly logger: Logger
  ) {}

  public async loadRegistry(): Promise<Registry> {
    this.logger.debug('[RegistryService.loadRegistry] START');
    const registry = await this.provider.getRegistry();
    this.assertUniqueSkillNames(registry);
    this.assertDependencyReferences(registry);
    this.logger.info('[RegistryService.loadRegistry] registry ready', {
      skillCount: registry.skills.length
    });
    return registry;
  }

  public async listSkills(): Promise<RegistrySkill[]> {
    const registry = await this.loadRegistry();
    return [...registry.skills].sort((left, right) => left.name.localeCompare(right.name));
  }

  public async findSkill(skillName: string): Promise<RegistrySkill | undefined> {
    this.logger.debug('[RegistryService.findSkill] START', { skillName });
    const registry = await this.loadRegistry();
    const skill = registry.skills.find((item) => item.name === skillName);
    this.logger.debug('[RegistryService.findSkill] END', { skillName, found: Boolean(skill) });
    return skill;
  }

  public async requireSkill(skillName: string): Promise<RegistrySkill> {
    const skill = await this.findSkill(skillName);
    if (!skill) {
      this.logger.warn('[RegistryService.requireSkill] missing skill', { skillName });
      throw new SkillManagerError('SKILL_NOT_FOUND', `Skill not found: ${skillName}`);
    }

    return skill;
  }

  public isRemoteNewer(remoteVersion: string, localVersion: string): boolean {
    return semver.gt(remoteVersion, localVersion);
  }

  private assertUniqueSkillNames(registry: Registry): void {
    const seen = new Set<string>();
    for (const skill of registry.skills) {
      if (seen.has(skill.name)) {
        this.logger.warn('[RegistryService.assertUniqueSkillNames] duplicate skill', {
          skillName: skill.name
        });
        throw new SkillManagerError(
          'REGISTRY_DUPLICATE_SKILL',
          `Duplicate skill in registry: ${skill.name}`
        );
      }
      seen.add(skill.name);
    }
  }

  private assertDependencyReferences(registry: Registry): void {
    const skillNames = new Set(registry.skills.map((skill) => skill.name));
    for (const skill of registry.skills) {
      for (const dependencyName of skill.dependencies ?? []) {
        if (!skillNames.has(dependencyName)) {
          this.logger.warn('[RegistryService.assertDependencyReferences] missing dependency', {
            skillName: skill.name,
            dependencyName
          });
          throw new SkillManagerError(
            'SKILL_NOT_FOUND',
            `Missing skill dependency: ${skill.name} depends on ${dependencyName}`
          );
        }
      }
    }
  }
}
