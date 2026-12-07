## 寻找 first true

```cpp
// l 不可行，r 可行

while (r - l > 1) {
    long long mid = l + (r - l) / 2;

    if (check(mid)) {
        r = mid;
    } else {
        l = mid;
    }
}

return r;
```


## 寻找 last true

```cpp
// l 可行，r 不可行

while (r - l > 1) {
    long long mid = l + (r - l) / 2;

    if (check(mid)) {
        l = mid;
    } else {
        r = mid;
    }
}

return l;
```