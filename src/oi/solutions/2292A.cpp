// @tags mod

#include <iostream>
#include <vector>

using namespace std;

int id(int l, int a, int b){
    vector<bool> ca(l, false), cb(l, false);

    int x = 0;
    while (!ca[x]) {
        ca[x] = true;
        x = (x + a) % l;
    }

    x = 0;
    while (!cb[x]) {
        cb[x] = true;
        x = (x + b) % l;
    }

    int cnt = 0;
    for (int i = 0; i < l; ++i){
        if (ca[i] && cb[i]) {
            cnt++;
        }
    }
    return cnt;
}


int main(){
    int t;
    cin >> t;

    for (int i=0; i<t; ++i){
        int l,a,b;
        cin >> l >> a >> b;
        cout << id(l,a,b) << '\n';
    }
}

// AC!