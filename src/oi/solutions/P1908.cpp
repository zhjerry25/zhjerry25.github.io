// @tags sort

#include<vector>
#include<iostream>
using namespace std;

void MergeSortImpl (vector<int>& a, vector<int>& temp, int l,int r,long long& count){
    if (r-l <= 1) return;

    int mid = l + (r-l)/2;

    MergeSortImpl(a,temp,l,mid,count);
    MergeSortImpl(a,temp,mid,r,count);

    int i=l;
    int j=mid;
    int k=l;

    while (i < mid && j < r){
        if (a[i]<=a[j]){
            temp[k++]=a[i++];
        } else {
            temp[k++]=a[j++];
            count += mid - i;
        }
    }

    while (i<mid){
        temp[k++]=a[i++];
    }

    while (j<r){
        temp[k++]=a[j++];
    }

    for (int p=l; p<r; ++p){
        a[p]=temp[p];
    }
}

long long MergeSort (vector<int>& a){
    vector<int> temp(a.size());
    long long count=0;
    MergeSortImpl(a,temp,0,a.size(),count);
    return count;
}

int main(){
    int n;
    cin >> n;

    vector<int> a(n);

    for (int i=0; i<n; ++i){
        cin >> a[i];
    }

    cout << MergeSort(a);

}

// True AC!