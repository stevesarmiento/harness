import { msg, T, useGT, useMessages } from "gt-react";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";

import type { MessageResolver } from "../i18n/messages";
import { useTheme } from "../hooks/useTheme";
import {
  ADDON_ICON_CLASS,
  ITEM_ICON_CLASS,
  type CommandPaletteSubmenuItem,
} from "./CommandPalette.logic";
import { stackedThreadToast, toastManager } from "./ui/toast";

export const APPEARANCE_OPTIONS = [
  { mode: "system", label: msg("System"), icon: MonitorIcon },
  { mode: "light", label: msg("Light"), icon: SunIcon },
  { mode: "dark", label: msg("Dark"), icon: MoonIcon },
] as const;

export function notifyThemeSaveFailure(m: MessageResolver): void {
  toastManager.add(
    stackedThreadToast({
      type: "error",
      title: m(msg("Couldn't save theme selection")),
      description: m(msg("Try again.")),
    }),
  );
}

// Fork: Forma has no theme library, so the palette only switches the appearance mode.
export function useCommandPaletteThemeItems() {
  const { theme: appearanceMode, setTheme: setAppearanceMode } = useTheme();
  const gt = useGT();
  const messages = useMessages();

  const changeAppearanceItem: CommandPaletteSubmenuItem = {
    kind: "submenu",
    value: "action:change-appearance",
    searchTerms: ["change appearance", "theme", "light", "dark", "system", "mode", "toggle"],
    title: gt`Change appearance`,
    icon: <MonitorIcon className={ITEM_ICON_CLASS} />,
    addonIcon: <MonitorIcon className={ADDON_ICON_CLASS} />,
    // Fork: `theme.select` opens this submenu now that the theme library is gone.
    shortcutCommand: "theme.select",
    groups: [
      {
        value: "appearance",
        label: gt`Change appearance`,
        items: APPEARANCE_OPTIONS.map(({ mode, label, icon: Icon }) => ({
          kind: "action",
          value: `appearance:${mode}`,
          title: messages(label),
          searchTerms: [messages(label), label, "appearance", "mode"],
          icon: <Icon className={ITEM_ICON_CLASS} />,
          titleTrailingContent:
            appearanceMode === mode ? (
              <span className="text-xs text-muted-foreground/70">
                <T context="the theme or mode in use now">Current</T>
              </span>
            ) : undefined,
          run: async () => {
            if (!setAppearanceMode(mode)) notifyThemeSaveFailure(messages);
          },
        })),
      },
    ],
  };

  return { changeAppearanceItem };
}
