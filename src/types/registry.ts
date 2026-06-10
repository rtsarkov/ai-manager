export interface RegistrySkill {
  name: string;
  version: string;
  path: string;
  dependencies?: string[];
}

export interface Registry {
  skills: RegistrySkill[];
}
