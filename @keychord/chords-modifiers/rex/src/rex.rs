/// The Keys add-on.
#[rex::module(swift = "KeysModule")]
pub trait Keys {
    /// Posts `shortcut` (for example `fn+cmd+v`) to the focused app, with Fn as a flag on both key events.
    #[rex(main_actor)]
    async fn tap_with_function_key(&self, shortcut: &str);
}
