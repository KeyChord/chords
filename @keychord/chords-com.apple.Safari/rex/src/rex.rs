/// The Safari add-on.
#[rex::module(swift = "SafariModule")]
pub trait Safari {
    /// Runs `source` in the current tab of Safari.
    fn run_java_script(&self, source: &str);

    /// Opens Safari Settings at its Developer pane.
    #[rex(main_actor)]
    async fn open_developer_settings(&self);

    /// Moves the selected tab one place `direction` (`LEFT` or `RIGHT`).
    #[rex(main_actor)]
    async fn move_tab(&self, direction: &str);

    /// Moves the selected tab group one place `direction` (`LEFT` or `RIGHT`).
    #[rex(main_actor)]
    async fn move_tab_group(&self, direction: &str);
}
