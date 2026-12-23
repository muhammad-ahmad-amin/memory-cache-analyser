// Resolve executable-relative instruction addresses using elfutils.
#include <elfutils/libdwfl.h>
#include <gelf.h>
#include <iostream>
#include <memory>
#include <iomanip>
#include <cxxabi.h>

int main(int argc, char **argv) {
    if (argc != 2 || elf_version(EV_CURRENT) == EV_NONE) return 1;
    Dwfl_Callbacks callbacks{};
    callbacks.section_address = dwfl_offline_section_address;
    std::unique_ptr<Dwfl, decltype(&dwfl_end)> session(dwfl_begin(&callbacks), dwfl_end);
    if (!session) return 1;
    Dwfl_Module *mod = dwfl_report_offline(session.get(), "target", argv[1], -1);
    if (!mod || dwfl_report_end(session.get(), nullptr, nullptr)) return 1;
    GElf_Addr bias = 0;
    Elf *elf = dwfl_module_getelf(mod, &bias);
    GElf_Ehdr header{};
    if (!elf || !gelf_getehdr(elf, &header)) return 1;
    Dwarf_Addr ip;
    while (std::cin >> std::hex >> ip) {
        const auto address = ip + bias;
        auto *line = dwfl_module_getsrc(mod, address);
        int number = 0;
        const char *path = line ? dwfl_lineinfo(line, nullptr, &number, nullptr, nullptr, nullptr) : nullptr;
        const char *name = dwfl_module_addrname(mod, address);
        int status = 0;
        char *pretty = name ? abi::__cxa_demangle(name, nullptr, nullptr, &status) : nullptr;
        std::cout << std::hex << ip << '\t' << std::dec << number << '\t'
                  << (pretty ? pretty : (name ? name : "??")) << '\t'
                  << (path ? path : "??") << '\n';
        std::free(pretty);
    }
}
