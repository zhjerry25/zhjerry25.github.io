// @tags string

#include <iostream>
#include <vector>
#include <string>

using namespace std;

int main() {

    string s1, s2;

    getline(cin, s1);
    getline(cin, s2);

    for (char& c : s1) {
        c = std::tolower(static_cast<char>(c));
    }

    for (char& c : s2) {
        c = std::tolower(static_cast<char>(c));
    }

    s1 = " " + s1 + " ";
    s2 = " " + s2 + " ";

    int len = s1.size(), freq = 0, pos;

    bool f = 0;

    for (int i = 0; i < s2.size(); i++) {
        string s = s2.substr(i, len);
        if(s == s1) {
            if(!f) pos = i, f = 1;
            freq++;
        }
    }

    if (f == 1) {
        cout << freq << " " << pos;
    }

    else {
        cout << -1;
    }

}

// AC!