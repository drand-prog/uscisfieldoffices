(function () {
  "use strict";

  const fmtInt = new Intl.NumberFormat("en-US");
  const fmtPct = (v) => (v === null || v === undefined ? "—" : `${v.toFixed(1)}%`);
  // Signed percentage-point formatter that rounds before checking the sign,
  // so a value like -0.04 (which rounds to "0.0") doesn't display as "-0.0".
  const fmtPp = (v) => {
    const r = Math.round(v * 10) / 10;
    return `${r > 0 ? "+" : ""}${r === 0 ? "0.0" : r.toFixed(1)} pp`;
  };

  // Both forms share this report family's shape (a TOTAL row, offices grouped
  // by state, several category blocks each with received/approved/denied/
  // pending) but differ in which bucket is reliable enough to compute an
  // approval/denial rate from directly -- N-400's "Total" mixes in a Military
  // Naturalization category with heavy small-count suppression, so its rate
  // chart uses the cleaner non-military "nat" bucket instead; I-485 has no
  // such suppression in any bucket, so "total" is fine there.
  const FORMS = {
    n400: {
      key: "n400",
      label: "N-400 (Naturalization)",
      dataUrl: "data/n400_quarterly.json",
      // National (not field-office-level) monthly figures -- see
      // scripts/ingest_n400_monthly.py.
      monthlyDataUrl: "data/n400_monthly.json",
      // This report combines standard + military naturalization into a
      // single total, unlike the quarterly non-military rate the Denial
      // rate chart otherwise uses -- renderNationalOnlyNote() appends this
      // caveat for forms that have one. I-485's own monthly report
      // (ingest_i485_monthly.py) has no such gap -- it's already broken out
      // into this dashboard's own family/employment/humanitarian/other
      // buckets -- so it has none.
      nationalOnlyCaveat:
        "It also doesn't separate standard from military naturalization, so this quarter's Denial rate and " +
        "Denial rate change figures (which otherwise exclude military cases) combine both.",
      pageTitle: "USCIS N-400 Field Office Dashboard",
      pageDescription:
        "Quarterly N-400 naturalization application, approval, denial, and pending trends by USCIS field office.",
      h1: "USCIS N-400 Field Office Dashboard",
      subtitle:
        "Quarterly Form N-400 (Application for Naturalization) volumes by USCIS field office: applications received, approved, denied, and pending at quarter end.",
      officeFilterLabel: "Search field offices",
      rateBucket: "nat",
      rateBucketLabel: "non-military Naturalization category",
      flowChartNote:
        "Received, approved, and denied counts for the quarter (Naturalization + Military Naturalization combined). These are flow counts — each point covers only that quarter's activity, not a running total.",
      rateChartNote:
        "Share of decided cases (approved + denied) that quarter, computed from the non-military Naturalization category only. Military naturalization is excluded here because ~15% of its office-level cells are suppressed by USCIS for small counts, which would make a rate computed from it unreliable at the office level.",
      footerSource:
        "Source: U.S. Department of Homeland Security, USCIS quarterly Form N-400 performance reports by field office, FY2015 Q1 through FY2026 Q3 (47 quarters). USCIS has changed this report's format several times over that span — spreadsheets (FY2015–2018, FY2022–2026) and PDFs (FY2019–2021) — see the data-quality note above the charts for PDF-derived quarters. “D” indicates a value suppressed by USCIS disclosure standards for small counts; suppressed cells are shown as gaps, not zero. The set of field offices has also changed over time as offices opened, closed, or were renamed; an office is selectable here if it appears in any quarter, and its chart will show gaps for quarters before it opened or after it closed.",
      showFy2026Q3Note: true,
      milestoneNote:
        "Every chart also marks six USCIS policy milestones with a small dot on the x-axis, positioned by " +
        "its exact date: the 2016, 2020, and 2024 Final Fee Rule effective dates; the 2020 and 2025 " +
        "naturalization civics test implementation dates; and the March 2020 closure of USCIS field offices " +
        "to the public due to COVID-19. Hover a marked quarter for details.",
    },
    i485: {
      key: "i485",
      label: "I-485 (Adjustment of Status)",
      dataUrl: "data/i485_quarterly.json",
      // National (not field-office-level) monthly figures, already broken
      // out into this form's own family/employment/humanitarian/other
      // buckets -- see scripts/ingest_i485_monthly.py.
      monthlyDataUrl: "data/i485_monthly.json",
      pageTitle: "USCIS I-485 Field Office Dashboard",
      pageDescription:
        "Quarterly I-485 adjustment-of-status application, approval, denial, and pending trends by USCIS field office and service center.",
      h1: "USCIS I-485 Field Office Dashboard",
      subtitle:
        "Quarterly Form I-485 (Application to Register Permanent Residence or Adjust Status) volumes by USCIS field office and service center: applications received, approved, denied, and pending at quarter end, across Family-based, Employment-based, Humanitarian-based, and Other categories.",
      officeFilterLabel: "Search offices and service centers",
      rateBucket: "total",
      rateBucketLabel: "Total category (all four admission categories combined)",
      flowChartNote:
        "Received, approved, and denied counts for the quarter, summed across all four admission categories (Family-based, Employment-based, Humanitarian-based, Other) unless a single category is selected above. These are flow counts — each point covers only that quarter's activity, not a running total.",
      rateChartNote:
        "Share of decided cases (approved + denied) that quarter that ended in denial, computed from the Total category (all four admission categories combined) unless a single category is selected above. Unlike N-400, no I-485 category shows meaningful small-count suppression, so Total is used directly rather than excluding a category.",
      footerSource:
        "Source: U.S. Department of Homeland Security, USCIS quarterly Form I-485 performance reports by field office and service center, FY2015 Q1 through FY2026 Q3 (47 quarters). Some quarters are PDF-derived (FY2015 Q1, FY2019–2021) — see the data-quality note above the charts for those. “D” indicates a value suppressed by USCIS disclosure standards for small counts; suppressed cells are shown as gaps, not zero. An office is selectable here if it appears in any quarter, and its chart will show gaps for quarters before it opened or after it closed.",
      showFy2026Q3Note: false,
      milestoneNote:
        "Every chart also marks four USCIS policy milestones with a small dot on the x-axis, positioned by " +
        "its exact date: the 2016, 2020, and 2024 Final Fee Rule effective dates, and the March 2020 " +
        "closure of USCIS field offices to the public due to COVID-19. Hover a marked quarter for details. " +
        "(The naturalization civics test milestones shown on the N-400 view don't apply to I-485.)",
      // Category blocks this form's report breaks applications into, besides
      // Total -- lets the dashboard offer a per-category view. N-400 has no
      // entry here (Military Naturalization is a data-quality carve-out, not
      // a category worth viewing standalone), so its toggle stays hidden.
      categories: ["family", "employment", "humanitarian", "other"],
      categoryLabels: {
        total: "All categories",
        family: "Family-based",
        employment: "Employment-based",
        humanitarian: "Humanitarian-based",
        other: "Other",
      },
    },
  };

  const state = {
    page: "dashboard", // "dashboard" | "map"
    formKey: "n400",
    categoryKey: "total", // "total" | one of formConfig().categories -- I-485 only
    denialChangeLag: 1, // 1 (prior quarter) or 4 (four quarters ago)
    yearMode: "fy", // "fy" (fiscal year, default) or "cy" (calendar year) -- x-axis labels
    mapMetric: "denialRate", // one of MAP_METRICS' keys
    mapSensitivity: "10", // one of MAP_SENSITIVITY_LEVELS' keys
    mapGeo: null, // cached { statesGeo, pathGen, projection } once the basemap loads
    dataset: null,
    monthly: null, // raw national monthly rows for the active form -- see nationalOnlyQuarters()
    quarterKeys: [],
    officeIndex: [], // [{code, name, state}]
    selectedCode: "TOTAL",
    charts: {},
  };

  function formConfig() {
    return FORMS[state.formKey];
  }

  // The bucket every chart/stat/outlier reads its received/approved/denied/
  // pending from. Defaults to "total"; picking a category in the toggle
  // (I-485 only) switches every one of them to that category instead of
  // filtering a Total-based view.
  function activeBucket() {
    return state.categoryKey;
  }

  // The bucket specifically for the approval/denial-rate chart and the
  // outlier panel's denial-rate metric. At "total" this defers to the form's
  // own rateBucket (N-400 excludes its suppressed Military category there;
  // I-485 has no such need); once a specific category is picked, the rate is
  // naturally computed from that same category.
  function activeRateBucket() {
    return state.categoryKey === "total" ? formConfig().rateBucket : state.categoryKey;
  }

  function categoryLabel(bucket) {
    const labels = formConfig().categoryLabels;
    if (labels && labels[bucket]) return labels[bucket];
    return bucket === "total" ? "Total" : bucket;
  }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // ---------- Year-axis bands ----------
  // Draws alternating background shading behind each year's quarters, plus a
  // centered "FYxxxx"/"CYxxxx" label in a reserved strip below the Q1-Q4 tick
  // labels. Registered once globally; each chart opts in by setting
  // options.plugins.yearBands.years (state.yearMode picks fiscal vs.
  // calendar year grouping -- see axisYearsArray()).
  // Draws a colored strip behind the Q1-Q4 tick-label row (between
  // chartArea.bottom and the reserved FY-label strip) indicating which
  // party held the presidency as of that quarter's period end. Grouped into
  // runs of consecutive same-party quarters, same approach as the FY bands
  // above -- doesn't overlap them since the FY bands only cover the plot
  // area (chartArea.top..chartArea.bottom), not the tick-label row below it.
  function drawPartyStrip(chart, opts) {
    const parties = opts.parties;
    if (!parties || !parties.length) return;
    const { ctx, chartArea, scales } = chart;
    const xScale = scales.x;
    if (!chartArea) return;
    const n = parties.length;
    const step = n > 1 ? xScale.getPixelForValue(1) - xScale.getPixelForValue(0) : chartArea.width;
    const labelBandHeight = opts.labelBandHeight || 16;
    const top = chartArea.bottom;
    const bottom = xScale.bottom - labelBandHeight;
    if (bottom <= top) return;
    ctx.save();
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && parties[j + 1] === parties[i]) j++;
      const color = opts.partyColors && opts.partyColors[parties[i]];
      if (color) {
        const left = xScale.getPixelForValue(i) - step / 2;
        const right = xScale.getPixelForValue(j) + step / 2;
        ctx.fillStyle = color;
        ctx.fillRect(left, top, right - left, bottom - top);
      }
      i = j + 1;
    }
    ctx.restore();
  }

  const yearBandsPlugin = {
    id: "yearBands",
    beforeDraw(chart, _args, opts) {
      drawPartyStrip(chart, opts);
      const years = opts.years;
      if (!years || !years.length) return;
      const { ctx, chartArea, scales } = chart;
      const xScale = scales.x;
      if (!chartArea) return;
      const n = years.length;
      const step = n > 1 ? xScale.getPixelForValue(1) - xScale.getPixelForValue(0) : chartArea.width;
      ctx.save();
      let i = 0;
      let bandIndex = 0;
      while (i < n) {
        let j = i;
        while (j + 1 < n && years[j + 1] === years[i]) j++;
        if (bandIndex % 2 === 1) {
          const left = xScale.getPixelForValue(i) - step / 2;
          const right = xScale.getPixelForValue(j) + step / 2;
          ctx.fillStyle = opts.bandColor || "rgba(0,0,0,0.03)";
          ctx.fillRect(left, chartArea.top, right - left, chartArea.bottom - chartArea.top);
        }
        i = j + 1;
        bandIndex++;
      }
      ctx.restore();
    },
    afterDraw(chart, _args, opts) {
      const years = opts.years;
      if (!years || !years.length) return;
      const { ctx, chartArea, scales } = chart;
      const xScale = scales.x;
      if (!chartArea) return;
      const n = years.length;
      const labelBandHeight = opts.labelBandHeight || 16;
      ctx.save();
      ctx.fillStyle = opts.labelColor || "#898781";
      ctx.font = opts.font || "10px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const y = xScale.bottom - labelBandHeight + 2;
      const minGap = 6;
      let prevRightEdge = -Infinity;
      let i = 0;
      while (i < n) {
        let j = i;
        while (j + 1 < n && years[j + 1] === years[i]) j++;
        const cx = (xScale.getPixelForValue(i) + xScale.getPixelForValue(j)) / 2;
        const text = `${opts.yearPrefix || "FY"}${years[i]}`;
        const halfWidth = ctx.measureText(text).width / 2;
        // Skip (don't draw) a label that would collide with the previous
        // one -- same overlap-avoidance idea as Chart.js's own tick
        // autoSkip, which this custom-drawn row doesn't get for free.
        if (cx - halfWidth >= prevRightEdge + minGap) {
          ctx.fillText(text, cx, y);
          prevRightEdge = cx + halfWidth;
        }
        i = j + 1;
      }
      ctx.restore();
    },
  };
  Chart.register(yearBandsPlugin);

  // Calendar year/quarter for a quarter's periodEnd -- USCIS's fiscal
  // quarters run Oct-Sep, so periodEnd's own month/year gives the calendar
  // quarter directly (e.g. FY2015 Q1 ends 2014-12-31 -> CY2014 Q4).
  function calendarYearOf(periodEnd) {
    return Number(periodEnd.slice(0, 4));
  }
  function calendarQuarterOf(periodEnd) {
    return Math.ceil(Number(periodEnd.slice(5, 7)) / 3);
  }

  function axisYearsArray() {
    return activePeriods().map((p) => (state.yearMode === "cy" ? calendarYearOf(p.periodEnd) : p.fy));
  }

  // Presidential party in office as of each quarter's period end. Using
  // periodEnd (rather than fiscal year/quarter number) naturally implements
  // "Q2 of the inauguration FY counts as the incoming president" with no
  // special-casing: Q2 always ends March 31, after the January 20
  // inauguration, while Q1 always ends December 31, before it.
  const ADMINISTRATIONS = [
    { start: "2009-01-20", party: "D" }, // Obama
    { start: "2017-01-20", party: "R" }, // Trump
    { start: "2021-01-20", party: "D" }, // Biden
    { start: "2025-01-20", party: "R" }, // Trump
  ];

  function partyForPeriodEnd(periodEnd) {
    let party = null;
    for (const admin of ADMINISTRATIONS) {
      if (periodEnd >= admin.start) party = admin.party;
    }
    return party;
  }

  function partiesArray() {
    return activePeriods().map((p) => partyForPeriodEnd(p.periodEnd));
  }

  function yearBandsOptions() {
    return {
      years: axisYearsArray(),
      yearPrefix: state.yearMode === "cy" ? "CY" : "FY",
      bandColor: cssVar("--year-band"),
      labelColor: cssVar("--text-muted"),
      parties: partiesArray(),
      partyColors: { D: cssVar("--party-d"), R: cssVar("--party-r") },
    };
  }

  // ---------- Policy milestone markers ----------
  // A handful of dated USCIS policy changes, shown as a small dot on every
  // chart's x-axis, positioned by exact date (interpolated between the
  // quarter's periodStart/periodEnd) rather than snapped to the middle of
  // whichever quarter it falls in.
  // `forms` restricts a milestone to specific FORMS keys; omitted means it
  // applies to every form. The civics test is part of the naturalization
  // (N-400) interview process specifically -- not relevant to I-485.
  const POLICY_MILESTONES = [
    { date: "2016-12-23", text: "2016 Final Fee Rule effective date: December 23, 2016" },
    { date: "2020-03-18", text: "USCIS field offices closed to the public due to COVID-19: March 18, 2020" },
    { date: "2020-10-02", text: "2020 Final Fee Rule effective date: October 2, 2020" },
    { date: "2024-04-01", text: "2024 Final Fee Rule effective date: April 1, 2024" },
    { date: "2020-12-01", text: "2020 civics test implementation: December 1, 2020", forms: ["n400"] },
    { date: "2025-10-20", text: "2025 civics test implementation: October 20, 2025", forms: ["n400"] },
  ];

  function milestonesForActiveForm() {
    return POLICY_MILESTONES.filter((m) => !m.forms || m.forms.includes(state.formKey));
  }

  function quarterIndexForDate(dateStr) {
    return activePeriods().findIndex((p) => dateStr >= p.periodStart && dateStr <= p.periodEnd);
  }

  // Where a date falls within its quarter, as a 0-1 fraction of the way from
  // periodStart to periodEnd (day granularity -- these are USCIS reporting
  // quarters, not intraday data).
  function dayFractionInQuarter(dateStr, periodStart, periodEnd) {
    const d = Date.parse(dateStr);
    const s = Date.parse(periodStart);
    const e = Date.parse(periodEnd);
    if (e <= s) return 0;
    return (d - s) / (e - s);
  }

  // Precise fractional-index position (for pixelForIndex() in
  // milestoneMarkersPlugin below) and tooltip text for every milestone that
  // falls within the loaded quarters (dates outside the dataset's range are
  // skipped rather than clamped to an edge quarter they didn't actually
  // occur in).
  //
  // Each quarter's own tick sits at its integer index; a date's fraction
  // (0-1 through the quarter) is remapped to (frac - 0.5), so a date is
  // placed within *half a quarter-width* of its own tick -- the middle of
  // the quarter lands exactly on the tick, and periodStart/periodEnd land at
  // the boundary with the neighboring quarter, never past it. Interpolating
  // across the *full* gap to the next quarter's tick (frac added directly to
  // the index) was tried first, but put a late-quarter date's dot right on
  // top of the next quarter's tick -- visually indistinguishable from
  // belonging to that next quarter instead of the one it's actually in.
  function milestoneMarkers() {
    const periods = activePeriods();
    const n = periods.length;
    const markers = [];
    for (const m of milestonesForActiveForm()) {
      const idx = quarterIndexForDate(m.date);
      if (idx === -1) continue;
      const p = periods[idx];
      const frac = dayFractionInQuarter(m.date, p.periodStart, p.periodEnd);
      const rawIndex = idx + (frac - 0.5);
      markers.push({ index: Math.max(0, Math.min(n - 1, rawIndex)), text: m.text });
    }
    return markers;
  }

  // One (invisible) Chart.js point dataset per milestone, at the quarter it
  // falls in -- this is purely what makes that quarter's column trigger the
  // milestone's line in the existing index-mode tooltip (see tooltipBase()).
  // The dot itself is drawn separately, at its exact date, by
  // milestoneMarkersPlugin below; pointRadius:0 keeps Chart.js from also
  // drawing one of its own (snapped to the quarter's integer index).
  function milestoneDatasets() {
    const n = activePeriods().length;
    const color = cssVar("--milestone-marker");
    const datasets = [];
    for (const m of milestonesForActiveForm()) {
      const idx = quarterIndexForDate(m.date);
      if (idx === -1) continue;
      const data = new Array(n).fill(null);
      data[idx] = 0.5;
      datasets.push({
        type: "line",
        label: "Policy milestone",
        data,
        showLine: false,
        spanGaps: false,
        yAxisID: "yMilestone",
        pointRadius: 0,
        pointHoverRadius: 0,
        pointHitRadius: 0,
        // Not drawn on the chart itself (milestoneMarkersPlugin draws the
        // real dot at its precise date), but the tooltip's own color swatch
        // still reads these, so they need to match.
        pointBackgroundColor: color,
        pointBorderColor: color,
        isMilestone: true,
        milestoneText: m.text,
      });
    }
    return datasets;
  }

  function milestoneAxis() {
    return { display: false, min: 0, max: 1 };
  }

  function milestoneMarkersOptions() {
    return {
      markers: milestoneMarkers(),
      color: cssVar("--milestone-marker"),
      borderColor: cssVar("--surface-1"),
      radius: 5,
    };
  }

  // Draws the actual milestone dots, right on the x-axis line, at their
  // exact day-proportional pixel position (see milestoneMarkers()) rather
  // than at a category's integer pixel. Chart.js datasets can't be
  // positioned at a fractional category index, so this draws them directly
  // instead, interpolating between two known-good integer pixel positions
  // the same way yearBandsPlugin/drawPartyStrip already do above.
  const milestoneMarkersPlugin = {
    id: "milestoneMarkers",
    afterDraw(chart, _args, opts) {
      const markers = opts.markers;
      if (!markers || !markers.length) return;
      const { ctx, chartArea, scales } = chart;
      const xScale = scales.x;
      if (!chartArea) return;
      const pixelForIndex = (idx) => {
        const i0 = Math.floor(idx);
        const i1 = Math.ceil(idx);
        const p0 = xScale.getPixelForValue(i0);
        if (i0 === i1) return p0;
        const p1 = xScale.getPixelForValue(i1);
        return p0 + (p1 - p0) * (idx - i0);
      };
      const y = chartArea.bottom;
      const radius = opts.radius || 5;
      ctx.save();
      ctx.fillStyle = opts.color || "#c98a1f";
      ctx.strokeStyle = opts.borderColor || "#fff";
      ctx.lineWidth = 1.5;
      for (const m of markers) {
        const x = pixelForIndex(m.index);
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    },
  };
  Chart.register(milestoneMarkersPlugin);

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
    }
    document.getElementById("theme-toggle").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const currentlyDark = current ? current === "dark" : prefersDark;
      const next = currentlyDark ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      renderAll();
    });
  }

  // ---------- Data loading ----------
  async function loadData() {
    const res = await fetch(formConfig().dataUrl);
    const dataset = await res.json();
    state.dataset = dataset;
    state.quarterKeys = Object.keys(dataset.quarters); // already chronological from ingest script

    // Union offices across every quarter (not just the latest) so offices that
    // closed or were renamed earlier in the dataset's span stay selectable.
    // Each office's displayed name/state uses its most recent occurrence.
    const officeMap = new Map();
    let totalLabel = "All Offices (National total)";
    for (const qk of state.quarterKeys) {
      const q = dataset.quarters[qk];
      for (const code of Object.keys(q.offices)) {
        const o = q.offices[code];
        if (code === "TOTAL") {
          totalLabel = o.name.trim();
          continue;
        }
        officeMap.set(code, { code, name: o.name.trim(), state: o.state });
      }
    }
    const offices = Array.from(officeMap.values());
    offices.sort((a, b) => a.state.localeCompare(b.state) || a.name.localeCompare(b.name));
    state.officeIndex = offices;
    state.totalLabel = totalLabel;

    state.monthly = null;
    if (formConfig().monthlyDataUrl) {
      const monthlyRes = await fetch(formConfig().monthlyDataUrl);
      const monthlyDataset = await monthlyRes.json();
      state.monthly = monthlyDataset.months;
    }
  }

  // ---------- Office picker ----------
  // Rebuilds the <option> list -- called on load and every form switch, since
  // the two forms' office sets differ (I-485 includes service centers N-400
  // doesn't have at all). Listener setup is separate (initOfficeSelectListeners,
  // called once) so switching forms repeatedly doesn't stack duplicate handlers.
  function populateOfficeOptions() {
    const select = document.getElementById("office-select");
    select.innerHTML = "";

    const allOpt = document.createElement("option");
    allOpt.value = "TOTAL";
    allOpt.textContent = state.totalLabel || "All Offices (National total)";
    select.appendChild(allOpt);

    let currentGroup = null;
    let currentState = null;
    for (const o of state.officeIndex) {
      if (o.state !== currentState) {
        currentState = o.state;
        currentGroup = document.createElement("optgroup");
        currentGroup.label = currentState;
        select.appendChild(currentGroup);
      }
      const opt = document.createElement("option");
      opt.value = o.code;
      opt.textContent = `${o.name} (${o.code})`;
      currentGroup.appendChild(opt);
    }

    const params = new URLSearchParams(location.search);
    const fromUrl = params.get("office");
    const validCodes = new Set(["TOTAL", ...state.officeIndex.map((o) => o.code)]);
    if (fromUrl && validCodes.has(fromUrl)) {
      state.selectedCode = fromUrl;
    } else if (!validCodes.has(state.selectedCode)) {
      // Switched form and the previously selected code doesn't exist here
      // (e.g. an I-485 service center has no N-400 equivalent).
      state.selectedCode = "TOTAL";
    }
    select.value = state.selectedCode;

    const filterInput = document.getElementById("office-filter");
    filterInput.value = "";
    for (const opt of select.querySelectorAll("option, optgroup")) {
      opt.hidden = false;
    }
  }

  function initOfficeSelectListeners() {
    const select = document.getElementById("office-select");
    select.addEventListener("change", () => {
      state.selectedCode = select.value;
      syncUrl();
      renderAll();
    });

    const filterInput = document.getElementById("office-filter");
    filterInput.addEventListener("input", () => {
      const q = filterInput.value.trim().toLowerCase();
      for (const group of select.querySelectorAll("optgroup")) {
        let anyVisible = false;
        for (const opt of group.querySelectorAll("option")) {
          const match =
            !q ||
            opt.textContent.toLowerCase().includes(q) ||
            group.label.toLowerCase().includes(q);
          opt.hidden = !match;
          if (match) anyVisible = true;
        }
        group.hidden = !anyVisible;
      }
    });
  }

  function syncUrl() {
    const url = new URL(location.href);
    url.searchParams.set("form", state.formKey);
    url.searchParams.set("office", state.selectedCode);
    if (state.categoryKey === "total") {
      url.searchParams.delete("category");
    } else {
      url.searchParams.set("category", state.categoryKey);
    }
    if (state.denialChangeLag === 1) {
      url.searchParams.delete("denialChangeLag");
    } else {
      url.searchParams.set("denialChangeLag", state.denialChangeLag);
    }
    if (state.yearMode === "fy") {
      url.searchParams.delete("yearMode");
    } else {
      url.searchParams.set("yearMode", state.yearMode);
    }
    if (state.page === "dashboard") {
      url.searchParams.delete("page");
    } else {
      url.searchParams.set("page", state.page);
    }
    if (state.mapMetric === "denialRate") {
      url.searchParams.delete("mapMetric");
    } else {
      url.searchParams.set("mapMetric", state.mapMetric);
    }
    if (state.mapSensitivity === "10") {
      url.searchParams.delete("mapSensitivity");
    } else {
      url.searchParams.set("mapSensitivity", state.mapSensitivity);
    }
    history.replaceState(null, "", url);
  }

  function currentOfficeMeta() {
    if (state.selectedCode === "TOTAL") {
      return `National total across all ${state.officeIndex.length} offices.`;
    }
    const o = state.officeIndex.find((x) => x.code === state.selectedCode);
    return o ? `${o.name.trim()}, ${o.state} — office code ${o.code}` : "";
  }

  // ---------- National-only quarters ("All Field Offices"/"All Offices" only) ----------
  // USCIS also publishes a single national (not field-office-level) monthly
  // workbook per form -- see scripts/ingest_n400_monthly.py and
  // scripts/ingest_i485_monthly.py. When it covers month(s) past the last
  // quarter in the field-office dataset, complete fiscal quarters among
  // them (all 3 months present) are summed into one quarter-shaped entry
  // and appended to the right of every time-series chart below, same as
  // any other quarter -- but only while viewing "All Field Offices"/"All
  // Offices": this report has no office breakdown, so
  // periodOfficeRecord() naturally returns null for it under any other
  // selection, same as a quarter an office didn't exist in yet. A
  // trailing INCOMPLETE fiscal quarter (not yet 3 months deep) is held
  // back entirely -- see nationalOnlyLeftoverMonths(), which the Pending
  // chart's own footnote reads instead.
  function nationalOnlyMonthGroups() {
    if (state.selectedCode !== "TOTAL" || !state.monthly || !state.monthly.length) return [];
    const lastQ = state.dataset.quarters[state.quarterKeys[state.quarterKeys.length - 1]];
    const newMonths = state.monthly.filter((m) => m.periodStart > lastQ.periodEnd);
    const groups = [];
    for (const m of newMonths) {
      const prev = groups[groups.length - 1];
      if (prev && prev[0].fy === m.fy && prev[0].fiscalQuarter === m.fiscalQuarter) {
        prev.push(m);
      } else {
        groups.push([m]);
      }
    }
    return groups;
  }

  // Sums a complete fiscal quarter's 3 monthly rows into one quarter-
  // shaped period object -- flow fields (received/approved/denied) are
  // summed across the 3 months, pending (a point-in-time stock, not a
  // flow) is taken from the last month, same "flows vs. a quarter-end
  // snapshot" distinction every quarterly report already makes. A null in
  // any of the 3 months propagates to a null result rather than silently
  // summing through a gap as if it were zero.
  function aggregateNationalOnlyQuarter(months) {
    const first = months[0];
    const last = months[months.length - 1];
    const buckets = Object.keys(first.offices.TOTAL).filter(
      (k) => first.offices.TOTAL[k] && typeof first.offices.TOTAL[k] === "object" && "received" in first.offices.TOTAL[k]
    );
    const office = { code: "TOTAL", name: first.offices.TOTAL.name, state: null, suppressed: {} };
    for (const bucket of buckets) {
      const sumField = (field) => {
        const values = months.map((m) => m.offices.TOTAL[bucket][field]);
        return values.some((v) => v == null) ? null : values.reduce((s, v) => s + v, 0);
      };
      office[bucket] = {
        received: sumField("received"),
        approved: sumField("approved"),
        denied: sumField("denied"),
        pending: last.offices.TOTAL[bucket].pending,
      };
      office.suppressed[bucket] = { received: false, approved: false, denied: false, pending: false };
    }
    return {
      periodStart: first.periodStart,
      periodEnd: last.periodEnd,
      label: `FY${first.fy} Q${first.fiscalQuarter}`,
      fy: first.fy,
      quarter: first.fiscalQuarter,
      needsVerification: false,
      isNationalOnly: true,
      offices: { TOTAL: office },
    };
  }

  function nationalOnlyQuarters() {
    return nationalOnlyMonthGroups()
      .filter((months) => months.length === 3)
      .map(aggregateNationalOnlyQuarter);
  }

  // The trailing incomplete fiscal quarter's raw months (today: just Oct
  // 2026, one month into FY2027 Q1) -- held back from every chart (see
  // nationalOnlyQuarters()), but still worth a number: the Pending
  // chart's footnote reads the latest one's pending count directly.
  function nationalOnlyLeftoverMonths() {
    const groups = nationalOnlyMonthGroups();
    const last = groups[groups.length - 1];
    return last && last.length < 3 ? last : [];
  }

  // The period list every time-series chart/table iterates over: the
  // quarterly backbone (state.quarterKeys -- left untouched everywhere else,
  // including the map and outlier panel, which need real office-level data)
  // plus any trailing national-only quarter(s). Each entry is a quarter-
  // shaped object (periodStart/periodEnd/label/fy/quarter/offices), with
  // isNationalOnly set so callers can tell which kind they've got.
  function activePeriods() {
    const quarterly = state.quarterKeys.map((k) =>
      Object.assign({ isNationalOnly: false }, state.dataset.quarters[k])
    );
    return quarterly.concat(nationalOnlyQuarters());
  }

  // Index into activePeriods() where the national-only quarter(s) begin
  // (equal to its full length when there's none, so "index >= this" is
  // always false and every caller below is a no-op in that case).
  function nationalOnlyStartIndex() {
    return state.quarterKeys.length;
  }

  // ---------- Derived series ----------
  function officeRecord(quarterKey) {
    const q = state.dataset.quarters[quarterKey];
    return q.offices[state.selectedCode] || null;
  }

  function periodOfficeRecord(period) {
    return period.offices[state.selectedCode] || null;
  }

  // Quarter label for chart tooltips and table rows -- kept in sync with
  // state.yearMode so it always matches what the x-axis itself is showing
  // (a tooltip reading "FY2015 Q1" while the axis reads "CY2014 Q4" would
  // look like a bug, not a deliberate choice). Works the same for a
  // national-only quarter (see aggregateNationalOnlyQuarter()) -- it's
  // quarter-shaped too, just sourced differently.
  function axisLabelFor(q) {
    if (state.yearMode === "cy") {
      return `CY${calendarYearOf(q.periodEnd)} Q${calendarQuarterOf(q.periodEnd)}`;
    }
    return q.label;
  }

  function quarterLabels() {
    return activePeriods().map((p) => axisLabelFor(p));
  }

  function quarterLabelsForTable() {
    return activePeriods().map((p) => {
      const label = axisLabelFor(p);
      if (p.isNationalOnly) return `${label} (national total only)`;
      return p.needsVerification ? `${label} (PDF)` : label;
    });
  }

  function seriesFor(field, bucket) {
    // bucket: "total" | "nat" | "mil"
    // undefined = office not present in this quarter's report at all;
    // null = office reported, but USCIS suppressed this specific value (D).
    return activePeriods().map((p) => {
      const rec = periodOfficeRecord(p);
      if (!rec) return undefined;
      return rec[bucket][field];
    });
  }

  // True where the selected office has no record at all for that quarter
  // (didn't exist / wasn't in the report yet) -- distinct from a USCIS-
  // suppressed (D) value, which implies the office reported but the cell
  // was withheld for a small count.
  function officeAvailability() {
    return activePeriods().map((p) => periodOfficeRecord(p) !== null);
  }

  function suppressedFor(field, bucket) {
    return activePeriods().map((p) => {
      const rec = periodOfficeRecord(p);
      if (!rec) return false;
      return rec.suppressed[bucket][field];
    });
  }

  function rateSeries() {
    const bucket = activeRateBucket();
    const approved = seriesFor("approved", bucket);
    const denied = seriesFor("denied", bucket);
    const availability = officeAvailability();
    const denialRate = [];
    for (let i = 0; i < approved.length; i++) {
      const a = approved[i];
      const d = denied[i];
      if (a == null || d == null || a + d === 0) {
        // undefined = office not in this quarter's report; null = reported
        // but this specific rate can't be computed (a suppressed value, or
        // zero decided cases).
        denialRate.push(availability[i] ? null : undefined);
      } else {
        denialRate.push((d / (a + d)) * 100);
      }
    }
    return { denialRate };
  }

  // Percentage-point change in denial rate vs. `lag` quarters earlier
  // (same rateSeries() denial rate every other chart uses, so this always
  // matches the active form/category). undefined = one side of the
  // comparison has no office record at all (including simply not enough
  // history yet, e.g. lag=4 in the dataset's first year); null = both
  // quarters have a record but the rate itself couldn't be computed
  // (suppressed, or zero decided cases).
  function denialRateChangeSeries(lag) {
    const { denialRate } = rateSeries();
    const availability = officeAvailability();
    return denialRate.map((_v, i) => {
      const j = i - lag;
      if (j < 0 || !availability[i] || !availability[j]) return undefined;
      const cur = denialRate[i];
      const prior = denialRate[j];
      if (cur == null || prior == null) return null;
      return cur - prior;
    });
  }

  // Completions (approved + denied) ÷ received, active bucket. Below 1 means
  // the office completed fewer cases than it received that quarter.
  function efficiencySeries() {
    const bucket = activeBucket();
    const received = seriesFor("received", bucket);
    const approved = seriesFor("approved", bucket);
    const denied = seriesFor("denied", bucket);
    const availability = officeAvailability();
    return received.map((r, i) => {
      const a = approved[i];
      const d = denied[i];
      if (r == null || a == null || d == null || r === 0) {
        return availability[i] ? null : undefined;
      }
      return (a + d) / r;
    });
  }

  // Pending ÷ completions (approved + denied) × 3 months, active bucket --
  // a rough "quarters of backlog, in months" capacity gauge. A national-
  // only quarter (see aggregateNationalOnlyQuarter()) is 3 real months of
  // flow too, so this needs no special case for it.
  function backlogMonthsSeries() {
    const bucket = activeBucket();
    const pending = seriesFor("pending", bucket);
    const approved = seriesFor("approved", bucket);
    const denied = seriesFor("denied", bucket);
    const availability = officeAvailability();
    return pending.map((p, i) => {
      const a = approved[i];
      const d = denied[i];
      if (p == null || a == null || d == null || a + d === 0) {
        return availability[i] ? null : undefined;
      }
      return (p / (a + d)) * 3;
    });
  }

  // ---------- Outlier analysis ----------
  // Independent of the office picker: scans every office for the most
  // recent quarter and flags whichever ones sit statistically far from
  // their peers on a few metrics. A minimum-volume floor per metric keeps
  // small offices' noisy ratios (e.g. one denial out of five decided cases)
  // from crowding out genuine disparities at busier offices.
  function meanStd(values) {
    const n = values.length;
    const mean = values.reduce((s, v) => s + v, 0) / n;
    const variance = values.reduce((s, v) => s + (v - mean) * (v - mean), 0) / n;
    return { mean, std: Math.sqrt(variance) };
  }

  function zOutliers(rows, valueKey, volumeKey, minVolume, threshold) {
    const candidates = rows.filter(
      (r) => r[valueKey] != null && r[volumeKey] != null && r[volumeKey] >= minVolume
    );
    if (candidates.length < 5) return { outliers: [], mean: 0, std: 0 };
    const { mean, std } = meanStd(candidates.map((r) => r[valueKey]));
    if (std === 0) return { outliers: [], mean, std };
    const outliers = candidates
      .map((r) => ({ row: r, z: (r[valueKey] - mean) / std }))
      .filter((o) => Math.abs(o.z) >= threshold)
      .sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
    return { outliers, mean, std };
  }

  function computeOfficeMetricsForQuarter(quarterKey, prevQuarterKey) {
    const bucket = activeBucket();
    const rateBucket = activeRateBucket();
    const q = state.dataset.quarters[quarterKey];
    const prevQ = prevQuarterKey ? state.dataset.quarters[prevQuarterKey] : null;
    const rows = [];
    for (const code of Object.keys(q.offices)) {
      if (code === "TOTAL") continue;
      const o = q.offices[code];
      const { received: r, approved: a, denied: d, pending: p } = o[bucket];
      const { approved: ra, denied: rd } = o[rateBucket];
      // Each derived metric only needs its own inputs non-null -- a
      // suppressed `denied` cell (common at small offices) shouldn't also
      // blank out a metric like pending that never reads it.
      if (r == null && a == null && d == null && p == null) continue;
      const decided = a != null && d != null ? a + d : null;
      const efficiency = decided != null && r != null && r > 0 ? decided / r : null;
      const backlogMonths = decided != null && decided > 0 && p != null ? (p / decided) * 3 : null;
      const rateDecided = ra != null && rd != null ? ra + rd : null;
      const denialRate = rateDecided != null && rateDecided > 0 ? (rd / rateDecided) * 100 : null;
      let qoqReceived = null;
      let denialRateChange = null;
      const prevO = prevQ ? prevQ.offices[code] : null;
      if (prevO && r != null && prevO[bucket].received) {
        qoqReceived = ((r - prevO[bucket].received) / prevO[bucket].received) * 100;
      }
      if (prevO && denialRate != null) {
        const { approved: pra, denied: prd } = prevO[rateBucket];
        const prevRateDecided = pra != null && prd != null ? pra + prd : null;
        if (prevRateDecided != null && prevRateDecided > 0) {
          denialRateChange = denialRate - (prd / prevRateDecided) * 100;
        }
      }
      rows.push({
        code,
        name: o.name.trim(),
        state: o.state,
        received: r,
        decided,
        pending: p,
        efficiency,
        backlogMonths,
        denialRate,
        qoqReceived,
        denialRateChange,
      });
    }
    return rows;
  }

  function computeOutliers() {
    const latestKey = state.quarterKeys[state.quarterKeys.length - 1];
    const prevKey = state.quarterKeys[state.quarterKeys.length - 2];
    const rows = computeOfficeMetricsForQuarter(latestKey, prevKey);

    const MIN_DECIDED = 100;
    const MIN_RECEIVED = 100;
    const Z_THRESHOLD = 1.3;
    const flagsByOffice = new Map();

    function addFlag(row, sentiment, text, z) {
      if (!flagsByOffice.has(row.code)) {
        flagsByOffice.set(row.code, { code: row.code, name: row.name, state: row.state, flags: [] });
      }
      flagsByOffice.get(row.code).flags.push({ sentiment, text, absZ: Math.abs(z) });
    }

    const denial = zOutliers(rows, "denialRate", "decided", MIN_DECIDED, Z_THRESHOLD);
    for (const { row, z } of denial.outliers) {
      if (z > 0) {
        addFlag(
          row,
          "concern",
          `Denial rate ${row.denialRate.toFixed(1)}% this quarter, vs a ${denial.mean.toFixed(1)}% average across offices this size (${fmtInt.format(row.decided)} decided cases).`,
          z
        );
      } else {
        addFlag(
          row,
          "positive",
          `Denial rate just ${row.denialRate.toFixed(1)}% this quarter, well below the ${denial.mean.toFixed(1)}% average (${fmtInt.format(row.decided)} decided cases).`,
          z
        );
      }
    }

    const efficiency = zOutliers(rows, "efficiency", "received", MIN_RECEIVED, Z_THRESHOLD);
    for (const { row, z } of efficiency.outliers) {
      if (z < 0) {
        addFlag(
          row,
          "concern",
          `Completed only ${Math.round(row.efficiency * 100)}% as many cases as it received this quarter (efficiency ${row.efficiency.toFixed(2)} vs a ${efficiency.mean.toFixed(2)} average) — backlog growing fast.`,
          z
        );
      } else {
        addFlag(
          row,
          "positive",
          `Completed ${Math.round(row.efficiency * 100)}% as many cases as it received this quarter (efficiency ${row.efficiency.toFixed(2)} vs a ${efficiency.mean.toFixed(2)} average) — working down its backlog.`,
          z
        );
      }
    }

    const backlog = zOutliers(rows, "backlogMonths", "decided", MIN_DECIDED, Z_THRESHOLD);
    for (const { row, z } of backlog.outliers) {
      if (z > 0) {
        addFlag(
          row,
          "concern",
          `Would take roughly ${Math.round(row.backlogMonths)} months to clear its pending backlog at this quarter's pace, vs a ${Math.round(backlog.mean)}-month average.`,
          z
        );
      }
    }

    const qoq = zOutliers(rows, "qoqReceived", "received", MIN_RECEIVED, Z_THRESHOLD);
    for (const { row, z } of qoq.outliers) {
      const dir = row.qoqReceived >= 0 ? "more" : "fewer";
      addFlag(
        row,
        "neutral",
        `Received ${row.qoqReceived >= 0 ? "+" : ""}${row.qoqReceived.toFixed(0)}% ${dir} applications than last quarter (${fmtInt.format(row.received)} this quarter) — a much bigger swing than most offices.`,
        z
      );
    }

    const offices = Array.from(flagsByOffice.values());
    for (const o of offices) {
      o.maxAbsZ = Math.max(...o.flags.map((f) => f.absZ));
      o.flags.sort((a, b) => b.absZ - a.absZ);
    }
    offices.sort((a, b) => b.flags.length - a.flags.length || b.maxAbsZ - a.maxAbsZ);

    return { latestKey, offices: offices.slice(0, 10) };
  }

  function renderOutlierPanel() {
    const { latestKey, offices } = computeOutliers();
    const quarter = state.dataset.quarters[latestKey];

    const categorySuffix = state.categoryKey === "total" ? "" : `, ${categoryLabel(state.categoryKey)} only`;
    document.getElementById("outliers-quarter-label").textContent = `— ${quarter.label}${categorySuffix}`;
    document.getElementById("outliers-note").textContent =
      `Offices whose denial rate, completion efficiency, backlog clearance time, or quarter-over-quarter ` +
      `application volume sits statistically far from their peers this quarter (at least 100 decided cases ` +
      `or applications received, to keep small offices' noisy ratios from crowding this out). Computed fresh ` +
      `from each new quarter, not a fixed list — click an office to see its full history above.`;

    const list = document.getElementById("outliers-list");
    list.innerHTML = "";

    if (offices.length === 0) {
      const p = document.createElement("p");
      p.className = "chart-note";
      p.textContent = "No offices stood out from their peers by this measure this quarter.";
      list.appendChild(p);
      return;
    }

    for (const o of offices) {
      const card = document.createElement("div");
      card.className = "outlier-office";

      const header = document.createElement("button");
      header.className = "outlier-office-header";
      header.type = "button";

      const nameSpan = document.createElement("span");
      nameSpan.className = "outlier-office-name";
      nameSpan.textContent = `${o.name} (${o.code})`;
      header.appendChild(nameSpan);

      const locSpan = document.createElement("span");
      locSpan.className = "outlier-office-loc";
      locSpan.textContent = o.state || "";
      header.appendChild(locSpan);

      header.addEventListener("click", () => {
        const select = document.getElementById("office-select");
        select.value = o.code;
        select.dispatchEvent(new Event("change"));
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      card.appendChild(header);

      const ul = document.createElement("ul");
      ul.className = "outlier-reasons";
      for (const f of o.flags) {
        const li = document.createElement("li");
        li.className = `outlier-reason ${f.sentiment}`;
        li.textContent = f.text;
        ul.appendChild(li);
      }
      card.appendChild(ul);

      list.appendChild(card);
    }
  }

  // ---------- National map ----------
  // Approximate city-center [lon, lat] for every real field office (not the
  // 6 I-485 service centers, which have no public-facing location and whose
  // `state` field is a "Service Center" sentinel rather than a real state,
  // and not the TOTAL pseudo-office). Precision to the right city is what
  // matters here, not street-address accuracy.
  const OFFICE_COORDS = {
    ABQ: [-106.6504, 35.0844],
    ALB: [-73.7562, 42.6526],
    ANC: [-149.9003, 61.2181],
    ATL: [-84.388, 33.749],
    BAL: [-76.6122, 39.2904],
    BNY: [-73.9442, 40.6782],
    BOI: [-116.2023, 43.615],
    BOS: [-71.0589, 42.3601],
    BUF: [-78.8784, 42.8864],
    CHI: [-87.6298, 41.8781],
    CHL: [-79.9311, 32.7765],
    CHS: [-81.6326, 38.3498],
    CIN: [-84.512, 39.1031],
    CLE: [-81.6944, 41.4993],
    CLM: [-82.9988, 39.9612],
    CLT: [-80.8431, 35.2271],
    CVC: [-117.0842, 32.6401],
    DAL: [-96.797, 32.7767],
    DEN: [-104.9903, 39.7392],
    DET: [-83.0458, 42.3314],
    DSM: [-93.625, 41.5868],
    DVD: [-75.4664, 39.1293],
    ELP: [-106.485, 31.7619],
    FRE: [-119.7871, 36.7378],
    FSA: [-94.3985, 35.3859],
    GRR: [-82.2271, 34.9387],
    HAR: [-72.6734, 41.7658],
    HEL: [-112.0391, 46.5891],
    HHW: [-157.8583, 21.3069],
    HIA: [-80.2781, 25.8576],
    HLG: [-97.6961, 26.1906],
    HOU: [-95.3698, 29.7604],
    IMP: [-115.5694, 32.8475],
    INP: [-86.1581, 39.7684],
    JAC: [-81.6557, 30.3322],
    KAN: [-94.5786, 39.0997],
    KND: [-80.3173, 25.6793],
    LAC: [-118.0817, 33.9022],
    LAW: [-71.1631, 42.707],
    LNY: [-73.2004, 40.8198],
    LOS: [-118.2437, 34.0522],
    LOU: [-85.7585, 38.2527],
    LVG: [-115.1398, 36.1699],
    MAN: [-71.4548, 42.9956],
    MEM: [-90.049, 35.1495],
    MGA: [-86.3, 32.3668],
    MIA: [-80.1918, 25.7617],
    MIL: [-87.9065, 43.0389],
    MTL: [-74.8907, 39.934],
    NEW: [-74.1724, 40.7357],
    NJC: [-74.3149, 40.8837],
    NOL: [-90.0715, 29.9511],
    NOR: [-76.2859, 36.8508],
    NTN: [-86.7816, 36.1627],
    NYC: [-74.006, 40.7128],
    OFM: [-81.8723, 26.6406],
    OKC: [-97.5164, 35.4676],
    OKL: [-80.1373, 26.1751],
    OMA: [-95.9345, 41.2565],
    ORL: [-81.3792, 28.5383],
    PHI: [-75.1652, 39.9526],
    PHO: [-112.074, 33.4484],
    PIT: [-79.9959, 40.4406],
    POM: [-70.2568, 43.6591],
    POO: [-122.6784, 45.5152],
    PRO: [-71.4128, 41.824],
    QNS: [-73.7949, 40.7282],
    RAL: [-78.6382, 35.7796],
    REN: [-119.8138, 39.5296],
    SAA: [-117.8677, 33.7455],
    SAC: [-121.4944, 38.5816],
    SBD: [-117.2898, 34.1083],
    SEA: [-122.3321, 47.6062],
    SFR: [-122.4194, 37.7749],
    SFV: [-118.4723, 34.2642],
    SLC: [-111.891, 40.7608],
    SNA: [-98.4936, 29.4241],
    SND: [-117.1611, 32.7157],
    SNJ: [-121.8863, 37.3382],
    SPM: [-93.09, 44.9537],
    SPO: [-117.426, 47.6588],
    STA: [-73.0837, 44.8109],
    STL: [-90.1994, 38.627],
    TAM: [-82.4572, 27.9506],
    TUC: [-110.9747, 32.2226],
    WAS: [-77.0369, 38.9072],
    WIC: [-97.3301, 37.6872],
    WPB: [-80.0534, 26.7153],
    YAK: [-120.5059, 46.6021],
  };

  // Outside AlbersUSA's composite (continental US + AK/HI insets), so these
  // are drawn in their own small inset boxes instead -- see
  // territoryInsetPixel() and buildTerritoryInsetChrome() below.
  const TERRITORY_COORDS = {
    AGA: [144.7937, 13.4443], // Hagatna, Guam
    CHA: [-64.9307, 18.3419], // Charlotte Amalie, USVI
    CHR: [-64.705, 17.7478], // Christiansted, USVI
    SAJ: [-66.1057, 18.4655], // San Juan, PR
  };

  const PR_USVI_INSET = { x: 1000, y: 400, w: 130, h: 100 };
  const GUAM_INSET = { x: 1000, y: 520, w: 130, h: 80 };
  const PR_USVI_LON_RANGE = [-67.3, -64.5];
  const PR_USVI_LAT_RANGE = [17.5, 18.7];

  function territoryInsetPixel(code) {
    if (code === "AGA") {
      return [GUAM_INSET.x + GUAM_INSET.w / 2, GUAM_INSET.y + GUAM_INSET.h / 2];
    }
    const [lon, lat] = TERRITORY_COORDS[code];
    const fx = (lon - PR_USVI_LON_RANGE[0]) / (PR_USVI_LON_RANGE[1] - PR_USVI_LON_RANGE[0]);
    const fy = (lat - PR_USVI_LAT_RANGE[0]) / (PR_USVI_LAT_RANGE[1] - PR_USVI_LAT_RANGE[0]);
    const pad = 20;
    return [
      PR_USVI_INSET.x + pad + fx * (PR_USVI_INSET.w - 2 * pad),
      PR_USVI_INSET.y + (PR_USVI_INSET.h - pad) - fy * (PR_USVI_INSET.h - 2 * pad),
    ];
  }

  function buildTerritoryInsetChrome() {
    const g = svgEl("g", { class: "map-inset-chrome" });
    for (const [box, label] of [
      [PR_USVI_INSET, "PR / USVI"],
      [GUAM_INSET, "Guam"],
    ]) {
      g.appendChild(svgEl("rect", { x: box.x, y: box.y, width: box.w, height: box.h, class: "map-inset-box" }));
      const text = svgEl("text", { x: box.x + box.w / 2, y: box.y - 6, class: "map-inset-label" });
      text.textContent = label;
      g.appendChild(text);
    }
    return g;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    return el;
  }

  // Loaded once and cached on state.mapGeo -- the basemap doesn't change
  // between forms/metrics, only which offices/colors are drawn on top of it.
  async function loadMapGeo() {
    if (state.mapGeo) return state.mapGeo;
    const res = await fetch("data/us-states-10m.json");
    const topology = await res.json();
    const statesGeo = topojson.feature(topology, topology.objects.states);
    // AlbersUSA's own default scale/translate are tuned for a specific
    // canvas size that doesn't match this map's -- fitSize() computes
    // values that fit this GeoJSON (continental US + AK/HI) into [1060,
    // 600] instead. Using one projection instance for both the state paths
    // (via geoPath) and every office's lon/lat guarantees they can't drift
    // out of sync; an earlier version used a separately pre-projected
    // basemap plus a guessed-at-matching scale/translate for the office
    // points, which put every dot tens to hundreds of miles off (verified
    // by checking projected city positions against their actual state's
    // bounds -- see "National map" in the README).
    const projection = d3.geoAlbersUsa().fitSize([1060, 600], statesGeo);
    const pathGen = d3.geoPath(projection);
    state.mapGeo = { statesGeo, pathGen, projection };
    return state.mapGeo;
  }

  function officePixel(code, mapGeo) {
    if (TERRITORY_COORDS[code]) return territoryInsetPixel(code);
    const coords = OFFICE_COORDS[code];
    if (!coords) return null;
    return mapGeo.projection(coords);
  }

  // z-score thresholds for each "how unusual" level, from the one-tailed
  // normal distribution (e.g. a z-score of 1.3 or beyond happens by chance
  // only about 1 time in 10 for a typical office, in one direction).
  const MAP_SENSITIVITY_LEVELS = {
    20: { z: 1.645, label: "1 in 20" },
    10: { z: 1.3, label: "1 in 10" },
    5: { z: 0.84, label: "1 in 5" },
  };

  function currentMapSensitivity() {
    return MAP_SENSITIVITY_LEVELS[state.mapSensitivity];
  }

  const MAP_DOT_R_TYPICAL = 3;
  const MAP_DOT_R_OUTLIER_MIN = 6; // at the sensitivity threshold itself
  const MAP_DOT_R_OUTLIER_MAX = 11; // reached once |z| is 1.2 past the threshold
  const MAP_DOT_R_OUTLIER_SPAN = 1.2;

  // Dot size grows with how far past the "notable" cutoff an office's
  // z-score sits, so an office that's barely notable and one that's wildly
  // notable don't look the same -- capped so a single extreme outlier can't
  // dwarf the rest of the map.
  function outlierDotRadius(absZ, threshold) {
    const t = Math.min(1, Math.max(0, (absZ - threshold) / MAP_DOT_R_OUTLIER_SPAN));
    return MAP_DOT_R_OUTLIER_MIN + t * (MAP_DOT_R_OUTLIER_MAX - MAP_DOT_R_OUTLIER_MIN);
  }

  const MAP_METRICS = {
    denialRate: {
      label: "Denial rate",
      valueKey: "denialRate",
      volumeKey: "decided",
      minVolume: 100,
      format: (v) => `${v.toFixed(1)}%`,
      concernIsHigh: true,
      note: "Share of decided cases that ended in denial this quarter (same category as the dashboard's Denial rate chart). Offices with at least 100 decided cases.",
    },
    pending: {
      label: "Pending cases",
      valueKey: "pending",
      volumeKey: "pending",
      minVolume: 50,
      format: (v) => fmtInt.format(v),
      concernIsHigh: true,
      note: "Total pending cases as of quarter end. Offices with at least 50 pending cases -- note this naturally tends to flag an office's largest, busiest locations, not necessarily mismanaged ones.",
    },
    denialRateChange: {
      label: "Denial rate change",
      valueKey: "denialRateChange",
      volumeKey: "decided",
      minVolume: 100,
      format: (v) => fmtPp(v),
      concernIsHigh: true,
      note: "Percentage-point change in denial rate versus the prior quarter. Offices with at least 100 decided cases in both quarters.",
    },
    efficiency: {
      label: "Efficiency",
      valueKey: "efficiency",
      volumeKey: "received",
      minVolume: 100,
      format: (v) => v.toFixed(2),
      concernIsHigh: false,
      note: "Completions (approved + denied) ÷ received this quarter. Offices with at least 100 applications received.",
    },
  };

  function computeMapRows() {
    const latestKey = state.quarterKeys[state.quarterKeys.length - 1];
    const prevKey = state.quarterKeys[state.quarterKeys.length - 2];
    const rows = computeOfficeMetricsForQuarter(latestKey, prevKey).filter(
      (r) => OFFICE_COORDS[r.code] || TERRITORY_COORDS[r.code]
    );
    return { latestKey, rows };
  }

  function mapFlagText(metric, row, mean, concern) {
    const value = metric.format(row[metric.valueKey]);
    const avg = metric.format(mean);
    switch (metric.valueKey) {
      case "denialRate":
        return concern
          ? `Denial rate ${value} this quarter, vs a ${avg} average across offices this size.`
          : `Denial rate just ${value} this quarter, well below the ${avg} average.`;
      case "pending":
        return `${value} pending cases this quarter, vs a ${avg} average across offices this size.`;
      case "denialRateChange":
        return concern
          ? `Denial rate rose ${value} versus last quarter, vs a ${avg} average swing.`
          : `Denial rate fell ${value} versus last quarter, vs a ${avg} average swing.`;
      case "efficiency":
        return concern
          ? `Completed only ${Math.round(row.efficiency * 100)}% as many cases as it received this quarter (efficiency ${value} vs a ${avg} average) — backlog growing fast.`
          : `Completed ${Math.round(row.efficiency * 100)}% as many cases as it received this quarter (efficiency ${value} vs a ${avg} average) — working down its backlog.`;
      default:
        return `${value} vs a ${avg} average.`;
    }
  }

  async function renderMap() {
    const svg = document.getElementById("national-map");
    const mapGeo = await loadMapGeo();
    if (state.page !== "map") return; // user navigated away while the basemap was loading
    svg.innerHTML = "";
    hideMapTooltip();

    const statesGroup = svgEl("g", { class: "map-states" });
    for (const feature of mapGeo.statesGeo.features) {
      const d = mapGeo.pathGen(feature);
      if (!d) continue;
      const path = svgEl("path", { d, class: "map-state" });
      path.appendChild(svgEl("title")).textContent = feature.properties.name;
      statesGroup.appendChild(path);
    }
    svg.appendChild(statesGroup);
    svg.appendChild(buildTerritoryInsetChrome());

    const metricKey = state.mapMetric;
    const metric = MAP_METRICS[metricKey];
    const { latestKey, rows } = computeMapRows();
    const sensitivity = currentMapSensitivity();
    const { outliers, mean } = zOutliers(rows, metric.valueKey, metric.volumeKey, metric.minVolume, sensitivity.z);
    const outlierZByCode = new Map(outliers.map((o) => [o.row.code, o.z]));

    document.getElementById("map-empty-note").hidden = rows.some((r) => r[metric.valueKey] != null);

    const dotsGroup = svgEl("g", { class: "map-dots" });
    for (const row of rows) {
      const pixel = officePixel(row.code, mapGeo);
      if (!pixel) continue;
      const [x, y] = pixel;
      // Every real office gets a dot, even when this metric can't be
      // computed for it this quarter (most often a USCIS-suppressed cell,
      // same as the "D (suppressed)" gap shown in the dashboard's own
      // tables) -- silently omitting the dot instead looked like the map
      // was missing offices rather than missing a number.
      const hasValue = row[metric.valueKey] != null;
      const z = hasValue ? outlierZByCode.get(row.code) : undefined;
      const isOutlier = z !== undefined;
      const concern = isOutlier && (metric.concernIsHigh ? z > 0 : z < 0);
      const cls = !hasValue
        ? "map-dot-nodata"
        : isOutlier
          ? concern
            ? "map-dot-concern"
            : "map-dot-positive"
          : "map-dot-normal";
      const r = isOutlier ? outlierDotRadius(Math.abs(z), sensitivity.z) : MAP_DOT_R_TYPICAL;
      const circle = svgEl("circle", {
        cx: x,
        cy: y,
        r,
        class: `map-dot ${cls}`,
        tabindex: "0",
        role: "button",
        "aria-label": `${row.name} (${row.code}), ${row.state}`,
      });
      circle.addEventListener("click", () => selectOfficeFromMap(row.code));
      circle.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") selectOfficeFromMap(row.code);
      });
      const show = () => showMapTooltip(circle, row, metric, isOutlier, concern);
      circle.addEventListener("mouseenter", show);
      circle.addEventListener("focus", show);
      circle.addEventListener("mouseleave", hideMapTooltip);
      circle.addEventListener("blur", hideMapTooltip);
      dotsGroup.appendChild(circle);
    }
    svg.appendChild(dotsGroup);

    renderMapLegend(metric);
    renderMapOutlierList(metric, outliers, mean, latestKey);
  }

  function selectOfficeFromMap(code) {
    setPage("dashboard");
    const select = document.getElementById("office-select");
    select.value = code;
    select.dispatchEvent(new Event("change")); // same path the outlier panel uses, so office-select stays in sync
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // A custom tooltip rather than the dot's native SVG <title> -- a native
  // title tooltip has a ~1s hover delay and tiny plain-text styling, easy to
  // miss on a 3-6px dot, whereas this shows immediately and matches the
  // rest of the app's look. Anchored to the dot's own screen position
  // (not the cursor), via getBoundingClientRect so it's correct regardless
  // of how the SVG's viewBox is currently scaled.
  function showMapTooltip(circle, row, metric, isOutlier, concern) {
    const tooltip = document.getElementById("map-tooltip");
    const wrapRect = circle.closest(".map-wrap").getBoundingClientRect();
    const dotRect = circle.getBoundingClientRect();
    tooltip.style.left = `${dotRect.left + dotRect.width / 2 - wrapRect.left}px`;
    tooltip.style.top = `${dotRect.top - wrapRect.top - 6}px`;

    tooltip.innerHTML = "";
    const strong = document.createElement("strong");
    strong.textContent = `${row.name} (${row.code})`;
    tooltip.appendChild(strong);
    const loc = document.createElement("div");
    loc.className = "map-tooltip-loc";
    loc.textContent = row.state || "";
    tooltip.appendChild(loc);
    const val = document.createElement("div");
    if (row[metric.valueKey] == null) {
      val.textContent = `${metric.label}: not available this quarter (likely a USCIS-suppressed figure)`;
    } else {
      const status = isOutlier ? (concern ? " · notable" : " · standout") : "";
      val.textContent = `${metric.label}: ${metric.format(row[metric.valueKey])}${status}`;
    }
    tooltip.appendChild(val);

    tooltip.hidden = false;
  }

  function hideMapTooltip() {
    document.getElementById("map-tooltip").hidden = true;
  }

  function renderMapLegend(metric) {
    renderLegend("map-legend", [
      { label: `Notable (${metric.concernIsHigh ? "higher" : "lower"})`, color: cssVar("--critical") },
      { label: `Notable (${metric.concernIsHigh ? "lower" : "higher"})`, color: cssVar("--good") },
      { label: "Typical", color: cssVar("--text-muted") },
    ]);
    const sensitivity = currentMapSensitivity();
    document.getElementById("map-metric-note").textContent =
      `"Typical" offices fall within the normal range for offices their size. "Notable" offices sit far enough ` +
      `from the average for similar-sized offices that fewer than roughly ${sensitivity.label} would normally land ` +
      `that far out just from ordinary quarter-to-quarter ups and downs (z-score ≥ ${sensitivity.z}). Larger dots ` +
      `are further from that typical range. A hollow dot means this metric isn't available for that office this ` +
      `quarter, usually because USCIS suppressed the underlying figure for a small count.`;
  }

  function renderMapOutlierList(metric, outliers, mean, latestKey) {
    const quarter = state.dataset.quarters[latestKey];
    const categorySuffix = state.categoryKey === "total" ? "" : `, ${categoryLabel(state.categoryKey)} only`;
    document.getElementById("map-quarter-label").textContent = `— ${quarter.label}${categorySuffix}`;
    document.getElementById("map-outliers-quarter-label").textContent = `— ${quarter.label}${categorySuffix}`;
    const sensitivity = currentMapSensitivity();
    document.getElementById("map-outliers-note").textContent =
      `Offices whose ${metric.label.toLowerCase()} this quarter is far enough from the average for similarly ` +
      `sized offices that fewer than roughly ${sensitivity.label} would normally land that far out by ordinary ` +
      `variation (z-score ≥ ${sensitivity.z}). Computed fresh from each new quarter -- click a dot or an ` +
      `office below to see its full history on the dashboard.`;

    const list = document.getElementById("map-outliers-list");
    list.innerHTML = "";

    if (outliers.length === 0) {
      const p = document.createElement("p");
      p.className = "chart-note";
      p.textContent = "No offices stood out from their peers by this measure this quarter.";
      list.appendChild(p);
      return;
    }

    for (const { row, z } of outliers) {
      const concern = metric.concernIsHigh ? z > 0 : z < 0;
      const card = document.createElement("div");
      card.className = "outlier-office";

      const header = document.createElement("button");
      header.className = "outlier-office-header";
      header.type = "button";

      const nameSpan = document.createElement("span");
      nameSpan.className = "outlier-office-name";
      nameSpan.textContent = `${row.name} (${row.code})`;
      header.appendChild(nameSpan);

      const locSpan = document.createElement("span");
      locSpan.className = "outlier-office-loc";
      locSpan.textContent = row.state || "";
      header.appendChild(locSpan);

      header.addEventListener("click", () => selectOfficeFromMap(row.code));
      card.appendChild(header);

      const ul = document.createElement("ul");
      ul.className = "outlier-reasons";
      const li = document.createElement("li");
      li.className = `outlier-reason ${concern ? "concern" : "positive"}`;
      li.textContent = mapFlagText(metric, row, mean, concern);
      ul.appendChild(li);
      card.appendChild(ul);

      list.appendChild(card);
    }
  }

  function setPage(page) {
    state.page = page;
    document.getElementById("dashboard-page").hidden = page !== "dashboard";
    document.getElementById("map-page").hidden = page !== "map";
    for (const btn of document.querySelectorAll("#page-toggle button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.page === page));
    }
    syncUrl();
    if (page === "map") renderMap();
  }

  function initPageToggle() {
    document.getElementById("page-toggle").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-page]");
      if (!btn || btn.dataset.page === state.page) return;
      setPage(btn.dataset.page);
    });
  }

  function initMapMetricToggle() {
    document.getElementById("map-metric-toggle").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-metric]");
      if (!btn || btn.dataset.metric === state.mapMetric) return;
      state.mapMetric = btn.dataset.metric;
      for (const b of document.querySelectorAll("#map-metric-toggle button")) {
        b.setAttribute("aria-selected", String(b.dataset.metric === state.mapMetric));
      }
      syncUrl();
      renderMap();
    });
  }

  function initMapSensitivityToggle() {
    document.getElementById("map-sensitivity-toggle").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-sensitivity]");
      if (!btn || btn.dataset.sensitivity === state.mapSensitivity) return;
      state.mapSensitivity = btn.dataset.sensitivity;
      for (const b of document.querySelectorAll("#map-sensitivity-toggle button")) {
        b.setAttribute("aria-selected", String(b.dataset.sensitivity === state.mapSensitivity));
      }
      syncUrl();
      renderMap();
    });
  }

  // ---------- Stat tiles ----------
  function renderStats() {
    const row = document.getElementById("stat-row");
    row.innerHTML = "";
    const lastKey = state.quarterKeys[state.quarterKeys.length - 1];
    const prevKey = state.quarterKeys[state.quarterKeys.length - 2];
    const last = officeRecord(lastKey);
    const prev = prevKey ? officeRecord(prevKey) : null;

    const tiles = [
      { label: "Applications received", field: "received", sentiment: "neutral" },
      { label: "Approved", field: "approved", sentiment: "good" },
      { label: "Denied", field: "denied", sentiment: "bad" },
      { label: "Pending (end of quarter)", field: "pending", sentiment: "neutral" },
    ];

    const bucket = activeBucket();
    for (const t of tiles) {
      const val = last ? last[bucket][t.field] : null;
      const prevVal = prev ? prev[bucket][t.field] : null;
      const div = document.createElement("div");
      div.className = "stat-tile";

      const label = document.createElement("div");
      label.className = "stat-label";
      label.textContent = `${t.label} — ${state.dataset.quarters[lastKey].label}`;
      div.appendChild(label);

      const value = document.createElement("div");
      value.className = "stat-value";
      value.textContent = val === null ? "—" : fmtInt.format(val);
      div.appendChild(value);

      const delta = document.createElement("div");
      delta.className = "stat-delta";
      if (val !== null && prevVal !== null && prevVal !== 0) {
        const pct = ((val - prevVal) / prevVal) * 100;
        const sign = pct > 0 ? "+" : "";
        delta.textContent = `${sign}${pct.toFixed(1)}% vs ${state.dataset.quarters[prevKey].label}`;
        if (t.sentiment !== "neutral") {
          const goodDirection = t.sentiment === "good" ? pct > 0 : pct < 0;
          delta.classList.add(goodDirection ? "up-good" : "up-bad");
        }
      } else {
        delta.textContent = "no prior quarter to compare";
      }
      div.appendChild(delta);

      row.appendChild(div);
    }
  }

  // ---------- Legends ----------
  function renderLegend(elId, items) {
    const el = document.getElementById(elId);
    el.innerHTML = "";
    for (const it of items) {
      const span = document.createElement("span");
      span.className = "legend-item";
      const swatch = document.createElement("span");
      swatch.className = it.shape === "line" ? "legend-line" : "legend-swatch";
      swatch.style.background = it.color;
      const label = document.createElement("span");
      label.textContent = it.label;
      span.appendChild(swatch);
      span.appendChild(label);
      el.appendChild(span);
    }
  }

  // ---------- Chart.js shared config ----------
  function baseScales(yTitle) {
    return {
      x: {
        grid: { display: false },
        ticks: { color: cssVar("--text-muted"), font: { size: 11 } },
      },
      y: {
        beginAtZero: true,
        grid: { color: cssVar("--gridline") },
        border: { color: cssVar("--baseline") },
        ticks: {
          color: cssVar("--text-muted"),
          font: { size: 11 },
          callback: (v) => fmtInt.format(v),
        },
        title: { display: !!yTitle, text: yTitle, color: cssVar("--text-muted"), font: { size: 11 } },
      },
    };
  }

  // A milestone dataset is null at every quarter except the one it marks --
  // exclude it from the tooltip everywhere else, or every hover on every
  // chart would show a bogus "suppressed (D)  Policy milestone" line. A
  // nationalOnlyFadeOverlay() dataset is pure decoration layered over another
  // dataset's own line -- always excluded, or every hover in the monthly
  // extension would show its series name twice.
  function tooltipItemFilter(item) {
    if (item.dataset.isNationalOnlySplit) return false;
    if (!item.dataset.isMilestone) return true;
    return item.parsed.y !== null && item.parsed.y !== undefined;
  }

  function tooltipBase(valueFormatter, availability) {
    return {
      mode: "index",
      intersect: false,
      backgroundColor: cssVar("--surface-1"),
      titleColor: cssVar("--text-primary"),
      bodyColor: cssVar("--text-primary"),
      borderColor: cssVar("--border"),
      borderWidth: 1,
      padding: 10,
      boxPadding: 4,
      titleFont: { size: 12, weight: "600" },
      bodyFont: { size: 12 },
      filter: tooltipItemFilter,
      callbacks: {
        label: (ctx) => {
          if (ctx.dataset.isMilestone) return ctx.dataset.milestoneText;
          const v = ctx.parsed.y;
          let shown;
          if (v === null || v === undefined) {
            const available = availability ? availability[ctx.dataIndex] : true;
            shown = available ? "suppressed (D)" : "not in report";
          } else {
            shown = valueFormatter(v);
          }
          return `${shown}  ${ctx.dataset.label}`;
        },
      },
    };
  }

  function destroyChart(key) {
    if (state.charts[key]) {
      state.charts[key].destroy();
      delete state.charts[key];
    }
  }

  // With up to 47+ quarters on screen, dense point markers and rotated
  // labels get noisy fast -- points only appear on hover, and the x-axis
  // auto-skips labels to whatever fits.
  function lineDataset(label, data, color, opts) {
    return Object.assign(
      {
        label,
        data,
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2,
        tension: 0.15,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHitRadius: 8,
        pointBackgroundColor: color,
        pointBorderColor: cssVar("--surface-1"),
        pointBorderWidth: 2,
        spanGaps: false,
      },
      opts || {}
    );
  }

  // A purely cosmetic re-stroke of a line's own data, covering just the
  // national-only quarter(s) at the tail (see nationalOnlyStartIndex()) in
  // a lighter color, drawn on top of the dataset's normal full-length line -- a
  // second full dataset rather than Chart.js's per-segment style
  // resolution (segment.borderColor/borderDash), which turned out to
  // silently fail to redraw for a short run of segments at the very end of
  // a dataset in the Chart.js build this app vendors. A couple px wider
  // than the line beneath it so it fully covers that line's color rather
  // than leaving a sliver visible at the edges. Always excluded from the
  // tooltip (isNationalOnlySplit) since the main dataset it overlays already
  // reports every value here -- this is decoration, not new data. Returns
  // null when there's no active extension, so callers can skip it.
  function nationalOnlyFadeOverlay(label, data, color) {
    const start = nationalOnlyStartIndex();
    if (start >= data.length) return null;
    const overlayData = data.map((v, i) => (i >= start - 1 ? v : undefined));
    return lineDataset(label, overlayData, lightenColor(color, 0.55), {
      borderWidth: 4,
      isNationalOnlySplit: true,
    });
  }

  // A tick + short "Qn" label for every quarter that fits -- a national-
  // only quarter is quarter-shaped too (see aggregateNationalOnlyQuarter()),
  // so it needs no special case here. autoSkip is width-aware and re-runs
  // on resize, so a wide desktop chart shows every one of the 47+ quarters
  // while a narrow phone screen thins gracefully instead of rotating into
  // an unreadable pile. A second row of "FYxxxx" labels grouping them is
  // drawn by yearBandsPlugin in the space reserved by quarterXScale()'s
  // afterFit.
  function quarterXTicks() {
    const periods = activePeriods();
    return {
      autoSkip: true,
      autoSkipPadding: 6,
      maxRotation: 0,
      minRotation: 0,
      color: cssVar("--text-muted"),
      font: { size: 10 },
      callback: (_value, index) => {
        const p = periods[index];
        if (!p) return "";
        return `Q${state.yearMode === "cy" ? calendarQuarterOf(p.periodEnd) : p.quarter}`;
      },
    };
  }

  function quarterXScale() {
    return {
      grid: { display: false },
      ticks: quarterXTicks(),
      afterFit: (scale) => {
        scale.height += 16;
      },
    };
  }

  // ---------- Flow chart ----------
  function renderFlowChart() {
    const labels = quarterLabels();
    const bucket = activeBucket();
    const received = seriesFor("received", bucket);
    const approved = seriesFor("approved", bucket);
    const denied = seriesFor("denied", bucket);
    const availability = officeAvailability();

    renderLegend("flow-legend", [
      { label: "Applications received", color: cssVar("--series-received"), shape: "line" },
      { label: "Approved", color: cssVar("--series-approved"), shape: "line" },
      { label: "Denied", color: cssVar("--series-denied"), shape: "line" },
    ]);

    destroyChart("flow");
    const ctx = document.getElementById("flow-chart").getContext("2d");
    state.charts.flow = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          // Chart.js draws earlier-indexed datasets on top of later ones,
          // so each nationalOnlyFadeOverlay() has to come *before* the line it
          // fades, not after -- see nationalOnlyFadeOverlay()'s own comment.
          nationalOnlyFadeOverlay("Received", received, cssVar("--series-received")),
          nationalOnlyFadeOverlay("Approved", approved, cssVar("--series-approved")),
          nationalOnlyFadeOverlay("Denied", denied, cssVar("--series-denied")),
          lineDataset("Received", received, cssVar("--series-received")),
          lineDataset("Approved", approved, cssVar("--series-approved")),
          lineDataset("Denied", denied, cssVar("--series-denied")),
          ...milestoneDatasets(),
        ].filter(Boolean),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: tooltipBase((v) => fmtInt.format(v), availability),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: baseScales().y,
          yMilestone: milestoneAxis(),
        },
      },
    });

    const flowTableLabels = quarterLabelsForTable();
    renderTable("flow-table-wrap", {
      caption: `Applications received, approved, denied by quarter (${categoryLabel(bucket)})`,
      columns: ["Quarter", "Received", "Approved", "Denied"],
      rows: flowTableLabels.map((_label, i) => [
        flowTableLabels[i],
        received[i],
        approved[i],
        denied[i],
      ]),
    });
  }

  // ---------- Pending chart ----------
  function renderPendingChart() {
    const labels = quarterLabels();
    const bucket = activeBucket();
    const pending = seriesFor("pending", bucket);
    const availability = officeAvailability();

    destroyChart("pending");
    const ctx = document.getElementById("pending-chart").getContext("2d");
    state.charts.pending = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          nationalOnlyFadeOverlay("Pending", pending, cssVar("--series-pending")),
          lineDataset("Pending", pending, cssVar("--series-pending"), {
            backgroundColor: hexToRgba(cssVar("--series-pending"), 0.1),
            fill: true,
          }),
          ...milestoneDatasets(),
        ].filter(Boolean),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: tooltipBase((v) => fmtInt.format(v), availability),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: baseScales().y,
          yMilestone: milestoneAxis(),
        },
      },
    });

    const pendingTableLabels = quarterLabelsForTable();
    renderTable("pending-table-wrap", {
      caption: `Pending cases at quarter end (${categoryLabel(bucket)})`,
      columns: ["Quarter", "Pending"],
      rows: pendingTableLabels.map((_label, i) => [pendingTableLabels[i], pending[i]]),
    });
  }

  // ---------- Rate chart ----------
  function renderRateChart() {
    const labels = quarterLabels();
    const { denialRate } = rateSeries();
    const availability = officeAvailability();

    destroyChart("rate");
    const ctx = document.getElementById("rate-chart").getContext("2d");
    state.charts.rate = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          nationalOnlyFadeOverlay("Denial rate", denialRate, cssVar("--series-denial-rate")),
          lineDataset("Denial rate", denialRate, cssVar("--series-denial-rate")),
          ...milestoneDatasets(),
        ].filter(Boolean),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: tooltipBase((v) => `${v.toFixed(1)}%`, availability),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: {
            beginAtZero: true,
            grid: { color: cssVar("--gridline") },
            border: { color: cssVar("--baseline") },
            ticks: {
              color: cssVar("--text-muted"),
              font: { size: 11 },
              callback: (v) => `${v}%`,
            },
          },
          yMilestone: milestoneAxis(),
        },
      },
    });

    const rateTableLabels = quarterLabelsForTable();
    renderTable("rate-table-wrap", {
      caption:
        state.categoryKey === "total"
          ? `Denial rate, ${formConfig().rateBucketLabel}`
          : `Denial rate, ${categoryLabel(state.categoryKey)} category`,
      columns: ["Quarter", "Denial rate"],
      rows: rateTableLabels.map((_label, i) => [
        rateTableLabels[i],
        denialRate[i] == null ? denialRate[i] : `${denialRate[i].toFixed(1)}%`,
      ]),
    });
  }

  // ---------- Denial rate change chart ----------
  function renderDenialChangeChart() {
    const labels = quarterLabels();
    const lag = state.denialChangeLag;
    const change = denialRateChangeSeries(lag);
    const officeAvail = officeAvailability();
    const changeAvailability = change.map((_v, i) => {
      const j = i - lag;
      return j >= 0 && officeAvail[i] && officeAvail[j];
    });

    for (const btn of document.querySelectorAll("#denial-change-toggle button")) {
      btn.setAttribute("aria-selected", String(Number(btn.dataset.lag) === lag));
    }

    renderLegend("denial-change-legend", [
      { label: "Denial rate increased", color: cssVar("--series-denial-rate") },
      { label: "Denial rate decreased", color: cssVar("--series-approval-rate") },
    ]);

    const upColor = cssVar("--series-denial-rate");
    const downColor = cssVar("--series-approval-rate");
    const flatColor = cssVar("--text-muted");
    const nationalOnlyStart = nationalOnlyStartIndex();
    const barColors = change.map((v, i) => {
      const base = v == null ? flatColor : v > 0 ? upColor : v < 0 ? downColor : flatColor;
      // Faded, same idea as nationalOnlyFadeOverlay() on the line charts, for
      // bars in the national-only quarter(s) (see nationalOnlyStartIndex()) --
      // a no-op everywhere else, since that index is then past the data's
      // end.
      return i >= nationalOnlyStart ? hexToRgba(base, 0.55) : base;
    });

    destroyChart("denialChange");
    const ctx = document.getElementById("denial-change-chart").getContext("2d");
    state.charts.denialChange = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "Denial rate change",
            data: change,
            backgroundColor: barColors,
            borderRadius: 4,
            maxBarThickness: 20,
            categoryPercentage: 0.7,
            barPercentage: 0.9,
          },
          ...milestoneDatasets(),
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: tooltipBase(fmtPp, changeAvailability),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: {
            grid: { color: cssVar("--gridline") },
            border: { color: cssVar("--baseline") },
            ticks: {
              color: cssVar("--text-muted"),
              font: { size: 11 },
              callback: (v) => `${v > 0 ? "+" : ""}${v.toFixed(0)}pp`,
            },
          },
          yMilestone: milestoneAxis(),
        },
      },
    });

    const lagLabel = lag === 1 ? "prior quarter" : `${lag} quarters ago`;
    const changeTableLabels = quarterLabelsForTable();
    renderTable("denial-change-table-wrap", {
      caption: `Denial rate change vs. ${lagLabel}`,
      columns: ["Quarter", "Change (pp)"],
      rows: changeTableLabels.map((_label, i) => [
        changeTableLabels[i],
        change[i] == null ? change[i] : fmtPp(change[i]),
      ]),
    });
  }

  // ---------- Efficiency chart ----------
  function renderEfficiencyChart() {
    const labels = quarterLabels();
    const efficiency = efficiencySeries();
    const availability = officeAvailability();
    const reference = labels.map(() => 1);

    destroyChart("efficiency");
    const ctx = document.getElementById("efficiency-chart").getContext("2d");
    state.charts.efficiency = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          nationalOnlyFadeOverlay("Efficiency", efficiency, cssVar("--series-efficiency")),
          lineDataset("Efficiency", efficiency, cssVar("--series-efficiency")),
          lineDataset("Reference", reference, cssVar("--reference-line"), {
            borderWidth: 1,
            borderDash: [4, 4],
            pointRadius: 0,
            pointHoverRadius: 0,
            pointHitRadius: 0,
          }),
          ...milestoneDatasets(),
        ].filter(Boolean),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: Object.assign(tooltipBase((v) => v.toFixed(2), availability), {
            filter: (item) => item.dataset.label !== "Reference" && tooltipItemFilter(item),
          }),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: {
            beginAtZero: true,
            grid: { color: cssVar("--gridline") },
            border: { color: cssVar("--baseline") },
            ticks: { color: cssVar("--text-muted"), font: { size: 11 }, callback: (v) => v.toFixed(1) },
          },
          yMilestone: milestoneAxis(),
        },
      },
    });

    const efficiencyTableLabels = quarterLabelsForTable();
    renderTable("efficiency-table-wrap", {
      caption: `Efficiency (completions ÷ received, ${categoryLabel(activeBucket())})`,
      columns: ["Quarter", "Efficiency"],
      rows: efficiencyTableLabels.map((_label, i) => [
        efficiencyTableLabels[i],
        efficiency[i] == null ? efficiency[i] : efficiency[i].toFixed(2),
      ]),
    });
  }

  // ---------- Backlog clearance time chart ----------
  function renderBacklogChart() {
    const labels = quarterLabels();
    const backlog = backlogMonthsSeries();
    const availability = officeAvailability();

    destroyChart("backlog");
    const ctx = document.getElementById("backlog-chart").getContext("2d");
    state.charts.backlog = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          nationalOnlyFadeOverlay("Backlog clearance time", backlog, cssVar("--series-backlog")),
          lineDataset("Backlog clearance time", backlog, cssVar("--series-backlog")),
          ...milestoneDatasets(),
        ].filter(Boolean),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: tooltipBase((v) => `${v.toFixed(1)} mo`, availability),
          yearBands: yearBandsOptions(),
          milestoneMarkers: milestoneMarkersOptions(),
        },
        scales: {
          x: quarterXScale(),
          y: {
            beginAtZero: true,
            grid: { color: cssVar("--gridline") },
            border: { color: cssVar("--baseline") },
            ticks: { color: cssVar("--text-muted"), font: { size: 11 }, callback: (v) => v.toFixed(0) },
          },
          yMilestone: milestoneAxis(),
        },
      },
    });

    const backlogTableLabels = quarterLabelsForTable();
    renderTable("backlog-table-wrap", {
      caption: `Backlog clearance time in months (pending ÷ completions × 3, ${categoryLabel(activeBucket())})`,
      columns: ["Quarter", "Backlog clearance (months)"],
      rows: backlogTableLabels.map((_label, i) => [
        backlogTableLabels[i],
        backlog[i] == null ? backlog[i] : backlog[i].toFixed(1),
      ]),
    });
  }

  function hexToRgba(hex, alpha) {
    const h = hex.replace("#", "");
    const bigint = parseInt(h, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // A solid (fully opaque) lightened version of `hex`, mixed toward white by
  // `amount` (0-1). Used instead of a translucent rgba() for anything drawn
  // on top of that same color's own full-opacity line (see
  // nationalOnlyFadeOverlay()) -- a translucent copy of a color layered over
  // that *same* solid color underneath composites back to the original
  // color exactly, so it wouldn't visibly fade anything.
  function lightenColor(hex, amount) {
    const h = hex.replace("#", "");
    const bigint = parseInt(h, 16);
    const mix = (channel) => Math.round(channel + (255 - channel) * amount);
    const r = mix((bigint >> 16) & 255);
    const g = mix((bigint >> 8) & 255);
    const b = mix(bigint & 255);
    return `rgb(${r}, ${g}, ${b})`;
  }

  // ---------- Table view ----------
  function renderTable(containerId, { caption, columns, rows }) {
    const container = document.getElementById(containerId);
    container.innerHTML = "";
    const table = document.createElement("table");
    table.className = "data-table";

    if (caption) {
      const captionEl = document.createElement("caption");
      captionEl.textContent = caption;
      table.appendChild(captionEl);
    }

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const col of columns) {
      const th = document.createElement("th");
      th.textContent = col;
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const row of rows) {
      const tr = document.createElement("tr");
      row.forEach((cell, i) => {
        const td = document.createElement("td");
        if (cell === null) {
          td.textContent = "D (suppressed)";
          td.className = "suppressed-cell";
        } else if (cell === undefined) {
          td.textContent = "not in report";
          td.className = "suppressed-cell";
        } else if (typeof cell === "number") {
          td.textContent = fmtInt.format(cell);
        } else {
          td.textContent = cell;
        }
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    container.appendChild(table);
  }

  function initTableToggles() {
    document.querySelectorAll(".table-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = document.getElementById(btn.dataset.target);
        const hidden = target.hasAttribute("hidden");
        if (hidden) {
          target.removeAttribute("hidden");
          btn.textContent = "Hide table";
        } else {
          target.setAttribute("hidden", "");
          btn.textContent = "View as table";
        }
      });
    });
  }

  function renderPdfQualityNote() {
    const el = document.getElementById("pdf-quality-note");
    const pdfQuarters = state.quarterKeys.filter((k) => {
      const q = state.dataset.quarters[k];
      return q.needsVerification && q.offices[state.selectedCode];
    });
    if (pdfQuarters.length === 0) {
      el.hidden = true;
      return;
    }
    const labels = pdfQuarters.map((k) => state.dataset.quarters[k].label);
    el.hidden = false;
    el.textContent =
      `⚠ ${labels.length} quarter${labels.length === 1 ? "" : "s"} shown here (${labels.join(", ")}) ` +
      `were extracted from USCIS PDF reports rather than spreadsheets and haven't been independently ` +
      `verified against the source. Numbers could be misread during extraction — spot-check against the ` +
      `original PDF before relying on them.`;
  }

  const MONTH_ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // "Jul–Sep 2026" (or "Oct 2026" for a single month) from a
  // periodStart/periodEnd pair -- string slicing rather than Date parsing,
  // same approach calendarYearOf()/calendarQuarterOf() already use, so
  // there's no timezone pitfall turning a month-start/end date into the
  // wrong month.
  function monthRangeLabel(period) {
    const startMonth = Number(period.periodStart.slice(5, 7)) - 1;
    const endMonth = Number(period.periodEnd.slice(5, 7)) - 1;
    const endYear = period.periodEnd.slice(0, 4);
    if (startMonth === endMonth) return `${MONTH_ABBR[startMonth]} ${endYear}`;
    return `${MONTH_ABBR[startMonth]}–${MONTH_ABBR[endMonth]} ${endYear}`;
  }

  function renderNationalOnlyNote() {
    const el = document.getElementById("national-only-note");
    const quarters = nationalOnlyQuarters();
    if (quarters.length === 0) {
      el.hidden = true;
      return;
    }
    const formName = formConfig().label.split(" ")[0]; // "N-400" / "I-485" off of e.g. "N-400 (Naturalization)"
    const parts = quarters.map((q) => `${axisLabelFor(q)} (${monthRangeLabel(q)})`);
    const plural = quarters.length > 1;
    el.hidden = false;
    el.textContent =
      `${parts.join(", ")} above ${plural ? "are" : "is"} summed from USCIS's separately published national ` +
      `monthly ${formName} totals, shown lighter — field-office-level data for ${plural ? "these quarters" : "this quarter"} ` +
      `isn't out yet. That monthly report has no office breakdown, so it only appears here while viewing ` +
      `"${state.totalLabel}"; picking a specific office stops at the last full quarter confirmed by field office.` +
      (formConfig().nationalOnlyCaveat ? ` ${formConfig().nationalOnlyCaveat}` : "");
  }

  // A footnote under the Pending chart specifically: the latest month(s)
  // past the national-only quarter(s) above aren't yet a complete fiscal
  // quarter (today: just Oct 2026, one month into FY2027 Q1), so they're
  // held back from every chart entirely (see nationalOnlyLeftoverMonths())
  // -- but pending is a point-in-time snapshot, not a flow that needs a
  // full quarter to mean anything, so the latest one's count is still
  // worth surfacing here on its own.
  function renderPendingLeftoverNote() {
    const el = document.getElementById("pending-leftover-note");
    const leftover = nationalOnlyLeftoverMonths();
    if (leftover.length === 0) {
      el.hidden = true;
      return;
    }
    const latest = leftover[leftover.length - 1];
    const bucket = activeBucket();
    const rec = latest.offices.TOTAL[bucket];
    const formName = formConfig().label.split(" ")[0];
    const categorySuffix = state.categoryKey === "total" ? "" : `, ${categoryLabel(state.categoryKey)} only`;
    el.hidden = false;
    el.textContent =
      rec && rec.pending != null
        ? `As of ${latest.label} — the latest month in USCIS's national monthly ${formName} report, not yet a ` +
          `full quarter — total pending cases were ${fmtInt.format(rec.pending)}${categorySuffix}.`
        : `${latest.label}'s pending figure isn't available yet from USCIS's national monthly ${formName} report.`;
  }

  // ---------- Form-specific page text ----------
  function applyFormText() {
    const cfg = formConfig();
    document.getElementById("page-title").textContent = cfg.pageTitle;
    document.getElementById("page-description").setAttribute("content", cfg.pageDescription);
    document.getElementById("page-h1").textContent = cfg.h1;
    document.getElementById("page-subtitle").textContent = cfg.subtitle;
    document.getElementById("office-filter-label").textContent = cfg.officeFilterLabel;
    document.getElementById("flow-chart-note").textContent = cfg.flowChartNote;
    document.getElementById("rate-chart-note").textContent = cfg.rateChartNote;
    document.getElementById("footer-source").textContent = cfg.footerSource;
    document.getElementById("footer-fy2026q3-note").hidden = !cfg.showFy2026Q3Note;
    document.getElementById("footer-milestone-note").textContent = cfg.milestoneNote;

    for (const btn of document.querySelectorAll("#form-toggle button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.form === state.formKey));
    }

    const hasCategories = !!(cfg.categories && cfg.categories.length);
    document.getElementById("category-toggle").hidden = !hasCategories;
    for (const btn of document.querySelectorAll("#category-toggle button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.category === state.categoryKey));
    }
    const note = document.getElementById("category-note");
    if (hasCategories && state.categoryKey !== "total") {
      note.hidden = false;
      note.textContent =
        `Showing ${categoryLabel(state.categoryKey)} only — every chart, stat, and the outlier panel below ` +
        `reflect this category, not just a filtered view of the combined totals. Switch back to "All ` +
        `categories" above to see all four combined.`;
    } else {
      note.hidden = true;
    }
  }

  function initFormToggle() {
    document.getElementById("form-toggle").addEventListener("click", async (ev) => {
      const btn = ev.target.closest("button[data-form]");
      if (!btn || btn.dataset.form === state.formKey) return;
      state.formKey = btn.dataset.form;
      state.selectedCode = "TOTAL"; // resolved against the new form's offices in populateOfficeOptions
      state.categoryKey = "total"; // the other form's category keys (if any) don't apply here
      applyFormText();
      await loadData();
      populateOfficeOptions();
      syncUrl();
      renderAll();
      renderOutlierPanel();
      if (state.page === "map") renderMap();
    });
  }

  function initCategoryToggle() {
    document.getElementById("category-toggle").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-category]");
      if (!btn || btn.dataset.category === state.categoryKey) return;
      state.categoryKey = btn.dataset.category;
      applyFormText();
      syncUrl();
      renderAll();
      renderOutlierPanel();
      if (state.page === "map") renderMap();
    });
  }

  function initDenialChangeToggle() {
    document.getElementById("denial-change-toggle").addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-lag]");
      const lag = btn && Number(btn.dataset.lag);
      if (!lag || lag === state.denialChangeLag) return;
      state.denialChangeLag = lag;
      syncUrl();
      renderDenialChangeChart(); // only this chart depends on the lag choice
    });
  }

  function initYearModeToggle() {
    const el = document.getElementById("year-mode-toggle");
    for (const btn of el.querySelectorAll("button")) {
      btn.setAttribute("aria-selected", String(btn.dataset.yearMode === state.yearMode));
    }
    el.addEventListener("click", (ev) => {
      const btn = ev.target.closest("button[data-year-mode]");
      const mode = btn && btn.dataset.yearMode;
      if (!mode || mode === state.yearMode) return;
      state.yearMode = mode;
      for (const b of el.querySelectorAll("button")) {
        b.setAttribute("aria-selected", String(b.dataset.yearMode === state.yearMode));
      }
      syncUrl();
      renderAll(); // every chart's x-axis and table depend on this
    });
  }

  // ---------- Render orchestration ----------
  function renderAll() {
    document.getElementById("office-meta").textContent = currentOfficeMeta();
    renderPdfQualityNote();
    renderNationalOnlyNote();
    renderStats();
    renderFlowChart();
    renderPendingChart();
    renderPendingLeftoverNote();
    renderRateChart();
    renderDenialChangeChart();
    renderEfficiencyChart();
    renderBacklogChart();
  }

  async function main() {
    initTheme();

    const params = new URLSearchParams(location.search);
    const formFromUrl = params.get("form");
    if (formFromUrl && FORMS[formFromUrl]) {
      state.formKey = formFromUrl;
    }
    const officeFromUrl = params.get("office");
    if (officeFromUrl) {
      state.selectedCode = officeFromUrl;
    }
    const categoryFromUrl = params.get("category");
    if (categoryFromUrl && formConfig().categories && formConfig().categories.includes(categoryFromUrl)) {
      state.categoryKey = categoryFromUrl;
    }
    const lagFromUrl = Number(params.get("denialChangeLag"));
    if (lagFromUrl === 1 || lagFromUrl === 4) {
      state.denialChangeLag = lagFromUrl;
    }
    const yearModeFromUrl = params.get("yearMode");
    if (yearModeFromUrl === "fy" || yearModeFromUrl === "cy") {
      state.yearMode = yearModeFromUrl;
    }
    const pageFromUrl = params.get("page");
    if (pageFromUrl === "map") {
      state.page = "map";
    }
    const mapMetricFromUrl = params.get("mapMetric");
    if (mapMetricFromUrl && MAP_METRICS[mapMetricFromUrl]) {
      state.mapMetric = mapMetricFromUrl;
    }
    const mapSensitivityFromUrl = params.get("mapSensitivity");
    if (mapSensitivityFromUrl && MAP_SENSITIVITY_LEVELS[mapSensitivityFromUrl]) {
      state.mapSensitivity = mapSensitivityFromUrl;
    }

    applyFormText();
    initFormToggle();
    initCategoryToggle();
    initDenialChangeToggle();
    initYearModeToggle();
    initPageToggle();
    initMapMetricToggle();
    initMapSensitivityToggle();
    await loadData();
    populateOfficeOptions();
    initOfficeSelectListeners();
    initTableToggles();
    syncUrl();
    renderAll();
    renderOutlierPanel();
    setPage(state.page);
    for (const b of document.querySelectorAll("#map-metric-toggle button")) {
      b.setAttribute("aria-selected", String(b.dataset.metric === state.mapMetric));
    }
    for (const b of document.querySelectorAll("#map-sensitivity-toggle button")) {
      b.setAttribute("aria-selected", String(b.dataset.sensitivity === state.mapSensitivity));
    }
  }

  main();
})();
