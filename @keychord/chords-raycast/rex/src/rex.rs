/// What has the keyboard in Raycast. JavaScript gets it as a typed object.
#[derive(Debug, Clone, Default, PartialEq, rex::Record)]
pub struct RaycastState {
    /// Raycast's when it has the keyboard, otherwise the app in front.
    pub bundle_id: Option<String>,
    pub frontmost_bundle_id: Option<String>,
    pub role: Option<String>,
    pub placeholder: Option<String>,
    pub description: Option<String>,
    pub focused: bool,
    pub value: Option<String>,
    /// Whether Raycast has a window open. `None` when it could not be read.
    pub window_open: Option<bool>,
}

/// The Raycast add-on.
#[rex::module(swift = "RaycastModule")]
pub trait Raycast {
    #[rex(main_actor)]
    async fn watch(&self);

    #[rex(main_actor)]
    async fn unwatch(&self);

    #[rex(main_actor)]
    async fn next_change(&self, remaining_ms: f64) -> bool;

    #[rex(main_actor)]
    async fn open(&self);

    #[rex(main_actor)]
    async fn read_state(&self) -> RaycastState;

    #[rex(main_actor)]
    async fn set_search(&self, query: &str, remaining_ms: f64);

    /// The view's fingerprint, or nil without a view to leave.
    #[rex(main_actor)]
    async fn navigate_back(&self, previous: Option<&str>, remaining_ms: f64) -> Option<String>;

    #[rex(main_actor)]
    async fn activate_search(&self, query: &str, remaining_ms: f64);
}
