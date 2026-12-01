declare module "*/raycast.node" {
  const addon: {
    watch(): Promise<void>;
    unwatch(): Promise<void>;
    nextChange(remainingMs: number): Promise<string>;
    open(): Promise<void>;
    readState(): Promise<string>;
    setSearch(query: string, remainingMs: number): Promise<string>;
    navigateBack(previous: string, remainingMs: number): Promise<string>;
    activateSearch(query: string, remainingMs: number): Promise<string>;
  };
  export default addon;
}
