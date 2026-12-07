// @tags binary search

#include <vector>
using namespace std;

bool check(const vector<int>& a, long long k, long long t) {
    long long hours = 0;

    for (int x : a) {
        hours += x / k + (x % k != 0);                      // 向上取整

        if (hours > t) return false;
    }

    return true;
}

long long minSpeed(const vector<int>& a, long long t) {
    long long l = 0;
    long long r = *max_element(a.begin(), a.end());

    while (r - l > 1) {
        long long mid = l + (r - l) / 2;

        if (check(a, mid, t)) {
            r = mid;                                        // 可行边界
        } else {
            l = mid;                                        // 不可行边界
        }
    }

    return r;
}