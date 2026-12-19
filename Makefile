CXX = g++
MPICXX = mpic++
CXXFLAGS = -O2 -Wall -std=c++17
LIBS = -lcrypto -pthread

all: sequential pthreads mpi_cracker

sequential: src/sequential.cpp
	$(CXX) $(CXXFLAGS) src/sequential.cpp -o sequential -lcrypto

pthreads: src/pthreads.cpp
	$(CXX) $(CXXFLAGS) src/pthreads.cpp -o pthreads $(LIBS)

mpi_cracker: src/mpi_cracker.cpp
	$(MPICXX) $(CXXFLAGS) src/mpi_cracker.cpp -o mpi_cracker -lcrypto

clean:
	rm -f sequential pthreads mpi_cracker

.PHONY: all clean
