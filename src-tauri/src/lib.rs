mod auth;
mod config;
mod instances;
mod launcher;
mod mods;
mod mrpack;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            config::get_config,
            config::update_settings,
            config::pick_directory,
            config::pick_image_file,
            config::read_image_data_url,
            config::migrate_instances_dir,
            auth::login_microsoft,
            auth::login_elyby,
            auth::refresh_microsoft,
            auth::refresh_profile_data,
            auth::upload_minecraft_skin,
            auth::set_minecraft_skin_variant,
            auth::set_minecraft_cape,
            auth::fetch_texture_data_url,
            auth::logout_microsoft,
            instances::list_instances,
            instances::fetch_minecraft_versions,
            instances::fetch_loader_versions,
            instances::create_instance,
            instances::update_instance,
            instances::toggle_instance_favorite,
            instances::set_instance_folder,
            instances::list_instance_folders,
            instances::create_instance_folder,
            instances::move_instance_folder,
            instances::delete_instance_folder,
            instances::delete_instance,
            instances::open_instance_folder,
            instances::read_instance_log,
            instances::upload_instance_files,
            mods::search_mods,
            mods::get_mod_details,
            mods::install_mod_file,
            mods::quick_install_mod,
            mods::list_instance_mods,
            mods::toggle_instance_mod,
            mods::delete_instance_mod,
            mods::list_instance_content,
            mods::toggle_instance_content,
            mods::delete_instance_content,
            mods::open_instance_subfolder,
            launcher::launch_instance,
            launcher::get_running_instance,
            launcher::get_last_crash_report,
            launcher::open_external_url,
            mrpack::pick_mrpack_file,
            mrpack::import_mrpack,
            mrpack::install_catalog_modpack,
            mrpack::export_mrpack,
        ])
        .setup(|app| {
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}
