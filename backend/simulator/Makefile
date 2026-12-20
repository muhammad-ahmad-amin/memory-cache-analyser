CXX ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra -I.

SRCS = cache.cpp branch_predictor.cpp simulator.cpp
OBJS = $(SRCS:.cpp=.o)

all: memprof_sim test_simulator

memprof_sim: main.cpp $(OBJS)
	$(CXX) $(CXXFLAGS) -o $@ $(filter %.cpp %.o,$^)

test_simulator: tests/test_simulator.cpp $(OBJS)
	$(CXX) $(CXXFLAGS) -o $@ $(filter %.cpp %.o,$^)

$(OBJS) memprof_sim test_simulator: $(wildcard *.hpp)

%.o: %.cpp
	$(CXX) $(CXXFLAGS) -c -o $@ $<

test: test_simulator
	./test_simulator

clean:
	rm -f $(OBJS) memprof_sim test_simulator
