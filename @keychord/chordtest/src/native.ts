export const hostTriple = `${process.arch === "arm64" ? "aarch64" : "x86_64"}-apple-darwin`;

export function loadNativeAddon<T>(binary: string): T {
  const module = { exports: {} as T };
  process.dlopen(module, binary);
  return module.exports;
}
