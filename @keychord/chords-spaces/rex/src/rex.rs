/// The Spaces add-on.
#[rex::module(swift = "SpacesModule")]
pub trait Spaces {
    /// Switches to the desktop `command` names: a number, `PREVIOUS` or `NEXT`.
    #[rex(main_actor)]
    async fn switch_space(&self, command: &str);
}
