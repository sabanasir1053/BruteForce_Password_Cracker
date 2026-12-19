from flask import Flask, render_template, request, jsonify
from pathlib import Path
import subprocess
import time
import re
import json
from datetime import datetime

app = Flask(__name__)

# Project Directories
BASE_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BASE_DIR.parent

DATA_DIR = PROJECT_ROOT / "data"
RESULTS_DIR = PROJECT_ROOT / "results"

DICTIONARY_FILE = DATA_DIR / "dictionary1.txt"
UPLOADED_DICTIONARY = DATA_DIR / "uploaded_dictionary.txt"
HISTORY_FILE = RESULTS_DIR / "history.json"

DATA_DIR.mkdir(parents=True, exist_ok=True)
RESULTS_DIR.mkdir(parents=True, exist_ok=True)

# Executables
EXECUTABLES = {
    "sequential": PROJECT_ROOT / "sequential",
    "pthreads": PROJECT_ROOT / "pthreads",
    "mpi": PROJECT_ROOT / "mpi_cracker"
}

# Execution History
history = []

latest_runs = {
    "sequential": None,
    "pthreads": None,
    "mpi": None
}

# Active Dictionary
ACTIVE_DICTIONARY = DICTIONARY_FILE


# Load Previous History
def load_history():
    global history

    if HISTORY_FILE.exists():
        try:
            with open(HISTORY_FILE, "r") as file:
                history = json.load(file)

        except (json.JSONDecodeError, OSError):
            history = []


# Save History
def save_history():
    with open(HISTORY_FILE, "w") as file:
        json.dump(history, file, indent=4)


load_history()

# Restore Latest Execution for Each Mode
for saved_record in history:
    saved_mode = saved_record.get("mode")

    if saved_mode in latest_runs and latest_runs[saved_mode] is None:
        latest_runs[saved_mode] = saved_record


# Dashboard
@app.route("/")
def index():
    return render_template("index.html")


# Dictionary Upload
@app.route("/api/upload-dictionary", methods=["POST"])
def upload_dictionary():

    global ACTIVE_DICTIONARY

    if "dictionary" not in request.files:
        return jsonify({
            "success": False,
            "message": "Please select a dictionary file."
        }), 400

    uploaded_file = request.files["dictionary"]

    if not uploaded_file.filename:
        return jsonify({
            "success": False,
            "message": "No file selected."
        }), 400

    if Path(uploaded_file.filename).suffix.lower() != ".txt":
        return jsonify({
            "success": False,
            "message": "Only .txt files are allowed."
        }), 400

    uploaded_file.save(UPLOADED_DICTIONARY)

    with open(UPLOADED_DICTIONARY, "r", errors="ignore") as file:
        count = sum(1 for line in file if line.strip())

    ACTIVE_DICTIONARY = UPLOADED_DICTIONARY

    return jsonify({
        "success": True,
        "message": "Dictionary uploaded successfully.",
        "count": count,
        "file": uploaded_file.filename
    })


# Use Default Dictionary
@app.route("/api/use-default-dictionary", methods=["POST"])
def use_default_dictionary():

    global ACTIVE_DICTIONARY

    ACTIVE_DICTIONARY = DICTIONARY_FILE

    return jsonify({
        "success": True,
        "message": "Using default dictionary.",
        "file": DICTIONARY_FILE.relative_to(PROJECT_ROOT).as_posix()
    })


# Dictionary Information
@app.route("/api/dictionary-size", methods=["GET"])
def dictionary_size():

    if not ACTIVE_DICTIONARY.is_file():
        return jsonify({
            "success": False,
            "message": "Dictionary file not found.",
            "count": 0
        }), 404

    with open(ACTIVE_DICTIONARY, "r", errors="ignore") as file:
        count = sum(1 for line in file if line.strip())

    return jsonify({
        "success": True,
        "count": count,
        "file": ACTIVE_DICTIONARY.name
    })


# Execution History
@app.route("/api/history", methods=["GET"])
def get_history():

    return jsonify({
        "success": True,
        "history": history
    })


# Performance Metrics
@app.route("/api/metrics", methods=["GET"])
def get_metrics():

    sequential = latest_runs.get("sequential")
    pthreads = latest_runs.get("pthreads")
    mpi = latest_runs.get("mpi")

    sequential_time = (
        sequential["time"] if sequential else None
    )

    pthreads_time = (
        pthreads["time"] if pthreads else None
    )

    mpi_time = (
        mpi["time"] if mpi else None
    )

    pthreads_speedup = None
    mpi_speedup = None

    pthreads_efficiency = None
    mpi_efficiency = None

    # Pthreads Speedup
    if (
        sequential_time is not None
        and pthreads_time is not None
        and sequential_time > 0
        and pthreads_time > 0
    ):
        pthreads_speedup = sequential_time / pthreads_time

    # MPI Speedup
    if (
        sequential_time is not None
        and mpi_time is not None
        and sequential_time > 0
        and mpi_time > 0
    ):
        mpi_speedup = sequential_time / mpi_time

    # Pthreads Efficiency
    if pthreads_speedup is not None:

        workers = latest_runs["pthreads"]["workers"]

        if workers > 0:
            pthreads_efficiency = (
                pthreads_speedup / workers
            ) * 100

    # MPI Efficiency
    if mpi_speedup is not None:

        workers = latest_runs["mpi"]["workers"]

        if workers > 0:
            mpi_efficiency = (
                mpi_speedup / workers
            ) * 100

    # Performance Slowdown (%)
    pthreads_gain = None
    mpi_gain = None

    if (
        sequential_time is not None
        and pthreads_time is not None
        and sequential_time > 0
    ):
        pthreads_gain = (
            (pthreads_time - sequential_time)
            / sequential_time
        ) * 100

    if (
        sequential_time is not None
        and mpi_time is not None
        and sequential_time > 0
    ):
        mpi_gain = (
            (mpi_time - sequential_time)
            / sequential_time
        ) * 100

    return jsonify({
        "success": True,

        "speedup_pthreads": pthreads_speedup,
        "speedup_mpi": mpi_speedup,

        "efficiency_pthreads": pthreads_efficiency,
        "efficiency_mpi": mpi_efficiency,

        "performance_gain_pthreads": pthreads_gain,
        "performance_gain_mpi": mpi_gain,

        "sequential_time": sequential_time,

        "latest_execution": history[0] if history else None
    })


# Run Simulation
@app.route("/api/run", methods=["POST"])
def run_simulation():

    data = request.get_json(silent=True) or {}

    mode = data.get("mode", "").lower()

    target_hash = data.get(
        "hash",
        data.get("target_hash", "")
    ).strip()

    workers = data.get("workers", 4)

    # Validate Mode
    if mode not in ("sequential", "pthreads", "mpi"):
        return jsonify({
            "success": False,
            "message": "Invalid execution mode."
        }), 400

    # Validate SHA-256 Hash
    if not re.fullmatch(r"[a-fA-F0-9]{64}", target_hash):
        return jsonify({
            "success": False,
            "message": "Please enter a valid SHA-256 hash."
        }), 400

    # Validate Workers
    try:
        workers = int(workers)

        if workers < 1 or workers > 64:
            raise ValueError

    except (ValueError, TypeError):
        return jsonify({
            "success": False,
            "message": "Invalid number of workers."
        }), 400

    # Check Dictionary
    if not ACTIVE_DICTIONARY.is_file():
        return jsonify({
            "success": False,
            "message": "Selected dictionary was not found."
        }), 404

    # Check Executable
    executable = EXECUTABLES[mode]

    if not executable.is_file():
        return jsonify({
            "success": False,
            "message": (
                f"{mode} was not found. "
                "Compile your C++ program first."
            )
        }), 404

    # Build Execution Command
    if mode == "sequential":

        command = [
            str(executable),
            target_hash,
            str(ACTIVE_DICTIONARY)
        ]

    elif mode == "pthreads":

        command = [
            str(executable),
            target_hash,
            str(ACTIVE_DICTIONARY),
            str(workers)
        ]

    else:

        command = [
            "mpirun",
            "--allow-run-as-root",
            "--oversubscribe",
            "-np",
            str(workers),
            str(executable),
            target_hash,
            str(ACTIVE_DICTIONARY)
        ]

    # Execute Program
    start_time = time.perf_counter()

    try:

        result = subprocess.run(
            command,
            cwd=PROJECT_ROOT,
            capture_output=True,
            text=True,
            timeout=120
        )

        execution_time = time.perf_counter() - start_time

        output = result.stdout + "\n" + result.stderr

        if result.returncode != 0:
            return jsonify({
                "success": False,
                "message": "Program execution failed.",
                "output": output,
                "time": round(execution_time, 8)
            }), 500

        # Detect Password
        found = bool(
            re.search(
                r"Password Found\s*:",
                output,
                re.IGNORECASE
            )
        )

        if re.search(
            r"Password Not Found",
            output,
            re.IGNORECASE
        ):
            found = False

        password_match = re.search(
            r"Password Found\s*:\s*(.+)",
            output,
            re.IGNORECASE
        )

        password = (
            password_match.group(1).strip()
            if found and password_match
            else None
        )

        # Detect Tested Password Count
        tested_match = re.search(
            r"Total Passwords\s*:\s*(\d+)",
            output,
            re.IGNORECASE
        )

        tested = (
            int(tested_match.group(1))
            if tested_match
            else None
        )

        # Record Execution
        record = {
            "id": len(history) + 1,
            "mode": mode,
            "workers": 1 if mode == "sequential" else workers,
            "time": round(execution_time, 8),
            "result": "Found" if found else "Not Found",
            "password": password,
            "tested": tested,
            "timestamp": datetime.now().strftime(
                "%Y-%m-%d %H:%M:%S"
            )
        }

        history.insert(0, record)

        # Keep Latest 100 Records
        history[:] = history[:100]

        latest_runs[mode] = record

        save_history()

        return jsonify({
            "success": True,
            "message": "Simulation completed successfully.",
            "data": record,
            "output": output
        })

    except subprocess.TimeoutExpired:

        return jsonify({
            "success": False,
            "message": "Execution timed out."
        }), 408

    except FileNotFoundError as error:

        return jsonify({
            "success": False,
            "message": str(error)
        }), 500

    except Exception as error:

        return jsonify({
            "success": False,
            "message": str(error)
        }), 500


# Start Flask Server
if __name__ == "__main__":

    print("--------------------------------------")
    print(" BRUTE FORCE PASSWORD CRACKER Simulation")
    print("--------------------------------------")

    print("Project:", PROJECT_ROOT)
    print("Dictionary:", DICTIONARY_FILE)

    for name, path in EXECUTABLES.items():
        print(
            f"{name}: "
            f"{'Available' if path.is_file() else 'Missing'}"
        )

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
