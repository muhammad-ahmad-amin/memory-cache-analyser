# memprof / memprof-demo

Main executable · 1,633,267 records · 16 bytes per record

## Hardware and capture settings

|Parameter|Setting|
|---|---|
|l1d_size|32768|
|l1d_assoc|8|
|l1d_block|64|
|l1i_size|32768|
|l1i_assoc|8|
|l2_size|262144|
|l2_assoc|8|
|l3_size|2097152|
|l3_assoc|16|
|policy|lru|
|dtlb_entries|64|
|itlb_entries|64|
|bp|gshare|
|bp_size|4096|
|max_ins|1500000|

## Cache and translation

|Level|Accesses|Hits|Misses|Miss %|Writebacks|
|---|---|---|---|---|---|
|L1I|1223589|1223572|17|0.0|0|
|L1D|272457|245188|27269|10.01|3080|
|L2|27286|25718|1568|5.75|0|
|L3|1568|0|1568|100.0|0|
|ITLB|1223521|1223520|1|0.0|0|
|DTLB|272457|272427|30|0.01|0|

## Conditional branches

|total|taken|not_taken|mispredicted|accuracy|
|---|---|---|---|---|
|137289|135106|2183|2291|98.33|

## Estimated stall cycles

The model adds cache, translation and prediction penalties. These estimates do not measure wall time.

|cache|tlb|branch|
|---|---|---|
|622216|1240|41238|

![Cache and TLB miss rates (%)](report_charts/chart-1.png)

![Estimated stall cycles](report_charts/chart-2.png)

![L1D misses by set](report_charts/chart-3.png)

## Functions ranked by stall cycles

|Location|L1D misses|L2 misses|L3 misses|DTLB misses|Wrong branches|Cycles|
|---|---|---|---|---|---|---|
|main|27255|1549|1549|27|2288|660620|
|_start|3|5|5|2|0|1120|
|__do_global_dtors_aux|3|4|4|1|0|840|
|_init|1|2|2|0|1|418|
|_fini|1|2|2|0|0|400|
|register_tm_clones|0|1|1|0|1|218|
|frame_dummy|0|1|1|0|0|200|
|deregister_tm_clones|0|0|0|0|1|18|
|std::_Vector_base&lt;double, std::allocator&lt;double&gt; &gt;::~_Vector_base()|1|0|0|0|0|12|
|std::__new_allocator&lt;double&gt;::deallocate(double*, unsigned long)|0|0|0|0|0|0|

## Source lines ranked by stall cycles

|Location|L1D misses|L2 misses|L3 misses|DTLB misses|Wrong branches|Cycles|
|---|---|---|---|---|---|---|
|backend/benchmarks/matmul_naive.cpp:15 / main|24168|1|1|0|0|290216|
|backend/benchmarks/matmul_naive.cpp:17 / main|2048|512|512|8|0|121152|
|/mnt/c/D Data/memory-cache-analyser/backend/benchmarks/matmul_naive.cpp:7 / main|517|517|517|11|12|104068|
|/mnt/c/D Data/memory-cache-analyser/backend/benchmarks/matmul_naive.cpp:8 / main|515|513|513|8|14|103208|
|backend/benchmarks/matmul_naive.cpp:14 / main|0|0|0|0|2072|37296|
|backend/benchmarks/matmul_naive.cpp:12 / main|0|0|0|0|127|2286|
|backend/benchmarks/matmul_naive.cpp:11 / main|0|1|1|0|63|1334|
|backend/benchmarks/matmul_naive.cpp:5 / main|2|3|3|0|0|600|
|backend/benchmarks/matmul_naive.cpp:22 / main|2|1|1|0|0|224|
|/mnt/c/D Data/memory-cache-analyser/backend/benchmarks/matmul_naive.cpp:9 / main|1|1|1|0|0|212|

## Changes to test

backend/benchmarks/matmul_naive.cpp:15 — Most L1D misses hit in L2. Try walking adjacent elements in the inner loop or blocking the loop. Replay with more L1D ways to check for conflicts.

backend/benchmarks/matmul_naive.cpp:17 — High L1D miss rate: likely strided or pointer-chasing access. Try loop tiling/blocking, transposing inner loops, or AoS-to-SoA layout.

/mnt/c/D Data/memory-cache-analyser/backend/benchmarks/matmul_naive.cpp:7 — Frequent L2 misses may reflect cold data, conflicts or capacity. Compare a smaller tile with the original and check L2 misses and total stalls.

/mnt/c/D Data/memory-cache-analyser/backend/benchmarks/matmul_naive.cpp:8 — Frequent L2 misses may reflect cold data, conflicts or capacity. Compare a smaller tile with the original and check L2 misses and total stalls.

backend/benchmarks/matmul_naive.cpp:11 — High branch misprediction rate: data-dependent branching. Consider sorting input, branchless arithmetic/cmov, or lookup tables.

Only the executable contributes source locations. Reprofile after each change to verify any benefit.
