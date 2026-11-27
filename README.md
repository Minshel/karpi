<div align="center">
  <img src="src/assets/logo.png" alt="Karpi Launcher Logo" width="110" />
  <h1>Karpi Launcher</h1>
  <p><strong>Minimalist, fast, and customizable Minecraft launcher built with Rust, Tauri v2, and React.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Tauri-v2-24C8DB?style=flat-square&logo=tauri&logoColor=white" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/Rust-Backend-CE422B?style=flat-square&logo=rust&logoColor=white" alt="Rust" />
    <img src="https://img.shields.io/badge/React-TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React + TypeScript" />
    <img src="https://img.shields.io/badge/Platform-Windows/Linux/MacOS-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows" />
  </p>
</div>

---

## Features

- **All Major Mod Loaders** — Full native support for **Vanilla**, **Fabric**, **Quilt**, **NeoForge**, and **Forge** with automatic installer execution, manifest caching, and parallel multi-threaded asset downloads.
- **Modrinth & CurseForge Integration** — Built-in catalogs for **Mods**, **Resource Packs**, and **Shaders** with combined search, gallery previews, version filtering, and automatic recursive dependency installation.
- **Clean Instance Management** — Modrinth-inspired instance view showing mod icons, titles, authors, versions, quick enable/disable toggles, live logs viewer, and full **`.mrpack`** import/export.
- **Microsoft & Ely.by Accounts** — Sign in with your official **Microsoft / Xbox Live** account (OAuth2 PKCE) or **Ely.by** (with automatic `authlib-injector` setup).
- **Interactive 3D Skin & Cape Viewer** — Inspect your character in 3D, switch between **Classic (Steve)** and **Slim (Alex)** models, upload PNG skins, and equip/hide Mojang capes directly from the launcher.
- **Smart Crash Reporter** — Detects unexpected game exits and opens a dedicated crash report window with logs and one-click AI debug prompt copying.
- **Deep Customization & i18n** — Custom RGB/HEX accent colors with automatic contrast adaptation, dynamic window/taskbar icon tinting, translucent custom background images, and 5 languages (**English**, **Russian**, **French**, **German**, **Spanish**).
- **Single-Client Guard & Folder Migration** — Prevents duplicate launches on the same account and supports one-click cross-drive migration of your instances directory.

---

## Screenshots

### Home & Instances
| Home Dashboard | Instances Overview |
| :---: | :---: |
| ![Home Dashboard](docs/screenshots/home.png) | ![Instances Overview](docs/screenshots/instances.png) |

### Instance Content & Catalog
| Instance Content (Mods, Resource Packs, Shaders) | Mods Catalog (Modrinth + CurseForge) |
| :---: | :---: |
| ![Instance Content](docs/screenshots/instance-detail.png) | ![Mods Catalog](docs/screenshots/mods.png) |

### Profile & Settings
| 3D Skin & Account Profile | Customization & Settings |
| :---: | :---: |
| ![Game Profile](docs/screenshots/profile.png) | ![Karpi Settings](docs/screenshots/settings.png) |

##### If you’d like to have this same frog-themed launcher background, you can [download it](frogs.png).

---

### !Note: The launcher is still in an early, unpolished state and may contain quite a few bugs! If anything comes up, please submit a report in the [issues](https://github.com/Minshel/kapri/issues).

---

## Tech Stack

- **Backend**: Rust, Tauri v2, Tokio, Reqwest, Zip, Serde
- **Frontend**: React 19, TypeScript, Vite, Lucide Icons, `skinview3d` (WebGL)

---

## Development

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- **Windows** 10/11 (WebView2), **Linux** (WebKitGTK), or **macOS** (11+)

### Run in Development Mode
```bash
npm install
npm run tauri dev
```

### Build Production Binary
```bash
npm run build
npm run tauri build
```

---

<div align="center">
  <sub>Built with Rust & Tauri v2 • Karpi Launcher</sub>
</div>
