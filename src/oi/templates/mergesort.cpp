// @tags sort

#include <vector>
using namespace std;

void mergeSortImpl(
    vector<int>& a,
    vector<int>& temp,
    int l,
    int r
) {
    if (r - l <= 1) return;

    int mid = l + (r - l) / 2;


    mergeSortImpl(a, temp, l, mid);
    mergeSortImpl(a, temp, mid, r);


    int i = l;
    int j = mid;
    int k = l;

    while (i < mid && j < r) {
        if (a[i] <= a[j]) {
            temp[k++] = a[i++];
        } else {
            temp[k++] = a[j++];
        }
    }


    while (i < mid) {
        temp[k++] = a[i++];
    }

    while (j < r) {
        temp[k++] = a[j++];
    }


    for (int p = l; p < r; ++p) {
        a[p] = temp[p];
    }
}

void mergeSort(vector<int>& a) {
    vector<int> temp(a.size());

    mergeSortImpl(
        a, temp, 0, static_cast<int>(a.size())
    );
}