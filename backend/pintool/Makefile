PIN_ROOT ?= /opt/pin

ifdef PIN_ROOT
CONFIG_ROOT := $(PIN_ROOT)/source/tools/Config
include $(CONFIG_ROOT)/makefile.config
endif

# Pin 3.30 has an unused range.hpp template rejected by newer GCC.
TOOL_CXXFLAGS += -std=c++17 -O2 -Wno-template-body

.PHONY: all dir objects clean

all: dir obj-intel64/memprof_pin.so

objects: obj-intel64/memprof_pin.so

dir:
	mkdir -p obj-intel64

obj-intel64/memprof_pin.so: memprof_pin.cpp ../simulator/trace_record.hpp
	mkdir -p obj-intel64
	$(CXX) $(TOOL_CXXFLAGS) $(COMP_OBJ)$@.o memprof_pin.cpp
	$(LINKER) $(TOOL_LDFLAGS) $(LINK_EXE)$@ $@.o $(TOOL_LPATHS) $(TOOL_LIBS)

clean:
	rm -rf obj-intel64
