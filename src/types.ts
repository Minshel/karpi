export type NavTab =
  | 'home'
  | 'instances'
  | 'mods'
  | 'resourcepacks'
  | 'shaders'
  | 'profile'
  | 'settings';

export type ModSourceTab = 'modrinth' | 'curseforge' | 'combined';

export type LanguageCode = 'en' | 'ru' | 'fr' | 'de' | 'es';

export type ContentKind = 'mod' | 'modpack' | 'resourcepack' | 'shader';

export interface MinecraftCape {
  id: string;
  alias: string;
  url: string;
  state: string;
}

export interface MinecraftAccount {
  username: string;
  uuid: string;
  access_token: string;
  refresh_token: string;
  skin_url?: string | null;
  skin_variant?: string | null;
  capes?: MinecraftCape[];
  account_type?: 'microsoft' | 'elyby' | string;
  expires_at: number;
}

export interface LauncherConfig {
  instances_dir: string;
  default_ram_gb: number;
  java_path: string;
  curseforge_api_key: string;
  close_on_launch: boolean;
  language: LanguageCode;
  accent_color: string;
  background_image: string;
  background_opacity: number;
  account: MinecraftAccount | null;
}

export interface InstanceConfig {
  id: string;
  name: string;
  mc_version: string;
  loader: string;
  loader_version: string;
  ram_gb: number;
  jvm_args: string;
  created_at: number;
  last_played: number | null;
  mod_count: number;
  favorite?: boolean;
  folder?: string;
  icon_url?: string | null;
}

export interface InstanceFolder {
  id: string;
  name: string;
  parent_id?: string | null;
}

export interface McVersionEntry {
  id: string;
  type: string;
  url: string;
  releaseTime: string;
}

export interface ModItem {
  id: string;
  source: 'modrinth' | 'curseforge';
  slug: string;
  title: string;
  description: string;
  author: string;
  downloads: number;
  icon_url?: string | null;
  categories: string[];
}

export interface ModFileVersion {
  id: string;
  name: string;
  version_number: string;
  version_type?: 'release' | 'beta' | 'alpha' | string;
  game_versions: string[];
  loaders: string[];
  file_name: string;
  download_url: string;
  size_bytes: number;
}

export interface ModSearchPage {
  items: ModItem[];
  total_hits: number;
  page: number;
  page_size: number;
}

export interface ModGalleryImage {
  url: string;
  title?: string | null;
  description?: string | null;
}

export interface ModDetail {
  id: string;
  source: string;
  title: string;
  description: string;
  body: string;
  author: string;
  downloads: number;
  icon_url?: string | null;
  categories: string[];
  gallery: ModGalleryImage[];
  versions: ModFileVersion[];
}

export interface InstalledModFile {
  file_name: string;
  enabled: boolean;
  size_bytes: number;
  display_name?: string | null;
  author?: string | null;
  version?: string | null;
  icon_data_url?: string | null;
  project_key?: string | null;
}

export interface PendingCatalogOpen {
  instanceId: string;
  kind: ContentKind;
  projectKey?: string | null;
  query?: string | null;
}

export interface LaunchProgressEvent {
  instance_id: string;
  stage: string;
  progress: number;
}
