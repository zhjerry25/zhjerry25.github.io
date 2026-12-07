// @tags binary search

#include <iostream>
#include <vector>
#include <numeric>
using namespace std;

bool check(const vector<long long>& a, long long max_sum, long long k, int n){
    long long c=0;
    long long sum = 0;
    
    for (int i=0; i<n; ++i){

        sum += a[i];

        if (sum > max_sum){
            ++c;
            sum = a[i];
        }

        if (a[i] > max_sum){
            return false;
        }
    }

    return c+1<=k;
}

int main(){
    int n;
    long long k;
    cin >> n >> k;

    vector<long long> a(n);
    for (int i=0; i<n; ++i){
        cin >> a[i];
    }

    long long l=0;
    long long r=accumulate(a.begin(),a.end(),0ll);

    while (r-l>1){
        long long mid = l + (r-l)/2;

        if (check(a,mid,k,n)){
            r = mid;
        } else {
            l = mid;
        }
    }

    cout << r;
}