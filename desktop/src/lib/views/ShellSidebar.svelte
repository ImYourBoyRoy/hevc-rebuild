<!-- ./desktop/src/lib/views/ShellSidebar.svelte
     Application name and main navigation. The active library lives in the toolbar and the engine
     state in the status bar. Pure view: navigation is a route callback. -->
<script lang="ts">
  import { Clapperboard, History, Film, HelpCircle, Settings2, Video, Wrench } from "@lucide/svelte";
  import type { Environment, Page } from "../types.js";

  const primaryNavigation: { id: Page; label: string; icon: typeof Film; shortcut: string }[] = [
    { id: "library", label: "Library", icon: Film, shortcut: "Alt+1" },
    { id: "run", label: "Run", icon: Settings2, shortcut: "Alt+2" },
    { id: "youtube", label: "YouTube", icon: Video, shortcut: "Alt+3" },
  ];
  const utilityNavigation: { id: Page; label: string; icon: typeof Film; shortcut: string }[] = [
    { id: "settings", label: "Settings", icon: Wrench, shortcut: "Alt+4" },
    { id: "reports", label: "Reports", icon: History, shortcut: "Alt+5" },
    { id: "help", label: "Help", icon: HelpCircle, shortcut: "F8" },
  ];

  interface Props {
    environment: Environment | null;
    failedCount: number;
    navItemActive: (id: Page) => boolean;
    openPage: (page: Page) => void;
  }
  let { environment, failedCount, navItemActive, openPage }: Props = $props();
</script>

<aside class="sidebar">
  <div class="brand-lockup">
    <div class="brand-mark"><Clapperboard size={16} strokeWidth={2.2} /></div>
    <div><div class="brand-name" title={environment?.os.name ? `HEVC Rebuild Studio on ${environment.os.name} ${environment.os.version}`.trim() : "HEVC Rebuild Studio"}>HEVC <span>REBUILD</span></div></div>
  </div>

  <nav aria-label="Main navigation">
    {#each primaryNavigation as item (item.id)}
      {const Icon = $derived(item.icon)}
      <button class={["nav-item", { active: navItemActive(item.id) }]} onclick={() => openPage(item.id)} aria-label={item.label} title={`${item.label} (${item.shortcut})`} aria-current={navItemActive(item.id) ? "page" : undefined}>
        <Icon size={16} strokeWidth={1.9} /><span>{item.label}</span>
      </button>
    {/each}
    <div class="sidebar-separator" role="presentation"></div>
    {#each utilityNavigation as item (item.id)}
      {const Icon = $derived(item.icon)}
      <button class={["nav-item", { active: navItemActive(item.id) }]} onclick={() => openPage(item.id)} aria-label={item.label} title={`${item.label} (${item.shortcut})`} aria-current={navItemActive(item.id) ? "page" : undefined}>
        <Icon size={16} strokeWidth={1.9} /><span>{item.label}</span>
        {#if item.id === "reports" && failedCount}<span class="nav-count">{failedCount}</span>{/if}
      </button>
    {/each}
  </nav>

</aside>
