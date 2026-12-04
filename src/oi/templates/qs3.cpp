// @tags sort

template <typename T>


void quick_sort(T arr[], const int len) {
  if (len <= 1) return;


  const T pivot = arr[rand() % len];


  int i = 0, j = 0, k = len;


  while (i < k) {
    if (arr[i] < pivot)
      swap(arr[i++], arr[j++]);
    else if (pivot < arr[i])
      swap(arr[i], arr[--k]);
    else
      i++;
  }
  

  quick_sort(arr, j);
  quick_sort(arr + k, len - k);
}