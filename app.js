/**
 * StudyFlow — Student Task Management System
 * Modular client-side logic for dynamic header date rendering,
 * DOM-based assignment metric calculation, 7-day upcoming deadline
 * evaluation, filtering, and responsive navigation.
 */

(() => {
  "use strict";

  const MS_PER_DAY = 86_400_000;
  const UPCOMING_WINDOW_DAYS = 7;

  const state = {
    activeFilter: "all",
    activeView: "overview",
    isTableExpanded: false,
    assignments: []
  };

  const dom = {
    welcomeGreeting: document.getElementById("welcomeGreeting"),
    currentDateDisplay: document.getElementById("currentDateDisplay"),

    totalCount: document.getElementById("totalCount"),
    pendingCount: document.getElementById("pendingCount"),
    completedCount: document.getElementById("completedCount"),
    upcomingCount: document.getElementById("upcomingCount"),
    navTotalBadge: document.getElementById("navTotalBadge"),
    navUpcomingBadge: document.getElementById("navUpcomingBadge"),

    assignmentsBody: document.getElementById("assignmentsBody"),
    tableFilterStatus: document.getElementById("tableFilterStatus"),
    tableEmptyState: document.getElementById("tableEmptyState"),
    resetFilterBtn: document.getElementById("resetFilterBtn"),

    upcomingDeadlinesList: document.getElementById("upcomingDeadlinesList"),
    deadlinesEmptyState: document.getElementById("deadlinesEmptyState"),

    contentGrid: document.getElementById("contentGrid"),
    viewAllBtn: document.getElementById("viewAllBtn"),
    kpiCards: document.querySelectorAll(".kpi-card"),
    filterPills: document.querySelectorAll(".filter-pill"),
    navItems: document.querySelectorAll(".nav-item"),
    brandLink: document.querySelector(".brand"),

    sidebar: document.getElementById("sidebar"),
    sidebarToggle: document.getElementById("sidebarToggle"),
    sidebarClose: document.getElementById("sidebarClose"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop")
  };

  /**
   * Normalizes a Date instance to local midnight (00:00:00.000)
   * so day-difference calculations are unaffected by time-of-day.
   */
  function toLocalMidnight(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  /**
   * Parses an ISO date string (YYYY-MM-DD) as a local calendar Date.
   */
  function parseLocalIsoDate(isoDate) {
    const parts = isoDate.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return null;
    }
    const [year, month, day] = parts;
    return new Date(year, month - 1, day);
  }

  /**
   * Formats a day-offset number into a concise human-readable countdown.
   */
  function formatCountdown(diffDays) {
    if (diffDays === 0) return "Due today";
    if (diffDays === 1) return "Due tomorrow";
    return `In ${diffDays} days`;
  }

  /**
   * Maps assignment status to its CSS badge class.
   */
  function getStatusBadgeClass(status) {
    if (status === "Completed") return "status-completed";
    if (status === "In Progress") return "status-in-progress";
    return "status-pending";
  }

  /**
   * 1. Header & Date Display Module
   * Populates the dynamic greeting and current system date.
   */
  function renderHeaderDate(now) {
    const hour = now.getHours();
    let greeting = "Good evening";
    if (hour < 12) {
      greeting = "Good morning";
    } else if (hour < 17) {
      greeting = "Good afternoon";
    }

    if (dom.welcomeGreeting) {
      dom.welcomeGreeting.textContent = `${greeting}, Student`;
    }

    if (dom.currentDateDisplay) {
      const formattedDate = now.toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
      const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

      dom.currentDateDisplay.textContent = formattedDate;
      dom.currentDateDisplay.setAttribute("datetime", isoDate);
    }
  }

  /**
   * 2. DOM Record Parser
   * Extracts structured assignment records directly from HTML table rows.
   */
  function parseAssignmentsFromTable(todayMidnight) {
    if (!dom.assignmentsBody) return [];

    const rows = Array.from(dom.assignmentsBody.querySelectorAll("tr"));
    return rows.map((row, index) => {
      const id = row.dataset.id || `row-${index + 1}`;
      const name = row.querySelector(".assignment-title")?.textContent.trim() || "Untitled Assignment";
      const subject = row.querySelector(".subject-chip")?.textContent.trim() || "General";
      const dateText = row.querySelector(".cell-date")?.textContent.trim() || "";
      const status = (row.dataset.status || row.querySelector(".status-badge")?.textContent || "Pending").trim();
      const dueDate = parseLocalIsoDate(row.dataset.dueDate || "");

      let diffDays = Number.POSITIVE_INFINITY;
      if (dueDate) {
        diffDays = Math.round((dueDate.getTime() - todayMidnight.getTime()) / MS_PER_DAY);
      }

      const isCompleted = status === "Completed";
      const isUpcoming = !isCompleted && diffDays >= 0 && diffDays <= UPCOMING_WINDOW_DAYS;

      return {
        id,
        row,
        name,
        subject,
        dateText,
        dueDate,
        diffDays,
        status,
        isCompleted,
        isUpcoming
      };
    });
  }

  /**
   * 3. Summary Cards Module
   * Computes deterministic KPI metrics from the parsed assignment records.
   */
  function updateSummaryMetrics(assignments) {
    const total = assignments.length;
    const pending = assignments.filter(
      (item) => item.status === "Pending" || item.status === "In Progress"
    ).length;
    const completed = assignments.filter((item) => item.status === "Completed").length;
    const upcoming = assignments.filter((item) => item.isUpcoming).length;

    dom.totalCount.textContent = String(total);
    dom.pendingCount.textContent = String(pending);
    dom.completedCount.textContent = String(completed);
    dom.upcomingCount.textContent = String(upcoming);

    if (dom.navTotalBadge) dom.navTotalBadge.textContent = String(total);
    if (dom.navUpcomingBadge) dom.navUpcomingBadge.textContent = String(upcoming);
  }

  /**
   * 4. Upcoming Deadlines Panel
   * Renders non-completed tasks due between today and +7 days (inclusive).
   */
  function renderUpcomingDeadlines(assignments) {
    if (!dom.upcomingDeadlinesList || !dom.deadlinesEmptyState) return;

    const upcomingItems = assignments
      .filter((item) => item.isUpcoming)
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

    dom.upcomingDeadlinesList.innerHTML = "";

    if (upcomingItems.length === 0) {
      dom.upcomingDeadlinesList.classList.add("is-hidden");
      dom.deadlinesEmptyState.classList.remove("is-hidden");
      return;
    }

    dom.upcomingDeadlinesList.classList.remove("is-hidden");
    dom.deadlinesEmptyState.classList.add("is-hidden");

    const fragment = document.createDocumentFragment();

    upcomingItems.forEach((item) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "deadline-item";
      button.dataset.targetId = item.id;

      const urgencyClass =
        item.diffDays <= 2 ? "deadline-countdown--urgent" : "deadline-countdown--soon";

      button.innerHTML = `
        <div class="deadline-top">
          <span class="deadline-title"></span>
          <span class="deadline-countdown ${urgencyClass}"></span>
        </div>
        <div class="deadline-meta">
          <span class="deadline-subject"></span>
          <span class="deadline-date"></span>
          <span class="status-badge ${getStatusBadgeClass(item.status)}"></span>
        </div>
      `;

      button.querySelector(".deadline-title").textContent = item.name;
      button.querySelector(".deadline-countdown").textContent = formatCountdown(item.diffDays);
      button.querySelector(".deadline-subject").textContent = item.subject;
      button.querySelector(".deadline-date").textContent = item.dateText;
      button.querySelector(".status-badge").textContent = item.status;

      button.addEventListener("click", () => focusAssignmentRow(item.id));
      li.appendChild(button);
      fragment.appendChild(li);
    });

    dom.upcomingDeadlinesList.appendChild(fragment);
  }

  /**
   * Smoothly locates and highlights an assignment row in the table.
   */
  function focusAssignmentRow(targetId) {
    if (state.activeFilter !== "all") {
      setFilter("all");
    }

    const match = state.assignments.find((item) => item.id === targetId);
    if (!match) return;

    match.row.scrollIntoView({ behavior: "smooth", block: "center" });
    match.row.classList.remove("is-highlighted");
    // Trigger reflow to restart highlight cleanly
    void match.row.offsetWidth;
    match.row.classList.add("is-highlighted");

    window.setTimeout(() => {
      match.row.classList.remove("is-highlighted");
    }, 1800);
  }

  /**
   * 5. Table Filtering & Active State Sync
   */
  function matchesFilter(item, filter) {
    if (filter === "all") return true;
    if (filter === "active") {
      return item.status === "Pending" || item.status === "In Progress";
    }
    if (filter === "upcoming") return item.isUpcoming;
    return item.status === filter;
  }

  function getFilterDescription(filter, visibleCount, totalCount) {
    if (filter === "all") {
      return `Showing all ${totalCount} assignments`;
    }
    if (filter === "active") {
      return `Showing ${visibleCount} active tasks (Pending & In Progress)`;
    }
    if (filter === "upcoming") {
      return `Showing ${visibleCount} upcoming deadlines (next 7 days)`;
    }
    return `Showing ${visibleCount} ${filter.toLowerCase()} assignments`;
  }

  function applyTableFilter() {
    let visibleCount = 0;

    state.assignments.forEach((item) => {
      const visible = matchesFilter(item, state.activeFilter);
      item.row.classList.toggle("is-hidden", !visible);
      if (visible) visibleCount += 1;
    });

    if (dom.tableFilterStatus) {
      dom.tableFilterStatus.textContent = getFilterDescription(
        state.activeFilter,
        visibleCount,
        state.assignments.length
      );
    }

    if (dom.tableEmptyState) {
      dom.tableEmptyState.classList.toggle("is-hidden", visibleCount > 0);
    }

    syncFilterControls();
  }

  function syncFilterControls() {
    dom.filterPills.forEach((pill) => {
      const isActive = pill.dataset.filter === state.activeFilter;
      pill.classList.toggle("is-active", isActive);
      pill.setAttribute("aria-pressed", String(isActive));
    });

    dom.kpiCards.forEach((card) => {
      const isSelected = card.dataset.filter === state.activeFilter && state.activeFilter !== "all";
      card.classList.toggle("is-selected", isSelected);
      card.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function setFilter(nextFilter) {
    state.activeFilter = nextFilter;
    applyTableFilter();
  }

  /**
   * 6. View Mode & View All Control (FR-09)
   */
  function updateViewLayout() {
    if (!dom.contentGrid || !dom.viewAllBtn) return;

    dom.contentGrid.classList.toggle("is-assignments-expanded", state.isTableExpanded);
    dom.contentGrid.classList.toggle("is-upcoming-focus", state.activeView === "upcoming" && !state.isTableExpanded);

    dom.viewAllBtn.setAttribute("aria-expanded", String(state.isTableExpanded));
    const labelSpan = dom.viewAllBtn.querySelector("span");
    if (labelSpan) {
      labelSpan.textContent = state.isTableExpanded ? "Overview" : "View All";
    }

    dom.navItems.forEach((item) => {
      const isCurrent = item.dataset.view === state.activeView;
      item.classList.toggle("is-active", isCurrent);
      if (isCurrent) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });
  }

  function handleViewAllClick() {
    if (state.activeFilter !== "all") {
      setFilter("all");
      state.isTableExpanded = true;
      state.activeView = "assignments";
    } else {
      state.isTableExpanded = !state.isTableExpanded;
      state.activeView = state.isTableExpanded ? "assignments" : "overview";
    }
    updateViewLayout();
  }

  function switchWorkspaceView(view) {
    state.activeView = view;

    if (view === "overview") {
      state.isTableExpanded = false;
      setFilter("all");
    } else if (view === "assignments") {
      state.isTableExpanded = true;
      setFilter("all");
    } else if (view === "upcoming") {
      state.isTableExpanded = false;
      setFilter("upcoming");
    }

    updateViewLayout();
    closeMobileSidebar();
  }

  /**
   * 7. Responsive Mobile Sidebar Drawer Controls
   */
  function openMobileSidebar() {
    if (!dom.sidebar || !dom.sidebarBackdrop) return;
    dom.sidebar.classList.add("is-open");
    dom.sidebarBackdrop.classList.add("is-visible");
    dom.sidebarToggle?.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    if (!dom.sidebar || !dom.sidebarBackdrop) return;
    dom.sidebar.classList.remove("is-open");
    dom.sidebarBackdrop.classList.remove("is-visible");
    dom.sidebarToggle?.setAttribute("aria-expanded", "false");
  }

  /**
   * 8. Event Wiring & Initialization
   */
  function bindEvents() {
    dom.filterPills.forEach((pill) => {
      pill.addEventListener("click", () => {
        setFilter(pill.dataset.filter || "all");
      });
    });

    dom.kpiCards.forEach((card) => {
      card.addEventListener("click", () => {
        const cardFilter = card.dataset.filter || "all";
        const nextFilter = state.activeFilter === cardFilter && cardFilter !== "all" ? "all" : cardFilter;
        setFilter(nextFilter);
      });
    });

    dom.viewAllBtn?.addEventListener("click", handleViewAllClick);
    dom.resetFilterBtn?.addEventListener("click", () => setFilter("all"));

    dom.navItems.forEach((item) => {
      item.addEventListener("click", () => {
        switchWorkspaceView(item.dataset.view || "overview");
      });
    });

    dom.brandLink?.addEventListener("click", (event) => {
      event.preventDefault();
      switchWorkspaceView("overview");
    });

    dom.sidebarToggle?.addEventListener("click", openMobileSidebar);
    dom.sidebarClose?.addEventListener("click", closeMobileSidebar);
    dom.sidebarBackdrop?.addEventListener("click", closeMobileSidebar);

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMobileSidebar();
      }
    });
  }

  function init() {
    const now = new Date();
    const todayMidnight = toLocalMidnight(now);

    renderHeaderDate(now);
    state.assignments = parseAssignmentsFromTable(todayMidnight);
    updateSummaryMetrics(state.assignments);
    renderUpcomingDeadlines(state.assignments);
    applyTableFilter();
    updateViewLayout();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
