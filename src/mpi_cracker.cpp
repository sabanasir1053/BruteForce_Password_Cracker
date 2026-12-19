#include <iostream>
#include <fstream>
#include <vector>
#include <string>
#include <sstream>
#include <iomanip>
#include <openssl/sha.h>
#include <mpi.h>

using namespace std;

// SHA-256 Function
string sha256(string password) {

    unsigned char hash[SHA256_DIGEST_LENGTH];

    SHA256(
        (unsigned char*)password.c_str(),
        password.length(),
        hash
    );

    stringstream ss;

    for (int i = 0; i < SHA256_DIGEST_LENGTH; i++) {

        ss << hex << setw(2) << setfill('0')
           << (int)hash[i];
    }

    return ss.str();
}

// Main Function
int main(int argc, char* argv[]) {

    MPI_Init(&argc, &argv);

    int rank, size;

    MPI_Comm_rank(MPI_COMM_WORLD, &rank);

    MPI_Comm_size(MPI_COMM_WORLD, &size);

    string targetHash;
    vector<string> passwords;

    if (rank == 0) {

        if (argc != 3) {

            cout << "Usage: mpirun -np 4 ./mpi_cracker <hash> <dictionary>"
                 << endl;

            MPI_Abort(MPI_COMM_WORLD, 1);
        }

        targetHash = argv[1];

        ifstream file(argv[2]);

        if (!file.is_open()) {

            cout << "Cannot open dictionary file!" << endl;

            MPI_Abort(MPI_COMM_WORLD, 1);
        }

        string word;

        while (getline(file, word)) {

            if (!word.empty() && word.back() == '\r')
                word.pop_back();

            passwords.push_back(word);
        }

        file.close();

        if (targetHash.length() != 64 || passwords.empty()) {

            cout << "Invalid hash or empty dictionary!" << endl;

            MPI_Abort(MPI_COMM_WORLD, 1);
        }
    }

    // Broadcast target hash
    char hashBuffer[65] = {0};

    if (rank == 0) {

        copy(targetHash.begin(), targetHash.end(), hashBuffer);
    }

    MPI_Bcast(hashBuffer, 65, MPI_CHAR, 0, MPI_COMM_WORLD);

    targetHash = hashBuffer;

    // Broadcast dictionary size
    int totalPasswords = passwords.size();

    MPI_Bcast(
        &totalPasswords,
        1,
        MPI_INT,
        0,
        MPI_COMM_WORLD
    );

    // Distribute passwords
    int chunkSize = (totalPasswords + size - 1) / size;

    vector<string> localPasswords;

    for (int i = 0; i < size; i++) {

        int start = i * chunkSize;

        int end = min(start + chunkSize, totalPasswords);

        int count = end - start;

        if (rank == 0) {

            for (int j = start; j < end; j++) {

                localPasswords.push_back(passwords[j]);
            }
        }
    }

    // Broadcast dictionary to all processes
    int maxLength = 256;

    vector<char> dictionaryBuffer(
        totalPasswords * maxLength,
        0
    );

    if (rank == 0) {

        for (int i = 0; i < totalPasswords; i++) {

            if (passwords[i].length() >= maxLength) {

                cout << "Password too long!" << endl;

                MPI_Abort(MPI_COMM_WORLD, 1);
            }

            copy(
                passwords[i].begin(),
                passwords[i].end(),
                dictionaryBuffer.begin() + i * maxLength
            );
        }
    }

    MPI_Bcast(
        dictionaryBuffer.data(),
        totalPasswords * maxLength,
        MPI_CHAR,
        0,
        MPI_COMM_WORLD
    );

    // Local searching
    int start = rank * chunkSize;

    int end = min(start + chunkSize, totalPasswords);

    int localFound = 0;

    char foundPassword[256] = {0};

    for (int i = start; i < end; i++) {

        string password(
            &dictionaryBuffer[i * maxLength]
        );

        if (sha256(password) == targetHash) {

            localFound = 1;

            copy(
                password.begin(),
                password.end(),
                foundPassword
            );

            break;
        }
    }

    // Combine results
    int globalFound = 0;

    MPI_Allreduce(
        &localFound,
        &globalFound,
        1,
        MPI_INT,
        MPI_MAX,
        MPI_COMM_WORLD
    );

    // Display result
    if (rank == 0) {

        cout << "\nMPI Distributed Password Cracker" << endl;

        cout << "Total Processes: " << size << endl;

        cout << "Total Passwords: "
             << totalPasswords << endl;

        if (globalFound) {

            int foundRank = -1;

            if (localFound)
                foundRank = rank;

            int owner = -1;

            MPI_Allreduce(
                &foundRank,
                &owner,
                1,
                MPI_INT,
                MPI_MAX,
                MPI_COMM_WORLD
            );

            char result[256] = {0};

            if (rank == owner)
                copy(foundPassword, foundPassword + 256, result);

            MPI_Bcast(
                result,
                256,
                MPI_CHAR,
                owner,
                MPI_COMM_WORLD
            );

            cout << "Password Found: " << result << endl;

        } else {

            cout << "Password Not Found!" << endl;
        }
    } else {

        if (globalFound) {

            int foundRank = localFound ? rank : -1;

            int owner = -1;

            MPI_Allreduce(
                &foundRank,
                &owner,
                1,
                MPI_INT,
                MPI_MAX,
                MPI_COMM_WORLD
            );

            char result[256] = {0};

            if (rank == owner)
                copy(foundPassword, foundPassword + 256, result);

            MPI_Bcast(
                result,
                256,
                MPI_CHAR,
                owner,
                MPI_COMM_WORLD
            );
        }
    }

    MPI_Finalize();

    return 0;
}
