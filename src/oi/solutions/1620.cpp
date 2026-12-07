// @tags binary search

#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

bool check(const vector<long long>& a, long long time, long long t){
    long long p=0;

    for (long long i : a){
        p += time / i;
    }

    return p >= t;
}

int main(){
    long long n,t;
    cin >> n >> t;

    vector<long long> a(n);
    for (int i=0; i<n; ++i){
        cin >> a[i];
    }

    long long l = 0;
    long long r = t * (*min_element(a.begin(),a.end()));

    while (r-l>1){
        long long mid = l + (r-l)/2;

        if (check(a,mid,t)){
            r = mid;
        } else {
            l = mid;
        }
    }

    cout << r;
}

// AC!