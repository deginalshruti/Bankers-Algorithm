
const N = 5, M = 3;
const names = ["A", "B", "C"];

let allocation = [
    [0,1,0],
    [2,0,0],
    [3,0,2],
    [2,1,1],
    [0,0,2]
];

let maximum = [
    [7,5,3],
    [3,2,2],
    [9,0,2],
    [2,2,2],
    [4,3,3]
];

let available = [3,3,2];
let need = [];
let calculated = false;
let safetyCompleted = false;
let safetySteps = [];
let safetyIndex = -1;
let timer = null;

function clone(x) {
    return JSON.parse(JSON.stringify(x));
}

function showSection(id, btn) {
    if (id === "safety" && !calculated) {
        alert("Please calculate Need first.");
        return;
    }

    if (id === "request" && !safetyCompleted) {
        alert("Please complete the initial Safety Algorithm first.");
        return;
    }

    document.querySelectorAll("main > section").forEach(s =>
        s.classList.add("hidden")
    );

    document.getElementById(id).classList.remove("hidden");

    document.querySelectorAll("nav button").forEach(b =>
        b.classList.remove("active")
    );

    if (btn) btn.classList.add("active");

    stopAuto();
}

function matrixTable(matrix, editable, prefix) {
    let html = "<table><tr><th>Process</th>";

    names.forEach(n => html += `<th>${n}</th>`);

    html += "</tr>";

    for (let i = 0; i < N; i++) {
        html += `<tr><th>P${i}</th>`;

        for (let j = 0; j < M; j++) {
            html += "<td>";

            if (editable) {
                html += `<input type="number" min="0" step="1"
                    id="${prefix}${i}_${j}" value="${matrix[i][j]}">`;
            } else {
                html += matrix[i][j];
            }

            html += "</td>";
        }

        html += "</tr>";
    }

    return html + "</table>";
}

function vectorTable(vector, editable, prefix) {
    let html = "<table><tr>";

    names.forEach(n => html += `<th>${n}</th>`);

    html += "</tr><tr>";

    for (let j = 0; j < M; j++) {
        html += "<td>";

        html += editable
            ? `<input type="number" min="0" step="1"
                id="${prefix}${j}" value="${vector[j]}">`
            : vector[j];

        html += "</td>";
    }

    html += "</tr></table>";

    return html;
}

function renderInputs() {
    document.getElementById("allocationTable").innerHTML =
        matrixTable(allocation, true, "a");

    document.getElementById("maxTable").innerHTML =
        matrixTable(maximum, true, "m");

    document.getElementById("availableTable").innerHTML =
        vectorTable(available, true, "v");
}

function readInputs() {
    let a = [], mx = [], av = [];

    for (let i = 0; i < N; i++) {
        a[i] = [];
        mx[i] = [];

        for (let j = 0; j < M; j++) {
            const x = document.getElementById(`a${i}_${j}`).value;
            const y = document.getElementById(`m${i}_${j}`).value;

            if (
                x.trim() === "" ||
                y.trim() === "" ||
                !Number.isInteger(Number(x)) ||
                !Number.isInteger(Number(y)) ||
                Number(x) < 0 ||
                Number(y) < 0
            ) {
                throw new Error(
                    "Enter non-negative whole numbers in every matrix cell."
                );
            }

            a[i][j] = Number(x);
            mx[i][j] = Number(y);

            if (a[i][j] > mx[i][j]) {
                throw new Error(
                    `Allocation cannot exceed Max for P${i}, resource ${names[j]}.`
                );
            }
        }
    }

    for (let j = 0; j < M; j++) {
        const x = document.getElementById(`v${j}`).value;

        if (
            x.trim() === "" ||
            !Number.isInteger(Number(x)) ||
            Number(x) < 0
        ) {
            throw new Error(
                "Available resources must be non-negative whole numbers."
            );
        }

        av[j] = Number(x);
    }

    return { a, mx, av };
}

function calculateNeed() {
    try {
        const data = readInputs();

        allocation = data.a;
        maximum = data.mx;
        available = data.av;

        need = maximum.map((row, i) =>
            row.map((v, j) => v - allocation[i][j])
        );

        calculated = true;
        safetyCompleted = false;
        safetySteps = [];
        safetyIndex = -1;

        stopAuto();

        let details = "";

        for (let i = 0; i < N; i++) {
            details += `
                <div class="stepbox">
                    <strong class="step-title">P${i}</strong><br>
            `;

            for (let j = 0; j < M; j++) {
                details += `
                    ${names[j]}:
                    ${maximum[i][j]} − ${allocation[i][j]}
                    = <strong>${need[i][j]}</strong><br>
                `;
            }

            details += "</div>";
        }

        document.getElementById("needCalculations").innerHTML = details;

        document.getElementById("needTable").innerHTML =
            matrixTable(need, false);

        document.getElementById("needCard").classList.remove("hidden");

        document.getElementById("inputMessage").innerHTML = `
            <div class="status good">
                All inputs validated. Need matrix calculated successfully.
            </div>
        `;

        document.getElementById("safetyFinal").innerHTML = "";
        document.getElementById("requestResult").innerHTML = "";

        document.getElementById("safetyStep").innerHTML =
            "Click Start Safety Check to begin.";

        document.getElementById("safetyProgress").style.width = "0%";

        document.getElementById("safetyStart").disabled = false;
        document.getElementById("safetyPrev").disabled = true;
        document.getElementById("safetyNext").disabled = true;
        document.getElementById("safetyAuto").disabled = true;

        showSection("input", document.querySelectorAll("nav button")[1]);

    } catch (e) {
        document.getElementById("inputMessage").innerHTML = `
            <div class="status bad">${e.message}</div>
        `;

        document.getElementById("needCard").classList.add("hidden");
    }
}

function buildSafetySteps(a, mx, av) {
    const nd = mx.map((row, i) =>
        row.map((v, j) => v - a[i][j])
    );

    let work = av.slice();
    let finish = Array(N).fill(false);
    let sequence = [];
    let steps = [];
    let progress = true;

    steps.push({
        title: "Initial Work",
        message: "Start the Safety Algorithm. Work is initialized using the Available resources.",
        work: work.slice(),
        need: clone(nd),
        sequence: sequence.slice(),
        type: "initial"
    });

    while (sequence.length < N && progress) {
        progress = false;

        for (let i = 0; i < N; i++) {
            if (finish[i]) continue;

            const can = nd[i].every((v, j) => v <= work[j]);

            steps.push({
                title: `Check P${i}`,

                message: can
                    ? `P${i} can execute because Need [${nd[i].join(", ")}] ≤ Work [${work.join(", ")}] for every resource.`
                    : `P${i} cannot execute now. Need [${nd[i].join(", ")}] is not less than or equal to Work [${work.join(", ")}] for every resource.`,

                work: work.slice(),
                need: clone(nd),
                sequence: sequence.slice(),
                type: can ? "possible" : "notpossible",
                process: i
            });

            if (can) {
                const old = work.slice();

                work = work.map((v, j) => v + a[i][j]);

                finish[i] = true;
                sequence.push(i);
                progress = true;

                steps.push({
                    title: `P${i} completes`,

                    message: `P${i} has completed and releases its allocated resources. Work = Old Work + Allocation[P${i}] = [${old.join(", ")}] + [${a[i].join(", ")}] = [${work.join(", ")}].`,

                    work: work.slice(),
                    need: clone(nd),
                    sequence: sequence.slice(),
                    type: "release",
                    process: i,
                    oldWork: old,
                    released: a[i].slice()
                });
            }
        }
    }

    const safe = sequence.length === N;

    steps.push({
        title: "Final Safety Result",

        message: safe
            ? `All five processes can finish. The system is SAFE. Safe sequence: ${sequence.map(x => "P" + x).join(" → ")}.`
            : `No unfinished process can proceed. The system is UNSAFE. The completed processes are ${sequence.map(x => "P" + x).join(", ") || "none"}.`,

        work: work.slice(),
        need: clone(nd),
        sequence: sequence.slice(),
        type: "final",
        safe
    });

    return steps;
}

function beginSafety() {
    showSection("safety", document.querySelectorAll("nav button")[2]);

    document.getElementById("initialWork").innerHTML =
        "<h3>Initial Available / Work</h3>" +
        vectorTable(available, false);
}

function startSafety() {
    stopAuto();

    safetySteps = buildSafetySteps(
        allocation,
        maximum,
        available
    );

    safetyIndex = 0;
    safetyCompleted = false;

    document.getElementById("safetyStart").disabled = true;
    document.getElementById("safetyNext").disabled = false;
    document.getElementById("safetyAuto").disabled = false;

    renderSafety();
}

function renderSafety() {
    const s = safetySteps[safetyIndex];

    const progress =
        (safetyIndex + 1) / safetySteps.length * 100;

    document.getElementById("safetyProgress").style.width =
        progress + "%";

    let html = `
        <div class="step-title">
            Step ${safetyIndex + 1} of ${safetySteps.length}: ${s.title}
        </div>

        <p>${s.message}</p>

        <h3>Current Work / Available</h3>
        ${vectorTable(s.work, false)}

        <h3>Completed Processes</h3>

        <p>
            ${
                s.sequence.length
                    ? s.sequence.map(x =>
                        '<span class="pill">P' + x + '</span>'
                    ).join(" ")
                    : "No process completed yet."
            }
        </p>
    `;

    if (s.type === "initial") {
        html += `
            <p>Work starts equal to the original Available resources.</p>
        `;
    }

    if (s.type === "possible" || s.type === "notpossible") {
        html += `
            <h3>Need of P${s.process}</h3>
            ${vectorTable(s.need[s.process], false)}

            <div class="status ${s.type === "possible" ? "good" : "bad"}">
                ${
                    s.type === "possible"
                        ? "This process can proceed."
                        : "This process must wait for sufficient resources."
                }
            </div>
        `;
    }

    if (s.type === "release") {
        html += `
            <h3>Resources released by P${s.process}</h3>

            <p>Old Work: [${s.oldWork.join(", ")}]</p>

            <p>
                Allocation[P${s.process}]:
                [${s.released.join(", ")}]
            </p>

            <p>
                <strong>Updated Work: [${s.work.join(", ")}]</strong>
            </p>
        `;
    }

    if (s.type === "final") {
        html += `
            <div class="result ${s.safe ? "safe" : "unsafe"}">
                ${s.safe ? "SYSTEM IS SAFE" : "SYSTEM IS UNSAFE"}
            </div>
        `;

        if (s.safe) {
            html += `
                <h3>Safe Sequence</h3>
                <p>${s.sequence.map(x => "P" + x).join(" → ")}</p>
            `;
        }

        html += `<p>Final Work: [${s.work.join(", ")}]</p>`;
    }

    document.getElementById("safetyStep").innerHTML = html;

    document.getElementById("safetyPrev").disabled =
        safetyIndex === 0;

    document.getElementById("safetyNext").disabled =
        safetyIndex === safetySteps.length - 1;

    if (s.type === "final") {
        safetyCompleted = true;

        document.getElementById("safetyFinal").innerHTML = `
            <div class="status good">
                Initial safety check completed.
                The Resource Request practical is now available.
            </div>
        `;

        document.getElementById("safetyAuto").disabled = true;
        stopAuto();
    }
}

function nextSafety() {
    if (safetyIndex < safetySteps.length - 1) {
        safetyIndex++;
        renderSafety();
    }
}

function previousSafety() {
    if (safetyIndex > 0) {
        safetyIndex--;
        renderSafety();
    }
}

function autoSafety() {
    if (timer || safetyIndex < 0 ||
        safetyIndex >= safetySteps.length - 1) return;

    timer = setInterval(() => {
        if (safetyIndex < safetySteps.length - 1) {
            nextSafety();
        } else {
            stopAuto();
        }
    }, 1200);
}

function stopAuto() {
    if (timer) clearInterval(timer);
    timer = null;
}

function checkRequest() {
    const out = document.getElementById("requestResult");

    out.innerHTML = "";

    if (!safetyCompleted) {
        out.innerHTML = `
            <div class="status bad">
                Complete the initial Safety Algorithm first.
            </div>
        `;
        return;
    }

    const p = Number(
        document.getElementById("requestProcess").value
    );

    const ids = ["reqA", "reqB", "reqC"];
    let req = [];

    for (let j = 0; j < M; j++) {
        const raw = document.getElementById(ids[j]).value;

        if (
            raw.trim() === "" ||
            !Number.isInteger(Number(raw)) ||
            Number(raw) < 0
        ) {
            out.innerHTML = `
                <div class="status bad">
                    Enter non-negative whole numbers for every requested resource.
                </div>
            `;
            return;
        }

        req[j] = Number(raw);
    }

    let html = `
        <h3>Check 1: Request ≤ Need[P${p}]</h3>

        <p>Request: [${req.join(", ")}]</p>
        <p>Need[P${p}]: [${need[p].join(", ")}]</p>
    `;

    const needOK = req.every((v, j) =>
        v <= need[p][j]
    );

    html += `
        <div class="status ${needOK ? "good" : "bad"}">
            ${
                needOK
                    ? "Check passed."
                    : "Check failed: the request exceeds the process's declared maximum need."
            }
        </div>
    `;

    if (!needOK) {
        out.innerHTML =
            html + '<div class="result unsafe">REQUEST DENIED</div>';
        return;
    }

    html += `<h3>Check 2: Request ≤ Available</h3>`;

    const availOK = req.every((v, j) =>
        v <= available[j]
    );

    html += `
        <p>Request: [${req.join(", ")}]</p>
        <p>Available: [${available.join(", ")}]</p>

        <div class="status ${availOK ? "good" : "bad"}">
            ${
                availOK
                    ? "Check passed."
                    : "Check failed: sufficient resources are not currently available."
            }
        </div>
    `;

    if (!availOK) {
        out.innerHTML =
            html +
            '<div class="result unsafe">REQUEST CANNOT BE GRANTED NOW</div>';
        return;
    }

    const oldA = clone(allocation);
    const oldN = clone(need);
    const oldV = available.slice();

    const newA = clone(allocation);
    const newN = clone(need);

    const newV = available.map((v, j) =>
        v - req[j]
    );

    for (let j = 0; j < M; j++) {
        newA[p][j] += req[j];
        newN[p][j] -= req[j];
    }

    html += `
        <h3>Check 3: Temporarily allocate the resources</h3>

        <div class="formula">
            New Available = Available − Request
        </div>

        <p>
            [${oldV.join(", ")}] − [${req.join(", ")}]
            = [${newV.join(", ")}]
        </p>

        <h3>New Available Matrix</h3>
        ${vectorTable(newV, false)}

        <div class="formula">
            New Allocation[P${p}] = Old Allocation[P${p}] + Request
        </div>

        <p>
            [${oldA[p].join(", ")}] + [${req.join(", ")}]
            = [${newA[p].join(", ")}]
        </p>

        <h3>New Allocation Matrix</h3>
        ${matrixTable(newA, false)}

        <div class="formula">
            New Need[P${p}] = Old Need[P${p}] − Request
        </div>

        <p>
            [${oldN[p].join(", ")}] − [${req.join(", ")}]
            = [${newN[p].join(", ")}]
        </p>

        <h3>New Need Matrix</h3>
        ${matrixTable(newN, false)}

        <h3>Check 4: Run Safety Algorithm on the updated state</h3>
    `;

    const secondSteps = buildSafetySteps(
        newA,
        maximum,
        newV
    );

    const final = secondSteps[secondSteps.length - 1];

    html += `
        <p>Start Work with New Available: [${newV.join(", ")}]</p>
        <div class="stepbox">
    `;

    secondSteps.forEach((s, i) => {
        if (s.type === "initial") return;

        html += `
            <p>
                <strong>${i}. ${s.title}:</strong>
                ${s.message}
            </p>
            <p>Work: [${s.work.join(", ")}]</p>
        `;
    });

    html += "</div>";

    if (final.safe) {
        html += `
            <div class="result safe">REQUEST GRANTED</div>

            <div class="status good">
                The updated system is safe.
                Safe sequence:
                ${final.sequence.map(x => "P" + x).join(" → ")}.
                The temporary allocation can be accepted.
            </div>
        `;
    } else {
        html += `
            <div class="result unsafe">REQUEST DENIED</div>

            <div class="status bad">
                The updated state is unsafe.
                The operating system must roll back the temporary allocation.
                Original matrices are restored.
            </div>
        `;
    }

    out.innerHTML = html;
}

function resetAll() {
    allocation = [
        [0,1,0],
        [2,0,0],
        [3,0,2],
        [2,1,1],
        [0,0,2]
    ];

    maximum = [
        [7,5,3],
        [3,2,2],
        [9,0,2],
        [2,2,2],
        [4,3,3]
    ];

    available = [3,3,2];

    need = [];
    calculated = false;
    safetyCompleted = false;
    safetySteps = [];
    safetyIndex = -1;

    stopAuto();

    renderInputs();

    document.getElementById("needCard").classList.add("hidden");
    document.getElementById("inputMessage").innerHTML = "";

    document.getElementById("safetyStep").innerHTML =
        "Click Start Safety Check to begin.";

    document.getElementById("safetyFinal").innerHTML = "";
    document.getElementById("requestResult").innerHTML = "";

    document.getElementById("initialWork").innerHTML = "";

    document.getElementById("safetyProgress").style.width = "0%";

    document.getElementById("safetyStart").disabled = false;
    document.getElementById("safetyPrev").disabled = true;
    document.getElementById("safetyNext").disabled = true;
    document.getElementById("safetyAuto").disabled = true;

    document.getElementById("reqA").value = 0;
    document.getElementById("reqB").value = 2;
    document.getElementById("reqC").value = 0;

    document.getElementById("requestProcess").value = "0";

    showSection(
        "input",
        document.querySelectorAll("nav button")[1]
    );
}

renderInputs();
