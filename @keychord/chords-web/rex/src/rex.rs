/// The Web add-on.
#[rex::module(swift = "WebModule")]
pub trait Web {
    /// Runs `source` in the active tab of the frontmost Chromium-family browser.
    fn run_java_script(&self, source: &str);
}
