#include <vector>
#include <random>
#include <iostream>

void quicksort(std::vector<int>& a, int lo, int hi) {
    if (lo >= hi) return;
    int pivot = a[lo + (hi - lo) / 2];
    int i = lo, j = hi;
    while (i <= j) {
        while (a[i] < pivot) ++i;
        while (a[j] > pivot) --j;
        if (i <= j) {
            std::swap(a[i], a[j]);
            ++i;
            --j;
        }
    }
    if (lo < j) quicksort(a, lo, j);
    if (i < hi) quicksort(a, i, hi);
}

// Quicksort on random data (data-dependent branches -> high misprediction)
int main() {
    const int N = 4096;
    std::vector<int> data(N);
    std::mt19937 rng(123);
    for (int i = 0; i < N; ++i) data[i] = rng() % 10000;
    quicksort(data, 0, N - 1);
    std::cout << "first=" << data[0] << " last=" << data[N - 1] << "\n";
    return 0;
}
