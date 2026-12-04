#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

int main(){
    int n;
    cin >> n;

    vector<int> v1(n);
    vector<int> v2(n);

    for (int i=0; i<n; ++i){
        cin >> v1[i];
    }

    for (int i=0; i<n; ++i){
        cin >> v2[i];
    }

    vector<int> v3(n);

    for (int i=0; i<n; ++i){
        v3[i] = v1[i]-v2[i];
    }

    sort(v3.begin(),v3.end());

    long long count=0;

    for (int i=0; i<n; ++i){
        auto r = upper_bound(v3.begin()+i+1, v3.end(), -v3[i]);
        count += v3.end()-r;
    }

    cout << count;
}

// AC!