#include <vector>
#include <numeric>
#include <algorithm>
#include <random>
#include <iostream>

struct Node {
    int value;
    int pad[15]; // 64-byte node to force cache-line misses
    Node* next;
};

// Pointer-chasing linked list traversal (high L1D/L2/DTLB miss rate)
int main() {
    const int N = 4096;
    std::vector<Node> pool(N);
    std::vector<int> order(N);
    std::iota(order.begin(), order.end(), 0);
    std::mt19937 rng(42);
    std::shuffle(order.begin(), order.end(), rng);

    for (int i = 0; i < N - 1; ++i) {
        pool[order[i]].value = i;
        pool[order[i]].next = &pool[order[i + 1]];
    }
    pool[order[N - 1]].value = N - 1;
    pool[order[N - 1]].next = nullptr;

    long long sum = 0;
    for (int pass = 0; pass < 4; ++pass) {
        Node* cur = &pool[order[0]];
        while (cur) {
            sum += cur->value;
            cur = cur->next;
        }
    }
    std::cout << "sum=" << sum << "\n";
    return 0;
}
