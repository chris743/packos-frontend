<script lang="ts">
  import { recommendFromInvoice, HttpError } from "./api";
  import type { Recommendation as Rec } from "./types";
  import Recommendation from "./Recommendation.svelte";

  let file = $state<File | null>(null);
  let dragging = $state(false);
  let loading = $state(false);
  let error = $state("");
  let rec = $state<Rec | null>(null);

  function pick(f: File | null | undefined) {
    error = "";
    rec = null;
    file = f ?? null;
  }

  function onInput(e: Event) {
    pick((e.target as HTMLInputElement).files?.[0]);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    pick(e.dataTransfer?.files?.[0]);
  }

  function friendly(e: unknown): string {
    if (e instanceof HttpError) {
      if (e.status === 415) return "Please upload a PDF.";
      if (e.status === 404) return "No history for this vendor yet.";
      if (e.status === 502 || e.status === 422) return "Couldn't read that invoice, try another file.";
      return e.message;
    }
    return "Could not reach the server.";
  }

  async function submit() {
    if (!file) return;
    error = "";
    rec = null;
    loading = true;
    try {
      rec = await recommendFromInvoice(file);
    } catch (e) {
      error = friendly(e);
    } finally {
      loading = false;
    }
  }
</script>

<section>
  <p class="lead">Upload a PDF invoice. Azure extracts the vendor and line items, then we recommend a coding.</p>

  <label
    class="drop"
    class:dragging
    ondragover={(e) => {
      e.preventDefault();
      dragging = true;
    }}
    ondragleave={() => (dragging = false)}
    ondrop={onDrop}
  >
    <input type="file" accept="application/pdf" onchange={onInput} hidden />
    {#if file}
      <strong>{file.name}</strong>
      <span class="muted">Click to choose a different file</span>
    {:else}
      <strong>Drop a PDF here</strong>
      <span class="muted">or click to browse</span>
    {/if}
  </label>

  <button onclick={submit} disabled={!file || loading}>
    {loading ? "Analyzing…" : "Code this invoice"}
  </button>

  {#if error}<p class="error">{error}</p>{/if}
  {#if rec}<Recommendation {rec} />{/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 16px;
    text-align: left;
  }
  .lead {
    color: var(--text);
  }
  .drop {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 40px 20px;
    border: 2px dashed var(--border);
    border-radius: 10px;
    cursor: pointer;
    text-align: center;
    transition: border-color 0.2s, background 0.2s;
  }
  .drop strong {
    color: var(--text-h);
  }
  .drop.dragging {
    border-color: var(--accent);
    background: var(--accent-bg);
  }
  .muted {
    color: var(--text);
    font-size: 14px;
  }
</style>
