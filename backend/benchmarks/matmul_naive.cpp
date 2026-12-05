#include <vector>
#include <iostream>

// Naive Matrix Multiply (i-j-k): poor spatial locality on B[k][j]
int main() {
    const int N = 64;
    std::vector<double> A(N * N, 1.5);
    std::vector<double> B(N * N, 2.0);
    std::vector<double> C(N * N, 0.0);

    for (int i = 0; i < N; ++i) {
        for (int j = 0; j < N; ++j) {
            double sum = 0.0;
            for (int k = 0; k < N; ++k) {
                sum += A[i * N + k] * B[k * N + j]; // Strided column access!
            }
            C[i * N + j] = sum;
        }
    }
    std::cout << "C[0]=" << C[0] << "\n";
    return 0;
}
