let selectedMode = "sequential";
let performanceChart = null;

const modeButtons = document.querySelectorAll(".mode-button");
const workerRow = document.getElementById("workerRow");
const startButton = document.getElementById("startButton");
const runMessage = document.getElementById("runMessage");


// MODE SELECTION

modeButtons.forEach(button => {
    button.addEventListener("click", () => {

        modeButtons.forEach(item => {
            item.classList.remove("selected");
        });

        button.classList.add("selected");

        selectedMode = button.dataset.mode;

        if (workerRow) {
            workerRow.classList.toggle(
                "visible",
                selectedMode !== "sequential"
            );
        }
    });
});


// MESSAGE

function showMessage(message, type = "") {

    if (!runMessage) return;

    runMessage.textContent = message;
    runMessage.className = `run-message ${type}`;
}


// START SIMULATION

if (startButton) {

    startButton.addEventListener("click", async () => {

        const hash = document.getElementById("hashInput").value.trim();

        const workers = Number(
            document.getElementById("workersInput")?.value || 4
        );

        if (!hash) {
            showMessage("Please enter a SHA-256 hash.", "error");
            return;
        }

        if (!/^[a-fA-F0-9]{64}$/.test(hash)) {
            showMessage("Invalid SHA-256 hash. Enter 64 hexadecimal characters.", "error");
            return;
        }

        startButton.disabled = true;

        startButton.innerHTML =
            '<i class="fa-solid fa-spinner fa-spin"></i> Running Simulation...';

        showMessage("Executing C++ program. Please wait.");

        try {

            const response = await fetch("/api/run", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify({
                    mode: selectedMode,
                    hash: hash,
                    workers: workers
                })

            });

            const result = await response.json();

            if (!response.ok || !result.success) {

                throw new Error(
                    result.message || result.error || "Execution failed."
                );
            }

            // IMPORTANT: Updated app.py returns data.data

            const record = result.data;

            if (!record || !record.mode) {
                throw new Error("Invalid execution response from server.");
            }

            updateLatestCard(record);

            updateStatus(record);

            await refreshHistory();

            await updateMetrics(record);

            showMessage(
                `${record.mode.toUpperCase()} execution completed successfully.`,
                "success"
            );

        }

        catch (error) {

            updateErrorStatus(error.message);

            showMessage(error.message, "error");

        }

        finally {

            startButton.disabled = false;

            startButton.innerHTML =
                '<i class="fa-solid fa-rocket"></i> Start Simulation';

        }

    });

}


// UPDATE LATEST EXECUTION CARD

function updateLatestCard(record) {

    const element = document.getElementById(
        `${record.mode}Time`
    );

    if (element) {
        element.textContent =
            `${Number(record.time).toFixed(5)} s`;
    }

    if (record.mode === "pthreads") {

        const workers = document.getElementById("pthreadsWorkers");

        if (workers) {
            workers.textContent =
                `(${record.workers} Threads)`;
        }
    }

    if (record.mode === "mpi") {

        const workers = document.getElementById("mpiWorkers");

        if (workers) {
            workers.textContent =
                `(${record.workers} Processes)`;
        }
    }
}


// EXECUTION STATUS

function updateStatus(record) {

    const banner = document.getElementById("statusBanner");

    if (!banner) return;

    const found = record.result === "Found";

    banner.className =
        `status-banner ${found ? "found" : "not-found"}`;

    const icon = banner.querySelector(".status-check");

    if (icon) {

        icon.innerHTML = found
            ? '<i class="fa-solid fa-check"></i>'
            : '<i class="fa-solid fa-xmark"></i>';
    }

    const heading = banner.querySelector("h3");
    const description = banner.querySelector("p");

    if (heading) {

        heading.textContent = found
            ? "Password Found!"
            : "Password Not Found";
    }

    if (description) {

        description.textContent = found
            ? `Password: ${record.password}`
            : "No matching entry was found in the dictionary.";
    }

    const time = document.getElementById("resultTime");

    if (time) {
        time.textContent =
            `${Number(record.time).toFixed(5)} s`;
    }
}


// EXECUTION ERROR

function updateErrorStatus(message) {

    const banner = document.getElementById("statusBanner");

    if (!banner) return;

    banner.className = "status-banner not-found";

    const icon = banner.querySelector(".status-check");

    if (icon) {
        icon.innerHTML =
            '<i class="fa-solid fa-triangle-exclamation"></i>';
    }

    const heading = banner.querySelector("h3");
    const description = banner.querySelector("p");

    if (heading) {
        heading.textContent = "Execution Error";
    }

    if (description) {
        description.textContent = message;
    }
}


// EXECUTION HISTORY

async function refreshHistory() {

    try {

        const response = await fetch("/api/history");

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error("Unable to load execution history.");
        }

        const body = document.getElementById("historyBody");

        if (!body) return;

        body.innerHTML = "";

        if (!data.history || data.history.length === 0) {

            body.innerHTML = `
                <tr class="empty-row">
                    <td colspan="5">No executions yet.</td>
                </tr>
            `;

            return;
        }

        data.history.forEach((item, index) => {

            const row = document.createElement("tr");

            const badgeClass =
                item.result === "Found" ? "" : "bad";

            row.innerHTML = `
                <td>${index + 1}</td>

                <td>
                    ${escapeHtml(
                        item.mode.charAt(0).toUpperCase() +
                        item.mode.slice(1)
                    )}
                </td>

                <td>${item.workers}</td>

                <td>${Number(item.time).toFixed(5)}</td>

                <td>
                    <span class="result-badge ${badgeClass}">
                        ${escapeHtml(item.result)}
                    </span>
                </td>
            `;

            body.appendChild(row);

        });

    }

    catch (error) {

        console.error("History Error:", error);

    }
}


// HTML SECURITY

function escapeHtml(value) {

    return String(value).replace(/[&<>"']/g, char => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"

    }[char]));

}


// PERFORMANCE METRICS

async function updateMetrics(currentRecord = null) {

    try {

        const response = await fetch("/api/metrics");
        const data = await response.json();

        if (!response.ok || !data.success) return;

        setMetric("pthreadsSpeedup", data.speedup_pthreads, "x", 3);
        setMetric("mpiSpeedup", data.speedup_mpi, "x", 3);
        setMetric("pthreadsEfficiency", data.efficiency_pthreads, "%", 2);
        setMetric("mpiEfficiency", data.efficiency_mpi, "%", 2);

        // Result cards must reflect the execution that just ran,
        // not always MPI.
        const record = currentRecord || data.latest_execution;
        const baseline = Number(data.sequential_time);

        if (record && record.mode !== "sequential" &&
            baseline > 0 && Number(record.time) > 0) {

            const speedup = baseline / Number(record.time);
            const efficiency = speedup / Number(record.workers) * 100;

            setMetric("resultSpeedup", speedup, "x", 3);
            setMetric("resultEfficiency", efficiency, "%", 2);

        } else {
            setMetric("resultSpeedup", null, "x", 3);
            setMetric("resultEfficiency", null, "%", 2);
        }

        if (data.performance_gain_pthreads !== null &&
            data.performance_gain_pthreads !== undefined) {

            const pthreadsGain = document.getElementById("pthreadsGain");

            if (pthreadsGain) {
                pthreadsGain.textContent =
                    `${data.performance_gain_pthreads.toFixed(1)}%`;
            }
        }

        if (data.performance_gain_mpi !== null &&
            data.performance_gain_mpi !== undefined) {

            const mpiGain = document.getElementById("mpiGain");

            if (mpiGain) {
                mpiGain.textContent =
                    `${data.performance_gain_mpi.toFixed(1)}%`;
            }
        }

    } catch (error) {
        console.error("Metrics Error:", error);
    }
}


function setMetric(id, value, suffix, decimals) {

    const element = document.getElementById(id);

    if (!element) return;

    element.textContent =
        value === null || value === undefined
            ? "--"
            : `${Number(value).toFixed(decimals)}${suffix}`;
}


// PERFORMANCE CHART

function createChart() {

    const canvas = document.getElementById("performanceChart");

    if (!canvas || typeof Chart === "undefined") {
        return;
    }

    performanceChart = new Chart(canvas, {

        type: "bar",

        data: {

            labels: [],

            datasets: [

                {
                    label: "Sequential",
                    data: [],
                    backgroundColor: "#0872cf",
                    borderRadius: 4
                },

                {
                    label: "Pthreads",
                    data: [],
                    backgroundColor: "#15965d",
                    borderRadius: 4
                },

                {
                    label: "MPI",
                    data: [],
                    backgroundColor: "#f28b16",
                    borderRadius: 4
                }

            ]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    position: "top"
                },

                tooltip: {

                    callbacks: {

                        label: context =>
                            `${context.dataset.label}: ${context.raw} seconds`

                    }

                }

            },

            scales: {

                x: {
                    grid: {
                        display: false
                    }
                },

                y: {

                    beginAtZero: true,

                    title: {
                        display: true,
                        text: "Execution Time (seconds)"
                    }

                }

            }

        }

    });

}


// UPDATE CHART USING ACTUAL HISTORY

async function updateChart() {

    if (!performanceChart) return;

    try {

        const response = await fetch("/api/history");

        const data = await response.json();

        if (!data.success) return;

        const records = data.history || [];

        const workerCounts = [2, 4, 6];

        const latest = mode => {

            const item = records.find(
                record => record.mode === mode
            );

            return item ? Number(item.time) : null;

        };

        const sequentialTime = latest("sequential");

        const pthreadTimes = workerCounts.map(workers => {

            const item = records.find(
                record =>
                    record.mode === "pthreads" &&
                    Number(record.workers) === workers
            );

            return item ? Number(item.time) : null;

        });

        const mpiTimes = workerCounts.map(workers => {

            const item = records.find(
                record =>
                    record.mode === "mpi" &&
                    Number(record.workers) === workers
            );

            return item ? Number(item.time) : null;

        });

        performanceChart.data.labels =
            workerCounts.map(count => `${count} Workers`);

        performanceChart.data.datasets[0].data =
            workerCounts.map(() => sequentialTime);

        performanceChart.data.datasets[1].data =
            pthreadTimes;

        performanceChart.data.datasets[2].data =
            mpiTimes;

        performanceChart.update();

    }

    catch (error) {

        console.error("Chart Error:", error);

    }
}


// DICTIONARY INFORMATION

async function loadDictionaryCount() {

    try {

        const response = await fetch("/api/dictionary-size");

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Dictionary unavailable.");
        }

        const count = document.getElementById("dictionarySize");

        if (count) {
            count.textContent =
                Number(data.count).toLocaleString();
        }

        const note = document.getElementById("fileNote");

        if (note) {
            note.textContent =
                `Using dictionary: ${data.file}`;
        }

    }

    catch (error) {
        console.error("Dictionary Error:", error);
    }
}

// OPTIONAL UPLOAD SUPPORT
// DICTIONARY UPLOAD

const uploadButton = document.getElementById("uploadButton");
const dictionaryInput = document.getElementById("dictionaryInput");

if (uploadButton && dictionaryInput) {

    uploadButton.addEventListener("click", async () => {

        const file = dictionaryInput.files[0];

        if (!file) {

            await fetch("/api/use-default-dictionary", {
                method: "POST"
            });

            await loadDictionaryCount();

            showMessage(
                "Using default dictionary: data/dictionary1.txt",
                "success"
            );

            return;
        }

        if (!file.name.toLowerCase().endsWith(".txt")) {
            showMessage("Only TXT files are allowed.", "error");
            return;
        }

        const formData = new FormData();
        formData.append("dictionary", file);

        uploadButton.disabled = true;
        uploadButton.textContent = "Uploading...";

        try {

            const response = await fetch("/api/upload-dictionary", {
                method: "POST",
                body: formData
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(result.message);
            }

            await loadDictionaryCount();

            showMessage(
                `Dictionary uploaded successfully. ${result.count.toLocaleString()} words loaded.`,
                "success"
            );

        } catch (error) {

            showMessage(error.message, "error");

        } finally {

            uploadButton.disabled = false;
            uploadButton.textContent = "Upload";

        }

    });

}

// INITIALIZE DASHBOARD

async function initializeDashboard() {

    createChart();

    await loadDictionaryCount();

    await refreshHistory();

    await updateMetrics();

    await updateChart();

}

initializeDashboard();