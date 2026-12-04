// @tags pre

#include <iostream>
#include <vector>
#include <algorithm>
#include <numeric>

using namespace std;

int main(){

    int t;
    cin >> t;

    while (t--) {
        long long n, k, p;
        cin >> n >> k >> p;
        vector<long long> a(n);

        for (int i=0; i<n; ++i) {
            cin >> a[i];
        }

        sort(a.begin(), a.end());

        vector<long long> pre(n + 1, 0);
        for (int i = 0; i < n; ++i) {
            pre[i + 1] = pre[i] + a[i];
        }

        long long ans = 0;
        
        for (long long m = 0; m <= n; m += k) {
            long long groups = m / k;
            long long reward = groups * p;
            long long direct = pre[n] - pre[m];
            ans = max(ans, reward + direct);
        }

        cout << ans << '\n';
    }
}