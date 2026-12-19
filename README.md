BRUTE FORCE PASSWORD CRACKER SIMULATION - DASHBOARD
===================================================

Dashboard design:
- Flask backend
- HTML, CSS and JavaScript frontend
- Chart.js performance chart
- Connects to the existing C++ programs: sequential, pthreads and mpi_cracker

PROJECT FOLDER
--------------
Keep the dashboard files in your existing project folder:
~/BruteForce_Password_Cracker

The folder should contain:
app.py
requirements.txt
templates/index.html
static/style.css
static/script.js
data/dictionary.txt
sequential
pthreads
mpi_cracker

IMPORTANT
---------
This dashboard calls your already-compiled C++ executables. It does not replace
the C++ source files. Make sure these binaries exist in the same folder as app.py.

BUILD YOUR C++ PROGRAMS
-----------------------
1. Open Project Directory
cd ~/BruteForce_Password_Cracker

2. Install Required Packages
sudo apt update && sudo apt install build-essential g++ make libssl-dev openmpi-bin libopenmpi-dev python3-venv -y

3. Create Small Dictionary
mkdir -p data results

cat > data/dictionary.txt << 'EOF'
hello
password
admin123
welcome
cat
dog
apple
computer
student123
python123
parallel
security
kali123
test123
EOF

4. Generate Large Dictionary (1,727,612 Words)
python3 -c "import random,string; f=open('data/dictionary1.txt','w'); words=['hello','password','admin123','welcome','cat','dog','apple','computer','student123','python123','parallel','security','kali123','test123']; f.writelines(w+'\n' for w in words); f.writelines('user'+''.join(random.choices(string.ascii_lowercase+string.digits,k=12))+'\n' for _ in range(1727612-len(words))); f.close(); print('Large dictionary created')"

5. Verify Dictionaries
wc -l data/dictionary1.txt

wc -l data/dictionary.txt

6. Compile Sequential Program
g++ src/sequential.cpp -o sequential -lcrypto

7. Compile Pthreads Program
g++ src/pthreads.cpp -o pthreads -pthread -lcrypto

8. Compile MPI Program
mpic++ src/mpi_cracker.cpp -o mpi_cracker -lcrypto

9. Compile Using Makefile
make clean && make

10. Verify Executables
ls -lh sequential pthreads mpi_cracker

11. Execution
Change Number  of processes 2,4,6 and execute
1.Sequential Execution
./sequential "$HASH" data/dictionary1.txt

2. Pthreads Execution (2 Threads)
 ./pthreads "$HASH" data/dictionary1.txt 2

3. MPI Execution (6 Processes)
 mpirun --allow-run-as-root --oversubscribe -np 2 ./mpi_cracker "$HASH" data/dictionary1.txt


12. Create Python Virtual Environment
python3 -m venv venv

13. Activate Environment
source venv/bin/activate

14. Install Flask Requirements
pip install --upgrade pip

pip install -r dashboard/requirements.txt
pip install -r requirements.txt


15. Open Dashboard Directory
cd dashboard


16.RUN
---
python app.py

Open this address in your browser:
http://127.0.0.1:5000

TEST HASH
---------
1. Generate Hash
1.1 HASH=$(echo -n "cat" | sha256sum | awk '{print $1}')
echo $HASH
1.2 HASH=$(echo -n "wrongpassword" | sha256sum | awk '{print $1}')
echo $HASH

2.Positive Testing:
The default hash in the dashboard is the SHA-256 hash for "cat":
77af778b51abd4a3c51c5ddd97204a9c3ae614ebccb75a606c3b6865aed6744e
you can change it according to your hash value

3.Negative Testing:Negative testing was performed using an invalid SHA-256 hash or passward not found


Execution Time:
---------------
Change Number  of processes 2,4,6 and execute
1.Sequential Execution
time ./sequential "$HASH" data/dictionary1.txt

2. Pthreads Execution (2 Threads)
time ./pthreads "$HASH" data/dictionary1.txt 2

3. MPI Execution (6 Processes)
time mpirun --allow-run-as-root --oversubscribe -np 2 ./mpi_cracker "$HASH" data/dictionary1.txt

HOW TO USE
----------
1. Enter a 64-character SHA-256 hash.
2. Keep data/dictionary.txt or upload another .txt dictionary.
3. Select Sequential, Pthreads or MPI.
4. For Pthreads / MPI, select the number of threads or processes.
5. Press Start Simulation.
6. The result, measured execution time and execution history update on screen.

NOTES
-----
- The chart initially displays the reference sample values shown in the
  requested dashboard design. They are illustrative, not measured results
  from your machine.
- The latest-time cards and history table show actual runs made through this
  dashboard.
- Execution history is kept in memory and resets when Flask restarts.
- MPI uses --allow-run-as-root and --oversubscribe for the Kali/WSL setup.
- Use only hashes and dictionary files you are authorized to test.
