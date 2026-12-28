/// The Monitor add-on.
#[rex::module(swift = "MonitorModule")]
pub trait Monitor {
    /// Moves the pointer and keyboard focus to the monitor `target` names: a number, `PREVIOUS`, `NEXT`, `LEFT`, `RIGHT`, `UP` or `DOWN`.
    #[rex(main_actor)]
    async fn focus_monitor(&self, target: &str);
}
