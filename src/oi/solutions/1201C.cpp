// @tags binary search
// @tags sort

#include <vector>
#include <iostream>
#include <algorithm>
using namespace std;

bool check (const vector<long long>& sorted, long long m, long long k, int n){
    long long c=0;

    for (int i=n/2; i<n; ++i){
        c += max(0ll,m-sorted[i]);
    }

    return c<=k;
}

int main(){
    int n;
    long long k;
    cin >> n >> k;

    vector<long long> a(n);
    for (int i=0; i<n; ++i){
        cin >> a[i];
    }

    sort(a.begin(),a.end());

    long long l = a[n/2];
    long long r = a[n/2]+k+1;

    while (r-l>1){
        long long mid = l + (r-l)/2;

        if (check(a,mid,k,n)){
            l = mid;
        } else {
            r = mid;
        }
    }

    cout << l;
}

// AC!