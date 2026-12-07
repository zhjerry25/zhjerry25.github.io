// @tags binary search

#include <iostream>
#include <vector>

using namespace std;

bool check(const vector<long long>& a, long long min_l, long long m, int n){
    long long c=0;

    int l=0;
    int r=0;

    while (r<n-1){
        ++r;
        if (a[r]-a[l] >= min_l){
            l=r;
        } else {
            ++c;
        }
    }

    return c <= m;
}

int main(){
    long long L;
    int N;
    long long M;

    cin >> L >> N >> M;

    vector<long long> a(N+1);
    a[0]=0;
    for (int i=1; i<N+1; ++i){
        cin >> a[i];
    }
    a.push_back(L);

    long long l=1;
    long long r=L+1;

    while (r-l>1){
        long long mid = l + (r-l)/2;
        if (check(a,mid,M,N+2)){
            l = mid;
        } else {
            r = mid;
        }
    }

    cout << l;
}

// AC!