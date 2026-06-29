<script lang="ts">
  import type { Recommendation } from "./types";

  let { rec }: { rec: Recommendation } = $props();

  // Confidence → ERP status surface/text/border triplet.
  const STATUS: Record<string, { s: string; t: string; b: string }> = {
    high: { s: "var(--success-50)", t: "var(--success-700)", b: "var(--success-100)" },
    medium: { s: "var(--warning-50)", t: "var(--warning-700)", b: "var(--warning-100, #f5e2ae)" },
    low: { s: "var(--danger-50)", t: "var(--danger-700)", b: "var(--danger-100, #f8d3cd)" },
  };
  const st = $derived(STATUS[rec.confidence] ?? { s: "var(--surface-sunken)", t: "var(--ink-3)", b: "var(--border-default)" });
</script>

<div class="card">
  <div class="head">
    <h2>Recommendation</h2>
    <span class="badge" style="--s:{st.s}; --t:{st.t}; --b:{st.b}">{rec.confidence}</span>
  </div>
  <dl>
    <dt>Company</dt>
    <dd>{rec.company}</dd>
    <dt>Department</dt>
    <dd>{rec.dept_name} <span class="id">{rec.dept_id}</span></dd>
    <dt>Account</dt>
    <dd>{rec.acct_name} <span class="id">{rec.acct_id}</span></dd>
  </dl>
  {#if rec.reasoning}
    <p class="reasoning">{rec.reasoning}</p>
  {/if}
</div>

<style>
  .card {
    text-align: left;
    padding: 18px 20px;
    border: 1px solid var(--erp-line);
    border-radius: var(--radius-md);
    background: var(--surface-card);
    box-shadow: var(--shadow-xs);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .head h2 {
    margin: 0;
  }
  .badge {
    text-transform: uppercase;
    font-size: var(--text-2xs);
    font-weight: var(--weight-bold);
    letter-spacing: var(--tracking-caps);
    padding: 4px 10px;
    border-radius: var(--radius-pill);
    color: var(--t);
    border: 1px solid var(--b);
    background: var(--s);
  }
  dl {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 8px 18px;
    margin: 16px 0 0;
  }
  dt {
    color: var(--ink-mut);
    font-size: var(--text-2xs);
    font-weight: var(--weight-semibold);
    text-transform: uppercase;
    letter-spacing: var(--tracking-caps);
    align-self: center;
  }
  dd {
    margin: 0;
    color: var(--ink-1);
    font-weight: var(--weight-medium);
  }
  .id {
    font-family: var(--font-mono);
    font-size: var(--text-xs);
    color: var(--ink-mut);
  }
  .reasoning {
    margin-top: 16px;
    padding-top: 14px;
    border-top: 1px solid var(--erp-line-soft);
    color: var(--ink-3);
    line-height: 1.5;
  }
</style>
