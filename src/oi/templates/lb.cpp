// @tags binary search

#include <vector>
#include <iostream>

using namespace std;

int lowerBound(const vector<int>& a, int target) {
    int l = 0;
    int r = static_cast<int>(a.size());

    while (l < r) {
        int mid = l + (r - l) / 2;

        if (a[mid] < target) {
            l = mid + 1;
        } else {
            r = mid;
        }
    }

    return l;
}