// @tags sort

#include <vector>
#include <iostream>
using namespace std;

void MergeSortImpl (
    vector<int>& a,
    vector<int>& temp,
    int l,
    int r
) {
    if (r-l <= 1) return;

    int mid = l+ (r-l)/2;

    MergeSortImpl(a,temp,l,mid);
    MergeSortImpl(a,temp,mid,r);

    int i=l;
    int j=mid;
    int k=l;

    while (i<mid && j<r){
        if (a[i]<=a[j]){
            temp[k++]=a[i++];
        } else {
            temp[k++]=a[j++];
        }
    }

    while (i<mid){
        temp[k++]=a[i++];
    }

    while (j<r){
        temp[k++]=a[j++];
    }

    for (int p=l; p<r; ++p){
        a[p] = temp[p];
    }
}

void MergeSort(vector<int>& a){
    vector<int> temp(a.size());
    MergeSortImpl(a,temp,0,static_cast<int>(a.size()));
}

int main(){
    int n;
    cin >> n;

    vector<int> a(n);

    for (int i=0; i<n; ++i){
        cin >> a[i];
    }

    MergeSort(a);

    for (int i : a){
        cout << i << ' ';
    }
}

// True AC!