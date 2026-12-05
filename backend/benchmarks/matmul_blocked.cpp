#include <vector>
#include <algorithm>
#include <iostream>

// Blocked/Tiled Matrix Multiply: keeps working set inside L1D cache
int main() {
    const int N = 64;
    const int BLK = 16;
    std::vector<double> A(N * N, 1.5);
    std::vector<double> B(N * N, 2.0);
    std::vector<double> C(N * N, 0.0);

    for (int ii = 0; ii < N; ii += BLK) {
        for (int kk = 0; kk < N; kk += BLK) {
            for (int jj = 0; jj < N; jj += BLK) {
                for (int i = ii; i < std::min(ii + BLK, N); ++i) {
                    for (int k = kk; k < std::min(kk + BLK, N); ++k) {
                        double a_ik = A[i * N + k];
                        for (int j = jj; j < std::min(jj + BLK, N); ++j) {
                            C[i * N + j] += a_ik * B[k * N + j];
                        }
                    }
                }
            }
        }
    }
    std::cout << "C[0]=" << C[0] << "\n";
    return 0;
}
