const STORAGE_KEY = "daily-notes.entries.v1";

const seedEntries = [
  {
    id: crypto.randomUUID(),
    kind: "task",
    title: "整理今天的三件重要事项",
    body: "把真正需要推进的事情写下来，晚上回看完成情况。",
    tags: ["日常", "计划"],
    priority: "high",
    date: today(),
    done: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: crypto.randomUUID(),
    kind: "note",
    title: "随笔示例",
    body: "这里可以写想法、片段、复盘、灵感，像一本安静的电子手账。",
    tags: ["灵感"],
    priority: "normal",
    date: today(),
    done: false,
    createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
    updatedAt: new Date(Date.now() - 3600 * 1000).toISOString()
  }
];

const state = {
  entries: loadEntries(),
  activeId: null,
  filter: "all",
  search: "",
  sort: "updated"
};

const elements = {
  newEntryButton: document.querySelector("#newEntryButton"),
  navItems: document.querySelectorAll(".nav-item"),
  entryList: document.querySelector("#entryList"),
  searchInput: document.querySelector("#searchInput"),
  sortSelect: document.querySelector("#sortSelect"),
  emptyState: document.querySelector("#emptyState"),
  editorForm: document.querySelector("#editorForm"),
  segments: document.querySelectorAll(".segment"),
  doneToggle: document.querySelector("#doneToggle"),
  doneInput: document.querySelector("#doneInput"),
  deleteButton: document.querySelector("#deleteButton"),
  titleInput: document.querySelector("#titleInput"),
  dateInput: document.querySelector("#dateInput"),
  tagsInput: document.querySelector("#tagsInput"),
  priorityInput: document.querySelector("#priorityInput"),
  bodyInput: document.querySelector("#bodyInput"),
  saveStatus: document.querySelector("#saveStatus"),
  updatedAt: document.querySelector("#updatedAt"),
  countAll: document.querySelector("#countAll"),
  countTasks: document.querySelector("#countTasks"),
  countNotes: document.querySelector("#countNotes"),
  countDone: document.querySelector("#countDone")
};

init();

function init() {
  state.activeId = state.entries[0]?.id ?? null;
  bindEvents();
  render();
}

function bindEvents() {
  elements.newEntryButton.addEventListener("click", () => createEntry());
  elements.searchInput.addEventListener("input", (event) => {
    state.search = event.target.value.trim().toLowerCase();
    renderList();
  });
  elements.sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    renderList();
  });
  elements.navItems.forEach((button) => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      render();
    });
  });
  elements.segments.forEach((button) => {
    button.addEventListener("click", () => updateActive({ kind: button.dataset.kind }));
  });
  elements.doneInput.addEventListener("change", (event) => {
    updateActive({ done: event.target.checked });
  });
  elements.deleteButton.addEventListener("click", deleteActive);

  ["titleInput", "dateInput", "tagsInput", "priorityInput", "bodyInput"].forEach((key) => {
    elements[key].addEventListener("input", handleEditorInput);
  });
}

function handleEditorInput() {
  const patch = {
    title: elements.titleInput.value,
    date: elements.dateInput.value,
    tags: parseTags(elements.tagsInput.value),
    priority: elements.priorityInput.value,
    body: elements.bodyInput.value
  };
  updateActive(patch, { refreshEditor: false });
}

function createEntry(kind = "task") {
  const now = new Date().toISOString();
  const entry = {
    id: crypto.randomUUID(),
    kind,
    title: kind === "task" ? "新的事项" : "新的随笔",
    body: "",
    tags: [],
    priority: "normal",
    date: today(),
    done: false,
    createdAt: now,
    updatedAt: now
  };
  state.entries.unshift(entry);
  state.activeId = entry.id;
  persist();
  render();
  elements.titleInput.focus();
  elements.titleInput.select();
}

function updateActive(patch, options = {}) {
  const entry = getActiveEntry();
  if (!entry) return;
  const { refreshEditor = true } = options;
  Object.assign(entry, patch, { updatedAt: new Date().toISOString() });
  elements.saveStatus.textContent = "已保存";
  persist();
  renderCounts();
  renderList();
  if (refreshEditor) renderEditor();
  elements.updatedAt.textContent = `更新于 ${formatDateTime(entry.updatedAt)}`;
}

function deleteActive() {
  const entry = getActiveEntry();
  if (!entry) return;
  const confirmed = window.confirm(`删除「${entry.title || "未命名"}」？`);
  if (!confirmed) return;
  state.entries = state.entries.filter((item) => item.id !== entry.id);
  state.activeId = state.entries[0]?.id ?? null;
  persist();
  render();
}

function render() {
  renderCounts();
  renderNav();
  renderList();
  renderEditor();
}

function renderCounts() {
  elements.countAll.textContent = state.entries.length;
  elements.countTasks.textContent = state.entries.filter((entry) => entry.kind === "task").length;
  elements.countNotes.textContent = state.entries.filter((entry) => entry.kind === "note").length;
  elements.countDone.textContent = state.entries.filter((entry) => entry.done).length;
}

function renderNav() {
  elements.navItems.forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === state.filter);
  });
}

function renderList() {
  const entries = getVisibleEntries();
  elements.entryList.innerHTML = "";

  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-list";
    empty.textContent = "没有匹配的记录";
    elements.entryList.append(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  entries.forEach((entry) => {
    const button = document.createElement("button");
    button.className = `entry-card ${entry.id === state.activeId ? "active" : ""} ${entry.done ? "done" : ""}`;
    button.type = "button";
    button.addEventListener("click", () => {
      state.activeId = entry.id;
      render();
    });

    const title = document.createElement("h3");
    title.textContent = entry.title || "未命名";

    const body = document.createElement("p");
    body.textContent = entry.body || "还没有内容";

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.append(chip(entry.kind === "task" ? "事项" : "随笔", entry.kind));
    if (entry.priority === "high") meta.append(chip("重要", "high"));
    if (entry.done) meta.append(chip("已完成"));
    meta.append(document.createTextNode(formatDate(entry.date)));
    entry.tags.slice(0, 2).forEach((tag) => meta.append(chip(tag)));

    button.append(title, body, meta);
    fragment.append(button);
  });

  elements.entryList.append(fragment);
}

function renderEditor() {
  const entry = getActiveEntry();
  elements.emptyState.classList.toggle("hidden", Boolean(entry));
  elements.editorForm.classList.toggle("hidden", !entry);
  if (!entry) return;

  elements.segments.forEach((button) => {
    button.classList.toggle("active", button.dataset.kind === entry.kind);
  });
  elements.doneToggle.classList.toggle("hidden", entry.kind !== "task");
  elements.doneInput.checked = entry.done;
  elements.titleInput.value = entry.title;
  elements.dateInput.value = entry.date;
  elements.tagsInput.value = entry.tags.join(", ");
  elements.priorityInput.value = entry.priority;
  elements.bodyInput.value = entry.body;
  elements.updatedAt.textContent = `更新于 ${formatDateTime(entry.updatedAt)}`;
}

function getVisibleEntries() {
  return state.entries
    .filter((entry) => {
      if (state.filter === "task") return entry.kind === "task";
      if (state.filter === "note") return entry.kind === "note";
      if (state.filter === "done") return entry.done;
      return true;
    })
    .filter((entry) => {
      if (!state.search) return true;
      const haystack = [entry.title, entry.body, entry.tags.join(" ")].join(" ").toLowerCase();
      return haystack.includes(state.search);
    })
    .sort((a, b) => {
      if (state.sort === "title") return a.title.localeCompare(b.title, "zh-CN");
      if (state.sort === "created") return b.createdAt.localeCompare(a.createdAt);
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

function getActiveEntry() {
  return state.entries.find((entry) => entry.id === state.activeId);
}

function loadEntries() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) && saved.length ? saved : seedEntries;
  } catch {
    return seedEntries;
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function chip(text, extraClass = "") {
  const span = document.createElement("span");
  span.className = `chip ${extraClass}`;
  span.textContent = text;
  return span;
}

function parseTags(value) {
  return value
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "未设日期";
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric"
  }).format(new Date(`${value}T00:00:00`));
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}
