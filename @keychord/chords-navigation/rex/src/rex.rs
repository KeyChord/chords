/// The Navigation add-on.
#[rex::module(swift = "NavigationModule")]
pub trait Navigation {
    /// Runs the navigation request `json` (an action and an optional index) in the app `bundleId`; resolves to its result.
    #[rex(main_actor)]
    async fn perform(&self, bundle_id: &str, json: &str) -> String;
}
