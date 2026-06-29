<script lang="ts">
  import { searchVouchers, HttpError } from "./api";
  import type { SearchResult } from "./types";

  // Sortable columns. `value` extracts the cell text; `sort` the comparable key.
  // `flag` marks a cell for the warning highlight; `title` adds a header tooltip.
  type Col = {
    key: string;
    label: string;
    num?: boolean;
    title?: string;
    value: (r: SearchResult) => string;
    sort: (r: SearchResult) => string | number;
    flag?: (r: SearchResult) => boolean;
  };

  let term1 = $state("");
  let term2 = $state("");
  let results = $state<SearchResult[]>([]);
  let loadedTerms = $state(""); // human label of the query the results belong to
  let loading = $state(false);
  let error = $state("");

  let filter = $state(""); // client-side instant narrowing over loaded rows
  let sortKey = $state("frequency");
  let sortDir = $state<"asc" | "desc">("desc");
  let expanded = $state(new Set<string>());
  let multiOnly = $state(false); // show only vendors split across multiple companies

  // Per-vendor spread across the loaded results: which companies / how many
  // codings each vendor is invoiced to. Built from the full result set so the
  // counts reflect the vendor's true footprint, not the client-side filter.
  const vendorStats = $derived.by(() => {
    const m = new Map<string, { companies: Set<string>; codings: number; invoices: number }>();
    for (const r of results) {
      let s = m.get(r.vendor_name);
      if (!s) {
        s = { companies: new Set(), codings: 0, invoices: 0 };
        m.set(r.vendor_name, s);
      }
      s.companies.add(r.company);
      s.codings += 1;
      s.invoices += r.frequency;
    }
    return m;
  });

  const companyCount = (r: SearchResult) => vendorStats.get(r.vendor_name)?.companies.size ?? 1;
  const COLS: Col[] = [
    { key: "vendor", label: "Vendor", value: (r) => r.vendor_name, sort: (r) => r.vendor_name.toLowerCase() },
    {
      key: "companies",
      label: "Cos.",
      num: true,
      title: "Distinct companies this vendor's invoices are coded to. >1 is highlighted.",
      value: (r) => String(companyCount(r)),
      sort: (r) => companyCount(r),
      flag: (r) => companyCount(r) > 1,
    },
    { key: "company", label: "Company", value: (r) => r.company, sort: (r) => r.company.toLowerCase() },
    { key: "dept", label: "Department", value: (r) => `${r.dept_name} (${r.dept_id})`, sort: (r) => r.dept_name.toLowerCase() },
    { key: "acct", label: "Account", value: (r) => `${r.acct_name} (${r.acct_id})`, sort: (r) => r.acct_name.toLowerCase() },
    { key: "frequency", label: "Invoices", num: true, value: (r) => r.frequency.toLocaleString(), sort: (r) => r.frequency },
  ];

  // Backend now matches each term against ANY column and ANDs the terms together,
  // so one box searches everything and the second refines. Empty terms list all.
  async function run(a: string, b: string) {
    loading = true;
    error = "";
    try {
      results = await searchVouchers(a.trim(), b.trim());
      loadedTerms = [a.trim(), b.trim()].filter(Boolean).join(" + ");
    } catch (e) {
      error = e instanceof HttpError ? e.message : "Could not reach the server.";
      results = [];
    } finally {
      loading = false;
    }
  }

  // Debounced reaction; also fires once on mount with "" to list everything.
  $effect(() => {
    const a = term1;
    const b = term2;
    const timer = setTimeout(() => run(a, b), 250);
    return () => clearTimeout(timer);
  });

  // Full compound identity for a coding row. The backend groups by
  // company + dept + account (id AND name), and account ids are only unique
  // *within* a company — so the key must include every one of those fields,
  // or distinct rows collide and Svelte renders the wrong account. Joined with a
  // control char (U+0001) that cannot appear in the data, unlike a "|" separator.
  const codingKey = (r: SearchResult) =>
    [r.vendor_name, r.company, r.dept_id, r.dept_name, r.acct_id, r.acct_name].join(String.fromCharCode(1));

  function toggle(key: string) {
    const next = new Set(expanded);
    next.has(key) ? next.delete(key) : next.add(key);
    expanded = next;
  }

  function sortBy(key: string) {
    if (sortKey === key) {
      sortDir = sortDir === "asc" ? "desc" : "asc";
    } else {
      sortKey = key;
      sortDir = key === "frequency" ? "desc" : "asc";
    }
  }

  // Instant client-side filter across every cell + descriptions, then sort.
  const rows = $derived.by(() => {
    const q = filter.trim().toLowerCase();
    let out = results;
    if (q) {
      out = out.filter((r) =>
        [r.vendor_name, r.company, r.dept_name, r.dept_id, r.acct_name, r.acct_id, ...r.descriptions]
          .some((v) => v.toLowerCase().includes(q)),
      );
    }
    if (multiOnly) out = out.filter((r) => companyCount(r) > 1);
    const col = COLS.find((c) => c.key === sortKey) ?? COLS[0];
    const dir = sortDir === "asc" ? 1 : -1;
    return [...out].sort((a, b) => {
      const av = col.sort(a);
      const bv = col.sort(b);
      return av < bv ? -dir : av > bv ? dir : 0;
    });
  });

  const totalInvoices = $derived(results.reduce((n, r) => n + r.frequency, 0));
  const capped = $derived(results.length >= 50);
  const multiVendorCount = $derived([...vendorStats.values()].filter((s) => s.companies.size > 1).length);
</script>

<section>
  <p class="lead">
    Search across <strong>every field</strong> — vendor, company, department, account, description, or invoice #.
    The <strong>Cos.</strong> column flags vendors invoiced to more than one company; sort by it or use
    <strong>Multi-company only</strong> to audit coding. No exact match? Try a shorter or partial term.
  </p>

  <div class="search">
    <input placeholder="Search any field…" bind:value={term1} />
    <input placeholder="Refine (optional)…" bind:value={term2} />
  </div>

  <div class="toolbar">
    <input class="filter" placeholder="Filter these results…" bind:value={filter} />
    <button
      class="toggle"
      class:on={multiOnly}
      disabled={multiVendorCount === 0}
      title="Show only vendors whose invoices are coded to more than one company"
      onclick={() => (multiOnly = !multiOnly)}
    >
      Multi-company only{multiVendorCount ? ` (${multiVendorCount})` : ""}
    </button>
    <div class="meta">
      {#if loading}
        <span>Searching…</span>
      {:else if error}
        <span class="error">{error}</span>
      {:else}
        <span>{rows.length}{filter ? ` of ${results.length}` : ""} coding{rows.length === 1 ? "" : "s"} · {totalInvoices.toLocaleString()} invoices</span>
        {#if capped}<span class="cap"> · top 500 — refine to see more</span>{/if}
      {/if}
    </div>
  </div>

  {#if !loading && !error && results.length === 0}
    <div class="empty">
      {#if loadedTerms}
        <strong>No invoices match "{loadedTerms}".</strong>
        <span class="muted">Try a shorter or partial term to find similar invoices.</span>
      {:else}
        <strong>No history yet.</strong>
        <span class="muted">Import vouchers from the "Import history" tab to populate the knowledge base.</span>
      {/if}
    </div>
  {:else if !error}
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="expander" aria-label="expand"></th>
            {#each COLS as col}
              <th
                class:num={col.num}
                class:sorted={sortKey === col.key}
                title={col.title}
                onclick={() => sortBy(col.key)}
              >
                {col.label}
                {#if sortKey === col.key}<span class="arrow">{sortDir === "asc" ? "▲" : "▼"}</span>{/if}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each rows as row, i (codingKey(row))}
            {@const key = codingKey(row)}
            {@const open = expanded.has(key)}
            <tr class="row" class:open class:alt={i % 2 === 1} onclick={() => toggle(key)}>
              <td class="expander">{row.descriptions.length ? (open ? "▾" : "▸") : ""}</td>
              {#each COLS as col}
                <td class:num={col.num} class:flag={col.flag?.(row)}>{col.value(row)}</td>
              {/each}
            </tr>
            {#if open}
              <tr class="detail">
                <td></td>
                <td colspan={COLS.length}>
                  {#if row.descriptions.length}
                    <span class="desc-label">{row.descriptions.length} description{row.descriptions.length === 1 ? "" : "s"}:</span>
                    <ul class="descs">
                      {#each row.descriptions as d}<li>{d}</li>{/each}
                    </ul>
                  {:else}
                    <span class="muted">No descriptions on file.</span>
                  {/if}
                </td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: left;
  }
  .lead {
    color: var(--text);
    line-height: 1.5;
  }
  .lead strong {
    color: var(--text-h);
  }
  .search {
    display: grid;
    grid-template-columns: 2fr 1fr;
    gap: 8px;
  }
  .toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .filter {
    flex: 1 1 220px;
  }
  .toggle {
    flex: none;
    height: var(--control-h);
    padding: 0 12px;
    background: var(--surface-card);
    border: 1px solid var(--border-default);
    color: var(--ink-2);
    font: var(--weight-semibold) var(--text-sm) var(--font-sans);
    border-radius: var(--radius-sm);
  }
  .toggle:hover:not(:disabled) {
    border-color: var(--border-strong);
    background: var(--surface-hover);
    filter: none;
  }
  .toggle.on {
    background: var(--warning-50);
    border-color: var(--warning-100);
    color: var(--warning-700);
  }
  .meta {
    font-size: var(--text-sm);
    color: var(--text);
    white-space: nowrap;
  }
  .cap {
    color: var(--warn);
    font-weight: var(--weight-semibold);
  }
  .empty {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 28px 20px;
    border: 1px dashed var(--border);
    border-radius: var(--radius-sm);
    text-align: center;
  }
  .empty strong {
    color: var(--text-h);
  }

  .table-wrap {
    border: 1px solid var(--erp-line);
    border-radius: var(--radius-sm);
    overflow: auto;
    max-height: 65vh;
    background: var(--surface-card);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: var(--text-sm);
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--erp-head);
    text-align: left;
    padding: 8px 12px;
    color: var(--ink-mut);
    font: var(--weight-semibold) var(--text-2xs) / 1 var(--font-sans);
    text-transform: uppercase;
    letter-spacing: var(--tracking-caps);
    white-space: nowrap;
    border-bottom: 1px solid var(--erp-line);
    cursor: pointer;
    user-select: none;
  }
  thead th.sorted {
    color: var(--ink-1);
  }
  thead th.num {
    text-align: right;
  }
  .arrow {
    font-size: 9px;
    margin-left: 2px;
  }
  .expander {
    width: 26px;
    text-align: center;
    color: var(--ink-mut);
    cursor: default;
  }
  tbody td {
    padding: 7px 12px;
    border-bottom: 1px solid var(--erp-line-soft);
    color: var(--ink-2);
    vertical-align: middle;
  }
  tbody td.num {
    text-align: right;
    font-family: var(--font-mono);
    font-feature-settings: 'tnum' 1, 'lnum' 1;
    color: var(--ink-1);
  }
  /* Vendor coded across multiple companies — highlight the count cell.
     Selector is specific enough to win over .row.alt / :hover / .open backgrounds. */
  tbody .row td.flag {
    color: var(--warning-700);
    background: var(--warning-50);
    font-weight: var(--weight-bold);
  }
  .row {
    cursor: pointer;
  }
  .row.alt td {
    background: var(--erp-alt);
  }
  .row:hover td {
    background: var(--surface-hover);
  }
  .row.open td {
    background: var(--accent-bg);
    border-bottom-color: transparent;
  }
  .detail td {
    background: var(--accent-bg);
    padding-top: 0;
  }
  .desc-label {
    font-size: var(--text-xs);
    font-weight: var(--weight-semibold);
    text-transform: uppercase;
    letter-spacing: var(--tracking-caps);
    color: var(--ink-mut);
  }
  .descs {
    list-style: none;
    padding: 0;
    margin: 8px 0 4px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .descs li {
    font-size: var(--text-sm);
    padding: 3px 9px;
    border-radius: var(--radius-xs);
    background: var(--surface-card);
    border: 1px solid var(--erp-line-soft);
    color: var(--ink-2);
  }
  .muted {
    color: var(--text);
  }

  @media (max-width: 560px) {
    .search {
      grid-template-columns: 1fr;
    }
  }
</style>
