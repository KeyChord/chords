/// The Whatsapp add-on.
#[rex::module(swift = "WhatsappModule")]
pub trait Whatsapp {
    /// Runs the WhatsApp steps in `json` (a JSON array of requests) in the app `bundleId`; resolves to its result.
    #[rex(main_actor)]
    async fn perform(&self, bundle_id: &str, json: &str) -> String;
}
