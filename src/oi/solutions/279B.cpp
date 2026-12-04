// @tags slide

#include <vector>

using namespace std;

int maxbooks(const vector<int>& a, int t) {
    int n = (int)a.size();
    int left = 0;
    int ans = 0;
    int sum = 0;

    for (int right = 0; right < n; ++right) {
        sum += a[right];

        while (sum > t && left <= right) {
            sum -= a[left];
            ++left;
        }

        ans = max(ans, right - left + 1);
    }

    return ans;
}