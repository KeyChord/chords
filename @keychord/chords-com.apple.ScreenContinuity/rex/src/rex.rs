/// The ScreenContinuity add-on.
#[rex::module(swift = "ScreenContinuityModule")]
pub trait ScreenContinuity {
    /// The mirrored iPhone screen's bounds, as JSON.
    #[rex(main_actor)]
    async fn get_screen_bounds(&self) -> String;

    /// Throws unless the mirrored iPhone screen still has the bounds in `request` (JSON).
    #[rex(main_actor)]
    async fn validate_screen_bounds(&self, request: &str);
}
