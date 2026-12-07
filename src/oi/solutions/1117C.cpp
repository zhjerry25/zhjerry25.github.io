// @tags binary search

#include <iostream>
#include <vector>
#include <string>

using namespace std;

bool check(const vector<long long>& px, const vector<long long>& py, vector<long long> dist, long long d, long long n){
    long long pxp = px[n];
    long long pyp = py[n];

    dist[0] -= (d/n)*pxp + px[d % n];
    dist[1] -= (d/n)*pyp + py[d % n];

    long long D = abs(dist[0]) + abs(dist[1]);

    return D <= d;
}


int main(){
    vector<long long> pos(4);
    cin >> pos[0] >> pos[1] >> pos[2] >> pos[3];

    vector<long long> dist(2);
    dist[0] = pos[2] - pos[0];
    dist[1] = pos[3] - pos[1];

    long long n;
    string s;
    cin >> n >> s;
    
    vector<long long> px(n+1);
    vector<long long> py(n+1);

    for (long long i=0; i<n; ++i){
        px[i+1] = px[i];
        py[i+1] = py[i];
        if (s[i] == 'U') py[i+1] = py[i] + 1;
        if (s[i] == 'D') py[i+1] = py[i] - 1;
        if (s[i] == 'L') px[i+1] = px[i] - 1;
        if (s[i] == 'R') px[i+1] = px[i] + 1;
    }

    long long D = abs(dist[0]) + abs(dist[1]);

    long long l = 0LL;
    long long r = D*n;

    while (r-l>1){
        long long mid = l + (r-l)/2;
        if (check(px,py,dist,mid,n)){
            r = mid;
        } else {
            l = mid;
        }
    }

    if (check(px,py,dist,r,n)){
        cout << r;
    } else {
        cout << -1;
    }
}