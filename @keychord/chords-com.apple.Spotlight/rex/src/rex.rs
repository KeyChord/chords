/// The Spotlight add-on.
#[rex::module(swift = "SpotlightModule")]
pub trait Spotlight {
    /// Whether this Mac has the Spotlight panel the launcher drives.
    #[rex(main_actor)]
    async fn is_supported(&self) -> bool;

    /// Whether the Spotlight panel is open.
    #[rex(main_actor)]
    async fn is_panel_open(&self) -> bool;

    /// Waits for the panel, then leaves any scoped view for the general search.
    #[rex(main_actor)]
    async fn prepare(&self, remaining_ms: f64) -> bool;

    /// Runs `query` from an empty search, so no result of an earlier query can count as its own,
    /// and waits until Spotlight has selected a result for it.
    #[rex(main_actor)]
    async fn search(&self, query: &str, remaining_ms: f64) -> String;

    /// Re-reads the panel right before Return is sent, and gives it the keyboard.
    #[rex(main_actor)]
    async fn focus(&self, query: &str) -> bool;

    /// Spotlight closes the panel once it has opened the selected result.
    #[rex(main_actor)]
    async fn await_closed(&self, remaining_ms: f64) -> bool;
}
