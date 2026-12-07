// @tags binary search

#include <iostream>
#include <vector>

using namespace std;

int main() {
    ios::sync_with_stdio(false);

    int n,m;
    cin >> n >> m;

    vector<int> num(n);
    for (int i=0; i<n; ++i){
        cin >> num[i];
    }

    for (int i=0; i<m; ++i){
        int q;
        cin >> q;

        long long l=0;
        long long r=num.size();

        while (r>l){
            long long mid = l + (r-l)/2;

            if (num[mid] < q){
                l = mid+1;
            } else {
                r = mid;
            }
        }

        if (l < n && num[l] == q){
            cout << l+1 << ' ';
        } else {
            cout << -1 << ' ';
        }
    }
}

// AC!