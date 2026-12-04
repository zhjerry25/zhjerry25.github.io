#include <iostream>
#include <vector>
#include <algorithm>

using namespace std;

int main(){
    int t;
    cin >> t;
    
    while (t--){
        int n,l,r;
        cin >> n >> l >> r;

        vector<int> num(n);

        for (int i=0; i<n; ++i){
            cin >> num[i];
        }

        sort(num.begin(),num.end());

        long long c = 0;

        for (int i=0; i<n; ++i){
            int a = l - num[i];
            int b = r - num[i];

            auto e = std::lower_bound(num.begin()+i+1, num.end(), a);
            auto f = std::upper_bound(num.begin()+i+1, num.end(), b);

            c = c + (f - e);
        }

        cout << c << '\n';
    }
}

// AC!