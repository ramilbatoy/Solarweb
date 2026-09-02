import path from "path";

/** Filesystem path to `asset/logoH.png` for @react-pdf/renderer Image. */
export function proposalLogoFilePath(): string {
  return path.join(process.cwd(), "asset", "logoH.png");
}
