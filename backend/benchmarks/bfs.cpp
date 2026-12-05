#include <vector>
#include <queue>
#include <iostream>

// Breadth-First Search on a sparse graph (irregular memory & branch patterns)
int main() {
    const int V = 2048;
    std::vector<std::vector<int>> adj(V);
    for (int i = 0; i < V; ++i) {
        adj[i].push_back((i * 7 + 3) % V);
        adj[i].push_back((i * 13 + 11) % V);
        adj[i].push_back((i + 1) % V);
    }

    std::vector<bool> visited(V, false);
    std::queue<int> q;
    q.push(0);
    visited[0] = true;
    int count = 0;

    while (!q.empty()) {
        int u = q.front();
        q.pop();
        ++count;
        for (int v : adj[u]) {
            if (!visited[v]) {
                visited[v] = true;
                q.push(v);
            }
        }
    }
    std::cout << "visited=" << count << "\n";
    return 0;
}
