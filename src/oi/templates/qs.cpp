// @tags sort

template <typename T>
int partition(T arr[], int left, int right) {

    T pivotValue = arr[left];

    while (left < right) {


        while (left < right && arr[right] >= pivotValue) {
            right--;
        }


        arr[left] = arr[right];


        while (left < right && arr[left] <= pivotValue) {
            left++;
        }


        arr[right] = arr[left];
    }


    arr[left] = pivotValue;


    return left;
}

template <typename T>
void quickSort(T arr[], int start, int end) {
    if (start < end) {


        int pivotIndex = partition(arr, start, end);


        quickSort(arr, start, pivotIndex - 1);


        quickSort(arr, pivotIndex + 1, end);
    }
}

template <typename T>
void quickSort(T arr[], int length) {
    quickSort(arr, 0, length - 1);
}