/// The Application add-on.
#[rex::module(swift = "ApplicationModule")]
pub trait Application {
    /// Activates the next or previous application, starting from `bundleId` when it is given.
    #[rex(main_actor)]
    async fn cycle_application(&self, bundle_id: Option<&str>, direction: &str);

    /// Focuses the Dock item `index` (1 is the first), or moves it left or right.
    #[rex(main_actor)]
    async fn run_dock_item(&self, index: i64, action: &str);
}
