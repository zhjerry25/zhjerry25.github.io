// @tags binary search

#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

bool check(const vector<long long>& t, long long h, long long m){
    long long c=0;
    for (long long i: t){
        c += (i > h) ? (i - h) : 0;
    }

    return c>=m;
}

int main(){
    long long n,m;
    cin >> n >> m;

    vector<long long> t(n);

    for (int i=0; i<n; ++i){
        cin >> t[i];
    }

    long long l=0;
    long long r= *max_element(t.begin(),t.end());

    while (r-l>1){
        long long mid = l + (r-l)/2;
        if (check(t,mid,m)){
            l = mid;
        } else {
            r =mid;
        }
    }

    cout << l;
}

// AC!