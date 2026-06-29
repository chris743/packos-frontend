<script lang="ts">
  import { uploadVouchers, HttpError } from "./api";

  const COLUMNS = [
    "voucherhdridx",
    "vendorname",
    "vendorid",
    "descr",
    "deptid",
    "deptname",
    "acctid",
    "acctname",
    "ascompanyname",
  ];

  let file = $state<File | null>(null);
  let loading = $state(false);
  let error = $state("");
  let toast = $state("");

  function onInput(e: Event) {
    error = "";
    toast = "";
    file = (e.target as HTMLInputElement).files?.[0] ?? null;
  }

  async function submit() {
    if (!file) return;
    error = "";
    toast = "";
    loading = true;
    try {
      const res = await uploadVouchers(file);
      toast = `${res.message} — ${res.inserted} rows inserted.`;
    } catch (e) {
      error = e instanceof HttpError ? e.message : "Could not reach the server.";
    } finally {
      loading = false;
    }
  }
</script>

<section>
  <p class="lead">Bulk-load historical vouchers from a CSV. This is the training data the recommender learns from.</p>

  <input type="file" accept=".csv,text/csv" onchange={onInput} />
  <button onclick={submit} disabled={!file || loading}>
    {loading ? "Uploading…" : "Import CSV"}
  </button>

  {#if toast}<p class="ok">{toast}</p>{/if}
  {#if error}<p class="error">{error}</p>{/if}

  <details>
    <summary>Required CSV columns</summary>
    <ul>
      {#each COLUMNS as c}<li><code>{c}</code></li>{/each}
    </ul>
  </details>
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
  .ok {
    color: var(--ok);
  }
  details {
    color: var(--text);
  }
  summary {
    cursor: pointer;
  }
  ul {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
    padding: 12px 0 0;
    margin: 0;
  }
</style>
