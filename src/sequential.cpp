#include <iostream>
#include <fstream>
#include <string>
#include <openssl/sha.h>
#include <iomanip>
#include <sstream>

using namespace std;

// Function to generate SHA-256 hash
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

// Sequential password checking
int main(int argc, char* argv[]) {

    if (argc != 3) {
        cout << "Usage: ./sequential <target_hash> <dictionary_file>" << endl;
        return 1;
    }

    string targetHash = argv[1];
    string dictionaryFile = argv[2];

    ifstream file(dictionaryFile);

    if (!file.is_open()) {
        cout << "Error opening dictionary file!" << endl;
        return 1;
    }

    string password;
    bool found = false;

    cout << "Sequential Password Cracker Started" << endl;

    while (getline(file, password)) {

        if (!password.empty() && password.back() == '\r')
            password.pop_back();

        string generatedHash = sha256(password);

        if (generatedHash == targetHash) {

            cout << "\nPassword Found: " << password << endl;

            found = true;
            break;
        }
    }

    file.close();

    if (!found) {
        cout << "\nPassword Not Found!" << endl;
    }

    return 0;
}
