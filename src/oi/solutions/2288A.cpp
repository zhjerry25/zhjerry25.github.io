// @tags sim

#include <iostream>

int minMoves(int health) {
    int answer = health;

    for (int charges = 0; charges < answer; ++charges) {
        int remaining = health;
        int power = charges + 1;
        int moves = charges;

        while (remaining > 0 && power > 1) {
            remaining -= power;
            --power;
            ++moves;
        }

        if (remaining > 0) {
            moves += remaining;
        }

        if (moves < answer) {
            answer = moves;
        }
    }

    return answer;
}

int main() {
    int t;
    std::cin >> t;

    for (int i = 0; i < t; ++i) {
        int health;
        std::cin >> health;
        std::cout << minMoves(health) << '\n';
    }
}

// AC!