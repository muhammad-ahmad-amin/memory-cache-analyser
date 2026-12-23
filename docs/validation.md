# Cache validation

g++ (Ubuntu 15.2.0-16ubuntu1) 15.2.0 / valgrind-3.26.0

Six reads at offsets 0, 4, 64, 0, 128 and 64 produced exactly three hits and three misses.

The first column of rates uses the workspace defaults (main executable only). The other rates include libraries and use the host Cachegrind defaults. We compare L1 miss rates within 0.5 percentage points. Pin counts split accesses and read/write operands separately. Address layout and library paths can also differ.

I1 cache:         32768 B, 64 B, 8-way associative
D1 cache:         49152 B, 64 B, 12-way associative
LL cache:         8388608 B, 64 B, 8-way associative

|Program|Default D1 %|Matched D1 %|CG D1 %|Gap pp|Matched I1 %|CG I1 %|Gap pp|Result|
|---|---:|---:|---:|---:|---:|---:|---:|---|
|matmul_naive|10.010|1.898|1.834|0.064|0.074|0.073|0.000|Pass|
|matmul_blocked|0.990|1.712|1.663|0.050|0.073|0.073|0.000|Pass|
|linked_list|29.440|7.113|6.823|0.290|0.096|0.095|0.000|Pass|
|bfs|3.270|1.758|1.723|0.035|0.059|0.060|0.001|Pass|
|qsort|0.250|1.882|1.802|0.080|0.079|0.078|0.000|Pass|
