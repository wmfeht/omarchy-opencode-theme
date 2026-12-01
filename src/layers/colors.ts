import { toVariant } from "../palette"
import { resolveThemeVariant, themeToCss } from "../resolver/resolve"
import { resolveThemeVariantV2, themeV2ToCss } from "../resolver/v2/resolve"
import { variantColors } from "../variant"
import { scope, type Layer } from "./layer"

// Resolves the Omarchy palette, as the chosen variant draws it, exactly as the app resolves a built-in theme, and
// overrides the same variables.
//
// The two surface pins are applied after that resolve. The v2 resolver skips its code and diff bridge when a theme
// sets `v2-background-bg-base` itself, which is how oc-2 keeps a hand-authored surface. These pins only name the
// window and the deep surface, so the bridge still aligns code blocks and diffs, and the pins then win.
export const colors: Layer = (theme, omarchyVariant) => {
  const dark = theme.mode === "dark"
  const variant = toVariant(variantColors(theme, omarchyVariant))
  const v1 = themeToCss(resolveThemeVariant(variant, dark))
  const v2 = themeV2ToCss({
    ...resolveThemeVariantV2({ ...variant, v2Overrides: undefined }, dark),
    ...variant.v2Overrides,
  })

  return `${scope(theme)} {\n  ${v1}\n  ${v2}\n}`
}
