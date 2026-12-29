import { DEFAULT_UNIFIED_SETTINGS } from "@t3tools/contracts/settings";
import { useGT } from "gt-react";

import { useCopyToClipboard } from "../../hooks/useCopyToClipboard";
import { usePrimarySettings, useUpdatePrimarySettings } from "../../hooks/useSettings";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import { stackedThreadToast, toastManager } from "../ui/toast";
import {
  SettingResetButton,
  SettingsPageContainer,
  SettingsRow,
  SettingsSection,
} from "./settingsLayout";
import { useSearchableSetting } from "./settingsSearch";

const ORCHESTRATION_EVENTS_ENDPOINT_PATH = "/api/orchestration/events";

export function SafetySettingsPanel() {
  const gt = useGT();
  const setting = useSearchableSetting();
  const settings = usePrimarySettings();
  const updateSettings = useUpdatePrimarySettings();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    onCopy: () => {
      toastManager.add(
        stackedThreadToast({
          type: "success",
          title: gt`Event stream URL copied`,
        }),
      );
    },
    onError: (error) => {
      toastManager.add(
        stackedThreadToast({
          type: "error",
          title: gt`Could not copy event stream URL`,
          description: error.message,
        }),
      );
    },
  });

  const protectedPathsEnabled = settings.safety.protectedFilesystemPathsEnabled;

  return (
    <SettingsPageContainer>
      <SettingsSection title={gt`Filesystem`}>
        <SettingsRow
          {...setting("protected-paths")}
          description={gt`Skip OS-sensitive folders during browse and workspace scans.`}
          resetAction={
            protectedPathsEnabled !==
            DEFAULT_UNIFIED_SETTINGS.safety.protectedFilesystemPathsEnabled ? (
              <SettingResetButton
                ariaLabel={gt`Reset protected paths to default`}
                onClick={() =>
                  updateSettings({
                    safety: {
                      protectedFilesystemPathsEnabled:
                        DEFAULT_UNIFIED_SETTINGS.safety.protectedFilesystemPathsEnabled,
                    },
                  })
                }
              />
            ) : null
          }
          control={
            <Switch
              checked={protectedPathsEnabled}
              onCheckedChange={(checked) =>
                updateSettings({
                  safety: {
                    protectedFilesystemPathsEnabled: Boolean(checked),
                  },
                })
              }
              aria-label={gt`Protected paths`}
            />
          }
        />
      </SettingsSection>

      <SettingsSection title={gt`Diagnostics`}>
        <SettingsRow
          {...setting("event-stream")}
          description={gt`Authenticated read-only stream for debugging orchestration events.`}
          status={
            <span className="text-code-compact block break-all font-mono text-foreground">
              {ORCHESTRATION_EVENTS_ENDPOINT_PATH}
            </span>
          }
          control={
            <Button
              size="xs"
              variant="outline"
              onClick={() => copyToClipboard(ORCHESTRATION_EVENTS_ENDPOINT_PATH, undefined)}
            >
              {isCopied ? gt`Copied` : gt`Copy URL`}
            </Button>
          }
        />
      </SettingsSection>
    </SettingsPageContainer>
  );
}
