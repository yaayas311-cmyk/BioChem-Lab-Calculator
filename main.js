
// ==========================================================
// BioChem Lab Calculator
// Professional Main Application Controller
// ==========================================================

import {
  tests,
  categories,
  getTestById,
  getTestsByCategory,
  searchTests
} from "./data.js";

import {
  getCompleteResult,
  calculateDilutedResult,
  formatResult
} from "./calculator.js";

// ==========================================================
// DOM HELPERS
// ==========================================================

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const getElement = (id) => document.getElementById(id);

function setText(id, value) {
  const element = getElement(id);
  if (element) element.textContent = value ?? "";
}

function setValue(id, value) {
  const element = getElement(id);
  if (element) element.value = value ?? "";
}

function setHTML(id, html) {
  const element = getElement(id);
  if (element) element.innerHTML = html;
}

function showElement(element) {
  if (element) element.style.display = "";
}

function hideElement(element) {
  if (element) element.style.display = "none";
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

// ==========================================================
// STORAGE
// ==========================================================

const STORAGE_KEYS = {
  standards: "biochem_lab_standards",
  history: "biochem_lab_history",
  settings: "biochem_lab_settings",
  kitNotes: "biochem_lab_kit_notes"
};

function loadStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.warn("Storage error:", error);
    return fallback;
  }
}

function saveStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage error:", error);
    showNotification("Unable to save data.", "error");
    return false;
  }
}

// ==========================================================
// APP STATE
// ==========================================================

let selectedTest = null;
let selectedCategory = "all";
let calculationMethod = "standard";
let lastCalculation = null;

let savedStandards = loadStorage(
  STORAGE_KEYS.standards,
  {}
);

let calculationHistory = loadStorage(
  STORAGE_KEYS.history,
  []
);

let appSettings = loadStorage(
  STORAGE_KEYS.settings,
  {
    decimals: 2,
    useBlankCorrection: false
  }
);

// ==========================================================
// NAVIGATION
// ==========================================================

const PAGE_CONFIG = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Laboratory calculation workspace"
  },
  calculator: {
    title: "Calculator",
    subtitle: "Calculate biochemical laboratory results"
  },
  tests: {
    title: "Test Database",
    subtitle: "Browse laboratory tests"
  },
  standards: {
    title: "Standards & Factors",
    subtitle: "Manage calculation settings"
  },
  history: {
    title: "Calculation History",
    subtitle: "Previous calculations"
  },
  dilution: {
    title: "Dilution Calculator",
    subtitle: "Calculate dilution corrected results"
  },
  units: {
    title: "Unit Converter",
    subtitle: "Convert laboratory units"
  },
  "kit-info": {
    title: "Kit Information",
    subtitle: "Manage kit notes and information"
  },
  settings: {
    title: "Settings",
    subtitle: "Application preferences"
  }
};

function navigateToPage(pageName) {
  if (!PAGE_CONFIG[pageName]) {
    pageName = "dashboard";
  }

  // Hide all page sections
  $$(".page-section").forEach((section) => {
    section.classList.remove("active");
    section.style.display = "none";
  });

  // Support several HTML naming patterns
  const page =
    getElement(`${pageName}Page`) ||
    getElement(`${pageName}-page`) ||
    getElement(pageName);

  if (page) {
    page.classList.add("active");
    page.style.display = "";
  }

  // Navigation active state
  $$("[data-page]").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  setText("pageTitle", PAGE_CONFIG[pageName].title);
  setText("pageSubtitle", PAGE_CONFIG[pageName].subtitle);

  // Also support alternative title IDs
  setText("currentPageTitle", PAGE_CONFIG[pageName].title);
  setText("currentPageSubtitle", PAGE_CONFIG[pageName].subtitle);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

function setupNavigation() {
  $$("[data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      navigateToPage(button.dataset.page);
    });
  });

  // Dashboard buttons
  $$("[data-navigate]").forEach((button) => {
    button.addEventListener("click", () => {
      navigateToPage(button.dataset.navigate);
    });
  }
}

// ==========================================================
// CATEGORIES
// ==========================================================

function renderCategories() {
  const container =
    getElement("categoryList") ||
    getElement("categories");

  if (!container) return;

  container.innerHTML = "";

  const allButton = createCategoryButton(
    "all",
    "All Tests",
    tests.length
  );

  container.appendChild(allButton);

  categories.forEach((category) => {
    const id =
      typeof category === "string"
        ? category
        : category.id;

    const name =
      typeof category === "string"
        ? category
        : category.name;

    const count = tests.filter((test) => {
      return test.category === id;
    }).length;

    container.appendChild(
      createCategoryButton(id, name, count)
    );
  });
}

function createCategoryButton(id, name, count) {
  const button = document.createElement("button");

  button.type = "button";
  button.className = "category-button";
  button.dataset.category = id;

  button.innerHTML = `
    <span>${escapeHTML(name)}</span>
    <span class="category-count">${count}</span>
  `;

  if (id === selectedCategory) {
    button.classList.add("active");
  }

  button.addEventListener("click", () => {
    selectedCategory = id;

    $$(".category-button").forEach((item) => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    performTestSearch(
      getElement("testSearch")?.value || ""
    );
  });

  return button;
}

// ==========================================================
// TEST SEARCH
// ==========================================================

function renderTestSearchResults(results) {
  const container =
    getElement("testSearchResults") ||
    getElement("testList");

  if (!container) return;

  container.innerHTML = "";

  if (!results.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No tests found.</p>
      </div>
    `;
    return;
  }

  results.forEach((test) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "test-list-item";
    button.dataset.testId = test.id;

    if (selectedTest?.id === test.id) {
      button.classList.add("selected");
    }

    button.innerHTML = `
      <div class="test-item-content">
        <strong>${escapeHTML(test.name)}</strong>
        <small>${escapeHTML(test.category || "")}</small>
      </div>

      <span class="test-item-unit">
        ${escapeHTML(test.unit || "")}
      </span>
    `;

    button.addEventListener("click", () => {
      selectTest(test.id);
    });

    container.appendChild(button);
  });
}

function performTestSearch(query = "") {
  let results = [];

  if (query.trim()) {
    results = searchTests(query.trim());
  } else if (selectedCategory !== "all") {
    results = getTestsByCategory(selectedCategory);
  } else {
    results = tests;
  }

  renderTestSearchResults(results);
}

// ==========================================================
// TEST SELECTION
// ==========================================================

function selectTest(testId) {
  const test = getTestById(testId);

  if (!test) {
    showNotification("Test not found.", "error");
    return;
  }

  selectedTest = test;

  renderSelectedTest(test);
  resetCalculationResult();

  const settings = getTestCalculationSettings(test);

  calculationMethod =
    settings.method || test.calculation || "standard";

  loadTestSettings(test);
  updateCalculationMethodUI();
  highlightSelectedTest(testId);

  // Update unit converter selection if available
  setValue("conversionTest", test.id);

  showNotification(
    `${test.name} selected`,
    "success"
  );
}

function highlightSelectedTest(testId) {
  $$(".test-list-item").forEach((item) => {
    item.classList.toggle(
      "selected",
      item.dataset.testId === testId
    );
  });
}

function renderSelectedTest(test) {
  setText("selectedTestName", test.name);
  setText("selectedTestCategory", test.category || "");
  setText("selectedTestUnit", test.unit || "");
  setText(
    "selectedTestReference",
    test.referenceRange || test.reference || "N/A"
  );
  setText("selectedTestMethod", test.method || "N/A");

  const panel = getElement("calculationPanel");

  if (panel) {
    panel.classList.remove("empty");
    panel.classList.add("active");
  }
}

// ==========================================================
// TEST SETTINGS
// ==========================================================

function getSavedStandard(testId) {
  return savedStandards[testId] || {};
}

function saveTestStandard(testId, data) {
  savedStandards[testId] = {
    ...getSavedStandard(testId),
    ...data,
    updatedAt: new Date().toISOString()
  };

  saveStorage(
    STORAGE_KEYS.standards,
    savedStandards
  );
}

function getTestCalculationSettings(test) {
  const saved = getSavedStandard(test.id);

  return {
    standard:
      saved.standard ??
      test.standard ??
      "",

    standardAbsorbance:
      saved.standardAbsorbance ?? "",

    factor:
      saved.factor ??
      test.factor ??
      "",

    method:
      saved.method ??
      test.calculation ??
      "standard"
  };
}

function loadTestSettings(test) {
  const settings = getTestCalculationSettings(test);

  setValue(
    "standardConcentration",
    settings.standard
  );

  setValue(
    "standardAbsorbance",
    settings.standardAbsorbance
  );

  setValue(
    "factorValue",
    settings.factor
  );

  setValue(
    "calculationMethod",
    settings.method
  );

  setValue("blankValue", "");
  setValue("sampleAbsorbance", "");
  setValue("absorbance1", "");
  setValue("absorbance2", "");
  setValue("timeMinutes", "");

  const blankCorrection =
    getElement("useBlankCorrection");

  if (blankCorrection) {
    blankCorrection.checked =
      Boolean(appSettings.useBlankCorrection);
  }

  updateCalculationMethodUI();
}

// ==========================================================
// CALCULATION METHOD UI
// ==========================================================

function updateCalculationMethodUI() {
  hideElement(getElement("standardMethodSection"));
  hideElement(getElement("factorMethodSection"));
  hideElement(getElement("kineticMethodSection"));

  if (calculationMethod === "standard") {
    showElement(getElement("standardMethodSection"));
  }

  if (calculationMethod === "factor") {
    showElement(getElement("factorMethodSection"));
  }

  if (calculationMethod === "kinetic") {
    showElement(getElement("kineticMethodSection"));
  }

  setValue("calculationMethod", calculationMethod);
}

// ==========================================================
// CALCULATIONS
// ==========================================================

function calculateCurrentTest() {
  if (!selectedTest) {
    showNotification(
      "Please select a test first.",
      "error"
    );
    return;
  }

  try {
    const useBlankCorrection =
      Boolean(getElement("useBlankCorrection")?.checked);

    const blank =
      getElement("blankValue")?.value || 0;

    let inputs = {};

    if (calculationMethod === "standard") {
      inputs = {
        sampleAbsorbance:
          getElement("sampleAbsorbance")?.value,

        standardAbsorbance:
          getElement("standardAbsorbance")?.value,

        standardConcentration:
          getElement("standardConcentration")?.value,

        sampleBlank: blank,

        standardBlank:
          getElement("standardBlank")?.value || 0,

        useBlankCorrection
      };
    }

    if (calculationMethod === "factor") {
      inputs = {
        absorbance:
          getElement("sampleAbsorbance")?.value,

        factor:
          getElement("factorValue")?.value,

        blank,

        useBlankCorrection
      };
    }

    if (calculationMethod === "kinetic") {
      inputs = {
        absorbance1:
          getElement("absorbance1")?.value,

        absorbance2:
          getElement("absorbance2")?.value,

        timeMinutes:
          getElement("timeMinutes")?.value,

        factor:
          getElement("kineticFactor")?.value ||
          getElement("factorValue")?.value,

        blank,

        useBlankCorrection,

        direction:
          getElement("kineticDirection")?.value ||
          "increase"
      };
    }

    const result = getCompleteResult({
      method: calculationMethod,
      inputs,
      referenceRange:
        selectedTest.referenceRange ||
        selectedTest.reference ||
        "",
      decimals: appSettings.decimals
    });

    lastCalculation = result;

    displayCalculationResult(result);
    saveCalculationToHistory(result, inputs);

    showNotification(
      "Calculation completed.",
      "success"
    );

  } catch (error) {
    console.error(error);

    showNotification(
      error.message || "Calculation failed.",
      "error"
    );
  }
}

// ==========================================================
// DISPLAY RESULT
// ==========================================================

function displayCalculationResult(result) {
  setText(
    "resultValue",
    result.formattedResult ??
    formatResult(result.result, appSettings.decimals)
  );

  setText("resultUnit", selectedTest?.unit || "");

  setText(
    "resultReference",
    result.referenceRange || "N/A"
  );

  setText(
    "resultFormula",
    result.formula || ""
  );

  const statusElement = getElement("resultStatus");

  if (statusElement) {
    statusElement.textContent =
      result.evaluation?.label ||
      result.evaluation?.status ||
      "Calculated";

    statusElement.className =
      `result-status ${
        result.evaluation?.status || "normal"
      }`;
  }

  const panel = getElement("resultPanel");

  if (panel) {
    panel.classList.add("show");
    showElement(panel);
  }
}

function resetCalculationResult() {
  setText("resultValue", "--");
  setText("resultUnit", "");
  setText("resultReference", "");
  setText("resultFormula", "");

  const status = getElement("resultStatus");

  if (status) {
    status.textContent = "";
    status.className = "result-status";
  }

  hideElement(getElement("resultPanel"));
}

// ==========================================================
// SAVE TEST SETTINGS
// ==========================================================

function saveCurrentTestSettings() {
  if (!selectedTest) {
    showNotification(
      "Select a test first.",
      "error"
    );
    return;
  }

  const settings = {
    standard:
      getElement("standardConcentration")?.value || "",

    standardAbsorbance:
      getElement("standardAbsorbance")?.value || "",

    factor:
      getElement("factorValue")?.value || "",

    method: calculationMethod
  };

  saveTestStandard(
    selectedTest.id,
    settings
  );

  renderStandardsTable();

  updateDashboard();

  showNotification(
    "Test settings saved.",
    "success"
  );
}

// ==========================================================
// HISTORY
// ==========================================================

function saveCalculationToHistory(result, inputs) {
  if (!selectedTest) return;

  const record = {
    id:
      globalThis.crypto?.randomUUID?.() ||
      String(Date.now()),

    testId: selectedTest.id,
    testName: selectedTest.name,
    category: selectedTest.category,

    result: result.result,
    formattedResult: result.formattedResult,
    unit: selectedTest.unit,

    referenceRange:
      selectedTest.referenceRange ||
      selectedTest.reference ||
      "",

    status:
      result.evaluation?.status ||
      "calculated",

    method: calculationMethod,
    formula: result.formula,
    inputs,

    date: new Date().toISOString()
  };

  calculationHistory.unshift(record);

  if (calculationHistory.length > 500) {
    calculationHistory =
      calculationHistory.slice(0, 500);
  }

  saveStorage(
    STORAGE_KEYS.history,
    calculationHistory
  );

  renderHistory();
  updateDashboard();
}

function renderHistory(searchQuery = "") {
  const container = getElement("historyList");

  if (!container) return;

  container.innerHTML = "";

  let records = calculationHistory;

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();

    records = records.filter((record) => {
      return (
        record.testName?.toLowerCase().includes(query) ||
        record.category?.toLowerCase().includes(query) ||
        record.status?.toLowerCase().includes(query)
      );
    });
  }

  if (!records.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No calculation history found.</p>
      </div>
    `;
    return;
  }

  records.forEach((record) => {
    const item = document.createElement("div");

    item.className = "history-item";

    item.innerHTML = `
      <div class="history-info">
        <strong>${escapeHTML(record.testName)}</strong>
        <small>${escapeHTML(formatDate(record.date))}</small>
      </div>

      <div class="history-result">
        <strong>${escapeHTML(record.formattedResult ?? record.result)}</strong>
        <span>${escapeHTML(record.unit || "")}</span>
      </div>

      <span class="history-status ${escapeHTML(record.status || "")}">
        ${escapeHTML(String(record.status || "").toUpperCase())}
      </span>
    `;

    container.appendChild(item);
  });
}

function clearHistory() {
  if (!confirm("Clear all calculation history?")) {
    return;
  }

  calculationHistory = [];

  saveStorage(
    STORAGE_KEYS.history,
    calculationHistory
  );

  renderHistory();
  updateDashboard();

  showNotification(
    "History cleared.",
    "success"
  );
}

// ==========================================================
// STANDARDS TABLE
// ==========================================================

function renderStandardsTable(searchQuery = "") {
  const tableBody = getElement("standardsTableBody");

  if (!tableBody) return;

  tableBody.innerHTML = "";

  let list = tests;

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();

    list = tests.filter((test) => {
      return (
        test.name.toLowerCase().includes(query) ||
        test.category?.toLowerCase().includes(query)
      );
    });
  }

  list.forEach((test) => {
    const settings = getTestCalculationSettings(test);
    const saved = getSavedStandard(test.id);

    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${escapeHTML(test.name)}</td>
      <td>${escapeHTML(test.category || "")}</td>
      <td>${escapeHTML(settings.method)}</td>
      <td>${escapeHTML(settings.standard || "-")}</td>
      <td>${escapeHTML(settings.standardAbsorbance || "-")}</td>
      <td>${escapeHTML(settings.factor || "-")}</td>
      <td>
        <span class="status-badge ${
          saved.updatedAt ? "configured" : "not-configured"
        }">
          ${saved.updatedAt ? "Configured" : "Default"}
        </span>
      </td>
      <td>
        <button
          type="button"
          class="small-button"
          data-edit-test="${escapeHTML(test.id)}"
        >
          Edit
        </button>
      </td>
    `;

    tableBody.appendChild(row);
  });

  $$("[data-edit-test]").forEach((button) => {
    button.addEventListener("click", () => {
      selectTest(button.dataset.editTest);
      navigateToPage("calculator");
    });
  });
}

// ==========================================================
// DASHBOARD
// ==========================================================

function updateDashboard() {
  setText("totalTestsCount", tests.length);
  setText(
    "totalCalculationsCount",
    calculationHistory.length
  );

  setText(
    "configuredTestsCount",
    Object.keys(savedStandards).filter((id) => {
      return savedStandards[id]?.updatedAt;
    }).length
  );

  setText(
    "recentActivityCount",
    calculationHistory.length
  );

  renderDashboardRecentHistory();
}

function renderDashboardRecentHistory() {
  const container = getElement("dashboardRecentHistory");

  if (!container) return;

  container.innerHTML = "";

  const recent = calculationHistory.slice(0, 5);

  if (!recent.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No recent activity.</p>
      </div>
    `;
    return;
  }

  recent.forEach((record) => {
    const item = document.createElement("div");

    item.className = "history-item";

    item.innerHTML = `
      <div class="history-info">
        <strong>${escapeHTML(record.testName)}</strong>
        <small>${escapeHTML(formatDate(record.date))}</small>
      </div>

      <div class="history-result">
        <strong>${escapeHTML(record.formattedResult ?? record.result)}</strong>
        <span>${escapeHTML(record.unit || "")}</span>
      </div>
    `;

    container.appendChild(item);
  });
}

// ==========================================================
// DILUTION CALCULATOR
// ==========================================================

function runDilutionCalculation() {
  try {
    const result = calculateDilutedResult({
      measuredResult:
        getElement("dilutionMeasuredResult")?.value,

      dilutionFactor:
        getElement("dilutionFactor")?.value || 1
    });

    setText(
      "dilutionResult",
      formatResult(
        result.result,
        appSettings.decimals
      )
    );

    showElement(
      getElement("dilutionResultPanel")
    );

  } catch (error) {
    showNotification(
      error.message,
      "error"
    );
  }
}

// ==========================================================
// UNIT CONVERTER
// ==========================================================

const UNIT_CONVERSIONS = {
  glucose: {
    "mg/dL_to_mmol/L": 0.0555,
    "mmol/L_to_mg/dL": 18.018
  },

  cholesterol: {
    "mg/dL_to_mmol/L": 0.02586,
    "mmol/L_to_mg/dL": 38.67
  },

  triglycerides: {
    "mg/dL_to_mmol/L": 0.01129,
    "mmol/L_to_mg/dL": 88.57
  },

  urea: {
    "mg/dL_to_mmol/L": 0.1665,
    "mmol/L_to_mg/dL": 6.006
  },

  creatinine: {
    "mg/dL_to_umol/L": 88.4,
    "umol/L_to_mg/dL": 0.01131
  },

  uricacid: {
    "mg/dL_to_umol/L": 59.48,
    "umol/L_to_mg/dL": 0.01681
  }
};

function getConversionKey(test) {
  const name = (
    test?.name ||
    test?.id ||
    ""
  ).toLowerCase().replaceAll(/[^a-z]/g, "");

  if (name.includes("glucose")) return "glucose";
  if (name.includes("cholesterol")) return "cholesterol";
  if (name.includes("triglyceride")) return "triglycerides";
  if (name.includes("urea")) return "urea";
  if (name.includes("creatinine")) return "creatinine";
  if (name.includes("uric")) return "uricacid";

  return null;
}

function runUnitConversion() {
  try {
    const testId = getElement("conversionTest")?.value;
    const test = getTestById(testId);

    const value = Number(
      getElement("conversionValue")?.value
    );

    const conversionType =
      getElement("conversionType")?.value;

    if (!test) {
      throw new Error("Select a test.");
    }

    if (!Number.isFinite(value)) {
      throw new Error("Enter a valid value.");
    }

    const conversionKey = getConversionKey(test);

    const conversion =
      UNIT_CONVERSIONS[conversionKey]?.[conversionType];

    if (!conversion) {
      throw new Error(
        "Conversion is not available for this test."
      );
    }

    const converted = value * conversion;

    setText(
      "conversionResult",
      `${formatResult(converted, appSettings.decimals)}`
    );

    showElement(getElement("conversionResultPanel"));

  } catch (error) {
    showNotification(error.message, "error");
  }
}

// ==========================================================
// KIT INFORMATION
// ==========================================================

function loadKitNotes() {
  const notes = loadStorage(
    STORAGE_KEYS.kitNotes,
    ""
  );

  setValue("kitNotes", notes);
}

function saveKitNotes() {
  const notes =
    getElement("kitNotes")?.value || "";

  saveStorage(
    STORAGE_KEYS.kitNotes,
    notes
  );

  showNotification(
    "Kit information saved.",
    "success"
  );
}

// ==========================================================
// SETTINGS
// ==========================================================

function saveAppSettings() {
  const decimals = Number(
    getElement("decimalPlaces")?.value ?? 2
  );

  const blankCorrection =
    Boolean(
      getElement("settingsBlankCorrection")?.checked
    );

  appSettings = {
    ...appSettings,
    decimals: Math.max(0, Math.min(6, decimals)),
    useBlankCorrection: blankCorrection
  };

  saveStorage(
    STORAGE_KEYS.settings,
    appSettings
  );

  showNotification(
    "Settings saved.",
    "success"
  );
}

function loadAppSettingsUI() {
  setValue(
    "decimalPlaces",
    appSettings.decimals
  );

  const blank = getElement("settingsBlankCorrection");

  if (blank) {
    blank.checked =
      Boolean(appSettings.useBlankCorrection);
  }

  const calculationBlank =
    getElement("useBlankCorrection");

  if (calculationBlank) {
    calculationBlank.checked =
      Boolean(appSettings.useBlankCorrection);
  }
}

// ==========================================================
// BACKUP & RESTORE
// ==========================================================

function exportBackup() {
  const backup = {
    application: "BioChem Lab Calculator",
    version: "1.0.0",
    exportedAt: new Date().toISOString(),

    standards: savedStandards,
    history: calculationHistory,
    settings: appSettings,

    kitNotes: loadStorage(
      STORAGE_KEYS.kitNotes,
      ""
    )
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    {
      type: "application/json"
    }
  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = `BioChem-Lab-Backup-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  showNotification(
    "Backup exported.",
    "success"
  );
}

function restoreBackup(file) {
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const backup = JSON.parse(reader.result);

      if (!backup || typeof backup !== "object") {
        throw new Error("Invalid backup file.");
      }

      if (!confirm("Restore backup? Current data may be replaced.")) {
        return;
      }

      savedStandards =
        backup.standards || {};

      calculationHistory =
        backup.history || [];

      appSettings =
        backup.settings || appSettings;

      saveStorage(
        STORAGE_KEYS.standards,
        savedStandards
      );

      saveStorage(
        STORAGE_KEYS.history,
        calculationHistory
      );

      saveStorage(
        STORAGE_KEYS.settings,
        appSettings
      );

      saveStorage(
        STORAGE_KEYS.kitNotes,
        backup.kitNotes || ""
      );

      renderHistory();
      renderStandardsTable();
      updateDashboard();
      loadAppSettingsUI();
      loadKitNotes();

      showNotification(
        "Backup restored successfully.",
        "success"
      );

    } catch (error) {
      showNotification(
        error.message || "Backup restore failed.",
        "error"
      );
    }
  };

  reader.onerror = () => {
    showNotification(
      "Unable to read backup file.",
      "error"
    );
  };

  reader.readAsText(file);
}

// ==========================================================
// NOTIFICATIONS
// ==========================================================

function showNotification(message, type = "info") {
  let container =
    getElement("notificationContainer");

  if (!container) {
    container = document.createElement("div");

    container.id = "notificationContainer";

    container.style.position = "fixed";
    container.style.top = "20px";
    container.style.right = "20px";
    container.style.zIndex = "99999";

    document.body.appendChild(container);
  }

  const notification =
    document.createElement("div");

  notification.className =
    `notification ${type}`;

  notification.textContent = message;

  container.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3500);
}

// ==========================================================
// UTILITIES
// ==========================================================

function formatDate(date) {
  try {
    return new Date(date).toLocaleString("en-US");
  } catch {
    return String(date);
  }
}

// ==========================================================
// EVENT LISTENERS
// ==========================================================

function setupEventListeners() {
  // Search tests
  getElement("testSearch")?.addEventListener(
    "input",
    (event) => {
      performTestSearch(event.target.value);
    }
  );

  // Test database search
  getElement("databaseSearch")?.addEventListener(
    "input",
    (event) => {
      renderDatabaseTests(event.target.value);
    }
  );

  // Calculation method
  getElement("calculationMethod")?.addEventListener(
    "change",
    (event) => {
      calculationMethod = event.target.value;
      updateCalculationMethodUI();
    }
  );

  // Calculate
  getElement("calculateButton")?.addEventListener(
    "click",
    calculateCurrentTest
  );

  // Save test settings
  getElement("saveTestSettings")?.addEventListener(
    "click",
    saveCurrentTestSettings
  );

  // History clear
  getElement("clearHistory")?.addEventListener(
    "click",
    clearHistory
  );

  // History search
  getElement("historySearch")?.addEventListener(
    "input",
    (event) => {
      renderHistory(event.target.value);
    }
  );

  // Standards search
  getElement("standardsSearch")?.addEventListener(
    "input",
    (event) => {
      renderStandardsTable(event.target.value);
    }
  );

  // Dilution
  getElement("calculateDilutionButton")?.addEventListener(
    "click",
    runDilutionCalculation
  );

  // Unit conversion
  getElement("convertUnitsButton")?.addEventListener(
    "click",
    runUnitConversion
  );

  // Settings
  getElement("saveAppSettings")?.addEventListener(
    "click",
    saveAppSettings
  );

  // Blank correction
  getElement("useBlankCorrection")?.addEventListener(
    "change",
    (event) => {
      appSettings.useBlankCorrection =
        event.target.checked;

      saveStorage(
        STORAGE_KEYS.settings,
        appSettings
      );
    }
  );

  // Kit notes
  getElement("saveKitNotes")?.addEventListener(
    "click",
    saveKitNotes
  );

  // Export backup
  getElement("exportBackup")?.addEventListener(
    "click",
    exportBackup
  );

  // Import backup
  getElement("importBackup")?.addEventListener(
    "click",
    () => {
      getElement("backupFileInput")?.click();
    }
  );

  getElement("backupFileInput")?.addEventListener(
    "change",
    (event) => {
      restoreBackup(event.target.files?.[0]);
      event.target.value = "";
    }
  );

  // Alternative backup input IDs
  getElement("restoreFileInput")?.addEventListener(
    "change",
    (event) => {
      restoreBackup(event.target.files?.[0]);
      event.target.value = "";
    }
  );
}

// ==========================================================
// DATABASE PAGE
// ==========================================================

function renderDatabaseTests(searchQuery = "") {
  const container = getElement("databaseTestList");

  if (!container) return;

  container.innerHTML = "";

  let list = tests;

  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();

    list = tests.filter((test) => {
      return (
        test.name.toLowerCase().includes(query) ||
        test.category?.toLowerCase().includes(query) ||
        test.id?.toLowerCase().includes(query)
      );
    });
  }

  if (!list.length) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No tests found.</p>
      </div>
    `;
    return;
  }

  list.forEach((test) => {
    const item = document.createElement("div");

    item.className = "database-test-item";

    item.innerHTML = `
      <div>
        <strong>${escapeHTML(test.name)}</strong>
        <small>${escapeHTML(test.category || "")}</small>
      </div>

      <div>
        <span>${escapeHTML(test.unit || "")}</span>
        <small>${escapeHTML(test.referenceRange || test.reference || "")}</small>
      </div>

      <button type="button" data-select-test="${escapeHTML(test.id)}">
        Select
      </button>
    `;

    container.appendChild(item);
  });

  $$("[data-select-test]").forEach((button) => {
    button.addEventListener("click", () => {
      selectTest(button.dataset.selectTest);
      navigateToPage("calculator");
    });
  });
}

// ==========================================================
// INITIALIZATION
// ==========================================================

function initializeApp() {
  console.log("BioChem Lab Calculator initializing...");

  try {
    // Navigation
    setupNavigation();

    // Categories
    renderCategories();

    // Tests
    performTestSearch();
    renderDatabaseTests();

    // Data views
    renderHistory();
    renderStandardsTable();
    updateDashboard();

    // Settings
    loadAppSettingsUI();
    loadKitNotes();

    // Event listeners
    setupEventListeners();

    // Initial page
    navigateToPage("dashboard");

    console.log(
      "BioChem Lab Calculator initialized successfully."
    );

  } catch (error) {
    console.error(
      "Application initialization error:",
      error
    );

    const app = getElement("app");

    if (app) {
      app.innerHTML = `
        <div style="
          padding:30px;
          color:#b91c1c;
          font-family:Arial,sans-serif;
        ">
          <h2>Application Error</h2>
          <p>The application could not initialize.</p>
          <pre style="white-space:pre-wrap;">${escapeHTML(error.message)}</pre>
          <button onclick="location.reload()">Reload Application</button>
        </div>
      `;
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeApp,
    { once: true }
  );
} else {
  initializeApp();
}
