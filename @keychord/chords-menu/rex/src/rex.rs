/// Application menus, the menu bar, menu bar extras and media keys. Accessibility work runs on the
/// main actor.
#[rex::module(swift = "MenuModule")]
pub trait Menu {
    /// Presses a brightness or volume key (`BRIGHTNESS_UP`, `VOLUME_MUTE`, ...).
    #[rex(main_actor)]
    async fn press_media_key(&self, action: &str);

    /// Acts on a menu bar item selected by `scope`, `index` and `steps`; `focused_app_id` is the app the menu
    /// belongs to.
    #[rex(main_actor)]
    async fn run_menu_bar_action(
        &self,
        focused_app_id: Option<&str>,
        scope: &str,
        index: &str,
        steps: &str,
        click_type: &str,
    );

    /// Acts on a menu bar extra or system item.
    #[rex(main_actor)]
    async fn run_tray_action(&self, kind: &str, value: &str, action: &str);

    /// Drives an application's menu bar: `process_name`, else the app `focused_app_id` identifies, else
    /// the frontmost app.
    #[rex(main_actor)]
    async fn run_menu_action(
        &self,
        process_name: Option<&str>,
        focused_app_id: Option<&str>,
        action: &str,
        value: &str,
    );
}
