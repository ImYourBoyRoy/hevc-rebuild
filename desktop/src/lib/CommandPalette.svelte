<!-- ./desktop/src/lib/CommandPalette.svelte
     Ctrl+K: find any page, action or appearance by name and run it from the keyboard.
     The route builds the command list; matching lives in command-palette.ts. -->
<script lang="ts">
  import { Search } from "@lucide/svelte";
  import Modal from "./Modal.svelte";
  import { matchCommands, stepCommand, type PaletteCommand } from "./command-palette.js";

  interface Props { open: boolean; commands: PaletteCommand[]; onClose: () => void }
  let { open, commands, onClose }: Props = $props();

  let query = $state("");
  let list = $state<HTMLElement | null>(null);
  const matches = $derived(matchCommands(commands, query));
  /** The highlighted row: the first runnable match until the arrow keys or the pointer move it. */
  let active = $derived(stepCommand(matches, -1, 1));

  function move(step: 1 | -1) {
    active = stepCommand(matches, active, step);
    list?.querySelector(`#palette-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }
  function choose(command: PaletteCommand | undefined) {
    if (!command || command.disabled) return;
    onClose();
    void command.run();
  }
  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      choose(matches[active]);
    }
  }
</script>

{#if open}
  <Modal {open} class="command-palette" labelId="command-palette-title" closeOnBackdrop initialFocus=".command-palette-input" {onClose}>
    <h2 id="command-palette-title" class="sr-only">Find a command</h2>
    <label class="command-palette-field"><Search size={16} aria-hidden="true" /><input class="command-palette-input" type="text" role="combobox" aria-label="Find a command" aria-expanded="true" aria-controls="command-palette-list" aria-activedescendant={active >= 0 ? `palette-option-${active}` : undefined} autocomplete="off" spellcheck="false" placeholder="Type a command, page or appearance" bind:value={query} onkeydown={handleKeydown} /><kbd>Esc</kbd></label>
    <div class="command-palette-list" id="command-palette-list" role="listbox" aria-label="Commands" bind:this={list}>
      {#each matches as command, index (command.id)}
        <button type="button" role="option" tabindex="-1" id={`palette-option-${index}`} class={["command-palette-row", { active: index === active }]} aria-selected={index === active} disabled={command.disabled} onpointermove={() => (active = index)} onclick={() => choose(command)}>
          <span>{command.label}</span><small>{command.group}</small>{#if command.shortcut}<kbd>{command.shortcut}</kbd>{/if}
        </button>
      {:else}
        <p class="command-palette-empty">No command matches “{query}”.</p>
      {/each}
    </div>
  </Modal>
{/if}
