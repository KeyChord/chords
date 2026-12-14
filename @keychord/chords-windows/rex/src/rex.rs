/// The Window add-on.
#[rex::module(swift = "WindowModule")]
pub trait Window {
    /// Moves the window to the Space `target` names (a number, `PREVIOUS` or `NEXT`).
    #[rex(main_actor)]
    async fn move_window_to_space(&self, bundle_id: Option<&str>, window_id: Option<i64>, target: &str);

    /// Focuses the next or previous window of the application.
    #[rex(main_actor)]
    async fn cycle_windows(&self, bundle_id: Option<&str>, direction: &str);

    /// Resizes, moves or otherwise acts on the window: `action` names the operation and `request` carries its JSON arguments.
    #[rex(main_actor)]
    async fn run_window_action(&self, bundle_id: Option<&str>, window_id: Option<i64>, action: &str, request: &str);
}
