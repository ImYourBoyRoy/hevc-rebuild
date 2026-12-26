<!-- ./desktop/src/lib/SelectionLostNotice.svelte
     Shown when the last selected file left the queue by itself. An empty selection normally means the whole
     queue, so the start is blocked until the user chooses files again or accepts the whole queue. -->
<script lang="ts">
  import { AlertTriangle } from "@lucide/svelte";

  interface Props { busy: boolean; scope?: string; onUseAll: () => void }
  let { busy, scope = "the whole queue", onUseAll }: Props = $props();
</script>

<div class="inline-warning" role="status"><AlertTriangle size={17} /><div><strong>The files you selected are no longer waiting to run.</strong><span>Nothing will start until you select files again or choose {scope}.</span></div><button class="button secondary" type="button" disabled={busy} onclick={onUseAll}>Use {scope}</button></div>
