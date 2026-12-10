(() => {
  "use strict";

  const items = Array.isArray(window.KNOWLEDGE_ITEMS) ? window.KNOWLEDGE_ITEMS : [];
  const state = {
    query: "",
    category: "",
    type: "",
    tags: new Set(),
    sort: "updated"
  };

  const elements = {
    searchForm: document.getElementById("search-form"),
    searchInput: document.getElementById("search-input"),
    category: document.getElementById("category-filter"),
    type: document.getElementById("type-filter"),
    sort: document.getElementById("sort-filter"),
    tagOptions: document.getElementById("tag-options"),
    reset: document.getElementById("reset-filters"),
    emptyReset: document.getElementById("empty-reset"),
    activeFilters: document.getElementById("active-filters"),
    resultCount: document.getElementById("result-count"),
    resultsTitle: document.getElementById("results-title"),
    resultsList: document.getElementById("results-list"),
    emptyState: document.getElementById("empty-state"),
    dialog: document.getElementById("detail-dialog"),
    dialogClose: document.getElementById("dialog-close"),
    detailContent: document.getElementById("detail-content")
  };

  let lastFocusedElement = null;

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;"
    })[character]);
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function normalize(value) {
    return String(value ?? "").toLocaleLowerCase("zh-CN").replace(/\s+/g, "");
  }

  function queryTerms() {
    return state.query.trim().split(/\s+/).map(normalize).filter(Boolean);
  }

  function rawQueryTerms() {
    return [...new Set(state.query.trim().split(/\s+/).filter(Boolean))];
  }

  function highlightText(value) {
    const text = String(value ?? "");
    const terms = rawQueryTerms();
    if (!terms.length) return escapeHTML(text);

    const expression = new RegExp(`(${terms.map(escapeRegExp).join("|")})`, "gi");
    return text.split(expression).map((part) => {
      const isMatch = terms.some((term) => term.toLocaleLowerCase("zh-CN") === part.toLocaleLowerCase("zh-CN"));
      return isMatch ? `<mark>${escapeHTML(part)}</mark>` : escapeHTML(part);
    }).join("");
  }

  function formatDate(value) {
    return value ? value.replaceAll("-", ".") : "未提供（演示）";
  }

  function uniqueValues(key) {
    return [...new Set(items.map((item) => item[key]))].sort((a, b) => a.localeCompare(b, "zh-CN"));
  }

  function populateSelect(select, values) {
    const fragment = document.createDocumentFragment();
    values.forEach((value) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = value;
      fragment.appendChild(option);
    });
    select.appendChild(fragment);
  }

  function renderTagOptions() {
    const tags = [...new Set(items.flatMap((item) => item.tags))].sort((a, b) => a.localeCompare(b, "zh-CN"));
    elements.tagOptions.innerHTML = tags.map((tag) => `
      <button class="tag-option" type="button" data-tag="${escapeHTML(tag)}" aria-pressed="false">
        ${escapeHTML(tag)}
      </button>
    `).join("");
  }

  function matchesQuery(item) {
    const terms = queryTerms();
    if (!terms.length) return true;

    const searchableText = normalize([
      item.title,
      item.summary,
      item.category,
      item.type,
      item.tags.join(" "),
      item.documentNo,
      item.scope,
      item.steps.join(" "),
      item.sources.map((source) => source.title).join(" ")
    ].join(" "));

    return terms.every((term) => searchableText.includes(term));
  }

  function filteredItems() {
    return items.filter((item) => {
      const matchesCategory = !state.category || item.category === state.category;
      const matchesType = !state.type || item.type === state.type;
      const matchesTags = [...state.tags].every((tag) => item.tags.includes(tag));
      return matchesQuery(item) && matchesCategory && matchesType && matchesTags;
    }).sort((a, b) => {
      if (state.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
      return b.updatedAt.localeCompare(a.updatedAt) || a.title.localeCompare(b.title, "zh-CN");
    });
  }

  function resultTemplate(item) {
    return `
      <article class="result-item">
        <div>
          <div class="result-meta">
            <span class="category-label">${escapeHTML(item.category)}</span>
            <span class="type-label">${escapeHTML(item.type)}</span>
            <span class="status-label">${escapeHTML(item.status)}</span>
            <span class="meta-separator" aria-hidden="true">·</span>
            <span>更新于 ${formatDate(item.updatedAt)}</span>
          </div>
          <h3>
            <button class="result-title" type="button" data-open="${escapeHTML(item.id)}">
              ${highlightText(item.title)}
            </button>
          </h3>
          <p class="result-summary">${highlightText(item.summary)}</p>
          <div class="result-tags" aria-label="资料标签">
            ${item.tags.map((tag) => `<span># ${highlightText(tag)}</span>`).join("")}
          </div>
        </div>
        <span class="result-open" data-open="${escapeHTML(item.id)}" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"></path></svg>
        </span>
      </article>
    `;
  }

  function activeFilterChip(kind, value, label) {
    return `
      <button class="filter-chip" type="button" data-clear="${kind}" data-value="${escapeHTML(value)}" aria-label="移除条件：${escapeHTML(label)}">
        ${escapeHTML(label)}<span aria-hidden="true">×</span>
      </button>
    `;
  }

  function renderActiveFilters() {
    const chips = [];
    if (state.query) chips.push(activeFilterChip("query", state.query, `关键词：${state.query}`));
    if (state.category) chips.push(activeFilterChip("category", state.category, `分类：${state.category}`));
    if (state.type) chips.push(activeFilterChip("type", state.type, `类型：${state.type}`));
    state.tags.forEach((tag) => chips.push(activeFilterChip("tag", tag, `标签：${tag}`)));

    elements.activeFilters.innerHTML = chips.join("");
    elements.activeFilters.classList.toggle("has-filters", chips.length > 0);
    return chips.length > 0;
  }

  function syncControls() {
    elements.category.value = state.category;
    elements.type.value = state.type;
    elements.sort.value = state.sort;
    elements.tagOptions.querySelectorAll("[data-tag]").forEach((button) => {
      button.setAttribute("aria-pressed", String(state.tags.has(button.dataset.tag)));
    });
  }

  function render() {
    const filtered = filteredItems();
    const hasFilters = renderActiveFilters();
    syncControls();

    elements.resultsTitle.textContent = hasFilters ? "检索结果" : "全部资料";
    elements.resultCount.textContent = `从 ${items.length} 条演示资料中筛选出 ${filtered.length} 条 · 内容均待核验`;
    elements.resultsList.innerHTML = filtered.map(resultTemplate).join("");
    elements.resultsList.hidden = filtered.length === 0;
    elements.emptyState.hidden = filtered.length > 0;
  }

  function detailTemplate(item) {
    return `
      <header class="detail-header">
        <div class="result-meta">
          <span class="category-label">${escapeHTML(item.category)}</span>
          <span class="type-label">${escapeHTML(item.type)}</span>
          <span class="status-label">${escapeHTML(item.status)}</span>
        </div>
        <h2 id="detail-title">${escapeHTML(item.title)}</h2>
        <p class="detail-summary">${escapeHTML(item.summary)}</p>
        <div class="result-tags" aria-label="资料标签">
          ${item.tags.map((tag) => `<span># ${escapeHTML(tag)}</span>`).join("")}
        </div>
      </header>

      <p class="detail-demo"><strong>演示资料，内容待核验。</strong>本条目用于展示资料结构，不构成实时政策解读或专业意见。</p>

      <section class="detail-section" aria-labelledby="detail-info-title">
        <h3 id="detail-info-title">资料信息</h3>
        <dl class="detail-metadata">
          <div><dt>政策文号</dt><dd>${escapeHTML(item.documentNo)}</dd></div>
          <div><dt>时效状态</dt><dd>${escapeHTML(item.status)}</dd></div>
          <div><dt>发布日期</dt><dd>${formatDate(item.publishedAt)}</dd></div>
          <div><dt>最近更新</dt><dd>${formatDate(item.updatedAt)}</dd></div>
        </dl>
      </section>

      <section class="detail-section" aria-labelledby="detail-scope-title">
        <h3 id="detail-scope-title">适用范围与边界</h3>
        <p class="detail-scope">${escapeHTML(item.scope)}</p>
      </section>

      <section class="detail-section" aria-labelledby="detail-steps-title">
        <h3 id="detail-steps-title">实操步骤 / 核对要点</h3>
        <ol class="detail-steps">
          ${item.steps.map((step) => `<li>${escapeHTML(step)}</li>`).join("")}
        </ol>
      </section>

      <section class="detail-section" aria-labelledby="detail-sources-title">
        <h3 id="detail-sources-title">官方来源与核验入口</h3>
        <ul class="source-list">
          ${item.sources.map((source) => `
            <li><a href="${escapeHTML(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.title)}</a></li>
          `).join("")}
        </ul>
      </section>

      <p class="detail-updated">资料编号：${escapeHTML(item.id)} · 更新于 ${formatDate(item.updatedAt)}</p>
    `;
  }

  function openDetail(id, trigger) {
    const item = items.find((entry) => entry.id === id);
    if (!item) return;

    lastFocusedElement = trigger instanceof HTMLButtonElement
      ? trigger
      : trigger?.closest(".result-item")?.querySelector(".result-title") || document.activeElement;
    elements.detailContent.innerHTML = detailTemplate(item);
    elements.dialog.showModal();
    document.body.style.overflow = "hidden";
    elements.dialogClose.focus();
  }

  function closeDetail() {
    if (elements.dialog.open) elements.dialog.close();
  }

  function resetFilters() {
    state.query = "";
    state.category = "";
    state.type = "";
    state.tags.clear();
    elements.searchInput.value = "";
    render();
  }

  elements.searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    state.query = elements.searchInput.value.trim();
    render();
  });

  elements.searchInput.addEventListener("input", () => {
    state.query = elements.searchInput.value.trim();
    render();
  });

  elements.category.addEventListener("change", () => {
    state.category = elements.category.value;
    render();
  });

  elements.type.addEventListener("change", () => {
    state.type = elements.type.value;
    render();
  });

  elements.sort.addEventListener("change", () => {
    state.sort = elements.sort.value;
    render();
  });

  elements.tagOptions.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tag]");
    if (!button) return;

    const tag = button.dataset.tag;
    if (state.tags.has(tag)) state.tags.delete(tag);
    else state.tags.add(tag);
    render();
  });

  document.querySelectorAll("[data-query]").forEach((button) => {
    button.addEventListener("click", () => {
      state.query = button.dataset.query;
      elements.searchInput.value = state.query;
      render();
      elements.searchInput.focus();
    });
  });

  elements.resultsList.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-open]");
    if (trigger) openDetail(trigger.dataset.open, trigger);
  });

  elements.activeFilters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-clear]");
    if (!button) return;

    const kind = button.dataset.clear;
    if (kind === "query") {
      state.query = "";
      elements.searchInput.value = "";
    } else if (kind === "category") {
      state.category = "";
    } else if (kind === "type") {
      state.type = "";
    } else if (kind === "tag") {
      state.tags.delete(button.dataset.value);
    }
    render();
  });

  elements.reset.addEventListener("click", resetFilters);
  elements.emptyReset.addEventListener("click", () => {
    resetFilters();
    elements.searchInput.focus();
  });
  elements.dialogClose.addEventListener("click", closeDetail);

  elements.dialog.addEventListener("click", (event) => {
    if (event.target === elements.dialog) closeDetail();
  });

  elements.dialog.addEventListener("close", () => {
    document.body.style.overflow = "";
    if (lastFocusedElement instanceof HTMLElement) lastFocusedElement.focus();
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target.isContentEditable;
    if (event.key === "/" && !isTyping && !elements.dialog.open) {
      event.preventDefault();
      elements.searchInput.focus();
    }
  });

  populateSelect(elements.category, uniqueValues("category"));
  populateSelect(elements.type, uniqueValues("type"));
  renderTagOptions();
  render();
})();
