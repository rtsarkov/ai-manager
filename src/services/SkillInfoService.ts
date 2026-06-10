import path from 'node:path';
import os from 'node:os';
import fs from 'fs-extra';
import type { SkillsStorageProvider } from '../providers/SkillsStorageProvider.js';
import type { SkillMeta } from '../types/skill-meta.js';
import { metaSchema } from '../validators/meta.schema.js';
import { validateWithSchema } from '../validators/validate.js';
import type { Logger } from '../utils/logger.js';

export class SkillInfoService {
  public constructor(
    private readonly provider: SkillsStorageProvider,
    private readonly logger: Logger
  ) {}

  public async getInfo(skillName: string): Promise<SkillMeta> {
    this.logger.debug('[SkillInfoService.getInfo] START', { skillName });
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-storage-info-'));
    const skillDir = path.join(tempDir, skillName);

    try {
      await this.provider.downloadSkill(skillName, skillDir);
      const metaPath = path.join(skillDir, 'meta.json');
      const payload: unknown = await fs.readJson(metaPath);
      const meta = validateWithSchema('meta.json', metaSchema, payload, metaPath, this.logger);
      this.logger.info('[SkillInfoService.getInfo] loaded skill info', {
        skillName,
        version: meta.version
      });
      return meta;
    } finally {
      await fs.remove(tempDir);
    }
  }
}
