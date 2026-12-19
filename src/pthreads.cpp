#include <iostream>
#include <fstream>
#include <vector>
#include <string>
#include <pthread.h>
#include <openssl/sha.h>
#include <iomanip>
#include <sstream>
#include <atomic>
#include <chrono>

using namespace std;

struct ThreadData {
    vector<string>* passwords;
    string targetHash;

    int start;
    int end;
    int threadID;
};

atomic<bool> found(false);

string resultPassword = "";

pthread_mutex_t resultMutex = PTHREAD_MUTEX_INITIALIZER;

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

// Thread Function
void* searchPassword(void* arg) {

    ThreadData* data = (ThreadData*)arg;

    for (int i = data->start; i < data->end; i++) {

        if (found.load())
            break;

        string password = (*data->passwords)[i];

        string generatedHash = sha256(password);

        if (generatedHash == data->targetHash) {

            pthread_mutex_lock(&resultMutex);

            if (!found.load()) {

                resultPassword = password;

                found.store(true);

                cout << "Thread "
                     << data->threadID
                     << " found the password!" << endl;
            }

            pthread_mutex_unlock(&resultMutex);

            break;
        }
    }

    pthread_exit(NULL);
}

// Main Function
int main(int argc, char* argv[]) {

    if (argc != 4) {

        cout << "Usage: ./pthreads <hash> <dictionary> <threads>" << endl;

        return 1;
    }

    string targetHash = argv[1];

    string dictionaryFile = argv[2];

    int numThreads = stoi(argv[3]);

    if (numThreads <= 0) {
        cout << "Invalid number of threads!" << endl;
        return 1;
    }

    vector<string> passwords;

    ifstream file(dictionaryFile);

    if (!file.is_open()) {

        cout << "Cannot open dictionary file!" << endl;

        return 1;
    }

    string word;

    while (getline(file, word)) {

        if (!word.empty() && word.back() == '\r')
            word.pop_back();

        passwords.push_back(word);
    }

    file.close();

    if (passwords.empty()) {
        cout << "Dictionary is empty!" << endl;
        return 1;
    }

    if (targetHash.length() != 64) {
        cout << "Invalid SHA-256 hash!" << endl;
        return 1;
    }

    cout << "\nPthreads Parallel Password Cracker" << endl;

    cout << "Total Passwords: "
         << passwords.size() << endl;

    cout << "Number of Threads: "
         << numThreads << endl;

    vector<pthread_t> threads(numThreads);

    vector<ThreadData> threadData(numThreads);

    found.store(false);

    resultPassword = "";

    auto startTime = chrono::high_resolution_clock::now();

    int chunkSize = (passwords.size() + numThreads - 1)
                    / numThreads;

    for (int i = 0; i < numThreads; i++) {

        threadData[i].passwords = &passwords;

        threadData[i].targetHash = targetHash;

        threadData[i].start = i * chunkSize;

        threadData[i].end = min(
            (i + 1) * chunkSize,
            (int)passwords.size()
        );

        threadData[i].threadID = i + 1;

        pthread_create(
            &threads[i],
            NULL,
            searchPassword,
            &threadData[i]
        );
    }

    for (int i = 0; i < numThreads; i++) {

        pthread_join(threads[i], NULL);
    }

    auto endTime = chrono::high_resolution_clock::now();

    chrono::duration<double> elapsed =
        endTime - startTime;

    cout << "\n----------- RESULTS -----------" << endl;

    if (found.load()) {

        cout << "Password Found: "
             << resultPassword << endl;

    } else {

        cout << "Password Not Found!" << endl;
    }

    cout << "Execution Time: "
         << elapsed.count() << " seconds" << endl;

    pthread_mutex_destroy(&resultMutex);

    return 0;
}
