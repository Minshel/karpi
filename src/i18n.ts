import type { LanguageCode } from './types';

export interface Translations {
  // TitleBar & Sidebar
  playerLabel: string;
  minimize: string;
  maximize: string;
  close: string;
  collapse: string;
  navHome: string;
  navInstances: string;
  navMods: string;
  navProfile: string;
  navSettings: string;

  // Home
  homeTitle: string;
  homeSubtitle: string;
  latestInstance: string;
  allInstances: string;
  play: string;
  noInstancesTitle: string;
  noInstancesSubtitle: string;
  goToInstances: string;
  msAccountCard: string;
  notLoggedIn: string;
  myInstancesCard: string;
  modsCatalogCard: string;

  // Instances
  instancesTitle: string;
  instancesSubtitle: string;
  createInstance: string;
  noInstancesEmpty: string;
  modsCountLabel: string;
  ramUnit: string;
  backToInstances: string;
  folderBtn: string;
  deleteBtn: string;
  installModsBtn: string;
  ramLabel: string;
  saveBtn: string;
  installedModsTitle: string;
  modsFolderEmpty: string;
  modalCreateTitle: string;
  nameLabel: string;
  mcVersionLabel: string;
  snapshotsLabel: string;
  loaderLabel: string;
  loaderVersionLabel: string;
  latestAuto: string;
  creatingBtn: string;

  // Mods
  modsTitle: string;
  modsSubtitle: string;
  instanceLabel: string;
  noInstancesOpt: string;
  combinedTab: string;
  searchPlaceholder: string;
  searchBtn: string;
  loadingPage: string;
  backToCatalog: string;
  loadingModPage: string;
  authorLabel: string;
  downloadsLabel: string;
  installBtn: string;
  installedBtn: string;
  targetInstanceBar: string;
  notSelected: string;
  tabDescription: string;
  tabGallery: string;
  tabVersions: string;
  noScreenshots: string;
  allVersionsOpt: string;
  allLoadersOpt: string;
  versionTypeLabel: string;
  allTypesOpt: string;
  matchInstanceBtn: string;
  noFilesForFilter: string;
  downloadBtn: string;
  downloadingBtn: string;
  pageLabel: string;
  ofLabel: string;
  totalLabel: string;
  prevBtn: string;
  nextBtn: string;

  // Profile
  profileTitle: string;
  profileSubtitle: string;
  licenseActive: string;
  refreshBtn: string;
  logoutBtn: string;
  loginPromptTitle: string;
  loginPromptDesc: string;
  loginBtn: string;
  waitingBrowser: string;

  // Settings
  settingsTitle: string;
  settingsSubtitle: string;
  instancesDirTitle: string;
  instancesDirDesc: string;
  browseBtn: string;
  migrateBtn: string;
  migratingBtn: string;
  defaultRamLabel: string;
  javaPathLabel: string;
  languageLabel: string;
  fontLabel: string;
  minimizeOnLaunchLabel: string;
  saveSettingsBtn: string;

  // Toasts
  gameLaunched: string;
  settingsSaved: string;
  migratedOk: string;
  pathUnchanged: string;
  migratingToast: string;
  sessionRefreshed: string;
  loggedOutToast: string;
  waitingMsBrowser: string;
  welcomeToast: string;
  instanceCreated: string;
  instanceDeleted: string;
  instanceSaved: string;
  createInstanceFirst: string;
  importMrpackBtn: string;
  exportMrpackBtn: string;
  mrpackImported: string;
  mrpackExported: string;
  resourcePacksTab: string;
  shadersTab: string;
  modsTabLabel: string;
  openSubfolderBtn: string;
  folderEmptyGeneric: string;
  themeColorTitle: string;
  presetOriginal: string;
  presetGreen: string;
  bgImageTitle: string;
  bgOpacityLabel: string;
  clearBtn: string;
  runningLabel: string;
  tabContent: string;
  tabLogs: string;
  searchProjectsPlaceholder: string;
  uploadFilesBtn: string;
  browseContentBtn: string;
  allFilterLabel: string;
  sortNameAsc: string;
  sortNameDesc: string;
  colProject: string;
  colVersion: string;
  colActions: string;
  neverPlayed: string;
  noLogsYet: string;
  logCopiedMsg: string;
  copyBtn: string;
  uploadedFileLabel: string;
  filesAddedMsg: string;
  elybyTabLabel: string;
  microsoftTabLabel: string;
  elybyAccountActive: string;
  elybyEmailPlaceholder: string;
  elybyPasswordPlaceholder: string;
  elybyLoginBtn: string;
  elybyDesc: string;
  skinSectionTitle: string;
  skinModelClassic: string;
  skinModelSlim: string;
  uploadSkinBtn: string;
  uploadingSkinBtn: string;
  skinUpdatedToast: string;
  capesSectionTitle: string;
  noCapeOption: string;
  noCapesAvailable: string;
  capeUpdatedToast: string;
  elybyManageSkinsBtn: string;
  elybySkinsHint: string;
  accountCardLabel: string;
  modpacksTab: string;
  favoritesSection: string;
  newFolderBtn: string;
  folderNamePlaceholder: string;
  createFolderConfirmBtn: string;
  emptyFolderDropHint: string;
  searchInstancesPlaceholder: string;
  sortRecent: string;
  sortMostMods: string;
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: {
    playerLabel: 'Player',
    minimize: 'Minimize',
    maximize: 'Maximize',
    close: 'Close',
    collapse: 'COLLAPSE',
    navHome: 'Home',
    navInstances: 'Instances',
    navMods: 'Mods',
    navProfile: 'Profile',
    navSettings: 'Settings',

    homeTitle: 'Home',
    homeSubtitle: 'Minimalist Karpi launcher for Minecraft',
    latestInstance: 'LATEST INSTANCE',
    allInstances: 'All Instances',
    play: 'Play',
    noInstancesTitle: 'No instances yet',
    noInstancesSubtitle: 'Create your first instance with any Minecraft version and mod loader',
    goToInstances: 'Go to Instances',
    msAccountCard: 'MICROSOFT ACCOUNT',
    notLoggedIn: 'Not signed in',
    myInstancesCard: 'INSTANCES',
    modsCatalogCard: 'MODS CATALOG',

    instancesTitle: 'Instances',
    instancesSubtitle: 'Click an instance to configure it or install mods',
    createInstance: 'Create Instance',
    noInstancesEmpty: 'No instances yet. Click "Create Instance" to get started!',
    modsCountLabel: 'Mods',
    ramUnit: 'GB',
    backToInstances: 'All Instances',
    folderBtn: 'Folder',
    deleteBtn: 'Delete',
    installModsBtn: 'Install Mods',
    ramLabel: 'RAM',
    saveBtn: 'Save',
    installedModsTitle: 'INSTALLED MODS',
    modsFolderEmpty: 'The mods folder is empty. Click "Install Mods" above!',
    modalCreateTitle: 'Create Instance',
    nameLabel: 'Name',
    mcVersionLabel: 'MC Version',
    snapshotsLabel: 'Snapshots',
    loaderLabel: 'Loader',
    loaderVersionLabel: 'Loader Version',
    latestAuto: 'Latest (automatic)',
    creatingBtn: 'Creating...',

    modsTitle: 'Mods Catalog',
    modsSubtitle: 'Modrinth, CurseForge & Combined search',
    instanceLabel: 'Instance',
    noInstancesOpt: 'No instances',
    combinedTab: 'Combined',
    searchPlaceholder: 'Search mods (sodium, create, jei)...',
    searchBtn: 'Search',
    loadingPage: 'Loading page',
    backToCatalog: 'Back to catalog',
    loadingModPage: 'Loading mod page...',
    authorLabel: 'Author',
    downloadsLabel: 'Downloads',
    installBtn: 'Install',
    installedBtn: 'Installed',
    targetInstanceBar: 'Target instance',
    notSelected: 'None selected',
    tabDescription: 'Description',
    tabGallery: 'Gallery',
    tabVersions: 'Versions',
    noScreenshots: 'No screenshots in gallery.',
    allVersionsOpt: 'All versions',
    allLoadersOpt: 'All loaders',
    versionTypeLabel: 'Type',
    allTypesOpt: 'All types',
    matchInstanceBtn: 'Match instance',
    noFilesForFilter: 'No files match the selected filters.',
    downloadBtn: 'Download',
    downloadingBtn: 'Downloading...',
    pageLabel: 'Page',
    ofLabel: 'of',
    totalLabel: 'total',
    prevBtn: 'Prev',
    nextBtn: 'Next',

    profileTitle: 'Game Profile',
    profileSubtitle: 'Official Minecraft login via Microsoft / Xbox Live',
    licenseActive: 'MINECRAFT LICENSE ACTIVE',
    refreshBtn: 'Refresh',
    logoutBtn: 'Sign Out',
    loginPromptTitle: 'Sign in with your Xbox / Microsoft account',
    loginPromptDesc:
      'Your browser will open the official Microsoft sign-in page. Once confirmed, Karpi will fetch your profile, skin, and launch token.',
    loginBtn: 'Sign in with Microsoft',
    waitingBrowser: 'Waiting for browser sign-in...',

    settingsTitle: 'Karpi Settings',
    settingsSubtitle: 'Instances directory, Java configuration, and language',
    instancesDirTitle: 'Instances Directory',
    instancesDirDesc:
      'Changing this path will automatically move all instances, mods, and assets to the new folder.',
    browseBtn: 'Browse',
    migrateBtn: 'Move',
    migratingBtn: 'Moving...',
    defaultRamLabel: 'Default Memory (RAM)',
    javaPathLabel: 'Java Path (java.exe)',
    languageLabel: 'Interface Language',
    fontLabel: 'Font',
    minimizeOnLaunchLabel: 'Minimize Karpi when launching Minecraft',
    saveSettingsBtn: 'Save Settings',

    gameLaunched: 'Minecraft launched!',
    settingsSaved: 'Settings saved',
    migratedOk: 'All instances and files moved successfully!',
    pathUnchanged: 'Path is unchanged',
    migratingToast: 'Moving instance files to new folder...',
    sessionRefreshed: 'Microsoft session refreshed',
    loggedOutToast: 'Signed out',
    waitingMsBrowser: 'Browser opened for Microsoft / Xbox sign-in...',
    welcomeToast: 'Welcome',
    instanceCreated: 'Instance created!',
    instanceDeleted: 'Instance deleted',
    instanceSaved: 'Instance settings saved',
    createInstanceFirst: 'Create an instance first',
    importMrpackBtn: 'Import .mrpack',
    exportMrpackBtn: 'Export .mrpack',
    mrpackImported: 'Modpack imported!',
    mrpackExported: 'Exported to .mrpack!',
    resourcePacksTab: 'Resource Packs',
    shadersTab: 'Shaders',
    modsTabLabel: 'Mods',
    openSubfolderBtn: 'Open Folder',
    folderEmptyGeneric: 'This folder is empty.',
    themeColorTitle: 'Theme & Accent Color (RGB / HEX)',
    presetOriginal: 'Original',
    presetGreen: 'Black-Green',
    bgImageTitle: 'Background Image (Translucent)',
    bgOpacityLabel: 'Opacity',
    clearBtn: 'Clear',
    runningLabel: 'Running',
    tabContent: 'Content',
    tabLogs: 'Logs',
    searchProjectsPlaceholder: 'Search projects...',
    uploadFilesBtn: 'Upload files',
    browseContentBtn: 'Browse content',
    allFilterLabel: 'All',
    sortNameAsc: 'Name (A-Z)',
    sortNameDesc: 'Name (Z-A)',
    colProject: 'Project',
    colVersion: 'Version',
    colActions: 'Actions',
    neverPlayed: 'Never',
    noLogsYet: 'No logs yet. Launch the instance to generate latest.log.',
    logCopiedMsg: 'Log copied!',
    copyBtn: 'Copy',
    uploadedFileLabel: 'Uploaded file',
    filesAddedMsg: 'file(s) added',
    elybyTabLabel: 'Ely.by (Non-licensed)',
    microsoftTabLabel: 'Microsoft (Licensed)',
    elybyAccountActive: 'ELY.BY ACCOUNT ACTIVE',
    elybyEmailPlaceholder: 'Email or username',
    elybyPasswordPlaceholder: 'Password',
    elybyLoginBtn: 'Sign in with Ely.by',
    elybyDesc: 'Sign in with your Ely.by account. Minecraft will launch with authlib-injector for Ely.by skins and servers.',
    skinSectionTitle: 'Skin',
    skinModelClassic: 'Classic (Steve)',
    skinModelSlim: 'Slim (Alex)',
    uploadSkinBtn: 'Upload PNG Skin',
    uploadingSkinBtn: 'Uploading...',
    skinUpdatedToast: 'Skin updated!',
    capesSectionTitle: 'Capes',
    noCapeOption: 'No cape',
    noCapesAvailable: 'No capes on this account yet.',
    capeUpdatedToast: 'Cape updated!',
    elybyManageSkinsBtn: 'Change Skin / Cape on Ely.by',
    elybySkinsHint: 'Ely.by skins and capes are managed in your Ely.by cabinet and loaded automatically via authlib-injector.',
    accountCardLabel: 'ACCOUNT',
    modpacksTab: 'Modpacks',
    favoritesSection: 'Favorites',
    newFolderBtn: 'New Folder',
    folderNamePlaceholder: 'Folder name...',
    createFolderConfirmBtn: 'Create Folder',
    emptyFolderDropHint: 'Drag instances or folders here',
    searchInstancesPlaceholder: 'Search instances...',
    sortRecent: 'Recently played',
    sortMostMods: 'Most mods',
  },

  ru: {
    playerLabel: 'Игрок',
    minimize: 'Свернуть',
    maximize: 'Развернуть',
    close: 'Закрыть',
    collapse: 'СВЕРНУТЬ',
    navHome: 'Главная',
    navInstances: 'Мои сборки',
    navMods: 'Моды',
    navProfile: 'Игровой профиль',
    navSettings: 'Настройки',

    homeTitle: 'Главная',
    homeSubtitle: 'Минималистичный лаунчер Karpi для Minecraft',
    latestInstance: 'ПОСЛЕДНЯЯ СБОРКА',
    allInstances: 'Все сборки',
    play: 'Играть',
    noInstancesTitle: 'У вас пока нет сборок',
    noInstancesSubtitle: 'Создайте первую сборку с нужным загрузчиком и версией Minecraft',
    goToInstances: 'Перейти к сборкам',
    msAccountCard: 'АККАУНТ MICROSOFT',
    notLoggedIn: 'Не выполнен вход',
    myInstancesCard: 'МОИ СБОРКИ',
    modsCatalogCard: 'КАТАЛОГ МОДОВ',

    instancesTitle: 'Мои сборки',
    instancesSubtitle: 'Нажмите на сборку, чтобы настроить её или установить моды',
    createInstance: 'Создать сборку',
    noInstancesEmpty: 'Сборок пока нет. Нажмите «Создать сборку», чтобы начать!',
    modsCountLabel: 'Модов',
    ramUnit: 'ГБ',
    backToInstances: 'Все сборки',
    folderBtn: 'Папка',
    deleteBtn: 'Удалить',
    installModsBtn: 'Установить моды',
    ramLabel: 'ОЗУ',
    saveBtn: 'Сохранить',
    installedModsTitle: 'УСТАНОВЛЕННЫЕ МОДЫ',
    modsFolderEmpty: 'В папке mods пока пусто. Нажмите «Установить моды» выше!',
    modalCreateTitle: 'Создать сборку',
    nameLabel: 'Название',
    mcVersionLabel: 'Версия MC',
    snapshotsLabel: 'Снапшоты',
    loaderLabel: 'Загрузчик',
    loaderVersionLabel: 'Версия загрузчика',
    latestAuto: 'Последняя автоматически',
    creatingBtn: 'Создание...',

    modsTitle: 'Каталог модов',
    modsSubtitle: 'Modrinth, CurseForge и совмещённый поиск',
    instanceLabel: 'Сборка',
    noInstancesOpt: 'Нет сборок',
    combinedTab: 'Совмещённая',
    searchPlaceholder: 'Поиск модов (sodium, create, jei)...',
    searchBtn: 'Найти',
    loadingPage: 'Загрузка страницы',
    backToCatalog: 'Назад к каталогу',
    loadingModPage: 'Загрузка страницы мода...',
    authorLabel: 'Автор',
    downloadsLabel: 'Скачиваний',
    installBtn: 'Установить',
    installedBtn: 'Установлено',
    targetInstanceBar: 'Целевая сборка',
    notSelected: 'Сборка не выбрана',
    tabDescription: 'Описание',
    tabGallery: 'Галерея',
    tabVersions: 'Версии',
    noScreenshots: 'У этого мода нет скриншотов в галерее.',
    allVersionsOpt: 'Все версии',
    allLoadersOpt: 'Все загрузчики',
    versionTypeLabel: 'Тип',
    allTypesOpt: 'Все типы',
    matchInstanceBtn: 'Под мою сборку',
    noFilesForFilter: 'Нет файлов под выбранные фильтры.',
    downloadBtn: 'Скачать',
    downloadingBtn: 'Загрузка...',
    pageLabel: 'Страница',
    ofLabel: 'из',
    totalLabel: 'всего',
    prevBtn: 'Назад',
    nextBtn: 'Вперёд',

    profileTitle: 'Игровой профиль',
    profileSubtitle: 'Официальный вход в лицензионный Minecraft через Microsoft / Xbox Live',
    licenseActive: 'ЛИЦЕНЗИЯ MINECRAFT АКТИВНА',
    refreshBtn: 'Обновить',
    logoutBtn: 'Выйти',
    loginPromptTitle: 'Войдите в свой Xbox / Microsoft аккаунт',
    loginPromptDesc:
      'Откроется браузер на официальной странице входа Microsoft. После подтверждения Karpi получит ваш профиль, скин и токен запуска.',
    loginBtn: 'Войти через Microsoft',
    waitingBrowser: 'Ожидание входа в браузере...',

    settingsTitle: 'Настройки Karpi',
    settingsSubtitle: 'Расположение сборок, параметры Java и язык',
    instancesDirTitle: 'Директория со сборками',
    instancesDirDesc:
      'При изменении пути все сборки, моды и ресурсы автоматически перенесутся в новую папку.',
    browseBtn: 'Обзор',
    migrateBtn: 'Перенести',
    migratingBtn: 'Перенос...',
    defaultRamLabel: 'Память по умолчанию (ОЗУ)',
    javaPathLabel: 'Путь к Java (java.exe)',
    languageLabel: 'Язык интерфейса',
    fontLabel: 'Шрифт',
    minimizeOnLaunchLabel: 'Сворачивать Karpi при запуске Minecraft',
    saveSettingsBtn: 'Сохранить настройки',

    gameLaunched: 'Minecraft запущен!',
    settingsSaved: 'Настройки сохранены',
    migratedOk: 'Все сборки и файлы успешно перенесены!',
    pathUnchanged: 'Путь не изменился',
    migratingToast: 'Перенос файлов сборок в новую папку...',
    sessionRefreshed: 'Сессия Microsoft обновлена',
    loggedOutToast: 'Вы вышли из аккаунта',
    waitingMsBrowser: 'Открыт браузер для входа в Microsoft / Xbox...',
    welcomeToast: 'Добро пожаловать',
    instanceCreated: 'Сборка создана!',
    instanceDeleted: 'Сборка удалена',
    instanceSaved: 'Параметры сборки сохранены',
    createInstanceFirst: 'Сначала создайте хотя бы одну сборку',
    importMrpackBtn: 'Импорт .mrpack',
    exportMrpackBtn: 'Экспорт .mrpack',
    mrpackImported: 'Сборка .mrpack импортирована!',
    mrpackExported: 'Сборка экспортирована в .mrpack!',
    resourcePacksTab: 'Ресурспаки',
    shadersTab: 'Шейдеры',
    modsTabLabel: 'Моды',
    openSubfolderBtn: 'Открыть папку',
    folderEmptyGeneric: 'В этой папке пока пусто.',
    themeColorTitle: 'Цвет интерфейса (RGB / HEX)',
    presetOriginal: 'Оригинал',
    presetGreen: 'Чёрно-зелёный',
    bgImageTitle: 'Фоновое изображение (полупрозрачное)',
    bgOpacityLabel: 'Прозрачность',
    clearBtn: 'Убрать',
    runningLabel: 'Запущено',
    tabContent: 'Контент',
    tabLogs: 'Логи',
    searchProjectsPlaceholder: 'Поиск проектов...',
    uploadFilesBtn: 'Загрузить файлы',
    browseContentBtn: 'Найти контент',
    allFilterLabel: 'Все',
    sortNameAsc: 'Название (А-Я)',
    sortNameDesc: 'Название (Я-А)',
    colProject: 'Проект',
    colVersion: 'Версия',
    colActions: 'Действия',
    neverPlayed: 'Никогда',
    noLogsYet: 'Логов пока нет. Запустите сборку, чтобы создать latest.log.',
    logCopiedMsg: 'Лог скопирован!',
    copyBtn: 'Копировать',
    uploadedFileLabel: 'Локальный файл',
    filesAddedMsg: 'файл(ов) добавлено',
    elybyTabLabel: 'Ely.by (Нелицензионный)',
    microsoftTabLabel: 'Microsoft (Лицензия)',
    elybyAccountActive: 'АККАУНТ ELY.BY АКТИВЕН',
    elybyEmailPlaceholder: 'Email или никнейм Ely.by',
    elybyPasswordPlaceholder: 'Пароль',
    elybyLoginBtn: 'Войти через Ely.by',
    elybyDesc: 'Вход через аккаунт Ely.by. Minecraft запустится с authlib-injector для отображения скинов и плащей Ely.by.',
    skinSectionTitle: 'Скин',
    skinModelClassic: 'Классический (Steve)',
    skinModelSlim: 'Тонкие руки (Alex)',
    uploadSkinBtn: 'Загрузить PNG скин',
    uploadingSkinBtn: 'Загрузка...',
    skinUpdatedToast: 'Скин обновлён!',
    capesSectionTitle: 'Плащи',
    noCapeOption: 'Без плаща',
    noCapesAvailable: 'На этом аккаунте пока нет плащей.',
    capeUpdatedToast: 'Плащ обновлён!',
    elybyManageSkinsBtn: 'Сменить скин / плащ на Ely.by',
    elybySkinsHint: 'Скины и плащи Ely.by настраиваются в личном кабинете Ely.by и автоматически подгружаются в игру через authlib-injector.',
    accountCardLabel: 'АККАУНТ',
    modpacksTab: 'Сборки',
    favoritesSection: 'Избранное',
    newFolderBtn: 'Новая папка',
    folderNamePlaceholder: 'Название папки...',
    createFolderConfirmBtn: 'Создать папку',
    emptyFolderDropHint: 'Перетащите сюда сборки или папки',
    searchInstancesPlaceholder: 'Поиск в моих сборках...',
    sortRecent: 'Недавно запускали',
    sortMostMods: 'Больше модов',
  },

  fr: {
    playerLabel: 'Joueur',
    minimize: 'Réduire',
    maximize: 'Agrandir',
    close: 'Fermer',
    collapse: 'RÉDUIRE',
    navHome: 'Accueil',
    navInstances: 'Instances',
    navMods: 'Mods',
    navProfile: 'Profil',
    navSettings: 'Paramètres',

    homeTitle: 'Accueil',
    homeSubtitle: 'Lanceur minimaliste Karpi pour Minecraft',
    latestInstance: 'DERNIÈRE INSTANCE',
    allInstances: 'Toutes les instances',
    play: 'Jouer',
    noInstancesTitle: 'Aucune instance',
    noInstancesSubtitle: 'Créez votre première instance avec la version et le loader souhaités',
    goToInstances: 'Voir les instances',
    msAccountCard: 'COMPTE MICROSOFT',
    notLoggedIn: 'Non connecté',
    myInstancesCard: 'INSTANCES',
    modsCatalogCard: 'CATALOGUE DE MODS',

    instancesTitle: 'Instances',
    instancesSubtitle: 'Cliquez sur une instance pour la configurer ou installer des mods',
    createInstance: 'Créer une instance',
    noInstancesEmpty: 'Aucune instance. Cliquez sur « Créer une instance » !',
    modsCountLabel: 'Mods',
    ramUnit: 'Go',
    backToInstances: 'Toutes les instances',
    folderBtn: 'Dossier',
    deleteBtn: 'Supprimer',
    installModsBtn: 'Installer des mods',
    ramLabel: 'RAM',
    saveBtn: 'Enregistrer',
    installedModsTitle: 'MODS INSTALLÉS',
    modsFolderEmpty: 'Le dossier mods est vide. Cliquez sur « Installer des mods » !',
    modalCreateTitle: 'Créer une instance',
    nameLabel: 'Nom',
    mcVersionLabel: 'Version MC',
    snapshotsLabel: 'Snapshots',
    loaderLabel: 'Loader',
    loaderVersionLabel: 'Version du loader',
    latestAuto: 'Dernière (automatique)',
    creatingBtn: 'Création...',

    modsTitle: 'Catalogue de mods',
    modsSubtitle: 'Modrinth, CurseForge et recherche combinée',
    instanceLabel: 'Instance',
    noInstancesOpt: 'Aucune instance',
    combinedTab: 'Combiné',
    searchPlaceholder: 'Rechercher des mods (sodium, create, jei)...',
    searchBtn: 'Chercher',
    loadingPage: 'Chargement de la page',
    backToCatalog: 'Retour au catalogue',
    loadingModPage: 'Chargement du mod...',
    authorLabel: 'Auteur',
    downloadsLabel: 'Téléchargements',
    installBtn: 'Installer',
    installedBtn: 'Installé',
    targetInstanceBar: 'Instance cible',
    notSelected: 'Aucune sélectionnée',
    tabDescription: 'Description',
    tabGallery: 'Galerie',
    tabVersions: 'Versions',
    noScreenshots: 'Aucune capture dans la galerie.',
    allVersionsOpt: 'Toutes les versions',
    allLoadersOpt: 'Tous les loaders',
    versionTypeLabel: 'Type',
    allTypesOpt: 'Tous les types',
    matchInstanceBtn: 'Pour mon instance',
    noFilesForFilter: 'Aucun fichier pour ces filtres.',
    downloadBtn: 'Télécharger',
    downloadingBtn: 'Téléchargement...',
    pageLabel: 'Page',
    ofLabel: 'sur',
    totalLabel: 'total',
    prevBtn: 'Précédent',
    nextBtn: 'Suivant',

    profileTitle: 'Profil de jeu',
    profileSubtitle: 'Connexion officielle Minecraft via Microsoft / Xbox Live',
    licenseActive: 'LICENCE MINECRAFT ACTIVE',
    refreshBtn: 'Actualiser',
    logoutBtn: 'Déconnexion',
    loginPromptTitle: 'Connectez-vous avec votre compte Xbox / Microsoft',
    loginPromptDesc:
      'Votre navigateur ouvrira la page officielle Microsoft. Une fois validé, Karpi récupérera votre profil et votre skin.',
    loginBtn: 'Se connecter avec Microsoft',
    waitingBrowser: 'En attente du navigateur...',

    settingsTitle: 'Paramètres Karpi',
    settingsSubtitle: 'Dossier des instances, Java et langue',
    instancesDirTitle: 'Dossier des instances',
    instancesDirDesc:
      'En changeant ce chemin, toutes vos instances et mods seront déplacés automatiquement.',
    browseBtn: 'Parcourir',
    migrateBtn: 'Déplacer',
    migratingBtn: 'Déplacement...',
    defaultRamLabel: 'Mémoire par défaut (RAM)',
    javaPathLabel: 'Chemin Java (java.exe)',
    languageLabel: 'Langue de l’interface',
    fontLabel: 'Police',
    minimizeOnLaunchLabel: 'Réduire Karpi au lancement de Minecraft',
    saveSettingsBtn: 'Enregistrer',

    gameLaunched: 'Minecraft lancé !',
    settingsSaved: 'Paramètres enregistrés',
    migratedOk: 'Tous les fichiers ont été déplacés !',
    pathUnchanged: 'Chemin inchangé',
    migratingToast: 'Déplacement des fichiers...',
    sessionRefreshed: 'Session Microsoft actualisée',
    loggedOutToast: 'Déconnecté',
    waitingMsBrowser: 'Navigateur ouvert pour la connexion Microsoft...',
    welcomeToast: 'Bienvenue',
    instanceCreated: 'Instance créée !',
    instanceDeleted: 'Instance supprimée',
    instanceSaved: 'Paramètres enregistrés',
    createInstanceFirst: 'Créez d’abord une instance',
    importMrpackBtn: 'Importer .mrpack',
    exportMrpackBtn: 'Exporter .mrpack',
    mrpackImported: 'Modpack importé !',
    mrpackExported: 'Exporté en .mrpack !',
    resourcePacksTab: 'Packs de ressources',
    shadersTab: 'Shaders',
    modsTabLabel: 'Mods',
    openSubfolderBtn: 'Ouvrir le dossier',
    folderEmptyGeneric: 'Ce dossier est vide.',
    themeColorTitle: 'Couleur d’accent (RGB / HEX)',
    presetOriginal: 'Original',
    presetGreen: 'Noir-Vert',
    bgImageTitle: 'Image de fond (translucide)',
    bgOpacityLabel: 'Opacité',
    clearBtn: 'Effacer',
    runningLabel: 'En cours',
    tabContent: 'Contenu',
    tabLogs: 'Journaux',
    searchProjectsPlaceholder: 'Rechercher des projets...',
    uploadFilesBtn: 'Importer',
    browseContentBtn: 'Parcourir',
    allFilterLabel: 'Tous',
    sortNameAsc: 'Nom (A-Z)',
    sortNameDesc: 'Nom (Z-A)',
    colProject: 'Projet',
    colVersion: 'Version',
    colActions: 'Actions',
    neverPlayed: 'Jamais',
    noLogsYet: 'Aucun journal. Lancez l’instance pour générer latest.log.',
    logCopiedMsg: 'Journal copié !',
    copyBtn: 'Copier',
    uploadedFileLabel: 'Fichier importé',
    filesAddedMsg: 'fichier(s) ajouté(s)',
    elybyTabLabel: 'Ely.by (Non-officiel)',
    microsoftTabLabel: 'Microsoft (Officiel)',
    elybyAccountActive: 'COMPTE ELY.BY ACTIF',
    elybyEmailPlaceholder: 'E-mail ou pseudo',
    elybyPasswordPlaceholder: 'Mot de passe',
    elybyLoginBtn: 'Connexion Ely.by',
    elybyDesc: 'Connectez-vous avec Ely.by. Minecraft démarrera avec authlib-injector pour les skins et serveurs Ely.by.',
    skinSectionTitle: 'Skin',
    skinModelClassic: 'Classique (Steve)',
    skinModelSlim: 'Fin (Alex)',
    uploadSkinBtn: 'Importer un skin PNG',
    uploadingSkinBtn: 'Envoi...',
    skinUpdatedToast: 'Skin mis à jour !',
    capesSectionTitle: 'Capes',
    noCapeOption: 'Sans cape',
    noCapesAvailable: 'Aucune cape sur ce compte.',
    capeUpdatedToast: 'Cape mise à jour !',
    elybyManageSkinsBtn: 'Changer de skin / cape sur Ely.by',
    elybySkinsHint: 'Les skins et capes Ely.by se gèrent sur ely.by et se chargent automatiquement via authlib-injector.',
    accountCardLabel: 'COMPTE',
    modpacksTab: 'Modpacks',
    favoritesSection: 'Favoris',
    newFolderBtn: 'Nouveau dossier',
    folderNamePlaceholder: 'Nom du dossier...',
    createFolderConfirmBtn: 'Créer',
    emptyFolderDropHint: 'Glissez des instances ou dossiers ici',
    searchInstancesPlaceholder: 'Rechercher des instances...',
    sortRecent: 'Jouées récemment',
    sortMostMods: 'Plus de mods',
  },

  de: {
    playerLabel: 'Spieler',
    minimize: 'Minimieren',
    maximize: 'Maximieren',
    close: 'Schließen',
    collapse: 'EINKLAPPEN',
    navHome: 'Start',
    navInstances: 'Instanzen',
    navMods: 'Mods',
    navProfile: 'Profil',
    navSettings: 'Einstellungen',

    homeTitle: 'Start',
    homeSubtitle: 'Minimalistischer Karpi-Launcher für Minecraft',
    latestInstance: 'LETZTE INSTANZ',
    allInstances: 'Alle Instanzen',
    play: 'Spielen',
    noInstancesTitle: 'Keine Instanzen',
    noInstancesSubtitle: 'Erstelle deine erste Instanz mit Minecraft-Version und Mod-Loader',
    goToInstances: 'Zu den Instanzen',
    msAccountCard: 'MICROSOFT-KONTO',
    notLoggedIn: 'Nicht angemeldet',
    myInstancesCard: 'INSTANZEN',
    modsCatalogCard: 'MOD-KATALOG',

    instancesTitle: 'Instanzen',
    instancesSubtitle: 'Klicke auf eine Instanz, um sie zu verwalten oder Mods zu installieren',
    createInstance: 'Instanz erstellen',
    noInstancesEmpty: 'Noch keine Instanzen. Klicke auf „Instanz erstellen“!',
    modsCountLabel: 'Mods',
    ramUnit: 'GB',
    backToInstances: 'Alle Instanzen',
    folderBtn: 'Ordner',
    deleteBtn: 'Löschen',
    installModsBtn: 'Mods installieren',
    ramLabel: 'RAM',
    saveBtn: 'Speichern',
    installedModsTitle: 'INSTALLIERTE MODS',
    modsFolderEmpty: 'Der mods-Ordner ist leer. Klicke oben auf „Mods installieren“!',
    modalCreateTitle: 'Instanz erstellen',
    nameLabel: 'Name',
    mcVersionLabel: 'MC-Version',
    snapshotsLabel: 'Snapshots',
    loaderLabel: 'Loader',
    loaderVersionLabel: 'Loader-Version',
    latestAuto: 'Neueste (automatisch)',
    creatingBtn: 'Wird erstellt...',

    modsTitle: 'Mod-Katalog',
    modsSubtitle: 'Modrinth, CurseForge & kombinierte Suche',
    instanceLabel: 'Instanz',
    noInstancesOpt: 'Keine Instanzen',
    combinedTab: 'Kombiniert',
    searchPlaceholder: 'Mods suchen (sodium, create, jei)...',
    searchBtn: 'Suchen',
    loadingPage: 'Lade Seite',
    backToCatalog: 'Zurück zum Katalog',
    loadingModPage: 'Lade Mod-Seite...',
    authorLabel: 'Autor',
    downloadsLabel: 'Downloads',
    installBtn: 'Installieren',
    installedBtn: 'Installiert',
    targetInstanceBar: 'Ziel-Instanz',
    notSelected: 'Keine ausgewählt',
    tabDescription: 'Beschreibung',
    tabGallery: 'Galerie',
    tabVersions: 'Versionen',
    noScreenshots: 'Keine Screenshots in der Galerie.',
    allVersionsOpt: 'Alle Versionen',
    allLoadersOpt: 'Alle Loader',
    versionTypeLabel: 'Typ',
    allTypesOpt: 'Alle Typen',
    matchInstanceBtn: 'Passend zur Instanz',
    noFilesForFilter: 'Keine Dateien für diese Filter.',
    downloadBtn: 'Herunterladen',
    downloadingBtn: 'Lädt...',
    pageLabel: 'Seite',
    ofLabel: 'von',
    totalLabel: 'gesamt',
    prevBtn: 'Zurück',
    nextBtn: 'Weiter',

    profileTitle: 'Spielprofil',
    profileSubtitle: 'Offizieller Minecraft-Login über Microsoft / Xbox Live',
    licenseActive: 'MINECRAFT-LIZENZ AKTIV',
    refreshBtn: 'Aktualisieren',
    logoutBtn: 'Abmelden',
    loginPromptTitle: 'Mit Xbox / Microsoft-Konto anmelden',
    loginPromptDesc:
      'Dein Browser öffnet die offizielle Microsoft-Anmeldeseite. Danach lädt Karpi dein Profil, deinen Skin und dein Token.',
    loginBtn: 'Mit Microsoft anmelden',
    waitingBrowser: 'Warte auf Browser-Anmeldung...',

    settingsTitle: 'Karpi-Einstellungen',
    settingsSubtitle: 'Instanz-Ordner, Java und Sprache',
    instancesDirTitle: 'Instanz-Verzeichnis',
    instancesDirDesc:
      'Beim Ändern dieses Pfads werden alle Instanzen und Mods automatisch verschoben.',
    browseBtn: 'Durchsuchen',
    migrateBtn: 'Verschieben',
    migratingBtn: 'Verschiebe...',
    defaultRamLabel: 'Standard-RAM',
    javaPathLabel: 'Java-Pfad (java.exe)',
    languageLabel: 'Sprache',
    fontLabel: 'Schriftart',
    minimizeOnLaunchLabel: 'Karpi beim Start von Minecraft minimieren',
    saveSettingsBtn: 'Einstellungen speichern',

    gameLaunched: 'Minecraft gestartet!',
    settingsSaved: 'Einstellungen gespeichert',
    migratedOk: 'Alle Dateien erfolgreich verschoben!',
    pathUnchanged: 'Pfad unverändert',
    migratingToast: 'Verschiebe Instanz-Dateien...',
    sessionRefreshed: 'Microsoft-Sitzung aktualisiert',
    loggedOutToast: 'Abgemeldet',
    waitingMsBrowser: 'Browser für Microsoft-Anmeldung geöffnet...',
    welcomeToast: 'Willkommen',
    instanceCreated: 'Instanz erstellt!',
    instanceDeleted: 'Instanz gelöscht',
    instanceSaved: 'Einstellungen gespeichert',
    createInstanceFirst: 'Erstelle zuerst eine Instanz',
    importMrpackBtn: '.mrpack importieren',
    exportMrpackBtn: '.mrpack exportieren',
    mrpackImported: 'Modpack importiert!',
    mrpackExported: 'Als .mrpack exportiert!',
    resourcePacksTab: 'Ressourcenpakete',
    shadersTab: 'Shader',
    modsTabLabel: 'Mods',
    openSubfolderBtn: 'Ordner öffnen',
    folderEmptyGeneric: 'Dieser Ordner ist leer.',
    themeColorTitle: 'Akzentfarbe (RGB / HEX)',
    presetOriginal: 'Original',
    presetGreen: 'Schwarz-Grün',
    bgImageTitle: 'Hintergrundbild (transparent)',
    bgOpacityLabel: 'Deckkraft',
    clearBtn: 'Löschen',
    runningLabel: 'Läuft',
    tabContent: 'Inhalt',
    tabLogs: 'Logs',
    searchProjectsPlaceholder: 'Projekte suchen...',
    uploadFilesBtn: 'Hochladen',
    browseContentBtn: 'Durchsuchen',
    allFilterLabel: 'Alle',
    sortNameAsc: 'Name (A-Z)',
    sortNameDesc: 'Name (Z-A)',
    colProject: 'Projekt',
    colVersion: 'Version',
    colActions: 'Aktionen',
    neverPlayed: 'Nie',
    noLogsYet: 'Noch keine Logs. Starte die Instanz für latest.log.',
    logCopiedMsg: 'Log kopiert!',
    copyBtn: 'Kopieren',
    uploadedFileLabel: 'Lokale Datei',
    filesAddedMsg: 'Datei(en) hinzugefügt',
    elybyTabLabel: 'Ely.by (Ohne Lizenz)',
    microsoftTabLabel: 'Microsoft (Lizenz)',
    elybyAccountActive: 'ELY.BY-KONTO AKTIV',
    elybyEmailPlaceholder: 'E-Mail oder Benutzername',
    elybyPasswordPlaceholder: 'Passwort',
    elybyLoginBtn: 'Mit Ely.by anmelden',
    elybyDesc: 'Melde dich mit Ely.by an. Minecraft startet mit authlib-injector für Ely.by-Skins und Server.',
    skinSectionTitle: 'Skin',
    skinModelClassic: 'Klassisch (Steve)',
    skinModelSlim: 'Schmal (Alex)',
    uploadSkinBtn: 'PNG-Skin hochladen',
    uploadingSkinBtn: 'Lädt hoch...',
    skinUpdatedToast: 'Skin aktualisiert!',
    capesSectionTitle: 'Umhänge',
    noCapeOption: 'Kein Umhang',
    noCapesAvailable: 'Keine Umhänge auf diesem Konto.',
    capeUpdatedToast: 'Umhang aktualisiert!',
    elybyManageSkinsBtn: 'Skin / Umhang auf Ely.by ändern',
    elybySkinsHint: 'Ely.by-Skins und Umhänge werden auf ely.by verwaltet und automatisch über authlib-injector geladen.',
    accountCardLabel: 'KONTO',
    modpacksTab: 'Modpacks',
    favoritesSection: 'Favoriten',
    newFolderBtn: 'Neuer Ordner',
    folderNamePlaceholder: 'Ordnername...',
    createFolderConfirmBtn: 'Erstellen',
    emptyFolderDropHint: 'Instanzen oder Ordner hierher ziehen',
    searchInstancesPlaceholder: 'Instanzen suchen...',
    sortRecent: 'Zuletzt gespielt',
    sortMostMods: 'Meiste Mods',
  },

  es: {
    playerLabel: 'Jugador',
    minimize: 'Minimizar',
    maximize: 'Maximizar',
    close: 'Cerrar',
    collapse: 'CONTRAER',
    navHome: 'Inicio',
    navInstances: 'Instancias',
    navMods: 'Mods',
    navProfile: 'Perfil',
    navSettings: 'Ajustes',

    homeTitle: 'Inicio',
    homeSubtitle: 'Lanzador minimalista Karpi para Minecraft',
    latestInstance: 'ÚLTIMA INSTANCIA',
    allInstances: 'Todas las instancias',
    play: 'Jugar',
    noInstancesTitle: 'Sin instancias',
    noInstancesSubtitle: 'Crea tu primera instancia con la versión y el cargador que quieras',
    goToInstances: 'Ir a Instancias',
    msAccountCard: 'CUENTA MICROSOFT',
    notLoggedIn: 'Sin sesión',
    myInstancesCard: 'INSTANCIAS',
    modsCatalogCard: 'CATÁLOGO DE MODS',

    instancesTitle: 'Instancias',
    instancesSubtitle: 'Haz clic en una instancia para configurarla o instalar mods',
    createInstance: 'Crear instancia',
    noInstancesEmpty: 'Aún no hay instancias. ¡Haz clic en «Crear instancia»!',
    modsCountLabel: 'Mods',
    ramUnit: 'GB',
    backToInstances: 'Todas las instancias',
    folderBtn: 'Carpeta',
    deleteBtn: 'Eliminar',
    installModsBtn: 'Instalar mods',
    ramLabel: 'RAM',
    saveBtn: 'Guardar',
    installedModsTitle: 'MODS INSTALADOS',
    modsFolderEmpty: 'La carpeta mods está vacía. ¡Haz clic en «Instalar mods» arriba!',
    modalCreateTitle: 'Crear instancia',
    nameLabel: 'Nombre',
    mcVersionLabel: 'Versión MC',
    snapshotsLabel: 'Snapshots',
    loaderLabel: 'Cargador',
    loaderVersionLabel: 'Versión del cargador',
    latestAuto: 'Última (automático)',
    creatingBtn: 'Creando...',

    modsTitle: 'Catálogo de mods',
    modsSubtitle: 'Modrinth, CurseForge y búsqueda combinada',
    instanceLabel: 'Instancia',
    noInstancesOpt: 'Sin instancias',
    combinedTab: 'Combinada',
    searchPlaceholder: 'Buscar mods (sodium, create, jei)...',
    searchBtn: 'Buscar',
    loadingPage: 'Cargando página',
    backToCatalog: 'Volver al catálogo',
    loadingModPage: 'Cargando página del mod...',
    authorLabel: 'Autor',
    downloadsLabel: 'Descargas',
    installBtn: 'Instalar',
    installedBtn: 'Instalado',
    targetInstanceBar: 'Instancia destino',
    notSelected: 'Ninguna seleccionada',
    tabDescription: 'Descripción',
    tabGallery: 'Galería',
    tabVersions: 'Versiones',
    noScreenshots: 'No hay capturas en la galería.',
    allVersionsOpt: 'Todas las versiones',
    allLoadersOpt: 'Todos los cargadores',
    versionTypeLabel: 'Tipo',
    allTypesOpt: 'Todos los tipos',
    matchInstanceBtn: 'Para mi instancia',
    noFilesForFilter: 'No hay archivos para estos filtros.',
    downloadBtn: 'Descargar',
    downloadingBtn: 'Descargando...',
    pageLabel: 'Página',
    ofLabel: 'de',
    totalLabel: 'total',
    prevBtn: 'Anterior',
    nextBtn: 'Siguiente',

    profileTitle: 'Perfil de juego',
    profileSubtitle: 'Inicio de sesión oficial de Minecraft vía Microsoft / Xbox Live',
    licenseActive: 'LICENCIA DE MINECRAFT ACTIVA',
    refreshBtn: 'Actualizar',
    logoutBtn: 'Cerrar sesión',
    loginPromptTitle: 'Inicia sesión con tu cuenta Xbox / Microsoft',
    loginPromptDesc:
      'Se abrirá tu navegador en la página oficial de Microsoft. Al confirmar, Karpi obtendrá tu perfil, skin y token.',
    loginBtn: 'Iniciar sesión con Microsoft',
    waitingBrowser: 'Esperando inicio de sesión...',

    settingsTitle: 'Ajustes de Karpi',
    settingsSubtitle: 'Carpeta de instancias, Java e idioma',
    instancesDirTitle: 'Directorio de instancias',
    instancesDirDesc:
      'Al cambiar esta ruta, todas tus instancias y mods se moverán automáticamente a la nueva carpeta.',
    browseBtn: 'Examinar',
    migrateBtn: 'Mover',
    migratingBtn: 'Moviendo...',
    defaultRamLabel: 'Memoria predeterminada (RAM)',
    javaPathLabel: 'Ruta de Java (java.exe)',
    languageLabel: 'Idioma de la interfaz',
    fontLabel: 'Fuente',
    minimizeOnLaunchLabel: 'Minimizar Karpi al iniciar Minecraft',
    saveSettingsBtn: 'Guardar ajustes',

    gameLaunched: '¡Minecraft iniciado!',
    settingsSaved: 'Ajustes guardados',
    migratedOk: '¡Todos los archivos movidos con éxito!',
    pathUnchanged: 'La ruta no ha cambiado',
    migratingToast: 'Moviendo archivos a la nueva carpeta...',
    sessionRefreshed: 'Sesión de Microsoft actualizada',
    loggedOutToast: 'Sesión cerrada',
    waitingMsBrowser: 'Navegador abierto para iniciar sesión en Microsoft...',
    welcomeToast: 'Bienvenido',
    instanceCreated: '¡Instancia creada!',
    instanceDeleted: 'Instancia eliminada',
    instanceSaved: 'Ajustes guardados',
    createInstanceFirst: 'Crea primero una instancia',
    importMrpackBtn: 'Importar .mrpack',
    exportMrpackBtn: 'Exportar .mrpack',
    mrpackImported: '¡Modpack importado!',
    mrpackExported: '¡Exportado a .mrpack!',
    resourcePacksTab: 'Paquetes de recursos',
    shadersTab: 'Shaders',
    modsTabLabel: 'Mods',
    openSubfolderBtn: 'Abrir carpeta',
    folderEmptyGeneric: 'Esta carpeta está vacía.',
    themeColorTitle: 'Color de acento (RGB / HEX)',
    presetOriginal: 'Original',
    presetGreen: 'Negro-Verde',
    bgImageTitle: 'Imagen de fondo (translúcida)',
    bgOpacityLabel: 'Opacidad',
    clearBtn: 'Quitar',
    runningLabel: 'En ejecución',
    tabContent: 'Contenido',
    tabLogs: 'Registros',
    searchProjectsPlaceholder: 'Buscar proyectos...',
    uploadFilesBtn: 'Subir archivos',
    browseContentBtn: 'Explorar',
    allFilterLabel: 'Todos',
    sortNameAsc: 'Nombre (A-Z)',
    sortNameDesc: 'Nombre (Z-A)',
    colProject: 'Proyecto',
    colVersion: 'Versión',
    colActions: 'Acciones',
    neverPlayed: 'Nunca',
    noLogsYet: 'Aún no hay registros. Inicia la instancia para generar latest.log.',
    logCopiedMsg: '¡Registro copiado!',
    copyBtn: 'Copiar',
    uploadedFileLabel: 'Archivo subido',
    filesAddedMsg: 'archivo(s) añadido(s)',
    elybyTabLabel: 'Ely.by (No oficial)',
    microsoftTabLabel: 'Microsoft (Licencia)',
    elybyAccountActive: 'CUENTA ELY.BY ACTIVA',
    elybyEmailPlaceholder: 'Correo o usuario',
    elybyPasswordPlaceholder: 'Contraseña',
    elybyLoginBtn: 'Entrar con Ely.by',
    elybyDesc: 'Inicia sesión con Ely.by. Minecraft se ejecutará con authlib-injector para skins y servidores de Ely.by.',
    skinSectionTitle: 'Skin',
    skinModelClassic: 'Clásico (Steve)',
    skinModelSlim: 'Delgado (Alex)',
    uploadSkinBtn: 'Subir skin PNG',
    uploadingSkinBtn: 'Subiendo...',
    skinUpdatedToast: '¡Skin actualizado!',
    capesSectionTitle: 'Capas',
    noCapeOption: 'Sin capa',
    noCapesAvailable: 'No hay capas en esta cuenta.',
    capeUpdatedToast: '¡Capa actualizada!',
    elybyManageSkinsBtn: 'Cambiar skin / capa en Ely.by',
    elybySkinsHint: 'Los skins y capas de Ely.by se gestionan en ely.by y se cargan automáticamente con authlib-injector.',
    accountCardLabel: 'CUENTA',
    modpacksTab: 'Modpacks',
    favoritesSection: 'Favoritos',
    newFolderBtn: 'Nueva carpeta',
    folderNamePlaceholder: 'Nombre de carpeta...',
    createFolderConfirmBtn: 'Crear',
    emptyFolderDropHint: 'Arrastra instancias o carpetas aquí',
    searchInstancesPlaceholder: 'Buscar instancias...',
    sortRecent: 'Jugadas recientemente',
    sortMostMods: 'Más mods',
  },
};

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Русский' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
];
