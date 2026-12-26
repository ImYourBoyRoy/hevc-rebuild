<!-- ./desktop/src/lib/views/ShellStatusBar.svelte
     The window's status bar: engine state, what is queued and selected, what the app is doing now, and the
     version. Pure view; the engine item opens the tool settings. -->
<script lang="ts">
  import { ShieldCheck } from "@lucide/svelte";
  import { APP_VERSION } from "../app-version.js";

  interface Props {
    engineReady: boolean;
    engineChecking: boolean;
    engineDetail?: string;
    queuedCount: number;
    selectedCount: number;
    sizeLabel: string;
    activity: string;
    openToolSettings: () => unknown;
  }
  let { engineReady, engineChecking, engineDetail, queuedCount, selectedCount, sizeLabel, activity, openToolSettings }: Props = $props();
</script>

<footer class="status-bar" aria-label="Status">
  <button type="button" class="status-bar-item" title={engineDetail} onclick={openToolSettings}><span class={["connection-dot", { green: engineReady }]}></span>{engineReady ? "Engine ready" : engineChecking ? "Checking engine…" : "Setup required"}</button>
  <span class="status-bar-item">{queuedCount} queued{selectedCount ? ` · ${selectedCount} selected` : ""}{sizeLabel ? ` · ${sizeLabel}` : ""}</span>
  <span class="status-bar-activity" title={activity}>{activity}</span>
  <span class="status-bar-item status-bar-safety"><ShieldCheck size={13} aria-hidden="true" /> Originals protected</span>
  <span class="status-bar-item status-bar-version">v{APP_VERSION}</span>
</footer>
