import type { Registry } from '../types/registry.js';

export interface SkillsStorageProvider {
  getRegistry(): Promise<Registry>;
  downloadSkill(skillName: string, destination: string): Promise<void>;
}
