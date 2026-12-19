# Performance Comparison

sequential_time = 0.023

results = [
    ("Sequential", 1, 0.023),
    ("Pthreads", 2, 0.266),
    ("Pthreads", 4, 0.215),
    ("Pthreads", 6, 0.223),
    ("MPI", 2, 3.717),
    ("MPI", 4, 3.608),
    ("MPI", 6, 4.511)
]

print("=" * 75)
print("FINAL PERFORMANCE COMPARISON")
print("=" * 75)

print(f"{'Mode':<15}{'Workers':<12}{'Time (s)':<15}{'Speedup':<15}{'Efficiency'}")
print("-" * 75)

for mode, workers, execution_time in results:

    speedup = sequential_time / execution_time
    efficiency = (speedup / workers) * 100

    print(
        f"{mode:<15}"
        f"{workers:<12}"
        f"{execution_time:<15.6f}"
        f"{speedup:<15.4f}"
        f"{efficiency:.2f}%"
    )

print("-" * 75)
print(f"Sequential Baseline: {sequential_time} seconds")
print("=" * 75)
