<script lang="ts">
  import CodeInvoice from "./lib/CodeInvoice.svelte";
  import CodeByHand from "./lib/CodeByHand.svelte";
  import ImportHistory from "./lib/ImportHistory.svelte";
  import KnowledgeBase from "./lib/KnowledgeBase.svelte";

  const tabs = [
    { id: "kb", label: "Knowledge base" },
    { id: "invoice", label: "Code an invoice (PDF)" },
    { id: "manual", label: "Code by hand" },
    { id: "import", label: "Import history (CSV)" },
  ] as const;

  let active = $state<(typeof tabs)[number]["id"]>("invoice");
</script>

<div class="app">
  <header class="titlebar">
    <span class="brand">Cobblestone OS</span>
    <span class="divider"></span>
    <span class="module">Invoice Coder</span>
  </header>

  <nav class="toolbar">
    {#each tabs as tab}
      <button class:on={active === tab.id} onclick={() => (active = tab.id)}>
        {tab.label}
      </button>
    {/each}
  </nav>

  <main class:wide={active === "kb"}>
    {#if active === "kb"}
      <KnowledgeBase />
    {:else if active === "invoice"}
      <CodeInvoice />
    {:else if active === "manual"}
      <CodeByHand />
    {:else}
      <ImportHistory />
    {/if}
  </main>
</div>

<style>
  .app {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  /* ERP titlebar — branded green chrome */
  .titlebar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 14px;
    height: 40px;
    padding: 0 18px;
    background: var(--navy-700);
    color: #fff;
    box-shadow: var(--shadow-xs);
  }
  .brand {
    font-weight: var(--weight-heavy, 800);
    font-size: var(--text-md);
    letter-spacing: 0.02em;
  }
  .divider {
    width: 1px;
    height: 18px;
    background: rgba(255, 255, 255, 0.28);
  }
  .module {
    font-weight: var(--weight-semibold);
    font-size: var(--text-sm);
    color: rgba(255, 255, 255, 0.86);
  }

  /* ERP toolbar — tab row */
  .toolbar {
    flex: none;
    display: flex;
    gap: 4px;
    padding: 7px 18px;
    background: var(--surface-card);
    border-bottom: 1px solid var(--erp-line);
    flex-wrap: wrap;
  }
  .toolbar button {
    height: 28px;
    padding: 0 12px;
    background: transparent;
    border: 1px solid transparent;
    color: var(--ink-mut);
    font: var(--weight-semibold) var(--text-sm) var(--font-sans);
    border-radius: var(--radius-sm);
  }
  .toolbar button:hover:not(.on) {
    background: var(--surface-hover);
    color: var(--ink-2);
    filter: none;
  }
  .toolbar button.on {
    background: var(--brand);
    color: #fff;
    box-shadow: var(--shadow-xs);
  }

  main {
    width: 100%;
    max-width: 680px;
    margin: 0 auto;
    box-sizing: border-box;
    padding: 28px 20px 64px;
    text-align: left;
    transition: max-width var(--dur-base) var(--ease-out);
  }
  main.wide {
    max-width: 1100px;
  }
</style>
