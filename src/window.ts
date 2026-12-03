import { Style, type Plugin } from "@opencode/plugin/gui"
import { Omarchy } from "./contract"
import type { declarations } from "./declarations"
import { restyleIcons } from "./icons"
import { layers } from "./layers"
import { settings } from "./settings"
import { clearTerminalBackground } from "./terminal"
import { DEFAULT_VARIANT, VARIANTS, type Variant } from "./variant"

// OpenCode 2.4.4 can put Settings in its own window. A declared plugin store is not opened with
// persistence sync, so a variant chosen there would restyle only that window. Every window of the
// desktop app shares an origin; this channel carries one theme's choice, and each other window
// applies it with the store's own update, which waits until that window's copy has loaded.
const VARIANTS_CHANNEL = "omarchy-opencode-theme.variants"

type Choice = { readonly theme: string; readonly variant: Variant | null }

const isVariant = (value: unknown): value is Variant =>
  typeof value === "string" && (VARIANTS as readonly string[]).includes(value)

const readChoice = (data: unknown): Choice | undefined => {
  if (!data || typeof data !== "object" || Array.isArray(data)) return

  const theme = "theme" in data ? data.theme : undefined
  const variant = "variant" in data ? data.variant : undefined

  if (typeof theme !== "string" || theme.length === 0) return
  if (variant !== null && !isVariant(variant)) return

  return { theme, variant }
}

export const setup: Plugin.Setup<typeof declarations> = (ctx) => {
  const restoreIcons = restyleIcons()
  const restoreTerminal = clearTerminalBackground()

  const omarchy = ctx.main(Omarchy)
  const prefs = ctx.stores.prefs
  const channel = typeof BroadcastChannel === "undefined" ? undefined : new BroadcastChannel(VARIANTS_CHANNEL)

  const apply = (choice: Choice) => {
    if (prefs.ready()) {
      const current = prefs.value.variants[choice.theme]
      const next = choice.variant ?? undefined

      if (current === next) return
    }

    prefs.update((draft) => {
      if (choice.variant === null) delete draft.variants[choice.theme]
      else draft.variants[choice.theme] = choice.variant
    })
  }

  channel?.addEventListener("message", (event) => {
    const choice = readChoice(event.data)

    if (choice) apply(choice)
  })

  // The variant is remembered per Omarchy theme, so switching themes brings back each one's choice.
  const variant = (): Variant => {
    const name = omarchy.state()?.name

    return (name && prefs.value.variants[name]) || DEFAULT_VARIANT
  }

  const choose = (next: Variant) => {
    const name = omarchy.state()?.name

    if (!name) return

    const choice: Choice = { theme: name, variant: next === DEFAULT_VARIANT ? null : next }

    apply(choice)
    channel?.postMessage(choice)
  }

  settings(ctx, omarchy.state, variant, choose)

  for (const layer of layers) {
    ctx.add(Style, () => {
      const theme = omarchy.state()

      if (!theme) return undefined

      try {
        return layer(theme, variant())
      } catch (cause) {
        console.warn("[omarchy-opencode-theme] layer failed", cause)

        return undefined
      }
    })
  }

  return () => {
    channel?.close()
    restoreIcons()
    restoreTerminal()
  }
}
