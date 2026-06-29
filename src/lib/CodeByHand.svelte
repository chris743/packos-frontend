<script lang="ts">
  import { recommend, searchVouchers, HttpError } from "./api";
  import type { Recommendation as Rec, SearchResult } from "./types";
  import Recommendation from "./Recommendation.svelte";

  let vendor = $state("");
  let description = $state("");
  let loading = $state(false);
  let error = $state("");
  let rec = $state<Rec | null>(null);
  let history = $state<SearchResult[]>([]);
  let historyVendor = $state("");

  function friendly(e: unknown): string {
    if (e instanceof HttpError) {
      if (e.status === 404) return "No history for this vendor yet.";
      return e.message;
    }
    return "Could not reach the server.";
  }

  // Live "historical codings" lookup as evidence behind the recommendation.
  // `description` is required by the endpoint but ignored, so we pass "".
  async function loadHistory() {
    const v = vendor.trim();
    if (!v) {
      history = [];
      historyVendor = "";
      return;
    }
    try {
      history = await searchVouchers(v, "");
      historyVendor = v;
    } catch {
      history = [];
    }
  }

  async function submit() {
    if (!vendor.trim()) return;
    error = "";
    rec = null;
    loading = true;
    try {
      rec = await recommend({ vendor_name: vendor.trim(), description });
      loadHistory();
    } catch (e) {
      error = friendly(e);
    } finally {
      loading = false;
    }
  }
</script>

<section>
  <p class="lead">No PDF? Enter the vendor and a description to get a coding from history.</p>

  <div class="form">
    <input placeholder="Vendor name" bind:value={vendor} onblur={loadHistory} />
    <input placeholder="Description" bind:value={description} />
    <button onclick={submit} disabled={loading || !vendor.trim()}>
      {loading ? "Thinking…" : "Get recommendation"}
    </button>
  </div>

  {#if error}<p class="error">{error}</p>{/if}
  {#if rec}<Recommendation {rec} />{/if}

  {#if history.length}
    <div class="history">
      <h3>Historical codings for "{historyVendor}"</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Company</th><th>Department</th><th>Account</th><th class="num">Freq</th></tr>
          </thead>
          <tbody>
            {#each history as row, i}
              <tr class:alt={i % 2 === 1}>
                <td>{row.company}</td>
                <td>{row.dept_name} <span class="id">{row.dept_id}</span></td>
                <td>{row.acct_name} <span class="id">{row.acct_id}</span></td>
                <td class="num">{row.frequency}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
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
  .form {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .history h3 {
    color: var(--text-h);
    font-size: var(--text-lg);
    margin: 0 0 8px;
  }
  .table-wrap {
    border: 1px solid var(--erp-line);
    border-radius: var(--radius-sm);
    overflow: hidden;
    background: var(--surface-card);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-sm);
  }
  th {
    text-align: left;
    padding: 8px 12px;
    background: var(--erp-head);
    color: var(--ink-mut);
    font: var(--weight-semibold) var(--text-2xs) / 1 var(--font-sans);
    text-transform: uppercase;
    letter-spacing: var(--tracking-caps);
    border-bottom: 1px solid var(--erp-line);
  }
  td {
    text-align: left;
    padding: 7px 12px;
    border-bottom: 1px solid var(--erp-line-soft);
    color: var(--ink-2);
  }
  tbody tr:last-child td {
    border-bottom: none;
  }
  tr.alt td {
    background: var(--erp-alt);
  }
  .num {
    text-align: right;
    font-family: var(--font-mono);
    font-feature-settings: 'tnum' 1, 'lnum' 1;
    color: var(--ink-1);
  }
  .id {
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--ink-mut);
  }
</style>
